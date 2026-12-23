'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { UtensilsCrossed } from 'lucide-react';
import { useAdmin } from '@/context/AdminContext';
import { computeKitchenPlan, type KitchenItem, type KitchenPlan } from '@/lib/kitchenPlanHelper';
import { CATEGORIES } from '@/lib/admin/labels';
import { dishImage, isCutout } from '@/data/dishPhotos';
import type { AdminDish } from '@/types/admin';
import { todayKey, useT } from './ui';

/** Dish and hall names in the current language, by id. */
export function useNames() {
  const { dishes, points } = useAdmin();
  const { name } = useT();
  const byId = useMemo(() => new Map(dishes.map(d => [d.id, d])), [dishes]);
  const hallById = useMemo(() => new Map(points.map(p => [p.id, p])), [points]);
  return {
    dish: useCallback((id: string | undefined) => (id ? byId.get(id) : undefined), [byId]),
    dishName: useCallback((id: string | undefined, fallback = '') => name(id ? byId.get(id)?.name : undefined, fallback || id), [byId, name]),
    hallName: useCallback((id: string) => name(hallById.get(id)?.name, id), [hallById, name]),
  };
}

export function useActiveHalls() {
  const { points } = useAdmin();
  return useMemo(() => points.filter(p => p.status === 'active'), [points]);
}

export const Thumb: React.FC<{ src?: string }> = ({ src }) => (
  <span className={`ad-thumb${isCutout(src) ? ' cutout' : ''}`} aria-hidden>
    {/* eslint-disable-next-line @next/next/no-img-element */}
    {src ? <img src={src} alt="" loading="lazy" decoding="async" /> : <UtensilsCrossed size={17} />}
  </span>
);

/** The photo the site shows: an uploaded one or the studio one. Empty when there is only an old stand-in. */
export const photoOf = (d: Pick<AdminDish, 'id' | 'image'>) => dishImage(d.id, d.image);

/** No cost price, or one that is not below the price: profit counted from it would be wrong. */
export const costDoubt = (d: Pick<AdminDish, 'costPrice' | 'retailPrice'>) => !d.costPrice || (d.retailPrice > 0 && d.costPrice >= d.retailPrice);

export const DishCell: React.FC<{ dish?: AdminDish; name?: string; sub?: React.ReactNode }> = ({ dish, name, sub }) => {
  const { name: nameOf, p } = useT();
  return (
    <span className="ad-dish">
      <Thumb src={dish && photoOf(dish)} />
      <span>{nameOf(dish?.name, name)}<small>{sub ?? p(CATEGORIES[dish?.category || 'other'], dish?.category)}</small></span>
    </span>
  );
};

/** 'YYYY-MM-DD' -> the local midnight the kitchen plan expects. */
export const toDate = (day: string) => {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d);
};

/** The same plan the kitchen tablet shows, for the given day. Null until stocks and write-offs are loaded. */
export function useKitchenPlan(day: string): KitchenPlan | null {
  const { sales, points, dishes, preorders, writeOffs, stocks, isLoading, updatedAt } = useAdmin();
  return useMemo(
    () => (isLoading ? null : computeKitchenPlan({ sales, points, dishes, preorders, writeOffs, stocks, targetDate: toDate(day) })),
    // updatedAt: the plan depends on the time of day, so it is worked out again whenever the data is read again
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sales, points, dishes, preorders, writeOffs, stocks, isLoading, day, updatedAt]
  );
}

/** Portions wanted from now until the evening of the planned day. */
export const neededPortions = (i: KitchenItem) => i.expectedRemainingToday + i.todayPreorders + i.adjustedForecast + i.preorderQty;

export function useNeed(plan: KitchenPlan | null) {
  return useMemo(() => Object.fromEntries((plan?.halls || []).map(h => [h.pointId, Object.fromEntries(h.items.map(i => [i.productId || i.key, neededPortions(i)]))])), [plan]);
}

/** Dishes just put on sale: the plan sends a few portions as a trial. */
export function useFreshDishes(plan: KitchenPlan | null) {
  return useMemo(() => new Set((plan?.halls || []).flatMap(h => h.items.filter(i => i.isNew).map(i => i.productId || i.key))), [plan]);
}

