-- CreateEnum
CREATE TYPE "BattleStatus" AS ENUM ('waiting', 'active', 'completed', 'cancelled');

-- CreateTable
CREATE TABLE "battle_matches" (
    "id" UUID NOT NULL,
    "levelId" TEXT NOT NULL,
    "status" "BattleStatus" NOT NULL DEFAULT 'waiting',
    "totalRounds" INTEGER NOT NULL DEFAULT 10,
    "currentRound" INTEGER NOT NULL DEFAULT 0,
    "roundDurationSec" INTEGER NOT NULL DEFAULT 20,
    "currentRoundStartedAt" TIMESTAMP(3),
    "currentRoundDeadlineAt" TIMESTAMP(3),
    "startedAt" TIMESTAMP(3),
    "endedAt" TIMESTAMP(3),
    "winnerParticipantId" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "battle_matches_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "battle_participants" (
    "id" UUID NOT NULL,
    "battleId" UUID NOT NULL,
    "childProfileId" UUID NOT NULL,
    "slot" INTEGER NOT NULL,
    "readyAt" TIMESTAMP(3),
    "joinedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "leftAt" TIMESTAMP(3),
    "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "score" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "battle_participants_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "battle_rounds" (
    "id" UUID NOT NULL,
    "battleId" UUID NOT NULL,
    "roundNo" INTEGER NOT NULL,
    "itemId" TEXT NOT NULL,
    "prompt" TEXT NOT NULL,
    "options" JSONB NOT NULL,
    "correctOptionId" TEXT NOT NULL,
    "startedAt" TIMESTAMP(3),
    "deadlineAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    CONSTRAINT "battle_rounds_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "battle_answers" (
    "id" UUID NOT NULL,
    "roundId" UUID NOT NULL,
    "participantId" UUID NOT NULL,
    "optionId" TEXT NOT NULL,
    "isCorrect" BOOLEAN NOT NULL,
    "points" INTEGER NOT NULL DEFAULT 0,
    "answeredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "battle_answers_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "battle_participants_battleId_childProfileId_key" ON "battle_participants"("battleId", "childProfileId");
CREATE UNIQUE INDEX "battle_participants_battleId_slot_key" ON "battle_participants"("battleId", "slot");
CREATE INDEX "battle_participants_childProfileId_joinedAt_idx" ON "battle_participants"("childProfileId", "joinedAt");
CREATE UNIQUE INDEX "battle_rounds_battleId_roundNo_key" ON "battle_rounds"("battleId", "roundNo");
CREATE INDEX "battle_rounds_battleId_completedAt_idx" ON "battle_rounds"("battleId", "completedAt");
CREATE UNIQUE INDEX "battle_answers_roundId_participantId_key" ON "battle_answers"("roundId", "participantId");
CREATE INDEX "battle_answers_roundId_answeredAt_idx" ON "battle_answers"("roundId", "answeredAt");
CREATE INDEX "battle_matches_status_createdAt_idx" ON "battle_matches"("status", "createdAt");
CREATE INDEX "battle_matches_levelId_status_idx" ON "battle_matches"("levelId", "status");

ALTER TABLE "battle_matches" ADD CONSTRAINT "battle_matches_levelId_fkey" FOREIGN KEY ("levelId") REFERENCES "levels"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "battle_participants" ADD CONSTRAINT "battle_participants_battleId_fkey" FOREIGN KEY ("battleId") REFERENCES "battle_matches"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "battle_participants" ADD CONSTRAINT "battle_participants_childProfileId_fkey" FOREIGN KEY ("childProfileId") REFERENCES "child_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "battle_rounds" ADD CONSTRAINT "battle_rounds_battleId_fkey" FOREIGN KEY ("battleId") REFERENCES "battle_matches"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "battle_answers" ADD CONSTRAINT "battle_answers_roundId_fkey" FOREIGN KEY ("roundId") REFERENCES "battle_rounds"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "battle_answers" ADD CONSTRAINT "battle_answers_participantId_fkey" FOREIGN KEY ("participantId") REFERENCES "battle_participants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
