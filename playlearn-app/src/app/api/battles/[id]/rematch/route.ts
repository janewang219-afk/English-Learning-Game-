import { requireBattlePlayer } from '@/server/battle/guest';
import { rematchBattle } from '@/server/battle/service';
import { badRequest, jsonData, withRoute } from '@/server/http';
export const runtime = 'nodejs';
export const POST = withRoute(async (request, { params }) => {
 const auth = requireBattlePlayer(request);
 if (!params?.id) throw badRequest();
 return jsonData(request, await rematchBattle(auth.sub, params.id));
});
