import type { AdminDish } from '@/types/admin';
import type { PartnerPoint } from '@/types/partner';

/**
 * What is on the counters now and whether it will last through tomorrow.
 * Drinks are kept apart: their stock is a round number typed in once (thousands of cups), not a count.
 */
/**
 * out = finished and customers are expected to ask for it; idle = not there, and nobody is expected to;
 * new = just put on sale and not brought to any hall yet
 */
export type StockState = 'stopped' | 'out' | 'low' | 'new' | 'ok' | 'idle';

export interface StockCell {
  pointId: string;
  stock: number;
  /** still expected to sell today plus tomorrow, in portions */
  need: number;
  state: StockState;
}

export interface StockRow {
  dish: AdminDish;
  cells: StockCell[];
  total: number;
  need: number;
  /** the worst state among the halls */
  state: StockState;
  /** halls where the dish is finished but wanted */
  missing: string[];
}

const RANK: Record<StockState, number> = { stopped: 5, out: 4, low: 3, new: 2, ok: 1, idle: 0 };

export interface AvailabilityInput {
  dishes: AdminDish[];
  points: PartnerPoint[];
  stocks: Record<string, Record<string, number>>;
  /** point → product → portions needed from now until tomorrow evening */
  need: Record<string, Record<string, number>>;
  /** dishes the kitchen plan sends out as a trial */
  fresh?: Set<string>;
}

export const isPosDish = (d: AdminDish) => !d.targetChannels?.length || d.targetChannels.includes('pos');

export function buildAvailability({ dishes, points, stocks, need, fresh }: AvailabilityInput): StockRow[] {
  const halls = points.filter(p => p.status === 'active');
  return dishes
    .filter(d => d.category !== 'drinks')
    .filter(d => isPosDish(d) || halls.some(p => (stocks[p.id]?.[d.id] || 0) > 0))
    .map(dish => {
      const untried = Boolean(fresh?.has(dish.id)) && !halls.some(p => (stocks[p.id]?.[dish.id] || 0) > 0);
      const cells = halls.map(p => {
        const stock = Math.max(0, Number(stocks[p.id]?.[dish.id]) || 0);
        const wanted = need[p.id]?.[dish.id] || 0;
        const state: StockState = dish.stopped ? 'stopped' : stock === 0 ? (wanted > 0 ? (untried ? 'new' : 'out') : 'idle') : stock < wanted ? 'low' : 'ok';
        return { pointId: p.id, stock, need: wanted, state };
      });
      const state = cells.reduce<StockState>((worst, c) => (RANK[c.state] > RANK[worst] ? c.state : worst), dish.stopped ? 'stopped' : 'idle');
      return {
        dish,
        cells,
        total: cells.reduce((a, c) => a + c.stock, 0),
        need: cells.reduce((a, c) => a + c.need, 0),
        state,
        missing: cells.filter(c => c.state === 'out').map(c => c.pointId),
      };
    })
    .sort((a, b) => b.need - a.need || b.total - a.total || a.dish.name.ka.localeCompare(b.dish.name.ka));
}
