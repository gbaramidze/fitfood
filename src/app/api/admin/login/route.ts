import { NextRequest, NextResponse } from 'next/server';
import { ADMIN_COOKIE, isAdminPassword, loginState, sessionSecret } from '@/lib/admin/auth';
import { LoginLimiter, SESSION_DAYS, callerAddress, createSession } from '@/lib/admin/session';

const limiter = new LoginLimiter();
/** For guessing from many addresses at once. People who are signed in are not affected. */
const everyone = new LoginLimiter(100);

export async function POST(req: NextRequest) {
  if (loginState() !== 'ready') return NextResponse.json({ error: 'not_configured' }, { status: 503 });

  const address = callerAddress(req.headers.get('x-forwarded-for'));
  const wait = Math.max(limiter.waitSeconds(address), everyone.waitSeconds('all'));
  if (wait > 0) return NextResponse.json({ error: 'locked', wait }, { status: 429 });

  const body = await req.json().catch(() => null);
  if (!isAdminPassword(body?.password)) {
    limiter.fail(address);
    everyone.fail('all');
    return NextResponse.json({ error: 'wrong' }, { status: 401 });
  }

  limiter.succeed(address);
  const res = NextResponse.json({ ok: true });
  res.cookies.set(ADMIN_COOKIE, createSession(sessionSecret()), {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/',
    maxAge: SESSION_DAYS * 86_400,
  });
  return res;
}
