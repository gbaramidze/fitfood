import type { PartnerPoint, PartnerSale, PartnerSaleItem, PartnerWriteOff } from '@/types/partner';
import type { AdminDish } from '@/types/admin';
import { WRITE_OFF_REASONS } from './labels.ts';
import { addDays, eachDay, inRange, previousRange, rangeLength, tbDayKey, tbHour, weekdayOf, type DayRange } from './time.ts';

/**
 * Every figure of the overview and the reports comes from here.
 *
 *   revenue   money received: totalAmount of completed receipts (refunded ones are left out and counted apart)
 *   a dish's revenue is its share of the money received, after the discount of its receipt, so the dishes
 *   add up to the receipts
 */
export interface Group {
  key: string;
  name: string;
  units: number;
  revenue: number;
  receipts: number;
}

export interface DishRow extends Group {
  category: string;
  isDrink: boolean;
  /** cost price of the units sold; null when the dish has no cost price */
  cost: number | null;
  writtenOff: number;
}

export interface Report {
  range: DayRange;
  revenue: number;
  gross: number;
  discount: number;
  receipts: number;
  averageReceipt: number;
  dishUnits: number;
  drinkUnits: number;
  /** cost price of everything sold that has one */
  cost: number;
  /** revenue of items without a cost price: the margin does not count it */
  revenueWithoutCost: number;
  /** revenue with a known cost price minus that cost */
  margin: number;
  marginPct: number | null;
  refunds: { count: number; amount: number };
  writeOffUnits: number;
  writeOffCost: number;
  days: { day: string; revenue: number; units: number; receipts: number; writtenOff: number }[];
  weekdays: { weekday: number; days: number; averageRevenue: number; averageUnits: number }[];
  hours: { hour: number; receipts: number; revenue: number }[];
  points: (Group & { discount: number; dishUnits: number; writtenOff: number })[];
  dishes: DishRow[];
  payments: Group[];
  discounts: (Group & { given: number })[];
  /** by reason; the same portions by dish are in dishes[].writtenOff */
  writeOffs: { key: string; units: number; cost: number }[];
}

export interface ReportInput {
  sales: PartnerSale[];
  writeOffs: PartnerWriteOff[];
  dishes: AdminDish[];
  points: PartnerPoint[];
  range: DayRange;
  /** one hall, or all of them when empty */
  pointId?: string;
}

const num = (v: unknown) => Number(v) || 0;
const round2 = (v: number) => Math.round(v * 100) / 100;
export const norm = (s: string | undefined) => (s || '').trim().toLowerCase();

/** Finds a sold position in the menu: by id, else by its name in any language. */
export function dishFinder(dishes: AdminDish[]) {
  const byId = new Map(dishes.map(d => [d.id, d]));
  const byName = new Map<string, AdminDish>();
  dishes.forEach(d => [d.name?.ka, d.name?.ru, d.name?.en].forEach(n => { if (norm(n) && !byName.has(norm(n))) byName.set(norm(n), d); }));
  return (productId: string | undefined, name: string | undefined) => (productId ? byId.get(productId) : undefined) || byName.get(norm(name));
}

/** What the customer paid for each line of the receipt. Prices in a receipt are before the discount. */
export function paidPerItem(sale: PartnerSale, isDrink: (it: PartnerSaleItem) => boolean): number[] {
  const nominal = sale.items.map(it => num(it.totalPrice) || num(it.pricePerUnit) * num(it.quantity));
  const total = nominal.reduce((a, b) => a + b, 0);
  const paid = num(sale.totalAmount);
  if (total <= 0) return nominal.map(() => paid / Math.max(1, nominal.length));
  // the partner discount is given on drinks only
  if (sale.discountType === 'partner') {
    const drinks = sale.items.map((it, i) => (isDrink(it) ? nominal[i] : 0));
    const drinksTotal = drinks.reduce((a, b) => a + b, 0);
    const off = total - paid;
    if (off > 0 && drinksTotal >= off) return nominal.map((v, i) => v - (drinks[i] / drinksTotal) * off);
  }
  return nominal.map(v => (v / total) * paid);
}

