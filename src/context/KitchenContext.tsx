'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useAdmin } from '@/context/AdminContext';
import { supabase, isSupabaseConfigured } from '@/lib/supabaseClient';
import { partnerDbService } from '@/services/partnerDbService';
import { kitchenDbService } from '@/services/kitchenDbService';
import { computeKitchenPlan, KitchenPlan } from '@/lib/kitchenPlanHelper';
import { computeRationPlan, RationDayPlan, remainingDays, SentLookup } from '@/lib/rationPlanHelper';
import { dayKeyOf, isDishOnSale } from '@/lib/salesForecastHelper';
import { mergeClients, NO_PENDING, PendingClients } from '@/lib/kitchenClientSync';
import { dishImage as sitePhoto } from '@/data/dishPhotos';
import { useRationDishes } from '@/lib/rationDishesService';
import { checkId, KitchenCheck, KitchenClient } from '@/types/kitchen';
import { PartnerWriteOff } from '@/types/partner';

const LS_CHECKS = 'fitfood_kitchen_checks_v1';
const LS_CLIENTS = 'fitfood_kitchen_clients_v1';
const LS_CLIENTS_PENDING = 'fitfood_kitchen_clients_pending_v1';
const LS_VIEW = 'fitfood_kitchen_view_v1';
const CHECK_HISTORY_DAYS = 120; // client "days left" is derived from past "sent" ticks
const REFRESH_MS = 60_000;

export type SyncMode = 'loading' | 'cloud' | 'local';
export type DayOffset = 0 | 1 | 2;
/** Dishes as compact lines or as large cards. */
export type KitchenViewMode = 'list' | 'cards';

interface KitchenContextType {
  now: Date;
  offset: DayOffset;
  setOffset: (o: DayOffset) => void;
  view: KitchenViewMode;
  setView: (v: KitchenViewMode) => void;
  plan: KitchenPlan;
  ration: RationDayPlan;
  syncMode: SyncMode;
  isDataLoading: boolean;
  refresh: () => Promise<void>;

  isChecked: (ref: string) => boolean;
  checkedQty: (ref: string) => number | undefined;
  toggleCheck: (ref: string, qty?: number) => void;

  clients: KitchenClient[];
  saveClient: (c: Omit<KitchenClient, 'id' | 'createdAt'> & { id?: string }) => void;
  deleteClient: (id: string) => void;
  clientRemainingDays: (c: KitchenClient) => number;
  /** the photo the site shows for this dish, by product id; undefined when there is no real one */
  dishImage: (productId?: string) => string | undefined;
}

const KitchenContext = createContext<KitchenContextType | undefined>(undefined);

function readLocal<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeLocal(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* private mode / quota — the cloud copy still works */
  }
}

/** Remember (or forget, with null) that this device's change to a client still has to reach the cloud. */
function setPending(id: string, change: 'saved' | 'deleted' | null) {
  const p = readLocal<PendingClients>(LS_CLIENTS_PENDING, NO_PENDING);
  const next = { saved: p.saved.filter(x => x !== id), deleted: p.deleted.filter(x => x !== id) };
  if (change) next[change].push(id);
  writeLocal(LS_CLIENTS_PENDING, next);
}

