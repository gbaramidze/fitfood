import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

/** Signed admin session: "<expiry>.<signature>". Nothing is stored on the server; changing the password ends every session. */
export const SESSION_DAYS = 14;
const SESSION_MS = SESSION_DAYS * 86_400_000;

const sign = (body: string, secret: string) => createHmac('sha256', secret).update(`fitfood-admin:${body}`).digest('base64url');
const digest = (v: string) => createHash('sha256').update(v).digest();

export function createSession(secret: string, now = Date.now()): string {
  const expires = String(now + SESSION_MS);
  return `${expires}.${sign(expires, secret)}`;
}

export function verifySession(token: string | undefined, secret: string, now = Date.now()): boolean {
  if (!token || !secret) return false;
  const [expires, signature, extra] = token.split('.');
  if (!expires || !signature || extra !== undefined || !/^\d+$/.test(expires)) return false;
  if (!timingSafeEqual(digest(signature), digest(sign(expires, secret)))) return false;
  const left = Number(expires) - now;
  return left > 0 && left <= SESSION_MS;
}

/**
 * What the code keeps instead of the password. The repository can be read by anyone, so the password is mixed with the
 * server key: without that key the fingerprint cannot be used to guess the password.
 */
export const passwordFingerprint = (password: string, serverKey: string) => createHmac('sha256', serverKey).update(`fitfood-admin-password:${password.trim()}`).digest('base64url');

/** Same time for a right and a wrong guess. Nothing matches while the server key is missing. */
export function passwordMatches(input: unknown, fingerprint: string, serverKey: string): boolean {
  if (typeof input !== 'string' || !input.trim() || !fingerprint || !serverKey) return false;
  return timingSafeEqual(digest(passwordFingerprint(input, serverKey)), digest(fingerprint));
}

/** A few characters that tell whether a server has the key the password was set with. */
export const keyMark = (serverKey: string) => createHash('sha256').update(`fitfood-admin-key:${serverKey}`).digest('hex').slice(0, 8);

/** The address our own proxy saw: it adds it at the end, everything before that can be made up by the visitor. */
export const callerAddress = (forwardedFor: string | null) => (forwardedFor || '').split(',').pop()!.trim() || 'unknown';

/** Slows down guessing: after `maxTries` wrong passwords an address waits. Kept in memory, per server instance. */
const LOCK_MS = 15 * 60_000;

export class LoginLimiter {
  private tries = new Map<string, { count: number; until: number }>();
  private maxTries: number;

  constructor(maxTries = 5) {
    this.maxTries = maxTries;
  }

  /** Seconds left to wait, 0 when a try is allowed. */
  waitSeconds(address: string, now = Date.now()): number {
    const t = this.tries.get(address);
    if (!t || t.until <= now) {
      if (t) this.tries.delete(address);
      return 0;
    }
    return t.count >= this.maxTries ? Math.ceil((t.until - now) / 1000) : 0;
  }

  fail(address: string, now = Date.now()): void {
    const t = this.tries.get(address);
    const count = t && t.until > now ? t.count + 1 : 1;
    if (this.tries.size > 5000) this.tries.clear();
    this.tries.set(address, { count, until: now + LOCK_MS });
  }

  succeed(address: string): void {
    this.tries.delete(address);
  }
}
