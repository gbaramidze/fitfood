import assert from 'node:assert/strict';
import { test } from 'node:test';
import { canDeleteOrder, readOrderIds } from '../src/lib/admin/orders.ts';
import { foodPerDay, rationMoney } from '../src/lib/admin/rations.ts';

test('a ration: what is left after our cost', () => {
  assert.deepEqual(rationMoney(100, 80), { price: 100, cost: 80, left: 20, share: 0.2 });
  assert.deepEqual(rationMoney(50, 60), { price: 50, cost: 60, left: -10, share: -0.2 });
  assert.equal(rationMoney(0, 10).share, 0);
});

test('food of a day: average over the days, a dish without a cost price counts as an average one', () => {
  const cost: Record<string, number> = { a: 4, b: 8, none: 0 };
  assert.equal(foodPerDay([['a', 'b'], ['a', 'a']], id => cost[id]), 10);
  assert.equal(foodPerDay([['a', 'b', 'none']], id => cost[id]), 18);
  assert.equal(foodPerDay([['none', 'unknown']], id => cost[id]), null);
  assert.equal(foodPerDay([], id => cost[id]), null);
});

test('a paid order can be deleted only when it is over', () => {
  assert.equal(canDeleteOrder({ status: 'new', payment_status: 'unpaid' }), true);
  assert.equal(canDeleteOrder({ status: 'cancelled', payment_status: 'paid' }), true);
  assert.equal(canDeleteOrder({ status: 'completed', payment_status: 'paid' }), true);
  for (const status of ['new', 'confirmed', 'active']) assert.equal(canDeleteOrder({ status, payment_status: 'paid' }), false);
});

test('order ids are checked before anything is deleted', () => {
  assert.deepEqual(readOrderIds(['FF-123456', 'FF-123456', 'FF-TEST-111111']), ['FF-123456', 'FF-TEST-111111']);
  for (const bad of [undefined, 'FF-123456', [], [1], ['FF-1', ''], ['%'], ['FF-1),id.neq.(x'], Array(201).fill('FF-123456')]) assert.equal(readOrderIds(bad), null);
});
