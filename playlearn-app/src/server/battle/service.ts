import { loadTextbookQuestions } from '@/server/content/questions';
import { randomInt, randomUUID } from 'node:crypto';
import { BattleStatus as PrismaBattleStatus, Prisma, type BattleMatch, type BattleRound } from '@prisma/client';
import type {
  BattleOption,
  BattleQuestion,
  BattleResult,
  BattleRoundResult,
  BattleView,
} from '@/types';
import { prisma } from '@/lib/db';
import { badRequest, conflict, forbidden, notFound } from '@/server/http';
import type { BattleAnswerInput } from '@/server/schemas';

export const BATTLE_TOTAL_ROUNDS = 10;
export const DEFAULT_BATTLE_ROUND_DURATION_SEC = 20;
export const BATTLE_CORRECT_POINTS = 10;

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

type BattleTransaction = Prisma.TransactionClient;

const battleStateInclude = {
  participants: {
    include: {
      childProfile: { select: { id: true, nickname: true, avatar: true } },
    },
    orderBy: { slot: 'asc' },
  },
  rounds: {
    include: { answers: { orderBy: { answeredAt: 'asc' } } },
    orderBy: { roundNo: 'asc' },
  },
} satisfies Prisma.BattleMatchInclude;

type BattleWithState = Prisma.BattleMatchGetPayload<{ include: typeof battleStateInclude }>;

type LevelWithItems = Prisma.LevelGetPayload<{
  include: {
    learningItems: {
      include: { learningItem: true };
      orderBy: { position: 'asc' };
    };
  };
}>;

type StoredOption = BattleOption;

interface RoundSpec {
  roundNo: number;
  itemId: string;
  prompt: string;
  options: StoredOption[];
  correctOptionId: string;
}

function validateBattleId(battleId: string): void {
  if (!UUID_PATTERN.test(battleId)) throw badRequest('对局 ID 无效');
}

function roundDurationSec(): number {
  const configured = Number(process.env.BATTLE_ROUND_TIME_LIMIT_SEC || DEFAULT_BATTLE_ROUND_DURATION_SEC);
  return Number.isInteger(configured) && configured >= 5 && configured <= 300
    ? configured
    : DEFAULT_BATTLE_ROUND_DURATION_SEC;
}

function isKnownPrismaError(error: unknown, code: string): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === code;
}

function battleConflict(message: string, reason: string): never {
  throw conflict(message, { reason });
}

async function runBattleTransaction<T>(
  callback: (transaction: BattleTransaction) => Promise<T>,
  retryUniqueConflicts = false,
): Promise<T> {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    try {
      return await prisma.$transaction(callback, {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        maxWait: 10000,
        timeout: 30000,
      });
    } catch (error) {
      const retryable = isKnownPrismaError(error, 'P2034')
        || (retryUniqueConflicts && isKnownPrismaError(error, 'P2002'));
      if (!retryable || attempt === 4) throw error;
      await new Promise((resolve) => setTimeout(resolve, 5 * (attempt + 1)));
    }
  }
  throw new Error('battle transaction retry limit exceeded');
}

async function assertChildProfile(childProfileId: string): Promise<void> {
  const child = await prisma.childProfile.findUnique({
    where: { id: childProfileId },
    select: { id: true },
  });
  if (!child) throw forbidden('当前登录玩家不存在');
}

async function loadLevel(levelId: string): Promise<LevelWithItems> {
  const level = await prisma.level.findUnique({
    where: { id: levelId },
    include: {
      learningItems: {
        include: { learningItem: true },
        orderBy: { position: 'asc' },
      },
    },
  });
  if (!level) throw notFound('关卡不存在');
  if (level.learningItems.length < 2) throw badRequest('该关卡至少需要两道可用题目');
  return level;
}

function shuffle<T>(values: T[]): T[] {
  const result = [...values];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swapIndex = randomInt(index + 1);
    [result[index], result[swapIndex]] = [result[swapIndex], result[index]];
  }
  return result;
}

