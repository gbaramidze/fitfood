'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle, ArrowLeft, ArrowRight, Check, Truck, Play, X,
} from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import { Dish, Program } from '@/types';
import { programs } from '@/data/programs';
import { Goal, allowedLevels, calcCalories, formatMacroGoal, macroGoalFor, nearestLevel } from '@/lib/calorieCalc';
import { ClientProfile, DEFAULT_PROFILE, clearProfile, loadProfile, saveProfile } from '@/lib/clientProfile';
import { zoneForPoint } from '@/data/batumiZones';
import { ALLERGENS_DATABASE } from '@/data/allergensList';
import { buildMenu, isViable, swapCandidates } from '@/lib/rationRotation';
import { CALORIE_LEVELS, mealsFor } from '@/lib/rationOptions';
import { useRationDishes, videoSrc } from '@/lib/rationDishesService';
import { lp } from '@/lib/i18n';
import { kitchenDbService } from '@/services/kitchenDbService';
import { KitchenClient } from '@/types/kitchen';
import {
  CONTACT, DURATIONS, GYMS, SLOTS, TRANSFER, PayId, SlotId, T, LEAD_DAYS, addDays, batumiToday, dayKey, daysWord, dishesWord, fmtDate, fullDayPrice, mealsWord, rationPrice,
} from './orderData';
import { TRAY_DECOR, TableDecor } from './TableDecor';
import { SwapSheet } from './SwapSheet';
import { DishVideoModal } from './DishVideoModal';
import { DishImage } from './DishImage';
import { DishThumb } from './DishPic';
import { RationQuiz } from './RationQuiz';
import { DeliveryMap } from './DeliveryMap';
import { PayIcons } from './PayIcons';
import { NavTarget, SiteHeader } from './SiteHeader';
import { DayTable, useExampleDay } from './DayTable';
import { LevelList, RationChoice } from './RationChoice';
import { HomeLanding, SiteContacts } from './HomeLanding';
import './order.css';

/** "Chicken fillet — 130 g" -> "Chicken fillet" (the database keeps weights inside the ingredient lines) */
const plainIngredient = (x: string) => x.replace(/\s*[—–]\s*[\d.,]+\s*(გ|მლ|г|мл|g|ml)\.?\s*$/i, '').trim();

const AGREE_LINKS = {
  terms: { href: '/terms', text: T.agreeTerms },
  refund: { href: '/refund', text: T.agreeRefund },
  privacy: { href: '/privacy', text: T.agreePrivacy },
} as const;

const PAY_LABEL: Record<PayId, 'payOnline' | 'payTransfer' | 'payGym'> = { online: 'payOnline', transfer: 'payTransfer', gym: 'payGym' };
const PAY_SUB: Record<PayId, 'payOnlineSub' | 'payTransferSub' | 'payGymSub'> = { online: 'payOnlineSub', transfer: 'payTransferSub', gym: 'payGymSub' };

const LAST_STEP = 4;
/** swap value meaning "this dish is dropped from the day" */
const REMOVED = '__none__';
const HIDDEN_KEY = 'fitfood_hidden_dishes';
const TEST_KEY = 'fitfood_test_card';
const fillMacros = (text: string, t: { p: number; f: number; c: number }) =>
  text.replace('{p}', String(Math.round(t.p))).replace('{f}', String(Math.round(t.f))).replace('{c}', String(Math.round(t.c)));
const SNACK_LIKE = ['snack', 'dessert', 'smoothie'];

