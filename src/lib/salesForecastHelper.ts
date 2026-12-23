import { PartnerSale } from '@/types/partner';
import { PartnerPoint } from '@/types/partner';
import { PartnerPreorder } from '@/types/partner';
import { AdminDish } from '@/types/admin';
import { COOK_CATEGORIES, isCookItem } from '@/lib/cookCommissionHelper';
import { addDays, tbDayKey } from '@/lib/admin/time';
import { demandRange, expectedDemand, stockTarget, type History } from '@/lib/admin/demand';

// Drinks aren't "prepared" the way kitchen dishes are, so they're left out of the prep plan.
const FORECAST_EXCLUDED_CATEGORIES = ['drinks'];

export type TrendDirection = 'growth' | 'decline' | 'stable';
export type ForecastConfidence = 'high' | 'medium' | 'low';

export interface ForecastItem {
  key: string;
  productId?: string;
  productName: string;
  categoryIcon: string;
  avgQuantity: number; // expected sales on the target day, e.g. 2.6
  low: number; // the day usually lands between low and high
  high: number;
  recommendedQuantity: number; // whole portions worth having on the counter
  preorderQuantity: number; // confirmed, paid-in-advance preorders for the target date
  trend: TrendDirection;
  trendPercent: number;
  dataPoints: number;
  confidence: ForecastConfidence;
}

export interface PointForecast {
  pointId: string;
  pointName: string;
  pointAddress?: string;
  items: ForecastItem[];
  totalRecommendedUnits: number; // organic forecast only
  totalPreorderUnits: number;
  totalUnitsToPrepare: number; // totalRecommendedUnits + totalPreorderUnits
  usingFallback: boolean;
  dataPointsUsed: number;
}

export interface SalesForecastResult {
  targetDate: Date;
  weekdayLabel: string;
  points: PointForecast[];
}

const WEEKDAY_LABELS_KA = ['კვირა', 'ორშაბათი', 'სამშაბათი', 'ოთხშაბათი', 'ხუთშაბათი', 'პარასკევი', 'შაბათი'];

// A hall with fewer trading days than this is too new to trust.
const MIN_TRADING_DAYS = 14;
// Trend = the last two weeks against the two weeks before them.
const TREND_DAYS = 14;

