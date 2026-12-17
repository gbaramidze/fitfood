'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { lp } from '@/lib/i18n';
import { ArrowLeft, Check, CreditCard, LogOut } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import { supabase, isSupabaseConfigured } from '@/lib/supabaseClient';
import { normalizePhone } from '@/lib/phone';
import { useRationDishes } from '@/lib/rationDishesService';
import { buildMenu } from '@/lib/rationRotation';
import { parseMacroGoal } from '@/lib/calorieCalc';
import { mealsFor } from '@/lib/rationOptions';
import { Locale } from '@/types';
import { TRAY_DECOR, TableDecor } from '@/components/order/TableDecor';
import { DishThumb } from '@/components/order/DishPic';
import { SiteContacts } from '@/components/order/HomeLanding';
import { T, addDays, dayKey, fmtDate } from '@/components/order/orderData';
import { SiteHeader } from '@/components/order/SiteHeader';
import '@/components/order/order.css';
import '@/components/order/site.css';

type Str = Record<Locale, string>;
const s = (ka: string, ru: string, en: string): Str => ({ ka, ru, en });

const A = {
  title: s('პირადი კაბინეტი', 'Личный кабинет', 'My account'),
  loginSub: s('შეიყვანე ტელეფონი — გამოგიგზავნით SMS კოდს.', 'Введите телефон — пришлём SMS-код.', 'Enter your phone — we will text you a code.'),
  phone: s('ტელეფონი', 'Телефон', 'Phone'),
  sendCode: s('კოდის გაგზავნა', 'Получить код', 'Send code'),
  code: s('SMS კოდი', 'Код из SMS', 'SMS code'),
  confirm: s('შესვლა', 'Войти', 'Sign in'),
  codeSent: s('კოდი გაიგზავნა ნომერზე', 'Код отправлен на', 'Code sent to'),
  change: s('ნომრის შეცვლა', 'Другой номер', 'Change number'),
  badPhone: s('შეამოწმე ტელეფონის ნომერი', 'Проверьте номер телефона', 'Check the phone number'),
  badCode: s('არასწორი კოდი', 'Неверный код', 'Wrong code'),
  sendFail: s('SMS ვერ გაიგზავნა. სცადე მოგვიანებით ან დაგვირეკე.', 'Не удалось отправить SMS. Попробуйте позже или позвоните нам.', 'Could not send the SMS. Try again later or call us.'),
  logout: s('გასვლა', 'Выйти', 'Sign out'),
  demoBanner: s('დემო რეჟიმი: ტესტური მონაცემები, რეალური შეკვეთები არ არის.', 'Демо-режим: тестовые данные, это не настоящие заказы.', 'Demo mode: sample data, not real orders.'),
  demoPay: s('დემოში გადახდა არ სრულდება.', 'В демо-режиме оплата не выполняется.', 'Payments are not made in demo mode.'),
  orders: s('ჩემი შეკვეთები', 'Мои заказы', 'My orders'),
  none: s('შეკვეთები ჯერ არ არის.', 'Заказов пока нет.', 'No orders yet.'),
  newOrder: s('შეკვეთა', 'Сделать заказ', 'Place an order'),
  period: s('პერიოდი', 'Период', 'Period'),
  delivery: s('მიტანა', 'Доставка', 'Delivery'),
  total: s('სულ', 'Итого', 'Total'),
  pay: s('გადახდა', 'Оплатить', 'Pay now'),
  upcoming: s('უახლოესი მენიუ', 'Ближайшее меню', 'Upcoming menu'),
  paidOk: s('გადახდა მიღებულია. მადლობა!', 'Оплата получена. Спасибо!', 'Payment received. Thank you!'),
  payFailed: s('გადახდა ვერ შესრულდა. სცადე ხელახლა.', 'Оплата не прошла. Попробуйте ещё раз.', 'The payment did not go through. Try again.'),
  payUnavailable: s('ონლაინ გადახდა ჯერ არ არის ჩართული — მენეჯერი გამოგიგზავნით ბმულს.', 'Онлайн-оплата пока не подключена — менеджер пришлёт ссылку.', 'Online payment is not enabled yet — a manager will send you a link.'),
  noDb: s('სერვისი დროებით მიუწვდომელია.', 'Сервис временно недоступен.', 'Service temporarily unavailable.'),
  loading: s('იტვირთება…', 'Загрузка…', 'Loading…'),
  loginLead: s(
    'შენი შეკვეთები, მენიუ უახლოესი დღეებისთვის და გადახდა — ერთ ადგილას.',
    'Ваши заказы, меню на ближайшие дни и оплата — в одном месте.',
    'Your orders, the menu for the coming days and payment, all in one place.'
  ),
  perk1: s('ყოველი დღის მენიუ ფოტოებით და კალორიებით', 'Меню на каждый день с фото и калориями', 'The menu for every day, with photos and calories'),
  perk2: s('ონლაინ გადახდა ბარათით', 'Оплата картой онлайн', 'Pay online by card'),
  perk3: s('ყველა შეკვეთის ისტორია', 'История всех заказов', 'The history of all your orders'),
  phoneTitle: s('შესვლა ტელეფონით', 'Вход по номеру телефона', 'Sign in with your phone'),
  codeTitle: s('შეიყვანე კოდი', 'Введите код', 'Enter the code'),
  hello: s('გამარჯობა!', 'Здравствуйте!', 'Hello!'),
  current: s('მიმდინარე შეკვეთა', 'Текущий заказ', 'Current order'),
  dayOf: s('დღე {n} / {d}-დან', 'День {n} из {d}', 'Day {n} of {d}'),
  startsOn: s('იწყება {date}', 'Начнётся {date}', 'Starts on {date}'),
  history: s('შეკვეთების ისტორია', 'История заказов', 'Order history'),
  address: s('მისამართი', 'Адрес', 'Address'),
  kcalDay: s('კკალ დღეში', 'ккал в день', 'kcal a day'),
  daysWord: s('დღე', 'дней', 'days'),

  method: {
    online: s('ონლაინ ბარათით', 'Онлайн картой', 'Online by card'),
    transfer: s('გადარიცხვა ანგარიშზე', 'Перевод на счёт', 'Bank transfer'),
    gym: s('ნაღდი ფული დარბაზში', 'Наличными в зале', 'Cash at the gym'),
  } as Record<string, Str>,
  payCode: s('გადახდის კოდი', 'Код оплаты', 'Payment code'),
  payStatus: {
    unpaid: s('გადასახდელია', 'Ожидает оплаты', 'Awaiting payment'),
    pending: s('გადახდის მოლოდინში', 'Ожидает оплаты', 'Awaiting payment'),
    paid: s('გადახდილია', 'Оплачен', 'Paid'),
    failed: s('გადახდა ვერ შესრულდა', 'Оплата не прошла', 'Payment failed'),
  } as Record<string, Str>,
  status: {
    new: s('ახალი', 'Новый', 'New'),
    confirmed: s('დადასტურებულია', 'Подтверждён', 'Confirmed'),
    active: s('აქტიური', 'Активен', 'Active'),
    completed: s('დასრულებულია', 'Завершён', 'Completed'),
    cancelled: s('გაუქმებულია', 'Отменён', 'Cancelled'),
  } as Record<string, Str>,
  meal: {
    breakfast: s('საუზმე', 'Завтрак', 'Breakfast'),
    snack: s('სამხარი', 'Перекус', 'Snack'),
    lunch: s('სადილი', 'Обед', 'Lunch'),
    dinner: s('ვახშამი', 'Ужин', 'Dinner'),
    dessert: s('დესერტი', 'Десерт', 'Dessert'),
    smoothie: s('სმუზი', 'Смузи', 'Smoothie'),
  } as Record<string, Str>,
};

