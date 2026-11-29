import { requireBattlePlayer as requireChild } from '@/server/battle/guest';
import { battleAnswerSchema } from '@/server/schemas';
import { submitBattleAnswer } from '@/server/battle/service';
import { badRequest, jsonData, parseJson, withRoute } from '@/server/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * 答题请求故意没有 playerId / isCorrect / score / result 字段；
 * 玩家身份由 Authorization token 和 [id] 对局路径共同确定。
 */
export const POST = withRoute(async (request, { params }) => {
  const auth = requireChild(request);
  if (!params?.id) throw badRequest('缺少对局 ID');
  const body = await parseJson(request, battleAnswerSchema);
  const battle = await submitBattleAnswer(auth.sub, params.id, body);
  return jsonData(request, battle);
});