export function buildReport({ sales, writeOffs, dishes, points, range, pointId }: ReportInput): Report {
  const find = dishFinder(dishes);
  const isDrink = (it: { productId?: string; productName?: string }) => find(it.productId, it.productName)?.category === 'drinks';
  const pointName = (id: string) => points.find(p => p.id === id)?.name?.ka || id;

  const days = new Map(eachDay(range).map(day => [day, { day, revenue: 0, units: 0, receipts: 0, writtenOff: 0 }]));
  const pointRows = new Map<string, Report['points'][number]>();
  const dishRows = new Map<string, DishRow>();
  const payments = new Map<string, Group>();
  const discounts = new Map<string, Group & { given: number }>();
  const hours = new Map<number, { hour: number; receipts: number; revenue: number }>();
  const r = { revenue: 0, gross: 0, receipts: 0, dishUnits: 0, drinkUnits: 0, cost: 0, revenueWithoutCost: 0, margin: 0, refundCount: 0, refundAmount: 0, writeOffUnits: 0, writeOffCost: 0 };

  const pointRow = (id: string) => {
    let row = pointRows.get(id);
    if (!row) pointRows.set(id, (row = { key: id, name: pointName(id), units: 0, revenue: 0, receipts: 0, discount: 0, dishUnits: 0, writtenOff: 0 }));
    return row;
  };
  const dishRow = (productId: string | undefined, name: string) => {
    const dish = find(productId, name);
    const key = dish?.id || productId || norm(name) || 'unknown';
    let row = dishRows.get(key);
    if (!row) {
      row = { key, name: dish?.name?.ka || name || '', units: 0, revenue: 0, receipts: 0, category: dish?.category || 'other', isDrink: dish?.category === 'drinks', cost: num(dish?.costPrice) > 0 ? 0 : null, writtenOff: 0 };
      dishRows.set(key, row);
    }
    return { row, dish };
  };
  // a hall that sold nothing still belongs in the report
  points.filter(p => p.status === 'active' && (!pointId || p.id === pointId)).forEach(p => pointRow(p.id));

  sales.forEach(s => {
    if (pointId && s.pointId !== pointId) return;
    const dayKey = tbDayKey(s.createdAt);
    if (!inRange(dayKey, range)) return;
    const paid = num(s.totalAmount);
    if (s.status !== 'completed') {
      r.refundCount++;
      r.refundAmount += paid;
      return;
    }
    const items = Array.isArray(s.items) ? s.items : [];
    const nominal = num(s.originalAmount) || items.reduce((a, it) => a + num(it.pricePerUnit) * num(it.quantity), 0) || paid;
    const off = Math.max(0, nominal - paid);

    r.revenue += paid;
    r.gross += nominal;
    r.receipts++;
    const d = days.get(dayKey)!;
    d.revenue += paid;
    d.receipts++;
    const h = hours.get(tbHour(s.createdAt)) || { hour: tbHour(s.createdAt), receipts: 0, revenue: 0 };
    h.receipts++;
    h.revenue += paid;
    hours.set(h.hour, h);
    const p = pointRow(s.pointId);
    p.revenue += paid;
    p.receipts++;
    p.discount += off;

    const pay = payments.get(s.paymentMethod) || { key: s.paymentMethod, name: s.paymentMethod, units: 0, revenue: 0, receipts: 0 };
    pay.receipts++;
    pay.revenue += paid;
    payments.set(pay.key, pay);
    const dt = s.discountType || 'none';
    const disc = discounts.get(dt) || { key: dt, name: dt, units: 0, revenue: 0, receipts: 0, given: 0 };
    disc.receipts++;
    disc.revenue += paid;
    disc.given += off;
    discounts.set(dt, disc);

    const share = paidPerItem(s, isDrink);
    items.forEach((it, i) => {
      const qty = num(it.quantity);
      const { row, dish } = dishRow(it.productId, it.productName);
      row.units += qty;
      row.revenue += share[i];
      row.receipts++;
      p.units += qty;
      pay.units += qty;
      disc.units += qty;
      if (row.isDrink) r.drinkUnits += qty;
      else {
        r.dishUnits += qty;
        d.units += qty;
        p.dishUnits += qty;
      }
      const cost = num(dish?.costPrice);
      if (cost > 0) {
        r.cost += cost * qty;
        r.margin += share[i] - cost * qty;
        row.cost = (row.cost || 0) + cost * qty;
      } else {
        r.revenueWithoutCost += share[i];
      }
    });
    if (items.length === 0) r.revenueWithoutCost += paid;
  });

  const wasted = new Map<string, Report['writeOffs'][number]>();
  writeOffs.forEach(w => {
    if (pointId && w.pointId !== pointId) return;
    const dayKey = tbDayKey(w.createdAt);
    if (!inRange(dayKey, range)) return;
    const qty = num(w.quantity);
    const { row, dish } = dishRow(w.productId, w.productName);
    const cost = (num(w.costPrice) || num(dish?.costPrice)) * qty;
    r.writeOffUnits += qty;
    r.writeOffCost += cost;
    row.writtenOff += qty;
    days.get(dayKey)!.writtenOff += qty;
    pointRow(w.pointId).writtenOff += qty;
    const reason = WRITE_OFF_REASONS[w.reason] ? w.reason : 'other';
    const x = wasted.get(reason) || { key: reason, units: 0, cost: 0 };
    x.units += qty;
    x.cost += cost;
    wasted.set(reason, x);
  });

  const dayList = Array.from(days.values());
  const weekdays = [1, 2, 3, 4, 5, 6, 0].map(weekday => {
    const same = dayList.filter(d => weekdayOf(d.day) === weekday);
    const n = Math.max(1, same.length);
    return { weekday, days: same.length, averageRevenue: same.reduce((a, d) => a + d.revenue, 0) / n, averageUnits: same.reduce((a, d) => a + d.units, 0) / n };
  });
  const byRevenue = (a: Group, b: Group) => b.revenue - a.revenue || b.units - a.units;
  const knownRevenue = r.revenue - r.revenueWithoutCost;

  return {
    range,
    revenue: round2(r.revenue),
    gross: round2(r.gross),
    discount: round2(r.gross - r.revenue),
    receipts: r.receipts,
    averageReceipt: r.receipts > 0 ? r.revenue / r.receipts : 0,
    dishUnits: r.dishUnits,
    drinkUnits: r.drinkUnits,
    cost: round2(r.cost),
    revenueWithoutCost: round2(r.revenueWithoutCost),
    margin: round2(r.margin),
    marginPct: knownRevenue > 0 ? Math.round((r.margin / knownRevenue) * 100) : null,
    refunds: { count: r.refundCount, amount: round2(r.refundAmount) },
    writeOffUnits: r.writeOffUnits,
    writeOffCost: round2(r.writeOffCost),
    days: dayList,
    weekdays,
    hours: Array.from(hours.values()).sort((a, b) => a.hour - b.hour),
    points: Array.from(pointRows.values()).sort(byRevenue),
    dishes: Array.from(dishRows.values()).sort(byRevenue),
    payments: Array.from(payments.values()).sort(byRevenue),
    discounts: Array.from(discounts.values()).sort((a, b) => b.given - a.given),
    writeOffs: Array.from(wasted.values()).sort((a, b) => b.cost - a.cost || b.units - a.units),
  };
}

