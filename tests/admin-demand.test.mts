import test from 'node:test';
import assert from 'node:assert/strict';
import { addDays, changePct, periodRange, previousRange, rangeLength, tbDayKey, weekdayOf } from '../src/lib/admin/time.ts';
import { backtest, demandRange, expectedDemand, stockTarget, type History } from '../src/lib/admin/demand.ts';

const T = '2026-12-23'; // Wednesday
const flat = (units: number, days = 42): History => Object.fromEntries(Array.from({ length: days }, (_, i) => [addDays(T, -1 - i), { a: units }]));

test('a sale at 01:30 in Batumi belongs to that Batumi day, whatever the server time zone', () => {
  assert.equal(tbDayKey('2026-12-22T21:30:00Z'), '2026-12-23');
  assert.equal(tbDayKey('2026-12-22T19:59:59Z'), '2026-12-22');
  assert.equal(tbDayKey('not a date'), '');
});

test('periods', () => {
  assert.deepEqual(periodRange('28d', T), { from: '2026-11-25', to: '2026-12-22' });
  assert.deepEqual(periodRange('last_month', '2026-01-10'), { from: '2025-12-01', to: '2025-12-31' });
  assert.deepEqual(previousRange({ from: '2026-11-25', to: '2026-12-22' }), { from: '2026-10-28', to: '2026-11-24' });
  assert.equal(rangeLength(periodRange('month', T)), 23);
  assert.deepEqual(periodRange('custom', T, { from: '2026-12-20', to: '2026-12-10' }), { from: T, to: T });
});

test('nothing to compare with gives null, not infinity', () => {
  assert.equal(changePct(10, 0), null);
  assert.equal(changePct(86, 100), -14);
});

test('steady sales are forecast at their own level', () => {
  assert.ok(Math.abs(expectedDemand(flat(4), T).a - 4) < 1e-9);
});

test('the target day and later days never influence the forecast', () => {
  const h = flat(4);
  const before = expectedDemand(h, T).a;
  assert.equal(expectedDemand({ ...h, [T]: { a: 999 }, [addDays(T, 1)]: { a: 999 } }, T).a, before);
});

test('a busy weekday gets more than a quiet one', () => {
  const h = flat(4);
  Object.keys(h).forEach(k => { if (weekdayOf(k) === 3) h[k] = { a: 12 }; });
  assert.ok(expectedDemand(h, T).a > expectedDemand(h, addDays(T, 1)).a * 1.4);
});

test('a dish that stopped selling fades out', () => {
  const h = flat(4);
  for (let i = 1; i <= 20; i++) h[addDays(T, -i)] = { b: 4 };
  const e = expectedDemand(h, T);
  assert.ok(e.a < 0.4, `still expects ${e.a}`);
  assert.equal(stockTarget(e.a, 18, 9), 0);
});

test('no history, one day of history, days with no sales', () => {
  assert.deepEqual(expectedDemand({}, T), {});
  assert.deepEqual(expectedDemand({ [addDays(T, -1)]: {} }, T), {});
  const one = expectedDemand({ [addDays(T, -1)]: { a: 2 } }, T).a;
  assert.ok(Number.isFinite(one) && one > 0 && one <= 3);
  assert.equal(backtest([], T), null);
});

test('stock target follows the margin', () => {
  assert.equal(stockTarget(0, 18, 9), 0);
  assert.equal(stockTarget(0.3, 18, 9), 0);
  assert.equal(stockTarget(5, 18, 9), 5);
  assert.ok(stockTarget(5, 18, 4) > stockTarget(5, 18, 9));
  assert.equal(stockTarget(5, 0, 0), 5);
  assert.equal(stockTarget(5, 18, 0), 5);
});

test('range contains the expected value', () => {
  assert.deepEqual(demandRange(0), [0, 0]);
  const [lo, hi] = demandRange(5);
  assert.ok(lo < 5 && hi > 5);
});

test('backtest of steady sales has no error', () => {
  const r = backtest([flat(4, 80)], T, 28)!;
  assert.deepEqual([r.sold, r.forecast, r.biasPct, r.dayErrorPct], [112, 112, 0, 0]);
});
