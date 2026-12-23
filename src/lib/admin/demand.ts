import { addDays, weekdayOf } from './time.ts';

/**
 * Demand forecast for the hall counters.
 *
 *   expected(dish, day) = recent daily level of the dish × weekday factor of the hall
 *
 *   level   average units per trading day, where a day HALF_LIFE_DAYS ago weighs half as much as yesterday,
 *           so a dish that stopped selling fades out within a couple of weeks
 *   factor  how busy this weekday is in this hall compared to an average day; pulled towards 1 while
 *           there are few such weekdays in the history
 *
 * The parameters were picked on 28 October – 24 November 2026 and then checked on the following 28 days.
 */
const WINDOW_DAYS = 42;
const HALF_LIFE_DAYS = 3;
const WEEKDAY_SHRINK = 2;

/** day ('YYYY-MM-DD') → product → units sold. A day without a key is a day the hall did not trade. */
export type History = Record<string, Record<string, number>>;

const sum = (o: Record<string, number> | undefined) => Object.values(o || {}).reduce((a, b) => a + b, 0);

/** Units each product is expected to sell on `target`, using only days before it. */
export function expectedDemand(history: History, target: string): Record<string, number> {
  const days: { key: string; weight: number }[] = [];
  for (let i = 1; i <= WINDOW_DAYS; i++) {
    const key = addDays(target, -i);
    if (history[key]) days.push({ key, weight: 0.5 ** (i / HALF_LIFE_DAYS) });
  }
  const out: Record<string, number> = {};
  if (days.length === 0) return out;

  const average = days.reduce((a, d) => a + sum(history[d.key]), 0) / days.length;
  if (average <= 0) return out;
  const factor = Array.from({ length: 7 }, (_, w) => {
    const same = days.filter(d => weekdayOf(d.key) === w);
    return (same.reduce((a, d) => a + sum(history[d.key]), 0) + WEEKDAY_SHRINK * average) / ((same.length + WEEKDAY_SHRINK) * average);
  });

  const products = new Set(days.flatMap(d => Object.keys(history[d.key])));
  const exposure = days.reduce((a, d) => a + d.weight * factor[weekdayOf(d.key)], 0);
  if (exposure <= 0) return out;
  products.forEach(p => {
    const units = days.reduce((a, d) => a + d.weight * (history[d.key][p] || 0), 0);
    if (units > 0) out[p] = (units / exposure) * factor[weekdayOf(target)];
  });
  return out;
}

/** Smallest q with P(demand <= q) >= p, for a Poisson demand with this mean. */
function poissonQuantile(mean: number, p: number): number {
  if (!(mean > 0)) return 0;
  let term = Math.exp(-mean);
  let cumulative = term;
  let q = 0;
  while (cumulative < p && q < 1000) {
    q++;
    term *= mean / q;
    cumulative += term;
  }
  return q;
}

/** Where the day will land about 8 times out of 10. */
export const demandRange = (expected: number): [number, number] => [poissonQuantile(expected, 0.1), poissonQuantile(expected, 0.9)];

/**
 * How many portions to have on the counter. A missed sale costs the margin, an unsold portion costs its cost price,
 * so the more a dish earns compared to what it costs, the more of it is worth keeping.
 */
export function stockTarget(expected: number, price: number, cost: number): number {
  const ratio = price > 0 && cost > 0 && cost < price ? (price - cost) / price : 0.5;
  return poissonQuantile(expected, Math.min(0.85, Math.max(0.5, ratio)));
}

export interface ForecastAccuracy {
  days: number;
  sold: number;
  forecast: number;
  /** total forecast against total sales: +6 means 6% too high */
  biasPct: number;
  /** average miss of one day's total, as a share of an average day's sales */
  dayErrorPct: number;
  series: { day: string; sold: number; forecast: number }[];
}

/** Replays the last `days` days: each one is forecast only from the days before it, then compared with real sales. */
export function backtest(halls: History[], today: string, days = 28): ForecastAccuracy | null {
  const series: ForecastAccuracy['series'] = [];
  let miss = 0;
  for (let i = days; i >= 1; i--) {
    const day = addDays(today, -i);
    let sold = 0;
    let forecast = 0;
    halls.forEach(h => {
      if (!h[day]) return;
      const s = sum(h[day]);
      const f = sum(expectedDemand(h, day));
      sold += s;
      forecast += f;
      miss += Math.abs(s - f);
    });
    series.push({ day, sold, forecast });
  }
  const sold = series.reduce((a, d) => a + d.sold, 0);
  if (sold === 0) return null;
  const forecast = series.reduce((a, d) => a + d.forecast, 0);
  return {
    days,
    sold,
    forecast: Math.round(forecast),
    biasPct: Math.round((forecast / sold - 1) * 100),
    dayErrorPct: Math.round((miss / sold) * 100),
    series,
  };
}