/**
 * The same report for the equal period right before. When the period is still running (today, this month) the
 * earlier one is cut at the same moment, so half a day is never compared with a whole one.
 */
export function previousReport(input: ReportInput, now: Date = new Date()): Report {
  const shift = rangeLength(input.range) * 86_400_000;
  const started = (iso: string) => Date.parse(iso) + shift <= now.getTime();
  return buildReport({
    ...input,
    sales: input.sales.filter(s => started(s.createdAt)),
    writeOffs: input.writeOffs.filter(w => started(w.createdAt)),
    range: previousRange(input.range),
  });
}

/** Units per finished day for one hall, kitchen dishes only: the input of the demand forecast. */
export function hallHistory(sales: PartnerSale[], dishes: AdminDish[], pointId: string): Record<string, Record<string, number>> {
  const find = dishFinder(dishes);
  const out: Record<string, Record<string, number>> = {};
  sales.forEach(s => {
    if (s.pointId !== pointId || s.status !== 'completed' || !Array.isArray(s.items)) return;
    const day = tbDayKey(s.createdAt);
    if (!day) return;
    const d = (out[day] ??= {});
    s.items.forEach(it => {
      const dish = find(it.productId, it.productName);
      if (!dish || dish.category === 'drinks') return;
      d[dish.id] = (d[dish.id] || 0) + num(it.quantity);
    });
  });
  return out;
}

/** Were the halls already trading in this period? If not, a comparison with it means nothing. */
export function hasFullHistory(sales: PartnerSale[], range: DayRange): boolean {
  let first = '';
  sales.forEach(s => {
    const k = tbDayKey(s.createdAt);
    if (k && (!first || k < first)) first = k;
  });
  return first !== '' && first <= addDays(range.from, Math.floor(rangeLength(range) / 7));
}