/** Why the plan cooks less of a dish than it usually sells, over the halls that are shown. */
export function useSpoilText() {
  const { t } = useT();
  return useCallback((items: KitchenItem[]): string => {
    const risky = items.filter(i => i.spoilage.level !== 'none');
    const wasted = risky.reduce((a, i) => a + i.spoilage.wastedUnits, 0);
    const streak = risky.length === items.length ? Math.min(...risky.map(i => i.spoilage.unsoldStreak)) : 0; // unsold everywhere
    const out: string[] = [];
    if (wasted > 0) out.push(t(`за 14 дней списано ${wasted}`, `14 დღეში ჩამოიწერა ${wasted}`));
    if (Number.isFinite(streak) && streak > 0) out.push(t(`не продаётся ${streak} дн.`, `არ იყიდება ${streak} დღე`));
    return out.join(', ');
  }, [t]);
}

// ---------- orders from the site ----------
export interface SiteOrder {
  id: string;
  customer_name: string;
  phone: string;
  address: string;
  zone: string | null;
  program_title: string | null;
  calories: number;
  days: number;
  start_date: string;
  delivery_slot: string | null;
  stop_list: unknown;
  swaps: unknown;
  comment: string | null;
  subtotal: number;
  delivery_fee: number;
  total: number;
  payment_method: string;
  payment_status: string;
  payment_code: string | null;
  pay_point_id: string | null;
  paid_at: string | null;
  paid_amount: number | null;
  status: string;
  language: string | null;
  created_at: string;
}

/** 'kitchen': the order itself is saved, but its card on the kitchen tablet is not. */
export type OrderSaved = boolean | 'kitchen';

interface SiteOrders {
  orders: SiteOrder[];
  state: 'loading' | 'ready' | 'error' | 'not_configured';
  reload: () => Promise<void>;
  change: (id: string, patch: { status: string } | { paid: true }) => Promise<OrderSaved>;
  /** Deletes for good. True when every one of them is gone. */
  remove: (ids: string[]) => Promise<OrderSaved>;
}
const SiteOrdersContext = createContext<SiteOrders | null>(null);

export const SiteOrdersProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [orders, setOrders] = useState<SiteOrder[]>([]);
  const [state, setState] = useState<SiteOrders['state']>('loading');

  const reload = useCallback(async () => {
    const r = await fetch('/api/admin/orders', { cache: 'no-store' }).catch(() => null);
    if (r?.status === 401) {
      window.location.reload(); // the session ended: the server shows the login form
      return;
    }
    if (!r?.ok) {
      setState(r?.status === 503 ? 'not_configured' : 'error');
      return;
    }
    setOrders((await r.json()).orders);
    setState('ready');
  }, []);

  useEffect(() => {
    reload();
    const check = () => { if (document.visibilityState === 'visible') reload(); };
    const timer = setInterval(check, 60_000);
    document.addEventListener('visibilitychange', check);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', check); };
  }, [reload]);

  const change = useCallback<SiteOrders['change']>(async (id, patch) => {
    const r = await fetch('/api/admin/orders', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, ...patch }) }).catch(() => null);
    if (!r?.ok) return false;
    const { order, kitchen } = await r.json();
    setOrders(prev => prev.map(o => (o.id === id ? order : o)));
    return kitchen === false ? 'kitchen' : true;
  }, []);

  const remove = useCallback<SiteOrders['remove']>(async ids => {
    const r = await fetch('/api/admin/orders', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ids }) }).catch(() => null);
    if (!r?.ok) return false;
    const { deleted, kitchen } = await r.json();
    const gone = new Set<string>(deleted);
    setOrders(prev => prev.filter(o => !gone.has(o.id)));
    if (ids.every(id => gone.has(id))) return kitchen === false ? 'kitchen' : true;
    await reload(); // something was paid or deleted elsewhere in the meantime
    return false;
  }, [reload]);

  const value = useMemo(() => ({ orders, state, reload, change, remove }), [orders, state, reload, change, remove]);
  return <SiteOrdersContext.Provider value={value}>{children}</SiteOrdersContext.Provider>;
};

export function useSiteOrders(): SiteOrders {
  const c = useContext(SiteOrdersContext);
  if (!c) throw new Error('useSiteOrders must be used within SiteOrdersProvider');
  return c;
}

export { todayKey };