function promptForGameType(gameType: string): string {
  switch (gameType) {
    case 'listen_pick': return '听一听，选出正确的单词';
    case 'drag_spell': return '看提示，选出正确的单词';
    case 'read_aloud': return '选出需要朗读的单词';
    case 'follow_instruction': return '按照提示选出正确答案';
    default: return '选出正确答案';
  }
}

/**
 * 在双方 ready 的同一个事务中调用。题目顺序、选项顺序和 opaque option id
 * 都在这里生成并持久化，后续请求绝不重新抽题。
 */
async function buildRoundSpecs(level: LevelWithItems): Promise<RoundSpec[]> {
  const textbookQuestions = await loadTextbookQuestions();
  const pool = textbookQuestions.filter(q => q.options && typeof q.answer === 'string' && /^[A-D]$/.test(q.answer));
  return shuffle(pool).slice(0, BATTLE_TOTAL_ROUNDS).map((q, index) => {
    const choices = q.options!.map((label, i) => ({ id: randomUUID(), label, imageUrl: '', audioUrl: '', correct: String.fromCharCode(65 + i) === q.answer }));
    const correctOptionId = choices.find(o => o.correct)!.id;
    const context = q.section === 'reading' ? textbookQuestions.find(item => item.unit_no === q.unit_no && item.section === 'reading' && item.question_type === 'true_false')?.prompt.split(/\(1\)/)[0] : '';
    return { roundNo: index + 1, itemId: q.id, prompt: [context, q.audio_script, q.prompt].filter(Boolean).join('\n\n'), options: choices.map(({ correct, ...option }) => option), correctOptionId };
  });
}

function parseOptions(value: Prisma.JsonValue): StoredOption[] {
  if (!Array.isArray(value)) throw new Error('battle round options are malformed');
  const options: StoredOption[] = [];
  for (const valueEntry of value) {
    if (typeof valueEntry !== 'object' || valueEntry === null || Array.isArray(valueEntry)) continue;
    const option = valueEntry as Prisma.JsonObject;
    const parsed = {
      id: typeof option.id === 'string' ? option.id : '',
      label: typeof option.label === 'string' ? option.label : '',
      imageUrl: typeof option.imageUrl === 'string' ? option.imageUrl : '',
      audioUrl: typeof option.audioUrl === 'string' ? option.audioUrl : '',
    };
    if (parsed.id && parsed.label) options.push(parsed);
  }
  if (options.length === 0) throw new Error('battle round has no valid options');
  return options;
}

function publicQuestion(round: BattleWithState['rounds'][number]): BattleQuestion {
  return {
    roundNo: round.roundNo,
    prompt: round.prompt,
    options: parseOptions(round.options),
  };
}

async function findParticipantForRead(battleId: string, childProfileId: string) {
  const participant = await prisma.battleParticipant.findFirst({
    where: { battleId, childProfileId },
    select: { id: true },
  });
  if (!participant) throw forbidden('你不属于此对局');
}

async function winnerForScores(transaction: BattleTransaction, battleId: string): Promise<string | null> {
  const participants = await transaction.battleParticipant.findMany({
    where: { battleId },
    orderBy: { slot: 'asc' },
    select: { id: true, score: true },
  });
  if (participants.length < 2 || participants[0].score === participants[1].score) return null;
  return participants[0].score > participants[1].score ? participants[0].id : participants[1].id;
}

/** 将当前回合关闭；调用者必须已经持有串行事务。 */
async function closeCurrentRound(
  transaction: BattleTransaction,
  battle: Pick<BattleMatch, 'id' | 'currentRound' | 'totalRounds' | 'roundDurationSec'>,
  round: Pick<BattleRound, 'id' | 'completedAt'>,
  now: Date,
): Promise<void> {
  if (!round.completedAt) {
    await transaction.battleRound.update({ where: { id: round.id }, data: { completedAt: now } });
  }

  if (battle.currentRound >= battle.totalRounds) {
    await transaction.battleMatch.update({
      where: { id: battle.id },
      data: {
        status: PrismaBattleStatus.completed,
        endedAt: now,
        currentRoundDeadlineAt: null,
        winnerParticipantId: await winnerForScores(transaction, battle.id),
      },
    });
    return;
  }

  const nextRoundNo = battle.currentRound + 1;
  const nextDeadline = new Date(now.getTime() + battle.roundDurationSec * 1000);
  await transaction.battleRound.update({
    where: { battleId_roundNo: { battleId: battle.id, roundNo: nextRoundNo } },
    data: { startedAt: now, deadlineAt: nextDeadline },
  });
  await transaction.battleMatch.update({
    where: { id: battle.id },
    data: {
      currentRound: nextRoundNo,
      currentRoundStartedAt: now,
      currentRoundDeadlineAt: nextDeadline,
    },
  });
}