export const KitchenProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { sales, points, dishes, preorders, stocks } = useAdmin();

  // ration dishes come from the database (site channel of partner_products)
  const { dishes: siteDishes } = useRationDishes();
  const [now, setNow] = useState<Date>(() => new Date());
  const [offset, setOffset] = useState<DayOffset>(1);
  const [view, setViewState] = useState<KitchenViewMode>('list');
  const [writeOffs, setWriteOffs] = useState<PartnerWriteOff[]>([]);
  const [checks, setChecks] = useState<Record<string, KitchenCheck>>({});
  const [clients, setClients] = useState<KitchenClient[]>([]);
  const [syncMode, setSyncMode] = useState<SyncMode>('loading');
  const [isDataLoading, setIsDataLoading] = useState(true);

  const checksRef = useRef(checks);
  const clientsRef = useRef(clients);
  checksRef.current = checks;
  clientsRef.current = clients;

  // The choice is kept per device; read after mount so the server and the first render agree.
  useEffect(() => setViewState(readLocal<KitchenViewMode>(LS_VIEW, 'list')), []);
  const setView = useCallback((v: KitchenViewMode) => {
    setViewState(v);
    writeLocal(LS_VIEW, v);
  }, []);

  // Keep "now" fresh so the plan follows the clock (sales so far today, share of the day elapsed).
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(t);
  }, []);

  const load = useCallback(async () => {
    const since = new Date();
    since.setDate(since.getDate() - CHECK_HISTORY_DAYS);

    const [remoteChecks, remoteClients, remoteWriteOffs] = await Promise.all([
      kitchenDbService.getChecks(dayKeyOf(since)),
      kitchenDbService.getClients(),
      partnerDbService.getWriteOffs(),
    ]);

    if (remoteWriteOffs) setWriteOffs(remoteWriteOffs);

    if (remoteChecks && remoteClients) {
      // Anything ticked / changed here that has not reached the cloud is pushed up, then the cloud wins.
      const localChecks = readLocal<Record<string, KitchenCheck>>(LS_CHECKS, {});
      const remoteCheckIds = new Set(remoteChecks.map(c => checkId(c.planDate, c.ref)));

      const pushes: Promise<boolean>[] = [];
      const mergedChecks = new Map<string, KitchenCheck>(remoteChecks.map(c => [checkId(c.planDate, c.ref), c]));
      Object.entries(localChecks).forEach(([id, c]) => {
        const remote = mergedChecks.get(id);
        // Local-only tick, or a newer local change that has not reached the cloud yet.
        if (!remoteCheckIds.has(id) || (remote && c.doneAt > remote.doneAt)) {
          mergedChecks.set(id, c);
          pushes.push(kitchenDbService.setCheck(c));
        }
      });
      const merged = mergeClients(
        remoteClients,
        readLocal<KitchenClient[]>(LS_CLIENTS, []),
        readLocal<PendingClients>(LS_CLIENTS_PENDING, NO_PENDING)
      );
      writeLocal(LS_CLIENTS_PENDING, merged.pending);
      merged.toDelete.forEach(id => pushes.push(kitchenDbService.deleteClient(id)));
      merged.toSave.forEach(c =>
        pushes.push(
          kitchenDbService.upsertClient(c).then(ok => {
            if (ok) setPending(c.id, null);
            return ok;
          })
        )
      );

      const checkMap = Object.fromEntries(mergedChecks.entries());
      setChecks(checkMap);
      setClients(merged.clients);
      writeLocal(LS_CHECKS, checkMap);
      writeLocal(LS_CLIENTS, merged.clients);
      setSyncMode('cloud');
      Promise.all(pushes).catch(() => undefined);
    } else {
      setChecks(readLocal(LS_CHECKS, {}));
      setClients(readLocal(LS_CLIENTS, []));
      setSyncMode('local');
    }
    setIsDataLoading(false);
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(load, REFRESH_MS);
    const onVisible = () => {
      if (document.visibilityState === 'visible') load();
    };
    document.addEventListener('visibilitychange', onVisible);

    let channels: ReturnType<typeof supabase.channel>[] = [];
    if (isSupabaseConfigured) {
      try {
        channels = ['kitchen_checks', 'kitchen_clients', 'partner_write_offs'].map(table =>
          supabase
            .channel(`kitchen_${table}_rt`)
            .on('postgres_changes', { event: '*', schema: 'public', table }, () => load())
            .subscribe()
        );
      } catch (e) {
        console.warn('Kitchen realtime subscription error:', e);
      }
    }
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', onVisible);
      channels.forEach(c => supabase.removeChannel(c));
    };
  }, [load]);

  const targetDate = useMemo(() => {
    const d = new Date(now);
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() + offset);
    return d;
  }, [now, offset]);

  const plan = useMemo(
    () => computeKitchenPlan({ sales, points, dishes, preorders, writeOffs, stocks, targetDate, now }),
    [sales, points, dishes, preorders, writeOffs, stocks, targetDate, now]
  );

  // ---- sent-box lookup, derived from ticks ----
  const sentLookup = useMemo<SentLookup>(() => {
    const counts: Record<string, number> = {};
    const onDay = new Set<string>();
    Object.values(checks).forEach(c => {
      if (!c.done || !c.ref.startsWith('rsent:')) return;
      const clientId = c.ref.slice('rsent:'.length);
      counts[clientId] = (counts[clientId] || 0) + 1;
      onDay.add(`${clientId}|${c.planDate}`);
    });
    return { count: id => counts[id] || 0, on: (id, dateKey) => onDay.has(`${id}|${dateKey}`) };
  }, [checks]);

  // siteDishes is read once when the page opens; the admin list is live, so a dish taken off the site
  // during the day leaves the rations without reloading the tablet.
  const rationMenu = useMemo(() => {
    if (dishes.length === 0) return siteDishes;
    const onSite = new Set(dishes.filter(d => isDishOnSale(d, 'site')).map(d => d.id));
    return siteDishes.filter(d => onSite.has(d.id));
  }, [siteDishes, dishes]);

  const ration = useMemo(
    () => computeRationPlan(clients, rationMenu, targetDate, now, sentLookup),
    [clients, rationMenu, targetDate, now, sentLookup]
  );

  // ---- ticks ----
  const planDateKey = plan.targetDateKey;

  const isChecked = useCallback(
    (ref: string) => Boolean(checks[checkId(planDateKey, ref)]?.done),
    [checks, planDateKey]
  );
  const checkedQty = useCallback(
    (ref: string) => {
      const c = checks[checkId(planDateKey, ref)];
      return c?.done ? c.qty : undefined;
    },
    [checks, planDateKey]
  );

  const toggleCheck = useCallback(
    (ref: string, qty?: number) => {
      const id = checkId(planDateKey, ref);
      const prev = checksRef.current[id];
      const next: KitchenCheck = {
        planDate: planDateKey,
        ref,
        done: !prev?.done,
        qty: prev?.done ? prev.qty : qty,
        doneAt: new Date().toISOString(),
      };
      const nextMap = { ...checksRef.current, [id]: next };
      checksRef.current = nextMap;
      setChecks(nextMap);
      writeLocal(LS_CHECKS, nextMap);
      if (navigator.vibrate) navigator.vibrate(12);
      kitchenDbService.setCheck(next).then(ok => {
        if (!ok) setSyncMode('local');
      });
    },
    [planDateKey]
  );

  // ---- client cards ----
  const saveClient = useCallback<KitchenContextType['saveClient']>(c => {
    const full: KitchenClient = {
      ...c,
      id: c.id || `kc-${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`,
      createdAt: clientsRef.current.find(x => x.id === c.id)?.createdAt || new Date().toISOString(),
    };
    const next = clientsRef.current.some(x => x.id === full.id)
      ? clientsRef.current.map(x => (x.id === full.id ? full : x))
      : [full, ...clientsRef.current];
    clientsRef.current = next;
    setClients(next);
    writeLocal(LS_CLIENTS, next);
    setPending(full.id, 'saved');
    kitchenDbService.upsertClient(full).then(ok => {
      if (ok) setPending(full.id, null);
      else setSyncMode('local');
    });
  }, []);

  const deleteClient = useCallback((id: string) => {
    const next = clientsRef.current.filter(x => x.id !== id);
    clientsRef.current = next;
    setClients(next);
    writeLocal(LS_CLIENTS, next);
    setPending(id, 'deleted'); // cleared by load() once the cloud no longer returns the client
    kitchenDbService.deleteClient(id).then(ok => {
      if (!ok) setSyncMode('local');
    });
  }, []);

  const imageById = useMemo(() => {
    const m = new Map<string, string>();
    dishes.forEach(d => {
      const photo = sitePhoto(d.id, d.image);
      if (photo) m.set(d.id, photo);
    });
    return m;
  }, [dishes]);
  const dishImage = useCallback((productId?: string) => (productId ? imageById.get(productId) : undefined), [imageById]);

  const clientRemainingDays = useCallback((c: KitchenClient) => remainingDays(c, sentLookup), [sentLookup]);

  const refresh = useCallback(async () => {
    setNow(new Date());
    await load();
  }, [load]);

  return (
    <KitchenContext.Provider
      value={{
        now,
        offset,
        setOffset,
        view,
        setView,
        plan,
        ration,
        syncMode,
        isDataLoading,
        refresh,
        isChecked,
        checkedQty,
        toggleCheck,
        clients,
        saveClient,
        deleteClient,
        clientRemainingDays,
        dishImage,
      }}
    >
      {children}
    </KitchenContext.Provider>
  );
};

export const useKitchen = () => {
  const ctx = useContext(KitchenContext);
  if (!ctx) throw new Error('useKitchen must be used within a KitchenProvider');
  return ctx;
};
