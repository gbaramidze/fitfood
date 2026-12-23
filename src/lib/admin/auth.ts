import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { ADMIN_KEY_MARK, ADMIN_PASSWORD_FINGERPRINT } from '@/lib/admin/password';
import { keyMark, passwordMatches, verifySession } from '@/lib/admin/session';

/** Server only. The password is set by scripts/set-admin-password.mjs; the panel stays closed when the server key does not fit it. */
export const ADMIN_COOKIE = 'ff_admin';

const serverKey = () => (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();

/** 'no_key': SUPABASE_SERVICE_ROLE_KEY is missing. 'other_key': it is not the one the password was set with. */
export type LoginState = 'ready' | 'no_key' | 'other_key';
export function loginState(): LoginState {
  const key = serverKey();
  return !key ? 'no_key' : keyMark(key) === ADMIN_KEY_MARK ? 'ready' : 'other_key';
}

export const isAdminPassword = (input: unknown) => passwordMatches(input, ADMIN_PASSWORD_FINGERPRINT, serverKey());

/** Changing the password changes the secret too, so every open session ends. */
export const sessionSecret = () => (loginState() === 'ready' ? `${ADMIN_PASSWORD_FINGERPRINT}|${serverKey()}` : '');

export async function isAdmin(): Promise<boolean> {
  return verifySession((await cookies()).get(ADMIN_COOKIE)?.value, sessionSecret());
}

/** For API routes: a 401 response, or null when the caller is signed in. */
export async function denyUnlessAdmin(): Promise<NextResponse | null> {
  return (await isAdmin()) ? null : NextResponse.json({ error: 'unauthorized' }, { status: 401 });
}