async function resolveExpiredBattleInTransaction(
  transaction: BattleTransaction,
  battle: Pick<BattleMatch, 'id' | 'status' | 'currentRound' | 'totalRounds' | 'roundDurationSec' | 'currentRoundDeadlineAt'>,
  now: Date,
): Promise<boolean> {
  if (battle.status !== PrismaBattleStatus.active || !battle.currentRoundDeadlineAt || now < battle.currentRoundDeadlineAt) return false;
  const round = await transaction.battleRound.findUnique({
    where: { battleId_roundNo: { battleId: battle.id, roundNo: battle.currentRound } },
    select: { id: true, completedAt: true },
  });
  if (!round) throw new Error('active battle has no current round');
  await closeCurrentRound(transaction, battle, round, now);
  return true;
}

async function resolveExpiredBattle(battleId: string): Promise<void> {
  await runBattleTransaction(async (transaction) => {
    const battle = await transaction.battleMatch.findUnique({ where: { id: battleId } });
    if (!battle) return;
    await resolveExpiredBattleInTransaction(transaction, battle, new Date());
  });
}

function roundResult(
  round: BattleWithState['rounds'][number],
  participants: BattleWithState['participants'],
): BattleRoundResult {
  return {
    roundNo: round.roundNo,
    correctOptionId: round.correctOptionId,
    answers: participants.map((participant) => {
      const answer = round.answers.find((candidate) => candidate.participantId === participant.id);
      return {
        participantId: participant.id,
        optionId: answer?.optionId ?? null,
        isCorrect: answer?.isCorrect ?? false,
        points: answer?.points ?? 0,
      };
    }),
  };
}

function toBattleView(battle: BattleWithState): BattleView {
  const currentRound = battle.rounds.find((round) => round.roundNo === battle.currentRound) ?? null;
  const currentAnswers = currentRound?.answers ?? [];
  const players = battle.participants.map((participant) => ({
    participantId: participant.id,
    childProfileId: participant.childProfile.id,
    slot: participant.slot,
    nickname: participant.childProfile.nickname,
    avatar: participant.childProfile.avatar,
    ready: Boolean(participant.readyAt) && !participant.leftAt,
    hasSubmitted: currentAnswers.some((answer) => answer.participantId === participant.id),
    score: participant.score,
    left: Boolean(participant.leftAt),
  }));

  const completedRounds = battle.rounds.filter((round) => Boolean(round.completedAt));
  const latestCompletedRound = completedRounds[completedRounds.length - 1] ?? null;
  const currentQuestion = battle.status === PrismaBattleStatus.active
    && currentRound
    && !currentRound.completedAt
    ? publicQuestion(currentRound)
    : null;

  let result: BattleResult | null = null;
  if (battle.status === PrismaBattleStatus.completed) {
    const winner = battle.participants.find((participant) => participant.id === battle.winnerParticipantId) ?? null;
    result = {
      winnerParticipantId: battle.winnerParticipantId,
      winnerChildProfileId: winner?.childProfile.id ?? null,
      scores: battle.participants.map((participant) => ({
        participantId: participant.id,
        childProfileId: participant.childProfile.id,
        nickname: participant.childProfile.nickname,
        avatar: participant.childProfile.avatar,
        score: participant.score,
      })),
      rounds: completedRounds.map((round) => roundResult(round, battle.participants)),
    };
  }

  return {
    id: battle.id,
    roomCode: battle.roomCode ?? battle.id.slice(0, 4),
    levelId: battle.levelId,
    status: battle.status,
    totalRounds: battle.totalRounds,
    currentRound: battle.currentRound,
    roundDurationSec: battle.roundDurationSec,
    currentRoundStartedAt: battle.currentRoundStartedAt?.toISOString() ?? null,
    currentRoundDeadlineAt: battle.currentRoundDeadlineAt?.toISOString() ?? null,
    startedAt: battle.startedAt?.toISOString() ?? null,
    endedAt: battle.endedAt?.toISOString() ?? null,
    players,
    currentQuestion,
    lastRoundResult: latestCompletedRound ? roundResult(latestCompletedRound, battle.participants) : null,
    result,
  };
}

