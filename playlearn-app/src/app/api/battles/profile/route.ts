import { z } from 'zod';
import { requireBattlePlayer } from '@/server/battle/guest';
import { prisma } from '@/lib/db';
import { jsonData, parseJson, withRoute } from '@/server/http';
export const POST = withRoute(async request => {
 const auth = requireBattlePlayer(request);
 const body = await parseJson(request, z.object({ nickname: z.string().trim().min(1).max(24), avatar: z.enum(['⭐', '👦', '🐰', '🐱', '🙂', '🌟']) }).strict());
 await prisma.childProfile.update({ where: { id: auth.sub }, data: body });
 return jsonData(request, { updated: true });
});