// Local calendar day (not toISOString, which is UTC and misfiles late-night local sales into the wrong day).
export function dayKeyOf(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

/** Is the dish sold in this channel right now: not on STOP, and the channel is ticked in the admin panel. */
export function isDishOnSale(dish: AdminDish | undefined, channel: 'site' | 'pos'): boolean {
  if (!dish || dish.stopped) return false;
  return !dish.targetChannels?.length || dish.targetChannels.includes(channel);
}

/** Same for a sold position: matched by id, else by name. Nothing is hidden while the dish list is not loaded. */
export function isSoldInHalls(productId: string | undefined, productName: string, dishes: AdminDish[]): boolean {
  if (dishes.length === 0) return true;
  const n = (productName || '').trim().toLowerCase();
  const dish =
    dishes.find(d => productId && d.id === productId) ||
    dishes.find(d => n && [d.name?.ka, d.name?.ru, d.name?.en].some(x => x && x.trim().toLowerCase() === n));
  return isDishOnSale(dish, 'pos');
}

function resolveItemIcon(productId: string | undefined, productName: string, dishes: AdminDish[]): string {
  const nameNorm = (productName || '').trim().toLowerCase();
  const dish = dishes.find(d =>
    (productId && d.id === productId) ||
    (typeof d.name === 'object' && (
      (d.name.ka && d.name.ka.trim().toLowerCase() === nameNorm) ||
      (d.name.ru && d.name.ru.trim().toLowerCase() === nameNorm) ||
      (d.name.en && d.name.en.trim().toLowerCase() === nameNorm)
    ))
  );
  const catInfo = dish ? COOK_CATEGORIES.find(c => c.id === dish.category) : undefined;
  return catInfo?.icon || '🍽️';
}

export function getTomorrow(): Date {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  d.setHours(0, 0, 0, 0);
  return d;
}

/**
 * What each active hall is expected to sell on the target day, and how many portions are worth having there.
 * The maths is in lib/admin/demand.ts; only finished days count (today's sales are still incomplete).
 * Dishes taken off sale are left out, unless a customer has already paid for a preorder.
 */
export function computeSalesForecast(
  sales: PartnerSale[],
  points: PartnerPoint[],
  dishes: AdminDish[],
  targetDate: Date = getTomorrow(),
  preorders: PartnerPreorder[] = [],
  now: Date = new Date()
): SalesForecastResult {
  const targetWeekday = targetDate.getDay();
  const weekdayLabel = WEEKDAY_LABELS_KA[targetWeekday];
  const targetDateKey = dayKeyOf(targetDate);

  const completedSales = sales.filter(s => s.status === 'completed' && Array.isArray(s.items));
  const activePoints = points.filter(p => p.status === 'active');

  // Confirmed, paid-in-advance preorders due for pickup on the target date, grouped by point then product key.
  const preordersByPoint: Record<string, Record<string, { qty: number; productName: string; productId?: string }>> = {};
  preorders
    .filter(p => p.status === 'pending' && p.pickupDate === targetDateKey)
    .forEach(p => {
      if (!preordersByPoint[p.pointId]) preordersByPoint[p.pointId] = {};
      p.items.forEach(it => {
        const key = it.productId || (it.productName || '').trim().toLowerCase();
        if (!key) return;
        if (!preordersByPoint[p.pointId][key]) {
          preordersByPoint[p.pointId][key] = { qty: 0, productName: it.productName || 'უცნობი პოზიცია', productId: it.productId };
        }
        preordersByPoint[p.pointId][key].qty += Number(it.quantity) || 0;
      });
    });

  // Forecast from finished days only.
  const today = tbDayKey(now);
  const cutoff = targetDateKey < today ? targetDateKey : today;

  const pointForecasts: PointForecast[] = activePoints.map(point => {
    const history: History = {};
    const names: Record<string, { productName: string; productId?: string }> = {};

    completedSales.forEach(s => {
      if (s.pointId !== point.id) return;
      const dk = tbDayKey(s.createdAt);
      if (!dk || dk >= cutoff) return;
      if (!history[dk]) history[dk] = {};
      s.items.forEach(it => {
        const productName = (it.productName || '').trim();
        if (!productName && !it.productId) return;
        if (!isCookItem({ productId: it.productId, productName }, dishes, FORECAST_EXCLUDED_CATEGORIES)) return;
        const key = it.productId || productName.toLowerCase();
        history[dk][key] = (history[dk][key] || 0) + (Number(it.quantity) || 0);
        names[key] = { productName: productName || 'უცნობი პოზიცია', productId: it.productId };
      });
    });

    const tradingDays = Object.keys(history).sort().reverse();
    const usingFallback = tradingDays.length < MIN_TRADING_DAYS;
    const unitsBetween = (key: string, from: number, to: number) => {
      let units = 0;
      for (let i = from; i <= to; i++) units += history[addDays(cutoff, -i)]?.[key] || 0;
      return units;
    };

    const items: ForecastItem[] = [];

    Object.entries(expectedDemand(history, targetDateKey)).forEach(([key, expected]) => {
      const { productId, productName } = names[key];
      if (!isSoldInHalls(productId, productName, dishes)) return;
      const dish = dishes.find(d => d.id === productId);

      const recent = unitsBetween(key, 1, TREND_DAYS);
      const older = unitsBetween(key, TREND_DAYS + 1, TREND_DAYS * 2);
      const trendPercent = older > 0 ? Math.round(((recent - older) / older) * 100) : 0;
      // a couple of portions more or less is chance, not a trend
      const trend: TrendDirection =
        Math.abs(recent - older) < 3 || Math.abs(trendPercent) < 10 ? 'stable' : trendPercent > 0 ? 'growth' : 'decline';

      const dataPoints = tradingDays.filter(dk => (history[dk][key] || 0) > 0).length;
      const [low, high] = demandRange(expected);

      items.push({
        key,
        productId,
        productName,
        categoryIcon: resolveItemIcon(productId, productName, dishes),
        avgQuantity: Math.round(expected * 10) / 10,
        low,
        high,
        recommendedQuantity: stockTarget(expected, dish?.retailPrice || 0, dish?.costPrice || 0),
        preorderQuantity: 0,
        trend,
        trendPercent,
        dataPoints,
        confidence: usingFallback || dataPoints < 6 ? 'low' : dataPoints < 20 ? 'medium' : 'high',
      });
    });

    // Fold in confirmed preorders due on the target date: add to matching items,
    // and surface any preordered product that has no organic sales history yet.
    const pointPreorders = preordersByPoint[point.id];
    if (pointPreorders) {
      Object.entries(pointPreorders).forEach(([key, po]) => {
        const existing = items.find(i => i.key === key);
        if (existing) {
          existing.preorderQuantity += po.qty;
        } else {
          items.push({
            key,
            productId: po.productId,
            productName: po.productName,
            categoryIcon: resolveItemIcon(po.productId, po.productName, dishes),
            avgQuantity: 0,
            low: 0,
            high: 0,
            recommendedQuantity: 0,
            preorderQuantity: po.qty,
            trend: 'stable',
            trendPercent: 0,
            dataPoints: 0,
            confidence: 'high',
          });
        }
      });
    }

    items.sort((a, b) => (b.avgQuantity + b.preorderQuantity) - (a.avgQuantity + a.preorderQuantity));

    const totalRecommendedUnits = items.reduce((sum, i) => sum + i.recommendedQuantity, 0);
    const totalPreorderUnits = items.reduce((sum, i) => sum + i.preorderQuantity, 0);

    return {
      pointId: point.id,
      pointName: point.name.ka,
      pointAddress: point.address?.ka,
      items,
      totalRecommendedUnits,
      totalPreorderUnits,
      totalUnitsToPrepare: totalRecommendedUnits + totalPreorderUnits,
      usingFallback,
      dataPointsUsed: tradingDays.length,
    };
  });

  return { targetDate, weekdayLabel, points: pointForecasts };
}
