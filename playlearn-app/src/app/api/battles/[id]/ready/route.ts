import { requireBattlePlayer as requireChild } from '@/server/battle/guest';
import { battleReadySchema } from '@/server/schemas';
import { setBattleReady } from '@/server/battle/service';
import { badRequest, jsonData, parseJson, withRoute } from '@/server/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = withRoute(async (request, { params }) => {
  const auth = requireChild(request);
  if (!params?.id) throw badRequest('缺少对局 ID');
  const body = await parseJson(request, battleReadySchema);
  const battle = await setBattleReady(auth.sub, params.id, body.ready ?? true);
  return jsonData(request, battle);
});
