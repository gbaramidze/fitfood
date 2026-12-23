/** Business days are Batumi days: UTC+4 all year, whatever the computer's own time zone is. */
const TB_OFFSET_MS = 4 * 3600_000;
const DAY_MS = 86_400_000;

/** 'YYYY-MM-DD' of the Batumi day this moment belongs to. Empty string for an unreadable date. */
export function tbDayKey(v: string | number | Date): string {
  const t = new Date(v).getTime();
  return Number.isNaN(t) ? '' : new Date(t + TB_OFFSET_MS).toISOString().slice(0, 10);
}

/** Hour of the Batumi day, 0..23. */
export function tbHour(v: string | number | Date): number {
  return new Date(new Date(v).getTime() + TB_OFFSET_MS).getUTCHours();
}

export function addDays(key: string, n: number): string {
  return new Date(Date.parse(`${key}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);
}

/** 0 = Sunday ... 6 = Saturday */
export function weekdayOf(key: string): number {
  return new Date(`${key}T00:00:00Z`).getUTCDay();
}

/** Whole days from a to b (b - a). */
export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / DAY_MS);
}

export interface DayRange {
  /** first day, inclusive */
  from: string;
  /** last day, inclusive */
  to: string;
}

export const rangeLength = (r: DayRange) => daysBetween(r.from, r.to) + 1;

export function eachDay(r: DayRange): string[] {
  const n = rangeLength(r);
  return n > 0 ? Array.from({ length: n }, (_, i) => addDays(r.from, i)) : [];
}

export const inRange = (key: string, r: DayRange) => key !== '' && key >= r.from && key <= r.to;

export type PeriodId = 'today' | 'yesterday' | '7d' | '28d' | 'month' | 'last_month' | 'custom';

/** 7 and 28 days end yesterday: today is not over yet and would always look like a drop. */
export function periodRange(id: PeriodId, today: string, custom?: DayRange): DayRange {
  switch (id) {
    case 'today':
      return { from: today, to: today };
    case 'yesterday':
      return { from: addDays(today, -1), to: addDays(today, -1) };
    case '7d':
      return { from: addDays(today, -7), to: addDays(today, -1) };
    case 'month':
      return { from: `${today.slice(0, 8)}01`, to: today };
    case 'last_month': {
      const to = addDays(`${today.slice(0, 8)}01`, -1);
      return { from: `${to.slice(0, 8)}01`, to };
    }
    case 'custom':
      return custom && custom.from <= custom.to ? custom : { from: today, to: today };
    default:
      return { from: addDays(today, -28), to: addDays(today, -1) };
  }
}

/** The same number of days right before the range. */
export function previousRange(r: DayRange): DayRange {
  const n = rangeLength(r);
  return { from: addDays(r.from, -n), to: addDays(r.from, -1) };
}

/** Change in percent, or null when there is nothing to compare with. */
export function changePct(now: number, before: number): number | null {
  return before > 0 ? Math.round(((now - before) / before) * 100) : null;
}