interface OrderRow {
  id: string;
  program_id: string;
  program_title: string;
  calories: number;
  days: number;
  start_date: string;
  delivery_slot: string;
  total: number;
  payment_method: string;
  payment_code: string | null;
  payment_status: string;
  status: string;
  address: string;
  comment?: string | null;
  created_at: string;
}

/** Preview login: this number + code opens a demo account with sample orders. No SMS, no real session, no real data. */
const DEMO_PHONE = '995579205205';
const DEMO_CODE = '1234';

/** 995579205205 -> +995 579 205 205 */
const prettyPhone = (d: string) => { const x = d.replace(/\D/g, ''); return x.length === 12 ? `+${x.slice(0, 3)} ${x.slice(3, 6)} ${x.slice(6, 9)} ${x.slice(9)}` : `+${x}`; };

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
function demoOrders(): OrderRow[] {
  const day = (n: number) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + n); return d; };
  return [
    {
      id: 'FF-DEMO-2', program_id: 'prog-slim', program_title: 'Снижение веса', calories: 1800, days: 14, start_date: iso(day(1)),
      delivery_slot: '20:00 – 21:00', total: 927, payment_method: 'online', payment_code: null, payment_status: 'unpaid', status: 'confirmed',
      address: 'Батуми, ул. Руставели', created_at: new Date().toISOString(),
    },
    {
      id: 'FF-DEMO-1', program_id: 'prog-balance', program_title: 'Баланс', calories: 1500, days: 7, start_date: iso(day(-12)),
      delivery_slot: '21:00 – 22:00', total: 426, payment_method: 'gym', payment_code: 'K7M2QX', payment_status: 'paid', status: 'completed',
      address: 'Батуми, ул. Руставели', created_at: new Date(Date.now() - 14 * 864e5).toISOString(),
    },
  ];
}

