import test from 'node:test';
import assert from 'node:assert/strict';
import { buildReport, hallHistory, hasFullHistory, paidPerItem, previousReport } from '../src/lib/admin/reports.ts';
import { buildAvailability } from '../src/lib/admin/availability.ts';
import { buildXlsx } from '../src/lib/admin/xlsx.ts';

const dish = (id: string, category: string, retailPrice: number, costPrice: number, extra = {}) =>
  ({ id, category, retailPrice, costPrice, name: { ka: `ka-${id}`, ru: `ru-${id}`, en: `en-${id}` }, targetChannels: ['pos'], ...extra }) as any;
const dishes = [dish('beef', 'meat', 20, 8), dish('coffee', 'drinks', 6, 1), dish('nocost', 'salad', 10, 0)];
const points = [{ id: 'p1', status: 'active', name: { ka: 'One' } }, { id: 'p2', status: 'active', name: { ka: 'Two' } }] as any;
const item = (productId: string, quantity: number, pricePerUnit: number) => ({ productId, productName: `ka-${productId}`, quantity, pricePerUnit, totalPrice: quantity * pricePerUnit });
const sale = (o: any) => ({ id: Math.random().toString(), pointId: 'p1', discountType: 'none', discountAmount: 0, paymentMethod: 'card', status: 'completed', createdAt: '2026-12-20T10:00:00Z', ...o }) as any;
const range = { from: '2026-12-20', to: '2026-12-21' };
const sales = [
  sale({ items: [item('beef', 1, 20), item('coffee', 1, 6)], originalAmount: 26, totalAmount: 23, discountType: 'partner' }),
  sale({ items: [item('beef', 2, 20)], originalAmount: 40, totalAmount: 20, discountType: 'percent50', pointId: 'p2', paymentMethod: 'cash' }),
  sale({ items: [item('nocost', 1, 10)], originalAmount: 10, totalAmount: 10, createdAt: '2026-12-20T21:00:00Z' }), // 01:00 on the 21st
  sale({ items: [item('beef', 1, 20)], originalAmount: 20, totalAmount: 20, status: 'refunded' }),
  sale({ items: [item('beef', 5, 20)], originalAmount: 100, totalAmount: 100, createdAt: '2026-12-22T10:00:00Z' }), // outside
];
const writeOffs = [{ id: 'w', pointId: 'p1', productId: 'beef', productName: 'ka-beef', quantity: 2, reason: 'expired', reasonText: '', createdAt: '2026-12-20T18:00:00Z', costPrice: 9 }] as any;
const run = (o = {}) => buildReport({ sales, writeOffs, dishes, points, range, ...o });

test('partner discount comes off the drinks only, other discounts off everything', () => {
  const drink = (it: any) => it.productId === 'coffee';
  assert.deepEqual(paidPerItem(sales[0], drink), [20, 3]);
  assert.deepEqual(paidPerItem(sale({ items: [item('beef', 1, 20), item('coffee', 1, 10)], totalAmount: 15, discountType: 'percent50' }), drink), [10, 5]);
  assert.deepEqual(paidPerItem(sale({ items: [item('beef', 1, 20)], totalAmount: 0, discountType: 'free' }), drink), [0]);
});

test('totals', () => {
  const r = run();
  assert.equal(r.revenue, 53);
  assert.equal(r.gross, 76);
  assert.equal(r.discount, 23);
  assert.equal(r.receipts, 3);
  assert.equal(r.dishUnits, 4);
  assert.equal(r.drinkUnits, 1);
  assert.deepEqual(r.refunds, { count: 1, amount: 20 });
  assert.equal(r.cost, 25);
  assert.equal(r.revenueWithoutCost, 10);
  assert.equal(r.margin, 18); // 43 with a known cost - 25
  assert.equal(r.marginPct, 42);
  assert.equal(r.writeOffUnits, 2);
  assert.equal(r.writeOffCost, 18);
});

test('days, halls, dishes, payments and discounts all add up to the same revenue', () => {
  const r = run();
  const add = (rows: { revenue: number }[]) => Math.round(rows.reduce((a, x) => a + x.revenue, 0) * 100) / 100;
  for (const rows of [r.days, r.points, r.dishes, r.payments, r.discounts, r.hours]) assert.equal(add(rows), r.revenue);
  assert.deepEqual(r.days.map(d => [d.day, d.revenue]), [['2026-12-20', 43], ['2026-12-21', 10]]);
});

test('one hall', () => {
  const r = run({ pointId: 'p2' });
  assert.equal(r.revenue, 20);
  assert.equal(r.writeOffUnits, 0);
  assert.deepEqual(r.points.map(p => p.key), ['p2']);
});

