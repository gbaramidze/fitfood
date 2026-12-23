import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dishFromJson, ingredientLines } from '../src/lib/admin/dishJson.ts';
import { financeRow, mapExpense, mapSalary, salaryTotal } from '../src/lib/admin/finance.ts';

test('dish JSON: only the fields that are present are filled', () => {
  const d = dishFromJson('```json\n[{"name":{"ru":"Лосось","ka":"ორაგული"},"macros":{"calories":410,"weight":300},"price":19,"ingredients":["Лосось — 150 г","Рис — 60 г"],"targetChannels":["pos","x"]}]\n```');
  assert.deepEqual(d, { nameKa: 'ორაგული', nameRu: 'Лосось', ingKa: 'Лосось — 150 г\nРис — 60 г', ingRu: 'Лосось — 150 г\nРис — 60 г', calories: '410', weight: '300', price: '19', channels: ['pos'] });
  assert.equal(dishFromJson('{"costPrice":0}').cost, '0');
  assert.throws(() => dishFromJson('{oops'));
  assert.throws(() => dishFromJson('5'));
});

test('ingredients: one per line, bullets removed', () => {
  assert.deepEqual(ingredientLines('* Рис — 60 г\n- Соль\n\n• Перец'), ['Рис — 60 г', 'Соль', 'Перец']);
});

test('expenses are checked before they reach the database and come back the same', () => {
  const good = { id: 'e1', title: ' Аренда ', category: 'rent', amount: '1200.456', date: '2026-12-01', pointId: 'hq', paymentMethod: 'bank' };
  const row = financeRow('expense', good)!;
  assert.equal(row.title, 'Аренда');
  assert.equal(row.amount, 1200.46);
  assert.equal(mapExpense(row).amount, 1200.46);
  assert.equal(mapExpense(row).paymentMethod, 'bank');
  for (const bad of [{ ...good, id: '' }, { ...good, title: ' ' }, { ...good, amount: 0 }, { ...good, amount: 'x' }, { ...good, date: '1 декабря' }, null]) assert.equal(financeRow('expense', bad), null);
});

test('salary: the total is always worked out again', () => {
  const s = { id: 's1', employeeName: 'A', role: 'cook', monthlySalary: 1800, bonus: 150.5, deductions: 50, totalToPay: 999999, paymentStatus: 'pending' };
  assert.equal(salaryTotal(s), 1900.5);
  const row = financeRow('salary', s)!;
  assert.equal(row.total_to_pay, 1900.5);
  assert.equal(mapSalary(row).totalToPay, 1900.5);
  assert.equal(financeRow('salary', { ...s, employeeName: '' }), null);
});