export default function AccountPage() {
  const { locale: l } = useLanguage();
  const { dishes } = useRationDishes();

  const [token, setToken] = useState<string | null>(null);
  const [userPhone, setUserPhone] = useState('');
  const [ready, setReady] = useState(false);
  const [phone, setPhone] = useState('');
  const [step, setStep] = useState<'phone' | 'code'>('phone');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [orders, setOrders] = useState<OrderRow[] | null>(null);
  const [banner, setBanner] = useState<'paid' | 'fail' | ''>('');
  const [demo, setDemo] = useState(false);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    if (q.get('paid')) setBanner('paid');
    else if (q.get('payfail')) setBanner('fail');

    if (!isSupabaseConfigured) { setReady(true); return; }
    supabase.auth.getSession().then(({ data }) => {
      setToken(data.session?.access_token ?? null);
      setUserPhone(data.session?.user?.phone ?? '');
      setReady(true);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => {
      setToken(session?.access_token ?? null);
      setUserPhone(session?.user?.phone ?? '');
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const loadOrders = useCallback(async () => {
    const { data, error } = await supabase.from('site_orders').select('*').order('created_at', { ascending: false });
    setOrders(error ? [] : (data as OrderRow[]));
  }, []);

  useEffect(() => {
    if (token) loadOrders();
    else setOrders(null);
  }, [token, loadOrders]);

  const digits = normalizePhone(phone);

  const sendCode = async () => {
    setMsg('');
    if (!digits) { setMsg(A.badPhone[l]); return; }
    if (digits === DEMO_PHONE) { setStep('code'); return; } // demo number: nothing is sent
    setBusy(true);
    const { error } = await supabase.auth.signInWithOtp({ phone: `+${digits}` });
    setBusy(false);
    if (error) { setMsg(A.sendFail[l]); return; }
    setStep('code');
  };

  const verify = async () => {
    setMsg('');
    if (digits === DEMO_PHONE) {
      if (code.trim() === DEMO_CODE) { setDemo(true); setOrders(demoOrders()); } else setMsg(A.badCode[l]);
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.verifyOtp({ phone: `+${digits}`, token: code.trim(), type: 'sms' });
    setBusy(false);
    if (error) setMsg(A.badCode[l]);
  };

  const logout = async () => {
    if (demo) { setDemo(false); setOrders(null); setStep('phone'); setCode(''); return; }
    await supabase.auth.signOut();
    setStep('phone');
    setCode('');
  };

  const pay = async (orderId: string) => {
    setMsg('');
    if (demo) { setMsg(A.demoPay[l]); return; }
    setBusy(true);
    try {
      const r = await fetch('/api/payments/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ orderId }),
      });
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.url) { window.location.assign(j.url); return; }
      setMsg(r.status === 503 ? A.payUnavailable[l] : A.payFailed[l]);
    } catch {
      setMsg(A.payFailed[l]);
    }
    setBusy(false);
  };

  // next days of the most recent active order
  const upcoming = useMemo(() => {
    const o = (orders || []).find(x => x.status !== 'cancelled' && x.status !== 'completed');
    if (!o || !dishes.length) return [];
    const start = new Date(o.start_date + 'T00:00:00');
    const end = addDays(start, o.days - 1);
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const from = start > today ? start : today;
    const n = mealsFor(o.program_id, o.calories);
    const out: { date: Date; meals: ReturnType<typeof buildMenu> }[] = [];
    for (let d = new Date(from); d <= end && out.length < 5; d = addDays(d, 1)) out.push({ date: new Date(d), meals: buildMenu(d, n, dishes, o.calories, parseMacroGoal(o.comment), start) });
    return out;
  }, [orders, dishes]);

  const fill = (t: string, v: Record<string, string | number>) => t.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ''));
  const shortDate = (d: Date) => fmtDate(d, l, { day: 'numeric', month: 'long' });
  const current = (orders || []).find(x => x.status !== 'cancelled' && x.status !== 'completed') ?? null;
  const past = (orders || []).filter(x => x !== current);
  const [menuDay, setMenuDay] = useState(0);
  const day = upcoming[Math.min(menuDay, Math.max(0, upcoming.length - 1))];
  const today = new Date(); today.setHours(0, 0, 0, 0);

  const payButton = (o: OrderRow) => (
    <button type="button" className="st-btn ac-pay" onClick={() => pay(o.id)} disabled={busy}>
      <CreditCard size={18} aria-hidden /> {A.pay[l]}, {o.total} GEL
    </button>
  );
  const needsPay = (o: OrderRow) => o.payment_method === 'online' && o.payment_status !== 'paid' && o.status !== 'cancelled';

  return (
    <div className="ord-root">
      <SiteHeader active="account" />

      <main className="ac">
        {banner === 'paid' && <div className="ac-note ok" role="status">{A.paidOk[l]}</div>}
        {banner === 'fail' && <div className="ac-note bad" role="alert">{A.payFailed[l]}</div>}
        {!isSupabaseConfigured && <div className="ac-note bad">{A.noDb[l]}</div>}

        {!ready ? (
          <p className="ac-loading">{A.loading[l]}</p>
        ) : !token && !demo ? (
          <div className="ac-band">
          <section className="ac-login" aria-labelledby="ac-title">
            <div className="ac-login-art">
              <h1 id="ac-title">{A.title[l]}</h1>
              <p>{A.loginLead[l]}</p>
              <ul>
                {[A.perk1, A.perk2, A.perk3].map(t => <li key={t.ru}><Check size={18} aria-hidden />{t[l]}</li>)}
              </ul>
              <div className="ac-trays" aria-hidden>
                <TableDecor items={TRAY_DECOR} />
                {/* eslint-disable @next/next/no-img-element */}
                <img className="tray-sway" style={{ '--sw': '1.6deg', '--t': '9s' } as React.CSSProperties} src="/images/dishes/poke-chicken-teriyaki.webp" alt="" />
                <img className="tray-sway" style={{ '--sw': '-1.8deg', '--t': '11s' } as React.CSSProperties} src="/images/dishes/bowl-trout.webp" alt="" />
                <img className="tray-sway" style={{ '--sw': '1.4deg', '--t': '10s' } as React.CSSProperties} src="/images/dishes/crab-roll.webp" alt="" />
                {/* eslint-enable @next/next/no-img-element */}
              </div>
            </div>

            <div className="ac-login-card">
              {step === 'phone' ? (
                <form onSubmit={e => { e.preventDefault(); sendCode(); }}>
                  <h2>{A.phoneTitle[l]}</h2>
                  <p>{A.loginSub[l]}</p>
                  <label className="ac-label" htmlFor="acc-phone">{A.phone[l]}</label>
                  <div className="ac-phone">
                    <span aria-hidden>+995</span>
                    <input id="acc-phone" type="tel" inputMode="tel" autoComplete="tel-national" placeholder="5XX XX XX XX" value={phone}
                      onChange={e => setPhone(e.target.value)} autoFocus />
                  </div>
                  <button type="submit" className="st-btn ac-submit" disabled={busy || !digits}>{A.sendCode[l]}</button>
                </form>
              ) : (
                <form onSubmit={e => { e.preventDefault(); verify(); }}>
                  <button type="button" className="ac-back" onClick={() => { setStep('phone'); setCode(''); setMsg(''); }}>
                    <ArrowLeft size={18} aria-hidden /> {A.change[l]}
                  </button>
                  <h2>{A.codeTitle[l]}</h2>
                  <p>{A.codeSent[l]} <b>{prettyPhone(digits)}</b></p>
                  <label className="ac-label" htmlFor="acc-code">{A.code[l]}</label>
                  <input id="acc-code" className="ac-code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code}
                    onChange={e => setCode(e.target.value.replace(/\D/g, ''))} autoFocus placeholder="••••" />
                  <button type="submit" className="st-btn ac-submit" disabled={busy || code.length < 4}>{A.confirm[l]}</button>
                </form>
              )}
              {msg && <p className="ac-err" role="alert">{msg}</p>}
            </div>
          </section>
          </div>
        ) : (
          <>
            <section className="ac-top">
              <div className="ac-top-in">
                <div>
                  <h1>{A.hello[l]}</h1>
                  <p>{prettyPhone(demo ? DEMO_PHONE : userPhone)}</p>
                </div>
                <div className="ac-top-acts">
                  <Link href={lp(l, '/#order')} className="st-btn">{A.newOrder[l]}</Link>
                  <button type="button" className="st-btn ghost" onClick={logout}><LogOut size={17} aria-hidden /> {A.logout[l]}</button>
                </div>
              </div>
            </section>

            <div className="ac-body">
              {demo && <div className="ac-note demo">{A.demoBanner[l]}</div>}
              {msg && <div className="ac-note bad" role="alert">{msg}</div>}

              {orders === null ? (
                <p className="ac-loading">{A.loading[l]}</p>
              ) : orders.length === 0 ? (
                <section className="ac-empty">
                  <h2>{A.none[l]}</h2>
                  <Link href={lp(l, '/#order')} className="st-btn">{A.newOrder[l]}</Link>
                </section>
              ) : (
                <>
                  {current && (() => {
                    const start = new Date(current.start_date + 'T00:00:00');
                    const end = addDays(start, current.days - 1);
                    const n = Math.floor((today.getTime() - start.getTime()) / 864e5) + 1;
                    const started = n >= 1;
                    return (
                      <section className="ac-current" aria-labelledby="ac-cur">
                        <div className="ac-cur-main">
                          <span className="ac-kicker" id="ac-cur">{A.current[l]}, {current.id}</span>
                          <h2>{current.calories} <small>{A.kcalDay[l]}</small></h2>
                          <p className="ac-cur-prog">{current.program_title}, {current.days} {A.daysWord[l]}</p>
                          <div className="ac-progress">
                            <div className="ac-progress-bar"><i style={{ width: `${started ? Math.min(100, (n / current.days) * 100) : 0}%` }} /></div>
                            <span>{started ? fill(A.dayOf[l], { n: Math.min(n, current.days), d: current.days }) : fill(A.startsOn[l], { date: shortDate(start) })}</span>
                          </div>
                          <dl>
                            <div><dt>{A.period[l]}</dt><dd>{shortDate(start)} – {shortDate(end)}</dd></div>
                            <div><dt>{A.delivery[l]}</dt><dd>{current.delivery_slot}</dd></div>
                            {current.address && <div><dt>{A.address[l]}</dt><dd>{current.address}</dd></div>}
                          </dl>
                        </div>
                        <div className="ac-cur-side">
                          <div className="ac-pills">
                            <span className={`ac-pill ${current.payment_status}`}>{A.payStatus[current.payment_status]?.[l] ?? current.payment_status}</span>
                            <span className="ac-pill">{A.status[current.status]?.[l] ?? current.status}</span>
                          </div>
                          <span className="ac-total-label">{A.total[l]}</span>
                          <b className="ac-total">{current.total} <small>GEL</small></b>
                          <span className="ac-method">
                            {A.method[current.payment_method]?.[l] ?? current.payment_method}
                            {current.payment_code && current.payment_status !== 'paid' && `. ${A.payCode[l]}: ${current.payment_code.slice(0, 3)}-${current.payment_code.slice(3)}`}
                          </span>
                          {needsPay(current) && payButton(current)}
                        </div>
                      </section>
                    );
                  })()}

                  {upcoming.length > 0 && day && (
                    <section className="ac-menu" aria-labelledby="ac-menu-title">
                      <h2 id="ac-menu-title">{A.upcoming[l]}</h2>
                      <div className="ord-menu-days ac-days">
                        {upcoming.map(({ date }, i) => (
                          <button key={dayKey(date)} type="button" className="ord-mday" aria-pressed={i === menuDay} onClick={() => setMenuDay(i)}>
                            <small>{fmtDate(date, l, { weekday: 'short' })}</small>
                            <b>{fmtDate(date, l, { day: 'numeric', month: 'short' })}</b>
                          </button>
                        ))}
                      </div>
                      <ul className="st-grid ac-grid">
                        {day.meals.map(({ slot, dish: m }) => (
                          <li key={`${slot}-${m.id}`}>
                            <figure className="st-dish">
                              <div className="st-dish-img"><DishThumb dish={m} sizes="(max-width: 700px) 50vw, 20vw" kcalWord={T.kcal[l]} /></div>
                              <figcaption>
                                <span>{A.meal[m.mealType]?.[l] ?? m.mealType}</span>
                                <b>{m.name[l]}</b>
                                <small>{m.macros.calories} {T.kcal[l]}, {T.homeProtein[l].toLowerCase()} {Math.round(m.macros.protein)} {T.grams[l]}</small>
                              </figcaption>
                            </figure>
                          </li>
                        ))}
                      </ul>
                    </section>
                  )}

                  {past.length > 0 && (
                    <section className="ac-history" aria-labelledby="ac-hist">
                      <h2 id="ac-hist">{A.history[l]}</h2>
                      <ul>
                        {past.map(o => {
                          const start = new Date(o.start_date + 'T00:00:00');
                          return (
                            <li key={o.id}>
                              <div className="ac-h-main">
                                <b>{o.program_title}, {o.calories} {T.kcal[l]}</b>
                                <span>{o.id}, {shortDate(start)} – {shortDate(addDays(start, o.days - 1))}</span>
                              </div>
                              <div className="ac-pills">
                                <span className={`ac-pill ${o.payment_status}`}>{A.payStatus[o.payment_status]?.[l] ?? o.payment_status}</span>
                                <span className="ac-pill">{A.status[o.status]?.[l] ?? o.status}</span>
                              </div>
                              <b className="ac-h-total">{o.total} GEL</b>
                              {needsPay(o) && payButton(o)}
                            </li>
                          );
                        })}
                      </ul>
                    </section>
                  )}
                </>
              )}
            </div>
          </>
        )}
      </main>
      <SiteContacts locale={l} />
    </div>
  );
}
