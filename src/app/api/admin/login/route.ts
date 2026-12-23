import { NextRequest, NextResponse } from 'next/server';
import { ADMIN_COOKIE, isAdminPassword, loginState, sessionSecret } from '@/lib/admin/auth';
import { LoginLimiter, SESSION_DAYS, createSession } from '@/lib/admin/session';

const limiter = new LoginLimiter();

export async function POST(req: NextRequest) {
  if (loginState() !== 'ready') return NextResponse.json({ error: 'not_configured' }, { status: 503 });

  const address = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'unknown';
  const wait = limiter.waitSeconds(address);
  if (wait > 0) return NextResponse.json({ error: 'locked', wait }, { status: 429 });

  const body = await req.json().catch(() => null);
  if (!isAdminPassword(body?.password)) {
    limiter.fail(address);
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
