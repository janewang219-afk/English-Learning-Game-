import { requireBattlePlayer as requireChild } from '@/server/battle/guest';
import { leaveBattle } from '@/server/battle/service';
import { badRequest, jsonData, withRoute } from '@/server/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = withRoute(async (request, { params }) => {
  const auth = requireChild(request);
  if (!params?.id) throw badRequest('缺少对局 ID');
  const battle = await leaveBattle(auth.sub, params.id);
  return jsonData(request, battle);
});
