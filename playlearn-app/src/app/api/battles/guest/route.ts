import { createGuestPlayer } from '@/server/battle/guest';
import { jsonData, serviceUnavailable, withRoute } from '@/server/http';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const POST = withRoute(async request => {
  if (!process.env.DATABASE_URL) throw serviceUnavailable('游客对战无需登录，但对战数据库尚未连接，请先配置数据库。');
  return jsonData(request, await createGuestPlayer(), 201);
});
