// Sets the password of /admin:   node scripts/set-admin-password.mjs "new password"
// Writes only a fingerprint into src/lib/admin/password.ts; publish the site afterwards. Needs SUPABASE_SERVICE_ROLE_KEY in .env.local.
import { readFileSync, writeFileSync } from 'node:fs';
import { keyMark, passwordFingerprint } from '../src/lib/admin/session.ts';

const root = new URL('../', import.meta.url);
const password = (process.argv[2] || '').trim();
const key = (/^SUPABASE_SERVICE_ROLE_KEY=(.*)$/m.exec(readFileSync(new URL('.env.local', root), 'utf8'))?.[1] || '').trim().replace(/^(["'])(.*)\1$/, '$2');
if (password.length < 8) {
  console.error('The password must have at least 8 characters.');
  process.exit(1);
}
if (!key) {
  console.error('SUPABASE_SERVICE_ROLE_KEY is missing in .env.local.');
  process.exit(1);
}
writeFileSync(
  new URL('src/lib/admin/password.ts', root),
  `/** Written by scripts/set-admin-password.mjs. Not the password: a fingerprint that is useless without the server key. */
export const ADMIN_PASSWORD_FINGERPRINT = '${passwordFingerprint(password, key)}';
export const ADMIN_KEY_MARK = '${keyMark(key)}';
`
);
console.log('Done. Publish the site for the new password to work.');