export function OrderExperience() {
  const { locale: l } = useLanguage();
  const { dishes, status: menuStatus } = useRationDishes(); // the live menu from the database

  const [mounted, setMounted] = useState(false);
  const [view, setView] = useState<'home' | 'order'>('home'); // the order builder lives at /#order
  const scrollTarget = useRef<string | null>(null);
  const [step, setStep] = useState(1);

  // ── order state ──
  // the quiz: who the ration is for (kept on this device)
  const [profile, setProfile] = useState<ClientProfile>(DEFAULT_PROFILE);
  const [profileSet, setProfileSet] = useState(false);
  const [quizOpen, setQuizOpen] = useState(false);
  const autoPicked = useRef(false);
  const goal: Goal = profile.goal;
  const [calories, setCalories] = useState(1800);
  // how the ration is picked: not asked yet -> the levels are laid out -> picked
  const [choice, setChoice] = useState<'none' | 'list' | 'done'>('none');
  const chosen = choice === 'done';
  const [duration, setDuration] = useState(14);
  const [startKey, setStartKey] = useState('');
  const [slot, setSlot] = useState<SlotId>('e20');
  const [swaps, setSwaps] = useState<Record<string, string>>({}); // `${date}|${slot}|${baseDishId}` -> replacement dishId
  const [menuDay, setMenuDay] = useState(0);
  const [swapFor, setSwapFor] = useState<{ key: string; dish: Dish; baseId: string } | null>(null);
  // dishes the customer asked never to be offered: taken out of every day of the order, kept on this device
  const [hidden, setHidden] = useState<string[]>([]);
  const autoKeys = useRef(new Map<string, string>()); // swap key -> the hidden dish it replaced, undone if that dish is offered again
  const [videoDish, setVideoDish] = useState<Dish | null>(null);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null); // the pin on the delivery map
  const [address, setAddress] = useState('');
  const [comment, setComment] = useState('');
  const [pay, setPay] = useState<PayId>('online');
  const [testCard, setTestCard] = useState(false); // ?test=card: a 1 GEL card payment, no team message, no kitchen card
  const [gymId, setGymId] = useState(GYMS[0].id);
  const [agreed, setAgreed] = useState(false); // the terms, refund rules and privacy policy
  const [tried, setTried] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState<null | { id: string; total: number; awaitingLink?: boolean; payCode?: string; gym?: string; transfer?: boolean }>(null);

  // ── setup on the client (dates + query string) ──
  const earliest = useMemo(() => {
    return addDays(batumiToday(), LEAD_DAYS); // always the day after tomorrow, whatever the hour
  }, [mounted]);

  useEffect(() => {
    setMounted(true);
    try {
      // ?test=card turns the test payment on for this browser tab, ?test=off turns it off
      const t = new URLSearchParams(window.location.search).get('test');
      if (t === 'card') sessionStorage.setItem(TEST_KEY, '1');
      if (t === 'off') sessionStorage.removeItem(TEST_KEY);
      if (sessionStorage.getItem(TEST_KEY) === '1') { setTestCard(true); setPay('online'); }
    } catch { /* storage unavailable */ }
    try {
      const h = JSON.parse(localStorage.getItem(HIDDEN_KEY) || '[]');
      if (Array.isArray(h)) setHidden(h.filter((x: unknown) => typeof x === 'string'));
    } catch { /* storage unavailable */ }
    const q = new URLSearchParams(window.location.search).get('program');
    const saved = loadProfile();
    const fromSlug: Record<string, Goal> = { slim: 'lose', balance: 'maintain', power: 'gain' };
    const base = saved ?? DEFAULT_PROFILE;
    setProfile(q && fromSlug[q] ? { ...base, goal: fromSlug[q] } : base);
    setProfileSet(Boolean(saved));
    if (saved) setChoice('done'); // a returning customer: the level for them is already picked
    if (q) window.history.replaceState(null, '', `${window.location.pathname}#order`); // links like /?program=slim go straight to the builder
    const sync = () => {
      const next = window.location.hash === '#order' ? 'order' : 'home';
      if (next === 'order') scrollTarget.current = '';
      setView(next);
    };
    sync();
    const hash = window.location.hash.slice(1);
    if (hash === 'calculator') setQuizOpen(true);
    if (['about', 'contacts', 'menu', 'delivery'].includes(hash)) document.getElementById(hash)?.scrollIntoView();
    window.addEventListener('popstate', sync);
    window.addEventListener('hashchange', sync);
    return () => {
      window.removeEventListener('popstate', sync);
      window.removeEventListener('hashchange', sync);
    };
  }, []);

  // after switching between the home page and the builder: jump to the asked section, or to the top
  useEffect(() => {
    if (!mounted || scrollTarget.current === null) return;
    const id = scrollTarget.current;
    scrollTarget.current = null;
    if (id) document.getElementById(id)?.scrollIntoView();
    else window.scrollTo({ top: 0 });
  }, [view, mounted]);

  useEffect(() => {
    if (mounted && !startKey) setStartKey(dayKey(earliest));
  }, [mounted, startKey, earliest]);

  // ── what can really be served ──
  // A ration is offered only if it is enabled AND the database has a dish for every meal of every day.
  const menuReady = menuStatus === 'ready';
  const okLevels = useMemo(
    () => (menuReady ? CALORIE_LEVELS.filter(o => o.enabled !== false && isViable(o.meals, o.cal, dishes)) : []),
    [menuReady, dishes]
  );
  const canOrder = okLevels.length > 0;

  // the goal decides which program the order is filed under (kitchen and admin still group by program)
  const GOAL_PROGRAM: Record<Goal, string> = { lose: 'prog-slim', maintain: 'prog-balance', gain: 'prog-power' };
  const program: Program = programs.find(p => p.id === GOAL_PROGRAM[goal]) ?? programs[0];
  const meals = mealsFor(program.id, calories);

  // ── quiz result ──
  const calc = useMemo(() => (profileSet ? calcCalories(profile) : null), [profileSet, profile]);
  // nobody is offered a ration far below what they need
  const allowedNow = useMemo(() => (calc ? allowedLevels(okLevels, calc.target, profile.sex) : okLevels), [calc, okLevels, profile.sex]);
  const recommended = calc ? nearestLevel(allowedNow, calc.target) : undefined;

  // saved details: preselect the closest ration once (after that the customer decides)
  useEffect(() => {
    if (recommended && !autoPicked.current) {
      autoPicked.current = true;
      setCalories(recommended.cal);
    }
  }, [recommended]);

  // the home page lets anyone look at every level, but the builder never starts on one too low for the saved person
  useEffect(() => {
    if (view === 'order' && chosen && recommended && !allowedNow.some(o => o.cal === calories)) setCalories(recommended.cal);
  }, [view, chosen, recommended, allowedNow, calories]);

  /** forget the saved details: the quiz starts from scratch next time */
  const resetQuiz = () => {
    clearProfile();
    setProfile(DEFAULT_PROFILE);
    setProfileSet(false);
  };

  const applyQuiz = (p: ClientProfile, cal: number) => {
    autoPicked.current = true;
    setProfile(p);
    setProfileSet(true);
    saveProfile(p);
    setCalories(cal);
    setQuizOpen(false);
    setChoice('done');
    setStep(1);
    if (view === 'home') show('order');
  };

  // keep the selection on something that can be served
  useEffect(() => {
    if (menuReady && okLevels.length && !okLevels.some(o => o.cal === calories)) {
      setCalories((nearestLevel(okLevels, calories) ?? okLevels[0]).cal);
    }
  }, [menuReady, okLevels, calories]);

  const price = rationPrice(meals, calories, duration);
  const zone = coords ? zoneForPoint(coords.lat, coords.lng) : null; // zone and fee come from the pin
  const zoneFee = zone?.priceGEL ?? 0; // GEL per delivery day
  const deliveryTotal = zoneFee * duration; // a paid zone is charged on every day of the ration
  const total = price + deliveryTotal;

  const startDate = useMemo(() => {
    if (!startKey) return earliest;
    const [y, m, d] = startKey.split('-').map(Number);
    return new Date(y, m - 1, d);
  }, [startKey, earliest]);

  const startOptions = useMemo(() => Array.from({ length: 14 }, (_, i) => addDays(earliest, i)), [earliest]);
  const menuDates = useMemo(() => Array.from({ length: Math.min(duration, 7) }, (_, i) => addDays(startDate, i)), [startDate, duration]);
  const exampleDay = useExampleDay(dishes, startDate, meals, calories);
  const endDate = addDays(startDate, duration - 1);

  /** Allergens a dish contains (shown on the dish — the customer swaps it if it does not suit). */
  const allergenCache = useRef(new Map<string, string[]>());
  const allergensOf = useCallback(
    (dish: Dish): string[] => {
      const key = `${dish.id}|${l}|${dish.allergens.join(',')}|${dish.ingredients.ka.length}`;
      const cached = allergenCache.current.get(key);
      if (cached) return cached;
      const text = [
        dish.name.ru, dish.name.en, dish.name.ka, ...dish.allergens,
        ...dish.ingredients.ru, ...dish.ingredients.en, ...dish.ingredients.ka,
      ].join(' ').toLowerCase();
      const hit = ALLERGENS_DATABASE
        .filter(a => a.isCommonAllergen && [...a.keywords.ru, ...a.keywords.en, ...a.keywords.ka].some(w => w && text.includes(w.toLowerCase())))
        .map(a => a.name[l].split(/\s+(?:и|and|და|&)\s+|\s*\(/)[0].trim()); // "Лактоза и коровье молоко" -> "Лактоза"
      allergenCache.current.set(key, hit);
      return hit;
    },
    [l]
  );

  // what the customer's body needs (protein / fat per kg, the rest carbs) - the menu is built to land on it
  const macroGoal = useMemo(
    () => (profileSet ? macroGoalFor(profile.weightKg, profile.goal, calories) : undefined),
    [profileSet, profile.weightKg, profile.goal, calories]
  );

  const effectiveMenu = useCallback(
    (date: Date): { key: string; baseId: string; dish: Dish; swapped: boolean; removed: boolean }[] =>
      buildMenu(date, meals, dishes, calories, macroGoal, startDate).map(({ slot: sl, dish: base }) => {
        const key = `${dayKey(date)}|${sl}|${base.id}`;
        const removed = swaps[key] === REMOVED;
        const picked = swaps[key] && !removed ? dishes.find(d => d.id === swaps[key]) : undefined;
        return { key, baseId: base.id, dish: picked ?? base, swapped: Boolean(picked) || removed, removed };
      }),
    [swaps, dishes, meals, calories, macroGoal, startDate]
  );

  const dayMenu = useMemo(
    () => effectiveMenu(menuDates[Math.min(menuDay, menuDates.length - 1)] ?? startDate),
    [effectiveMenu, menuDates, menuDay, startDate]
  );

  // a hidden dish that still falls on some day gets the nearest dish by calories of the same kind,
  // one not hidden and not already on that day; written as an ordinary swap, so the order carries it
  useEffect(() => {
    if (!hidden.length || !dishes.length) return;
    const add: Record<string, string> = {};
    const days = menuDates.map(date => effectiveMenu(date));
    // how often each dish is already in the week: the replacements should not make it monotonous
    const uses = new Map<string, number>();
    days.flat().forEach(m => uses.set(m.dish.id, (uses.get(m.dish.id) ?? 0) + 1));
    for (const day of days) {
      const taken = new Set(day.map(m => m.dish.id));
      for (const m of day) {
        if (m.removed || !hidden.includes(m.dish.id)) continue;
        const base = dishes.find(d => d.id === m.baseId) ?? m.dish;
        // same kind of meal first, then a dish the week has less of, then the nearest calories
        const score = (d: Dish) =>
          (d.mealType === m.dish.mealType ? 0 : 1000) + (uses.get(d.id) ?? 0) * 60 + Math.abs(d.macros.calories - m.dish.macros.calories);
        const pick = swapCandidates(base, dishes)
          .filter(d => !hidden.includes(d.id) && !taken.has(d.id))
          .sort((x, y) => score(x) - score(y))[0];
        if (!pick) continue;
        add[m.key] = pick.id;
        taken.add(pick.id);
        uses.set(pick.id, (uses.get(pick.id) ?? 0) + 1);
        autoKeys.current.set(m.key, m.dish.id);
      }
    }
    if (Object.keys(add).length) setSwaps(p => ({ ...p, ...add }));
  }, [hidden, dishes, menuDates, effectiveMenu]);

  const saveHidden = (next: string[]) => {
    setHidden(next);
    try { localStorage.setItem(HIDDEN_KEY, JSON.stringify(next)); } catch { /* storage unavailable */ }
  };
  const hideDish = (id: string) => { if (!hidden.includes(id)) saveHidden([...hidden, id]); };
  const unhideDish = (id: string) => {
    saveHidden(hidden.filter(x => x !== id));
    // the replacements made for it go back to the planned dish
    const keys = [...autoKeys.current].filter(([, was]) => was === id).map(([k]) => k);
    keys.forEach(k => autoKeys.current.delete(k));
    setSwaps(p => {
      const next = { ...p };
      for (const k of keys) {
        if (id === k.split('|')[2]) delete next[k]; // back to the planned dish
        else next[k] = id; // it was the customer's own pick for that slot
      }
      return next;
    });
  };

  // Real portions from the database: the day's totals are simply the sum of its dishes.
  const dayTotals = useMemo(
    () =>
      dayMenu.filter(m => !m.removed).reduce(
        (a, m) => ({
          kcal: a.kcal + m.dish.macros.calories,
          p: a.p + m.dish.macros.protein,
          f: a.f + m.dish.macros.fat,
          c: a.c + m.dish.macros.carbs,
        }),
        { kcal: 0, p: 0, f: 0, c: 0 }
      ),
    [dayMenu]
  );
  const diffPct = calories > 0 ? Math.round(((dayTotals.kcal - calories) / calories) * 100) : 0;

  // The customer swapped dishes and the day now exceeds the ration: say so and offer the snack that evens it out.
  const surplus = useMemo(() => {
    const over = dayTotals.kcal - calories;
    if (!dayMenu.some(m => m.swapped) || over < Math.max(100, calories * 0.05)) return null;
    const fix = dayMenu
      .filter(m => !m.removed && SNACK_LIKE.includes(m.dish.mealType) && dayTotals.kcal - m.dish.macros.calories >= calories * 0.9)
      .sort((a, b) => Math.abs(over - a.dish.macros.calories) - Math.abs(over - b.dish.macros.calories))[0];
    return { over, fix };
  }, [dayMenu, dayTotals.kcal, calories]);
  // What the whole week really delivers (the day totals above are one day): the real gap to the customer's need.
  const week = useMemo(() => {
    if (!menuReady || !menuDates.length) return null;
    const sum = { kcal: 0, p: 0, f: 0, c: 0 };
    menuDates.forEach(d => {
      effectiveMenu(d).filter(m => !m.removed).forEach(m => {
        sum.kcal += m.dish.macros.calories; sum.p += m.dish.macros.protein; sum.f += m.dish.macros.fat; sum.c += m.dish.macros.carbs;
      });
    });
    const n = menuDates.length;
    const avg = { kcal: Math.round(sum.kcal / n), p: Math.round(sum.p / n), f: Math.round(sum.f / n), c: Math.round(sum.c / n) };
    const need = calc?.maintain ?? 0;
    const delta = need ? avg.kcal - need : 0;
    const pct = need ? Math.round((delta / need) * 100) : 0;
    // too deep a deficit (over 25% of the need) or, for "keep weight", more than 10% either way
    const tooLow = Boolean(need) && (goal === 'maintain' ? pct < -10 : pct < -25);
    const tooHigh = Boolean(need) && (goal === 'maintain' ? pct > 10 : goal === 'lose' && pct > 0);
    // the week is on target: calories 3% under .. 5% over the ration, and (with a macro goal) protein not short
    const onTarget = calories > 0 && avg.kcal >= calories * 0.97 && avg.kcal <= calories * 1.05 && (!macroGoal || avg.p >= macroGoal.protein * 0.93);
    return { avg, need, delta, pct, tooLow, tooHigh, onTarget };
  }, [menuReady, menuDates, effectiveMenu, calc, goal, calories, macroGoal]);
  // protein is judged over the week (one light day is made up on the next ones)
  const proteinShort = macroGoal && week && week.avg.p < macroGoal.protein * 0.9 ? Math.round(macroGoal.protein - week.avg.p) : 0;

  // one warning at a time, the most important first
  const menuWarning = week?.tooLow ? T.deficitHigh[l]
    : week?.tooHigh ? T.surplusWeek[l]
    : proteinShort > 0 ? T.proteinLow[l].replace('{g}', String(proteinShort))
    : Math.abs(diffPct) > 15 ? T.dayMenuOff[l] : '';

  const swapCount = Object.keys(swaps).filter(k => menuDates.some(d => k.startsWith(dayKey(d)))).length;
  const phoneOk = phone.replace(/\D/g, '').length >= 9;
  const contactOk = name.trim().length > 1 && phoneOk && address.trim().length > 3 && Boolean(zone);

  // ── handlers ──
  const show = (next: 'home' | 'order', section = '') => {
    if (next === view) {
      if (section) document.getElementById(section)?.scrollIntoView({ behavior: 'smooth' });
      else window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    scrollTarget.current = section;
    window.history.pushState(null, '', next === 'order' ? `${window.location.pathname}#order` : window.location.pathname);
    setView(next);
  };
  /** from the home page: 1 = order the level on the table, 3 = the dishes of each day (a level has to be picked first) */
  const openOrder = (n: number) => {
    if (n === 1) setChoice('done');
    setStep(chosen ? n : 1);
    show('order');
  };
  const startOver = () => { setDone(null); setStep(1); setTried(false); setSwaps({}); setChoice(profileSet ? 'done' : 'none'); };
  const pickLevel = (cal: number) => { setCalories(cal); setChoice('done'); };
  const navigate = (target: NavTarget) => {
    if (done) startOver();
    if (target === 'calculator') setQuizOpen(true);
    else if (target === 'order') show('order');
    else show('home', target === 'home' ? '' : target);
  };

  const goTo = (n: number) => {
    setError('');
    setStep(n);
    document.getElementById('builder')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  /** Focus a field and scroll to it, after the error message is on the page: its appearance would stop the scroll. */
  const reveal = (id: string) => setTimeout(() => {
    const el = document.getElementById(id);
    el?.focus({ preventScroll: true });
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, 60);

  const submit = async () => {
    setTried(true);
    setError('');
    if (!contactOk) {
      setError(name.trim().length < 2 || !phone.trim() ? T.fillRequired[l] : !phoneOk ? T.badPhone[l] : !coords ? T.pickOnMap[l] : !zone ? T.outOfZone[l] : T.fillRequired[l]);
      // show the first thing that is missing
      const bad = name.trim().length < 2 ? 'o-name' : !phoneOk ? 'o-phone' : !zone ? 'o-map' : 'o-addr';
      reveal(bad);
      return;
    }
    if (!agreed) {
      setError(T.agreeNeeded[l]);
      reveal('o-agree');
      return;
    }
    setSending(true);
    const slotLabel = SLOTS.find(s => s.id === slot)!.time;
    const swapNotes = Object.entries(swaps).map(([k, dishId]) => {
      const [date, , baseId] = k.split('|');
      const base = dishes.find(d => d.id === baseId);
      const dish = dishes.find(d => d.id === dishId);
      return `${date} ${base?.name.ru ?? baseId} → ${dishId === REMOVED ? 'убрать (без замены)' : dish?.name.ru ?? dishId}`;
    });

    // The server stores the order, calculates the price, notifies the team and (for online payment) creates the card link.
    let res: { orderId: string; total: number; saved: boolean; notified: boolean; payUrl: string | null; payCode?: string | null } | null = null;
    try {
      const r = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName: name.trim(),
          phone: phone.trim(),
          address: address.trim(),
          lat: coords?.lat,
          lng: coords?.lng,
          programId: program.id,
          calories,
          days: duration,
          startDate: dayKey(startDate),
          slot: slotLabel,
          stopList: hidden.map(id => dishes.find(d => d.id === id)?.name.ru ?? id),
          swaps: swapNotes,
          comment: [macroGoal ? formatMacroGoal(macroGoal) : '', comment.trim()].filter(Boolean).join(' | '),
          payment: testCard ? 'online' : pay,
          gymId: pay === 'gym' && !testCard ? gymId : undefined,
          test: testCard ? 'card' : undefined,
          language: l,
        }),
      });
      if (r.ok) res = await r.json();
    } catch { /* handled below */ }

    if (!res || (!res.saved && !res.notified)) {
      setSending(false);
      setError(l === 'ru' ? 'Не удалось отправить заказ. Проверьте интернет и попробуйте ещё раз.' : l === 'ka' ? 'შეკვეთა ვერ გაიგზავნა. სცადე ხელახლა.' : 'Could not send the order. Check your connection and try again.');
      return;
    }

    // Kitchen client card (what the kitchen tablet and couriers work from). It stays hidden there until the order is
    // paid: a card payment opens it in /api/payments/webhook, a transfer or cash is marked by hand in /kitchen.
    const notes = [
      `🕗 ${slotLabel}`,
      macroGoal ? formatMacroGoal(macroGoal) : '',
      swapNotes.length ? `Замены: ${swapNotes.join('; ')}` : '',
      comment.trim(),
    ].filter(Boolean).join(' | ');
    const client: KitchenClient = {
      id: res.orderId,
      clientName: name.trim(),
      phone: phone.trim(),
      address: address.trim(),
      zone: zone?.name.ru ?? '',
      programId: program.id,
      programTitle: program.title.ru,
      calories,
      totalDays: duration,
      deliveredDays: 0,
      deliverySlot: 'evening',
      startDate: dayKey(startDate),
      status: 'unpaid',
      notes: notes || undefined,
      createdAt: new Date().toISOString(),
    };
    if (!testCard) {
      await kitchenDbService.upsertClient(client).catch(() => false);
      try {
        localStorage.setItem('fitfood_last_order', JSON.stringify({ ...client, total: res.total, pay }));
      } catch { /* storage may be unavailable */ }
    }

    if (res.payUrl) {
      window.location.assign(res.payUrl); // off to the bank's card page
      return;
    }
    setSending(false);
    setDone({
      id: res.orderId,
      total: res.total,
      awaitingLink: pay === 'online',
      payCode: res.payCode || undefined,
      gym: pay === 'gym' ? GYMS.find(g => g.id === gymId)?.name : undefined,
      transfer: pay === 'transfer',
    });
    window.scrollTo({ top: 0 });
  };

  const header = <SiteHeader active={done ? null : view} onNav={navigate} />;

  // ───────────────────────────── success ─────────────────────────────
  if (done) {
    return (
      <div className="ord-root">
        {header}
        <div className="ord-done">
          <div className="ord-done-card">
            <div className="ord-done-ico"><Check size={42} strokeWidth={3} /></div>
            <h1>{T.doneTitle[l]}</h1>
            <p>{done.awaitingLink ? T.doneLink[l] : T.doneSub[l]}</p>
            <div className="ord-done-no">{T.orderNo[l]} {done.id}</div>
            {done.payCode && (
              <div className="ord-code">
                <small>{T.payCode[l]} · {done.gym}</small>
                <strong>{done.payCode.slice(0, 3)}-{done.payCode.slice(3)}</strong>
                <p>{T.codeHelp[l].replace('{amount}', String(done.total))}</p>
              </div>
            )}
            {done.transfer && (
              <div className="ord-code">
                <small>{T.payTransfer[l]}</small>
                {TRANSFER.iban ? (
                  <>
                    <strong style={{ fontSize: 17, letterSpacing: '.02em' }}>{TRANSFER.iban}</strong>
                    <p>{T.bank[l]}: {TRANSFER.bank} · {T.recipient[l]}: {TRANSFER.recipient}</p>
                  </>
                ) : (
                  <p>{T.transferLater[l]}</p>
                )}
                <p>{T.transferHelp[l]} <b>{done.id}</b> · {done.total} GEL</p>
              </div>
            )}
            <div className="ord-row"><span>{T.sPrice[l]}</span><b>{calories} {T.kcal[l]}, {dishesWord(meals, l)}</b></div>
            <div className="ord-row"><span>{T.sPeriod[l]}</span><b>{fmtDate(startDate, l, { day: 'numeric', month: 'short' })} – {fmtDate(endDate, l, { day: 'numeric', month: 'short' })}</b></div>
            <div className="ord-row"><span>{T.sDelivery[l]}</span><b>{SLOTS.find(s => s.id === slot)?.time}</b></div>
            <div className="ord-row"><span>{T.total[l]}</span><b style={{ color: 'var(--o-brand)' }}>{done.total} GEL</b></div>
            <div className="ord-done-actions">
              <Link href="/account" className="ord-cta sec">{T.account[l]}</Link>
              <button type="button" className="ord-cta" onClick={startOver}>{T.newOrder[l]}</button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const quiz = quizOpen && (
    <RationQuiz locale={l} initial={profileSet ? profile : null} levels={okLevels} onClose={() => setQuizOpen(false)} onApply={applyQuiz} />
  );

  if (view === 'home') {
    return (
      <div className="ord-root is-home">
        {header}
        <HomeLanding
          locale={l} dishes={dishes} status={menuStatus} levels={okLevels.length ? okLevels : CALORIE_LEVELS.filter(o => o.enabled !== false)}
          saved={calc && recommended ? { who: `${T[profile.sex][l].toLowerCase()}, ${profile.age} ${T.yrs[l]}, ${profile.weightKg} ${T.kg[l]}`, best: recommended.cal, min: Math.min(...allowedNow.map(o => o.cal)) } : null}
          onRestart={() => { resetQuiz(); setQuizOpen(true); }} onReset={resetQuiz}
          date={startDate} calories={calories} onCalories={setCalories} onOrder={openOrder} onCalculate={() => setQuizOpen(true)}
          choosing={choice !== 'none'} justOpened={choice === 'list'} onChoose={() => setChoice('list')}
        />
        {quiz}
      </div>
    );
  }

  const stepTitles = [T.stepRation[l], T.s4[l], T.s6[l], T.s7[l]];

  // every forward button names what really happens next; only the online one takes money
  const payLabel = testCard || pay === 'online' ? T.payNow[l].replace('{n}', String(testCard ? 1 : total)) : pay === 'gym' ? T.orderGym[l] : T.orderTransfer[l];
  const nextLabel = step === 1 ? T.toStart[l] : step === 2 ? T.toMenu[l] : step === 3 ? T.menuKeep[l] : payLabel;
  const forward = () => (step < LAST_STEP ? goTo(step + 1) : submit());
  const nav = chosen && (
    <>
      {error && <div className="ord-error" role="alert">{error}</div>}
      <div className="ord-nav">
        {step > 1 && <button type="button" className="ord-btn-ghost" onClick={() => goTo(step - 1)}><ArrowLeft size={16} /> {T.prev[l]}</button>}
        <button type="button" className="ord-cta" onClick={forward} disabled={sending || !canOrder}>
          {sending ? T.sending[l] : <>{nextLabel} {step < LAST_STEP && <ArrowRight size={17} />}</>}
        </button>
      </div>
    </>
  );

  return (
    <div className="ord-root">
      {header}

      {/* ───────── builder (one step at a time) ───────── */}
      <section className="pg-band" aria-labelledby="ob-title">
        <div className="pg-band-in">
          <div className="pg-band-text">
            <h1 id="ob-title">{T.heroTitle1[l]} {T.heroTitle2[l]} {T.heroTitle3[l]}</h1>
            <p>{T.orderLead[l]}</p>
            {testCard && (
              <p className="ord-test" role="status">
                <b>{T.testCardTitle[l]}</b> {T.testCardText[l]} <a href="?test=off#order">{T.testCardOff[l]}</a>
              </p>
            )}
          </div>
          <div className="pg-art" aria-hidden>
            <TableDecor items={TRAY_DECOR} />
            {/* eslint-disable @next/next/no-img-element */}
            <img className="tray-sway" src="/images/dishes/poke-chicken-teriyaki.webp" alt="" style={{ left: '30%', top: '2%', width: '62%', '--r': '5deg', '--sw': '-1.6deg', '--t': '9s' } as React.CSSProperties} />
            <img className="tray-sway" src="/images/dishes/bowl-trout.webp" alt="" style={{ left: '2%', top: '34%', width: '52%', '--r': '-8deg', '--sw': '1.8deg', '--t': '11s' } as React.CSSProperties} />
            {/* eslint-enable @next/next/no-img-element */}
          </div>
        </div>
      </section>

      <div className={`ord-builder${chosen ? '' : ' solo'}`} id="builder">
        <div className="ord-steps">
          <div className="ord-stepper" role="tablist" aria-label={T.heroCta[l]}>
            {stepTitles.map((t, i) => (
              <button
                key={i} type="button" role="tab" aria-selected={step === i + 1}
                className={`ord-stab${step === i + 1 ? ' on' : ''}${step > i + 1 ? ' past' : ''}`}
                disabled={i > 0 && !chosen} onClick={() => { setError(''); setStep(i + 1); }}
              >
                <span className="ord-num">{step > i + 1 ? <Check size={13} strokeWidth={3} /> : i + 1}</span>
                <span className="ord-stab-t">{t}</span>
              </button>
            ))}
          </div>

          <section className="ord-card ord-step">
            {/* 1 — choose or calculate, then the calories, then the duration */}
            {step === 1 && (
              <>
                {menuStatus === 'loading' && <p className="ord-note">{T.loadingMenu[l]}</p>}
                {menuStatus === 'error' && <div className="ord-error" role="alert">{T.menuError[l]}</div>}
                {menuReady && !canOrder && (
                  <div className="ord-error" role="status">
                    {T.noRations[l]} <a href={CONTACT.phoneHref} style={{ color: 'inherit', fontWeight: 800 }}>{CONTACT.phone}</a>
                  </div>
                )}
                {canOrder && choice === 'none' && (
                  <RationChoice locale={l} levels={okLevels} onPick={() => setChoice('list')} onCalculate={() => setQuizOpen(true)} />
                )}
                {canOrder && choice === 'list' && (
                  <LevelList
                    locale={l} levels={okLevels} value={null} onPick={pickLevel} best={recommended?.cal}
                    min={Math.min(...allowedNow.map(o => o.cal))} onCalculate={() => setQuizOpen(true)} wide focus
                  />
                )}
                {canOrder && chosen && (
                  <>
                    <div className="ord-picked">
                      <div>
                        <h2>{calories} {T.kcal[l]}, {dishesWord(meals, l)}</h2>
                        {profileSet && calc && (
                          <p>
                            {T.homeSaved[l].replace('{who}', `${T[profile.sex][l].toLowerCase()}, ${profile.age} ${T.yrs[l]}, ${profile.weightKg} ${T.kg[l]}`)}{' '}
                            {T.calcResult[l].replace('{need}', String(calc.maintain)).replace('{target}', String(calc.target))}
                          </p>
                        )}
                      </div>
                      <div>
                        <button type="button" className="mn-swap" onClick={() => setChoice('list')}>{T.choChange[l]}</button>
                        <button type="button" className="mn-swap" onClick={() => setQuizOpen(true)}>{profileSet ? T.homeRecalc[l] : T.homeCalcShort[l]}</button>
                      </div>
                    </div>
                    {exampleDay.length > 0 && <DayTable locale={l} day={exampleDay} meals={meals} small />}

                    <h2 className="ord-ask">{T.durAsk[l]}</h2>
                    <div className="op-durs">
                      {DURATIONS.map(d => {
                        const full = rationPrice(meals, calories, d.days);
                        const trialDay = rationPrice(meals, calories, 2) / 2;
                        const saving = Math.round((1 - full / d.days / trialDay) * 100);
                        return (
                          <button key={d.days} type="button" className="op" aria-pressed={d.days === duration} onClick={() => { setDuration(d.days); setMenuDay(0); }}>
                            <b>{d.days} <i>{daysWord(d.days, l)}</i></b>
                            <strong>{full} GEL</strong>
                            <small>{Math.round(full / d.days)} GEL/{T.perDay[l]}</small>
                            <em>{saving > 0 ? `−${saving}%` : T.trial[l]}</em>
                          </button>
                        );
                      })}
                    </div>
                  </>
                )}
              </>
            )}

            {/* 2 — start date & delivery time */}
            {step === 2 && (
              <>
                <h2 className="ord-ask">{T.startAsk[l]}</h2>
                {mounted && (
                  <>
                    <div className="op-dates">
                      {startOptions.map(d => (
                        <button
                          key={dayKey(d)} type="button" className="op" aria-pressed={dayKey(d) === startKey}
                          aria-label={fmtDate(d, l, { weekday: 'long', day: 'numeric', month: 'long' })}
                          onClick={() => { setStartKey(dayKey(d)); setMenuDay(0); }}
                        >
                          <small>{fmtDate(d, l, { weekday: 'short' })}</small>
                          <b>{d.getDate()}</b>
                          <small>{fmtDate(d, l, { month: 'short' })}</small>
                        </button>
                      ))}
                    </div>
                    <p className="ord-period" role="status">
                      {fmtDate(startDate, l, { day: 'numeric', month: 'long' })} – {fmtDate(endDate, l, { day: 'numeric', month: 'long' })}, {duration} {daysWord(duration, l)}
                    </p>
                  </>
                )}
                <h2 className="ord-ask">{T.slotAsk[l]}</h2>
                <div className="op-slots">
                  {SLOTS.map(sl => <button key={sl.id} type="button" className="op" aria-pressed={sl.id === slot} onClick={() => setSlot(sl.id)}><b>{sl.time.replace(/ /g, '')}</b></button>)}
                </div>
                <p className="ord-period">{T.startHint[l]}</p>
              </>
            )}

            {/* 3 — the week's menu with day totals */}
            {step === 3 && (
              <>
                <div className="mn-ready">
                  <h2>{T.menuReadyTitle[l]}</h2>
                  <p>{T.menuReadyText[l].replace('{n}', `${meals} ${mealsWord(meals, l)}`).replace('{kcal}', String(calories))}</p>
                </div>
                {menuStatus === 'loading' && <p className="ord-note">{T.loadingMenu[l]}</p>}
                {menuStatus === 'error' && <div className="ord-error" role="alert">{T.menuError[l]}</div>}
                {mounted && menuReady && (
                  <>
                    <div className="ord-menu-days">
                      {menuDates.map((d, i) => (
                        <button key={dayKey(d)} type="button" className="ord-mday" aria-pressed={i === menuDay} onClick={() => setMenuDay(i)}>
                          <small>{fmtDate(d, l, { weekday: 'short' })}</small>
                          <b>{fmtDate(d, l, { day: 'numeric', month: 'short' })}</b>
                        </button>
                      ))}
                    </div>
                    {hidden.length > 0 && (
                      <div className="mn-hidden">
                        <span>{T.hiddenTitle[l]}:</span>
                        {hidden.map(id => {
                          const d = dishes.find(x => x.id === id);
                          if (!d) return null;
                          return (
                            <button key={id} type="button" onClick={() => unhideDish(id)} aria-label={`${T.unhide[l]}: ${d.name[l]}`} title={T.unhide[l]}>
                              {d.name[l]} <X size={14} aria-hidden />
                            </button>
                          );
                        })}
                      </div>
                    )}
                    {dayMenu.length === 0 && <p className="ord-note">{T.menuEmpty[l]}</p>}
                    <ul className="mn-list">
                      {dayMenu.map(({ key, baseId, dish, swapped, removed }) => {
                        const kind = T.mealName[dish.mealType]?.[l] ?? dish.mealType;
                        const auto = swapped && hidden.includes(autoKeys.current.get(key) ?? '');
                        const undo = () => setSwaps(p => { const n = { ...p }; delete n[key]; return n; });
                        if (removed) {
                          return (
                            <li key={key + 'x'} className="mn-row removed">
                              <div className="mn-text"><span>{kind}, {T.removedLabel[l]}</span><h3>{dish.name[l]}</h3></div>
                              <div className="mn-acts"><button type="button" className="mn-swap" onClick={undo}>{T.restoreDish[l]}</button></div>
                            </li>
                          );
                        }
                        const has = allergensOf(dish);
                        return (
                          <li key={key + dish.id} className="mn-row">
                            <div className="mn-img"><DishThumb dish={dish} sizes="160px" kcalWord={T.kcal[l]} /></div>
                            <div className="mn-text">
                              <span>{kind}{swapped && `, ${auto ? T.hiddenSwapped[l] : T.swapped[l]}`}</span>
                              <h3>{dish.name[l]}</h3>
                              <p>{dish.macros.calories} {T.kcal[l]}, {T.homeProtein[l].toLowerCase()} {Math.round(dish.macros.protein)}{'\u00a0'}{T.grams[l]}</p>
                              <details>
                                <summary>{T.ingredients[l]}</summary>
                                <p>{dish.ingredients[l].map(plainIngredient).join(', ')}.</p>
                                <p>
                                  {T.homeFat[l]} {Math.round(dish.macros.fat)} {T.grams[l]}, {T.homeCarbs[l].toLowerCase()} {Math.round(dish.macros.carbs)} {T.grams[l]}
                                  {dish.macros.weightGrams > 0 && `, ${T.homeWeight[l].toLowerCase()} ${dish.macros.weightGrams} ${T.grams[l]}`}
                                </p>
                                {videoSrc(dish.slug, false) && (
                                  <button type="button" className="mn-video" onClick={() => setVideoDish(dish)}><Play size={14} /> {T.watch[l]}</button>
                                )}
                              </details>
                              {has.length > 0 && <p className="mn-has">{T.contains[l]}: {has.join(', ').toLowerCase()}</p>}
                            </div>
                            <div className="mn-acts">
                              <button type="button" className="mn-swap" onClick={() => setSwapFor({ key, dish, baseId })} aria-label={`${T.swap[l]}: ${dish.name[l]}`}>{T.swap[l]}</button>
                              {swapped && !auto && <button type="button" className="mn-undo" onClick={undo}>{T.restoreDish[l]}</button>}
                            </div>
                          </li>
                        );
                      })}
                    </ul>

                    {surplus && (
                      <div className="ord-surplus" role="status">
                        <span><b>{T.surplus[l].replace('{kcal}', String(surplus.over)).replace('{ration}', String(calories))}</b></span>
                        {surplus.fix ? (
                          <>
                            <span>{T.surplusFix[l].replace('{dish}', surplus.fix.dish.name[l]).replace('{kcal}', String(surplus.fix.dish.macros.calories))}</span>
                            <button type="button" className="mn-swap" onClick={() => setSwaps(p => ({ ...p, [surplus.fix!.key]: REMOVED }))}>{T.removeDish[l]}</button>
                          </>
                        ) : <span>{T.surplusNoFix[l]}</span>}
                      </div>
                    )}
                    {!surplus && menuWarning && <p className="ord-warn mn-warn"><AlertTriangle size={16} /> {menuWarning}</p>}

                    <div className="mn-total">
                      <b>{T.dayTotal[l]}</b>
                      <span>{dayTotals.kcal} {T.kcal[l]}, {fillMacros(T.homeMacros[l], dayTotals)}</span>
                    </div>
                    <details className="mn-more">
                      <summary>{T.menuDetails[l]}</summary>
                      <p>
                        {T.dayMenuNote[l]
                          .replace('{kcal}', String(calories))
                          .replace('{sum}', String(dayTotals.kcal))
                          .replace('{diff}', `${diffPct > 0 ? '+' : ''}${diffPct}%`)}
                      </p>
                      {macroGoal && (
                        <p>{T.macroGoalLine[l].replace('{p}', String(macroGoal.protein)).replace('{f}', String(macroGoal.fat)).replace('{c}', String(macroGoal.carbs))}</p>
                      )}
                      {week && calc && (
                        <>
                          <p>{T.weekAvg[l].replace('{kcal}', String(week.avg.kcal)).replace('{p}', String(week.avg.p)).replace('{f}', String(week.avg.f)).replace('{c}', String(week.avg.c))}</p>
                          <p>{T.weekVsNeed[l].replace('{need}', String(week.need)).replace('{delta}', `${week.delta > 0 ? '+' : ''}${week.delta}`).replace('{pct}', `${week.pct > 0 ? '+' : ''}${week.pct}`)}</p>
                        </>
                      )}
                      {week?.onTarget && <p className="ord-weekok"><Check size={15} strokeWidth={3} /> {T.weekOk[l]}</p>}
                    </details>
                  </>
                )}
              </>
            )}

            {/* 4 — contacts & payment */}
            {step === 4 && (
              <div className="ord-form-grid">
                <h2 className="ord-ask full">{T.whoAsk[l]}</h2>
                <div className="ord-field">
                  <label htmlFor="o-name">{T.name[l]}</label>
                  <input id="o-name" className={`ord-input ${tried && name.trim().length < 2 ? 'bad' : ''}`} value={name} autoComplete="name" onChange={e => setName(e.target.value)} />
                </div>
                <div className="ord-field">
                  <label htmlFor="o-phone">{T.phone[l]}</label>
                  <input id="o-phone" className={`ord-input ${tried && !phoneOk ? 'bad' : ''}`} type="tel" inputMode="tel" autoComplete="tel" placeholder="+995 5XX XX XX XX" value={phone} onChange={e => setPhone(e.target.value)} />
                </div>
                <h2 className="ord-ask full">{T.whereAsk[l]}</h2>
                <div className="ord-field full" id="o-map" tabIndex={-1}>
                  <DeliveryMap
                    locale={l}
                    value={coords}
                    address={address}
                    onPick={({ lat, lng, address: found }) => {
                      setCoords({ lat, lng });
                      if (found) setAddress(found);
                    }}
                  />
                  {tried && !coords && <p className="ord-warn" style={{ marginTop: 8 }}><AlertTriangle size={14} /> {T.pickOnMap[l]}</p>}
                  {coords && zone && (
                    <p className="ord-zone">
                      <Truck size={14} /> {zone.name[l]} — <b>{zoneFee === 0 ? T.free[l] : `+${zoneFee} GEL/${T.perDay[l]} × ${duration} = ${deliveryTotal} GEL`}</b>
                    </p>
                  )}
                  {coords && !zone && <p className="ord-warn" style={{ marginTop: 8 }}><AlertTriangle size={14} /> {T.outOfZone[l]} <a href={CONTACT.phoneHref} style={{ color: 'inherit', fontWeight: 800 }}>{CONTACT.phone}</a></p>}
                </div>
                <div className="ord-field full">
                  <label htmlFor="o-addr">{T.address[l]}</label>
                  <input id="o-addr" className={`ord-input ${tried && address.trim().length <= 3 ? 'bad' : ''}`} autoComplete="street-address" placeholder={T.addressPh[l]} value={address} onChange={e => setAddress(e.target.value)} />
                </div>
                <div className="ord-field full">
                  <label htmlFor="o-com">{T.comment[l]}</label>
                  <input id="o-com" className="ord-input" value={comment} onChange={e => setComment(e.target.value)} />
                </div>
                <h2 className="ord-ask full">{T.payAsk[l]}</h2>
                <div className="ord-field full">
                  <div className="ord-pays">
                    {((testCard ? ['online'] : ['online', 'transfer', 'gym']) as PayId[]).map(p => (
                      <button key={p} type="button" className="op ord-pay" aria-pressed={pay === p} onClick={() => setPay(p)}>
                        <span><b>{T[PAY_LABEL[p]][l]}</b><small>{T[PAY_SUB[p]][l]}</small>{p === 'online' && <PayIcons />}</span>
                        {pay === p && <Check size={20} />}
                      </button>
                    ))}
                  </div>
                  {pay === 'gym' && (
                    <>
                      <p className="ord-period">{T.gymChoose[l]}</p>
                      <div className="ord-gyms">
                        {GYMS.map(g => (
                          <button key={g.id} type="button" className="op ord-pay" aria-pressed={gymId === g.id} onClick={() => setGymId(g.id)}>
                            <span><b>{g.name}</b><small>{g.address[l]}</small></span>
                            {gymId === g.id && <Check size={20} />}
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </div>
                <div className={`ord-agree full ${tried && !agreed ? 'bad' : ''}`}>
                  <input id="o-agree" type="checkbox" checked={agreed} aria-invalid={tried && !agreed} onChange={e => { setAgreed(e.target.checked); if (e.target.checked) setError(''); }} />
                  <div>
                    <label htmlFor="o-agree">
                      {/* the documents open in a new tab, so the filled-in form is not lost */}
                      {T.agree[l].split(/\[(\w+)\]/).map((part, i) => {
                        if (i % 2 === 0) return part;
                        const link = AGREE_LINKS[part as keyof typeof AGREE_LINKS];
                        return <a key={part} href={lp(l, link.href)} target="_blank" rel="noopener">{link.text[l]}</a>;
                      })}
                    </label>
                    {duration > 2 && <p>{T.cancelPrice[l].replace('{n}', String(fullDayPrice(calories)))}</p>}
                  </div>
                </div>
              </div>
            )}

            {nav}
          </section>
        </div>

        {/* ───────── summary ───────── */}
        {chosen && <aside className="ord-summary" aria-label={T.summary[l]}>
          <h3>{T.summary[l]}</h3>
          <div className="ord-row"><span>{T.sPrice[l]}</span><b>{calories} {T.kcal[l]}, {dishesWord(meals, l)}</b></div>
          <div className="ord-row"><span>{T.sDays[l]}</span><b>{duration} {daysWord(duration, l)}</b></div>
          {mounted && (
            <div className="ord-row"><span>{T.sPeriod[l]}</span><b>{fmtDate(startDate, l, { day: 'numeric', month: 'short' })} – {fmtDate(endDate, l, { day: 'numeric', month: 'short' })}</b></div>
          )}
          <div className="ord-row"><span>{T.slot[l]}</span><b>{SLOTS.find(s => s.id === slot)?.time}</b></div>
          {swapCount > 0 && <div className="ord-row"><span>{T.sSwaps[l]}</span><b>{swapCount}</b></div>}
          <div className="ord-row"><span>{T.sDelivery[l]}</span><b>{!zone ? T.sByAddress[l] : zoneFee === 0 ? T.free[l] : `${deliveryTotal} GEL`}</b></div>
          <div className="ord-total"><span>{T.total[l]}</span><b>{testCard ? 1 : total}<small>GEL</small></b></div>
          <p className="ord-secure">{T.homePayText[l]}</p>
        </aside>}
      </div>

      {/* phone: the total and the next step stay at the bottom */}
      {chosen && (
        <div className="ord-bar">
          <div><small>{T.total[l]}</small><b>{testCard ? 1 : total} GEL</b></div>
          <button type="button" className="ord-cta" disabled={sending || !canOrder} onClick={forward}>
            {sending ? T.sending[l] : <>{nextLabel} {step < LAST_STEP && <ArrowRight size={17} />}</>}
          </button>
        </div>
      )}

      <SiteContacts locale={l} />

      {quiz}

      {videoDish && <DishVideoModal dish={videoDish} locale={l} onClose={() => setVideoDish(null)} />}

      {swapFor && (
        <SwapSheet
          locale={l}
          current={swapFor.dish}
          pool={dishes.filter(d => !hidden.includes(d.id))}
          allergensOf={allergensOf}
          onClose={() => setSwapFor(null)}
          onPick={(d, hide) => {
            if (hide) hideDish(swapFor.dish.id);
            autoKeys.current.delete(swapFor.key);
            setSwaps(p => {
              const next = { ...p };
              if (d.id === swapFor.baseId) delete next[swapFor.key];
              else next[swapFor.key] = d.id;
              return next;
            });
            setSwapFor(null);
          }}
        />
      )}
    </div>
  );
}
