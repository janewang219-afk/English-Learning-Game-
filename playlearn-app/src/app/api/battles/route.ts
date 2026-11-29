import { requireBattlePlayer as requireChild } from '@/server/battle/guest';
import { battleCreateSchema } from '@/server/schemas';
import { createBattle } from '@/server/battle/service';
import { jsonData, parseJson, withRoute } from '@/server/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** 创建一个等待第二名玩家加入的对局。创建者自动占用 1 号位，但不会自动 ready。 */
export const POST = withRoute(async (request) => {
  const auth = requireChild(request);
  const body = await parseJson(request, battleCreateSchema);
  const battle = await createBattle(auth.sub, body.levelId);
  return jsonData(request, battle, 201);
});