test('an empty period has zeros, not NaN', () => {
  const r = buildReport({ sales: [], writeOffs: [], dishes, points, range });
  assert.equal(r.averageReceipt, 0);
  assert.equal(r.marginPct, null);
  assert.equal(r.points.length, 2);
  assert.ok(!JSON.stringify(r).includes('NaN'));
});

test('forecast history has kitchen dishes only, by Batumi day', () => {
  assert.deepEqual(hallHistory(sales, dishes, 'p1'), { '2026-12-20': { beef: 1 }, '2026-12-21': { nocost: 1 }, '2026-12-22': { beef: 5 } });
});

test('availability', () => {
  const list = [...dishes, dish('stop', 'fish', 10, 5, { stopped: true }), dish('site', 'fish', 10, 5, { targetChannels: ['site'] })];
  const rows = buildAvailability({ dishes: list, points, stocks: { p1: { beef: 1, coffee: 5000 }, p2: { beef: 9 } }, need: { p1: { beef: 3 }, p2: { beef: 2 } } });
  const by = Object.fromEntries(rows.map(r => [r.dish.id, r]));
  assert.deepEqual(rows.map(r => r.dish.id).sort(), ['beef', 'nocost', 'stop']); // no drinks, no site-only dishes
  assert.deepEqual(by.beef.cells.map(c => c.state), ['low', 'ok']);
  assert.equal(by.beef.state, 'low');
  assert.equal(by.nocost.state, 'idle'); // not there, but nobody is expected to ask
  assert.deepEqual(by.nocost.missing, []);
  const empty = buildAvailability({ dishes: list, points, stocks: {}, need: { p2: { beef: 2 } } }).find(r => r.dish.id === 'beef')!;
  assert.deepEqual([empty.state, empty.missing], ['out', ['p2']]);
  assert.equal(by.stop.state, 'stopped');
});

test('xlsx is a zip with every sheet, escaped text and real numbers', () => {
  const b = Buffer.from(buildXlsx([{ name: 'A/B', header: ['Имя', 'N'], rows: [['<&"', 1.5], [null, NaN]] }, { name: 'A B', header: ['x'], rows: [] }]));
  const s = b.toString('utf8');
  assert.equal(b.readUInt32LE(0), 0x04034b50);
  assert.equal(b.readUInt16LE(b.length - 12), 7);
  assert.ok(s.includes('&lt;&amp;&quot;') && s.includes('<v>1.5</v>') && !s.includes('NaN'));
  assert.ok(s.includes('name="A B"') && s.includes('name="A B 2"'));
});

test('a running period is compared with the same part of the earlier one', () => {
  const at = (createdAt: string) => sale({ items: [item('beef', 1, 20)], originalAmount: 20, totalAmount: 20, createdAt });
  const input = { sales: [at('2026-12-20T06:00:00Z'), at('2026-12-20T15:00:00Z'), at('2026-12-21T06:00:00Z')], writeOffs: [], dishes, points, range: { from: '2026-12-21', to: '2026-12-21' } };
  assert.equal(previousReport(input, new Date('2026-12-21T10:00:00Z')).revenue, 20); // the evening sale of the day before is not counted yet
  assert.equal(previousReport(input, new Date('2026-12-23T10:00:00Z')).revenue, 40);
});

test('no comparison with a time before the first sale', () => {
  assert.equal(hasFullHistory(sales, { from: '2026-11-01', to: '2026-11-28' }), false);
  assert.equal(hasFullHistory(sales, { from: '2026-12-20', to: '2026-12-21' }), true);
  assert.equal(hasFullHistory([], range), false);
});

test('write-offs are grouped by reason, an unknown reason counts as other', () => {
  const off = (id: string, reason: string, quantity: number) => ({ ...writeOffs[0], id, reason, quantity }) as any;
  const r = run({ writeOffs: [off('a', 'expired', 2), off('b', 'expired', 1), off('c', 'sample', 1), off('d', 'something', 1), off('e', '', 1)] });
  assert.deepEqual(r.writeOffs.map(x => [x.key, x.units, x.cost]), [['expired', 3, 27], ['other', 2, 18], ['sample', 1, 9]]);
});

test('a new dish that no hall has received yet is not called finished', () => {
  const need = { p1: { beef: 2 }, p2: { beef: 2 } };
  const state = (stocks: any, fresh?: Set<string>) => buildAvailability({ dishes, points, stocks, need, fresh }).find(r => r.dish.id === 'beef')!;
  assert.equal(state({}).state, 'out');
  assert.equal(state({}, new Set(['beef'])).state, 'new');
  assert.deepEqual(state({}, new Set(['beef'])).missing, []);
  assert.equal(state({ p1: { beef: 5 } }, new Set(['beef'])).state, 'out'); // it is in one hall, so the other one ran out
});
