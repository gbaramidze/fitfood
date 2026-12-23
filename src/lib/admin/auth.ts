import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { verifySession } from '@/lib/admin/session';

/** Server only. The password lives in ADMIN_PASSWORD on the hosting; without it the admin panel stays closed. */
export const ADMIN_COOKIE = 'ff_admin';
const MIN_PASSWORD_LENGTH = 8;

export function adminPassword(): string {
  const p = (process.env.ADMIN_PASSWORD || '').trim();
  return p.length >= MIN_PASSWORD_LENGTH ? p : '';
}

/** The service key makes the signature impossible to guess even for a simple password. */
export const sessionSecret = () => {
  const p = adminPassword();
  return p ? `${p}|${process.env.SUPABASE_SERVICE_ROLE_KEY || ''}` : '';
};

export async function isAdmin(): Promise<boolean> {
  return verifySession((await cookies()).get(ADMIN_COOKIE)?.value, sessionSecret());
}

/** For API routes: a 401 response, or null when the caller is signed in. */
export async function denyUnlessAdmin(): Promise<NextResponse | null> {
  return (await isAdmin()) ? null : NextResponse.json({ error: 'unauthorized' }, { status: 401 });
}
