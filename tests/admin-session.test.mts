import test from 'node:test';
import assert from 'node:assert/strict';
import { LoginLimiter, createSession, keyMark, passwordFingerprint, passwordMatches, verifySession } from '../src/lib/admin/session.ts';

const S = 'secret-one';
const NOW = 1_800_000_000_000;
const DAY = 86_400_000;

test('a fresh session is valid for 14 days', () => {
  const t = createSession(S, NOW);
  assert.equal(verifySession(t, S, NOW), true);
  assert.equal(verifySession(t, S, NOW + 14 * DAY - 1), true);
  assert.equal(verifySession(t, S, NOW + 14 * DAY), false);
});

test('changed, foreign and malformed sessions are refused', () => {
  const t = createSession(S, NOW);
  const [exp, sig] = t.split('.');
  assert.equal(verifySession(`${Number(exp) + DAY}.${sig}`, S, NOW), false);
  assert.equal(verifySession(t, 'secret-two', NOW), false);
  for (const bad of [undefined, '', '.', exp, `${exp}.`, `.${sig}`, `${t}.x`, 'abc.def']) assert.equal(verifySession(bad, S, NOW), false);
});

test('without a configured secret nobody is signed in', () => {
  assert.equal(verifySession(createSession('', NOW), '', NOW), false);
});

test('passwords are checked by a fingerprint that needs the server key', () => {
  const print = passwordFingerprint('long enough', S);
  assert.equal(passwordMatches('long enough', print, S), true);
  assert.equal(passwordMatches(' long enough ', print, S), true); // a space caught when pasting
  assert.equal(passwordMatches('Long enough', print, S), false);
  assert.equal(passwordMatches('long enough', print, 'secret-two'), false);
  assert.equal(passwordMatches('long enough', print, ''), false);
  assert.equal(passwordMatches('long enough', '', S), false);
  for (const bad of ['', ' ', undefined, null, { a: 1 }]) assert.equal(passwordMatches(bad, print, S), false);
  assert.notEqual(keyMark(S), keyMark('secret-two'));
});

test('five wrong tries lock one address for 15 minutes, not the others', () => {
  const l = new LoginLimiter();
  for (let i = 0; i < 4; i++) l.fail('a', NOW);
  assert.equal(l.waitSeconds('a', NOW), 0);
  l.fail('a', NOW);
  assert.equal(l.waitSeconds('a', NOW), 900);
  assert.equal(l.waitSeconds('b', NOW), 0);
  assert.equal(l.waitSeconds('a', NOW + 15 * 60_000), 0);
  l.fail('a', NOW);
  l.succeed('a');
  assert.equal(l.waitSeconds('a', NOW), 0);
});