export async function createBattle(childProfileId: string, levelId: string): Promise<BattleView> {
  await assertChildProfile(childProfileId);
  await loadLevel(levelId);
  const battle = await runBattleTransaction(async (transaction) => {
    const created = await transaction.battleMatch.create({
      data: {
        levelId,
        roomCode: String(randomInt(1000, 10000)),
        totalRounds: BATTLE_TOTAL_ROUNDS,
        roundDurationSec: roundDurationSec(),
      },
    });
    await transaction.battleParticipant.create({
      data: { battleId: created.id, childProfileId, slot: 0 },
    });
    return created;
  }, true);
  return getBattleState(battle.id, childProfileId);
}

export async function joinBattle(childProfileId: string, battleId: string): Promise<BattleView> {
  if (/^\d{4}$/.test(battleId)) {
    const room = await prisma.battleMatch.findUnique({ where: { roomCode: battleId }, select: { id: true } });
    if (!room) throw notFound('房间不存在');
    battleId = room.id;
  }
  validateBattleId(battleId);
  await assertChildProfile(childProfileId);
  await runBattleTransaction(async (transaction) => {
    const battle = await transaction.battleMatch.findUnique({
      where: { id: battleId },
      include: { participants: true },
    });
    if (!battle) throw notFound('对局不存在');
    if (battle.status !== PrismaBattleStatus.waiting) battleConflict('对局已经开始或已结束', 'BATTLE_NOT_WAITING');

    const existing = battle.participants.find((participant) => participant.childProfileId === childProfileId);
    if (existing && !existing.leftAt) {
      await transaction.battleParticipant.update({ where: { id: existing.id }, data: { lastSeenAt: new Date() } });
      return;
    }

    const activeParticipants = battle.participants.filter((participant) => !participant.leftAt);
    if (activeParticipants.length >= 2) battleConflict('对局已经有两名玩家', 'BATTLE_FULL');
    if (existing) {
      await transaction.battleParticipant.update({
        where: { id: existing.id },
        data: { leftAt: null, readyAt: null, lastSeenAt: new Date() },
      });
      return;
    }
    await transaction.battleParticipant.create({
      data: {
        battleId,
        childProfileId,
        slot: activeParticipants.some((participant) => participant.slot === 0) ? 1 : 0,
      },
    });
  }, true);
  return getBattleState(battleId, childProfileId);
}

export async function setBattleReady(childProfileId: string, battleId: string, ready: boolean): Promise<BattleView> {
  validateBattleId(battleId);
  await runBattleTransaction(async (transaction) => {
    const participant = await transaction.battleParticipant.findFirst({
      where: { battleId, childProfileId },
      include: { battle: true },
    });
    if (!participant) throw forbidden('你不属于此对局');
    if (participant.leftAt) throw forbidden('你已退出此对局');
    if (participant.battle.status === PrismaBattleStatus.completed || participant.battle.status === PrismaBattleStatus.cancelled) {
      battleConflict('对局已结束，不能修改准备状态', 'BATTLE_ENDED');
    }
    if (participant.battle.status === PrismaBattleStatus.active) return;

    const now = new Date();
    await transaction.battleParticipant.update({
      where: { id: participant.id },
      data: { readyAt: ready ? now : null, lastSeenAt: now },
    });
  });
  return getBattleState(battleId, childProfileId);
}

