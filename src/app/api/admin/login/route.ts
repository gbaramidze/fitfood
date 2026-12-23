import { NextRequest, NextResponse } from 'next/server';
import { ADMIN_COOKIE, adminPassword, sessionSecret } from '@/lib/admin/auth';
import { LoginLimiter, SESSION_DAYS, createSession, passwordMatches } from '@/lib/admin/session';

const limiter = new LoginLimiter();

export async function POST(req: NextRequest) {
  const expected = adminPassword();
  if (!expected) return NextResponse.json({ error: 'not_configured' }, { status: 503 });

  const address = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'unknown';
  const wait = limiter.waitSeconds(address);
  if (wait > 0) return NextResponse.json({ error: 'locked', wait }, { status: 429 });

  const body = await req.json().catch(() => null);
  if (!passwordMatches(typeof body?.password === 'string' ? body.password.trim() : '', expected)) {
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
