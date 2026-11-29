import { requireBattlePlayer as requireChild } from '@/server/battle/guest';
import { getBattleState } from '@/server/battle/service';
import { badRequest, jsonData, withRoute } from '@/server/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** 重连恢复以后端最新状态；已退出玩家仍可读取最终结果，但不能再答题。 */
export const GET = withRoute(async (request, { params }) => {
  const auth = requireChild(request);
  if (!params?.id) throw badRequest('缺少对局 ID');
  const battle = await getBattleState(params.id, auth.sub);
  return jsonData(request, battle);
});