export async function beginBattle(childProfileId: string, battleId: string): Promise<BattleView> {
  validateBattleId(battleId);
  const specs = await buildRoundSpecs(await loadLevelForBattle(battleId));
  await runBattleTransaction(async transaction => {
    const participant = await transaction.battleParticipant.findFirst({ where: { battleId, childProfileId, leftAt: null }, include: { battle: true } });
    if (!participant) throw forbidden('你不属于此对局');
    if (participant.battle.status === 'active') return;
    if (participant.battle.status !== 'waiting') throw conflict('对局已结束');
    const now = new Date();
    const participants = await transaction.battleParticipant.findMany({
      where: { battleId, leftAt: null },
      orderBy: { slot: 'asc' },
    });
    if (participants.length !== 2 || participants.some((entry) => !entry.readyAt)) throw conflict('双方准备后才能开始');

    // 只有拿到 waiting -> active 这次条件更新的事务可以开局，避免双 ready 并发重复建回合。
    const claimed = await transaction.battleMatch.updateMany({
      where: { id: battleId, status: PrismaBattleStatus.waiting },
      data: {
        status: PrismaBattleStatus.active,
        currentRound: 1,
        currentRoundStartedAt: now,
        currentRoundDeadlineAt: new Date(now.getTime() + participant.battle.roundDurationSec * 1000),
        startedAt: now,
      },
    });
    if (claimed.count !== 1) return;

    const deadline = new Date(now.getTime() + participant.battle.roundDurationSec * 1000);
    await transaction.battleRound.createMany({
        data: specs.map(spec => ({
          battleId,
          roundNo: spec.roundNo,
          itemId: spec.itemId,
          prompt: spec.prompt,
          options: spec.options as unknown as Prisma.InputJsonValue,
          correctOptionId: spec.correctOptionId,
          startedAt: spec.roundNo === 1 ? now : null,
          deadlineAt: spec.roundNo === 1 ? deadline : null,
        })),
      });
  });
  return getBattleState(battleId, childProfileId);
}

async function loadLevelForBattle(battleId: string): Promise<LevelWithItems> {
  const battle = await prisma.battleMatch.findUnique({ where: { id: battleId }, select: { levelId: true } });
  if (!battle) throw notFound('对局不存在');
  return loadLevel(battle.levelId);
}

export async function submitBattleAnswer(
  childProfileId: string,
  battleId: string,
  input: BattleAnswerInput,
): Promise<BattleView> {
  validateBattleId(battleId);
  let expired = false;
  try {
    await runBattleTransaction(async (transaction) => {
      const participant = await transaction.battleParticipant.findFirst({
        where: { battleId, childProfileId, leftAt: null },
        include: { battle: true },
      });
      if (!participant) throw forbidden('你不属于此对局');
      const battle = participant.battle;

      // 校验顺序：身份/权限 -> 对局与回合 -> 当前选项与重复提交。
      if (battle.status !== PrismaBattleStatus.active) battleConflict('对局未在进行中', 'BATTLE_NOT_ACTIVE');
      if (battle.currentRound !== input.roundNo) battleConflict('提交的不是后端当前回合', 'ROUND_NOT_CURRENT');

      const now = new Date();
      if (!battle.currentRoundDeadlineAt || now >= battle.currentRoundDeadlineAt) {
        expired = true;
        await resolveExpiredBattleInTransaction(transaction, battle, now);
        return;
      }

      const round = await transaction.battleRound.findUnique({
        where: { battleId_roundNo: { battleId, roundNo: input.roundNo } },
        select: { id: true, completedAt: true, correctOptionId: true, options: true },
      });
      if (!round || round.completedAt) battleConflict('当前回合已经结束', 'ROUND_CLOSED');
      const options = parseOptions(round.options);
      if (!options.some((option) => option.id === input.optionId)) {
        throw badRequest('选项不属于当前题目');
      }

      const duplicate = await transaction.battleAnswer.findUnique({
        where: { roundId_participantId: { roundId: round.id, participantId: participant.id } },
        select: { id: true },
      });
      if (duplicate) battleConflict('本回合已经提交过答案', 'DUPLICATE_ANSWER');

      const isCorrect = input.optionId === round.correctOptionId;
      const points = isCorrect ? BATTLE_CORRECT_POINTS : 0;
      await transaction.battleAnswer.create({
        data: {
          roundId: round.id,
          participantId: participant.id,
          optionId: input.optionId,
          isCorrect,
          points,
          answeredAt: now,
        },
      });
      await transaction.battleParticipant.update({
        where: { id: participant.id },
        data: { score: { increment: points }, lastSeenAt: now },
      });

      const submitted = await transaction.battleAnswer.count({ where: { roundId: round.id } });
      if (submitted >= 2) {
        await closeCurrentRound(transaction, battle, { id: round.id, completedAt: null }, now);
      }
    });
  } catch (error) {
    if (isKnownPrismaError(error, 'P2002')) {
      battleConflict('本回合已经提交过答案', 'DUPLICATE_ANSWER');
    }
    throw error;
  }
  if (expired) battleConflict('本回合已超时，答案未被记录', 'ROUND_TIME_EXPIRED');
  return getBattleState(battleId, childProfileId);
}

