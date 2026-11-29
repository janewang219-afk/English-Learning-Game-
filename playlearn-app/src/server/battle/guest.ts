import { randomUUID } from 'node:crypto';
import { prisma } from '@/lib/db';
import { signAccessToken, verifyAccessToken, extractBearerToken } from '@/lib/auth';
import { unauthorized } from '@/server/http';

// Guest credentials are accepted only by battle routes.
export function requireBattlePlayer(request: Request) {
  try {
    const token = extractBearerToken(request.headers.get('authorization'));
    if (!token) throw new Error();
    const payload = verifyAccessToken(token);
    if (payload.type !== 'access' || payload.role !== 'child' || !payload.sub) throw new Error();
    return { sub: payload.sub };
  } catch {
    throw unauthorized('游客身份已过期，请刷新页面后重试');
  }
}

export async function createGuestPlayer() {
  const id = randomUUID();
  const parent = await prisma.parentAccount.create({
    data: {
      email: `battle-guest-${id}@guest.invalid`,
      passwordHash: 'guest-login-disabled',
      displayName: '对战游客',
      childProfiles: { create: { nickname: `小玩家${id.slice(0, 4)}`, age: 8, avatar: '⭐' } },
    },
    include: { childProfiles: true },
  });
  return { token: signAccessToken({ sub: parent.childProfiles[0].id, role: 'child', battleGuest: true }) };
}
