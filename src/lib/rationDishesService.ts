'use client';

import { useEffect, useState } from 'react';
import { fetchRationDishes } from '@/lib/rationDishesData';
import { Dish } from '@/types';

export { DISH_VIDEOS, videoSrc, mapProductToDish, fetchRationDishes } from '@/lib/rationDishesData';

const CACHE_KEY = 'fitfood_ration_dishes_v2';

export type RationDishesState = { dishes: Dish[]; status: 'loading' | 'ready' | 'error' };

/** React hook: the live ration menu. Falls back to the last copy fetched on this device, never to mocks. */
export function useRationDishes(initial?: Dish[]): RationDishesState {
  // a page rendered on the server hands over the menu it already has: shown at once, then refreshed
  const [state, setState] = useState<RationDishesState>(initial?.length ? { dishes: initial, status: 'ready' } : { dishes: [], status: 'loading' });

  useEffect(() => {
    let alive = true;
    fetchRationDishes().then(fresh => {
      if (!alive) return;
      if (fresh) {
        setState({ dishes: fresh, status: 'ready' });
        try { localStorage.setItem(CACHE_KEY, JSON.stringify(fresh)); } catch { /* storage unavailable */ }
        return;
      }
      try {
        const cached = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
        if (Array.isArray(cached) && cached.length) {
          setState({ dishes: cached, status: 'ready' });
          return;
        }
      } catch { /* ignore */ }
      setState({ dishes: [], status: 'error' });
    });
    return () => { alive = false; };
  }, []);

  return state;
}