export async function getBattleState(battleId: string, childProfileId: string): Promise<BattleView> {
  validateBattleId(battleId);
  await findParticipantForRead(battleId, childProfileId);
  await resolveExpiredBattle(battleId);
  const battle = await prisma.battleMatch.findUnique({
    where: { id: battleId },
    include: battleStateInclude,
  });
  if (!battle) throw notFound('对局不存在');
  return toBattleView(battle);
}

export async function leaveBattle(childProfileId: string, battleId: string): Promise<BattleView> {
  validateBattleId(battleId);
  await runBattleTransaction(async (transaction) => {
    const participant = await transaction.battleParticipant.findFirst({
      where: { battleId, childProfileId },
      include: { battle: true },
    });
    if (!participant) throw forbidden('你不属于此对局');
    if (participant.leftAt) return;
    const now = new Date();
    await transaction.battleParticipant.update({ where: { id: participant.id }, data: { leftAt: now, readyAt: null, lastSeenAt: now } });

    if (participant.battle.status === PrismaBattleStatus.waiting) {
      const remaining = await transaction.battleParticipant.count({ where: { battleId, leftAt: null } });
      if (remaining === 0) {
        await transaction.battleMatch.update({ where: { id: battleId }, data: { status: PrismaBattleStatus.cancelled, endedAt: now } });
      }
      return;
    }
    if (participant.battle.status !== PrismaBattleStatus.active) return;

    const opponent = await transaction.battleParticipant.findFirst({
      where: { battleId, leftAt: null },
      select: { id: true },
    });
    await transaction.battleRound.updateMany({ where: { battleId, roundNo: participant.battle.currentRound, completedAt: null }, data: { completedAt: now } });
    await transaction.battleMatch.update({
      where: { id: battleId },
      data: {
        status: PrismaBattleStatus.completed,
        endedAt: now,
        currentRoundDeadlineAt: null,
        winnerParticipantId: opponent?.id ?? null,
      },
    });
  });
  return getBattleState(battleId, childProfileId);
}

export async function rematchBattle(childProfileId: string, battleId: string): Promise<BattleView> {
  validateBattleId(battleId);
  await runBattleTransaction(async tx => {
    const player = await tx.battleParticipant.findFirst({ where: { battleId, childProfileId, leftAt: null }, include: { battle: true } });
    if (!player) throw forbidden();
    if (player.battle.status === 'waiting') return;
    if (player.battle.status !== 'completed') throw conflict('请先完成本局');
    await tx.battleRound.deleteMany({ where: { battleId } });
    await tx.battleParticipant.updateMany({ where: { battleId }, data: { readyAt: null, score: 0 } });
    await tx.battleMatch.update({ where: { id: battleId }, data: { status: 'waiting', currentRound: 0, startedAt: null, endedAt: null, currentRoundStartedAt: null, currentRoundDeadlineAt: null, winnerParticipantId: null } });
  });
  return getBattleState(battleId, childProfileId);
}
