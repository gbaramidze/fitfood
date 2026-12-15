'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { Calculator, Mail, MapPin, Pause, Phone, Play } from 'lucide-react';
import { Dish, Locale, MealType } from '@/types';
import { batumiZones } from '@/data/batumiZones';
import { HERO_DECOR, TableDecor } from './TableDecor';
import { dishPhoto } from '@/data/dishPhotos';
import { CalorieOption, mealsFor } from '@/lib/rationOptions';
import { DayTable, useExampleDay } from './DayTable';
import { KitchenFilm } from './KitchenFilm';
import { DishCard } from './DishCard';
import { LevelList } from './RationChoice';
import { COMPANY, CONTACT, GYMS, SLOTS, T, rationPrice } from './orderData';
import './site.css';

const InstagramIcon = ({ size = 24 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
  </svg>
);

/** Address, phone, social links, documents and company details: the bottom of the home page and of the order page. */
export function SiteContacts({ locale: l }: { locale: Locale }) {
  return (
    <footer className="st-contacts" id="contacts" aria-label={T.navContacts[l]}>
      <div className="st-contacts-in">
        <div className="st-contacts-brand">
          <span className="st-crest" aria-hidden />
          <p>{T.brandTag[l]}</p>
        </div>
        <a className="st-phone" href={CONTACT.phoneHref}><Phone size={24} />{CONTACT.phone}</a>
        <div className="st-contacts-links">
          <a href={CONTACT.mapHref} target="_blank" rel="noopener noreferrer"><MapPin size={19} />{CONTACT.address[l]}</a>
          <a href={CONTACT.instagram} target="_blank" rel="noopener noreferrer"><InstagramIcon size={19} />{CONTACT.instagramHandle}</a>
          <a href={`mailto:${COMPANY.email}`}><Mail size={19} />{COMPANY.email}</a>
        </div>
      </div>
      <div className="st-legal">
        <p>{COMPANY.name[l]}, {T.companyId[l]} {COMPANY.id}<br />{COMPANY.address[l]}</p>
        <nav aria-label={T.legalDocs[l]}>
          <Link href="/terms">{T.legalTerms[l]}</Link>
          <Link href="/refund">{T.legalRefund[l]}</Link>
          <Link href="/privacy">{T.legalPrivacy[l]}</Link>
          <Link href="/credits">{T.photoCredits[l]}</Link>
        </nav>
      </div>
    </footer>
  );
}

const fill = (text: string, values: Record<string, string | number>) =>
  text.replace(/\{(\w+)\}/g, (_, k) => String(values[k] ?? ''));

const MEAL_SORT: MealType[] = ['breakfast', 'lunch', 'dinner', 'snack', 'dessert', 'smoothie'];

/** The hero: real trays from the studio shoot, laid on the table. Position and turn in % of the stage. */
const SPREAD: { key: string; x: number; y: number; w: number; r: number }[] = [
  { key: 'bowl-trout', x: 4, y: 2, w: 40, r: -7 },
  { key: 'poke-chicken-teriyaki', x: 47, y: 0, w: 50, r: 4 },
  { key: 'chicken-quesadilla', x: 0, y: 43, w: 47, r: 3 },
  { key: 'crab-roll', x: 50, y: 35, w: 46, r: -3 },
  { key: 'bowl-shrimp', x: 22, y: 66, w: 36, r: 8 },
  { key: 'meatballs-puree', x: 59, y: 69, w: 41, r: -5 },
];

/** Four dishes from the menu, filmed from chopping to packing. Each plays only while on screen. */
const REELS = [
  { file: 'Italian Balance', poster: 0 },
  { file: 'Tuna Energy', poster: 1 },
  { file: 'hake royale', poster: 2 },
  { file: 'mexican balance', poster: 3 },
];

function Reel({ file, poster, locale: l }: { file: string; poster: number; locale: Locale }) {
  const video = useRef<HTMLVideoElement>(null);
  const stopped = useRef(false);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    const el = video.current;
    if (!el) return;
    stopped.current = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) el.pause();
      else if (!stopped.current) el.play().catch(() => undefined);
    }, { threshold: 0.6 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const toggle = () => {
    const el = video.current;
    if (!el) return;
    stopped.current = !el.paused;
    if (el.paused) el.play().catch(() => undefined);
    else el.pause();
  };
  return (
    <figure className="st-reel">
      <video
        ref={video} src={`/video/${encodeURIComponent(`${file} 9x16.mp4`)}`} poster={`/images/home/reel-${poster}.webp`}
        muted loop playsInline preload="none" aria-hidden onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
      />
      <button type="button" onClick={toggle} aria-label={(playing ? T.homePause : T.homePlay)[l]}>
        {playing ? <Pause size={18} /> : <Play size={18} />}
      </button>
    </figure>
  );
}

interface Props {
  locale: Locale;
  dishes: Dish[];
  status: 'loading' | 'ready' | 'error';
  levels: CalorieOption[];
  /** the first day that can be ordered */
  date: Date;
  calories: number;
  onCalories: (kcal: number) => void;
  /** open the order builder on a step: 1 = ration and calories, 3 = the dishes of each day */
  onOrder: (step: number) => void;
  onCalculate: () => void;
  /** false = first ask: choose or calculate; true = the calorie levels are laid out */
  choosing: boolean;
  /** the levels were opened by a press just now */
  justOpened: boolean;
  onChoose: () => void;
  /** the saved quiz: whose it is, the best level and the lowest reasonable one. All levels stay visible to everyone. */
  saved: { who: string; best: number; min: number } | null;
  /** forget the saved quiz and take it again, for another person */
  onRestart: () => void;
  onReset: () => void;
}

const FIRST_DISHES = 8;

export function HomeLanding({ locale: l, dishes, status, levels, date, calories, onCalories, onOrder, onCalculate, justOpened, onChoose, saved, onRestart, onReset }: Props) {
  const [kind, setKind] = useState<MealType | 'all'>('all');
  const [open, setOpen] = useState<Dish | null>(null);

  // only dishes with a studio photo are laid out here; the builder works with the whole menu
  const shot = useMemo(
    () => dishes.filter(d => dishPhoto(d.id)).sort((a, b) => MEAL_SORT.indexOf(a.mealType) - MEAL_SORT.indexOf(b.mealType)),
    [dishes]
  );
  const kinds = useMemo(() => MEAL_SORT.filter(k => shot.some(d => d.mealType === k)), [shot]);
  const shown = kind === 'all' ? shot : shot.filter(d => d.mealType === kind);
  const visible = shown.slice(0, FIRST_DISHES);

  const meals = mealsFor(undefined, calories);
  const day = useExampleDay(dishes, date, meals, calories);
  const sum = day.reduce((a, d) => ({ p: a.p + d.macros.protein, f: a.f + d.macros.fat, c: a.c + d.macros.carbs }), { p: 0, f: 0, c: 0 });
  const tooLow = Boolean(saved && calories < saved.min);
  const menuSize = dishes.filter(d => !d.id.startsWith('dish-sn-')).length; // without the packaged snacks

  const cals = levels.map(o => o.cal);
  const perDay = (o: CalorieOption) => Math.round(rationPrice(o.meals, o.cal, 30) / 30);
  const cheapest = levels.length ? Math.min(...levels.map(perDay)) : 0;
  const level = levels.find(o => o.cal === calories);

  const toDay = () => {
    onChoose();
    document.getElementById('day')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <main className="st-home">
      {/* ── the table: the food itself first ── */}
      <section className="hx" aria-labelledby="hx-title">
        <div className="hx-in">
          <div className="hx-text">
            <h1 id="hx-title">{T.homeTitle[l]}</h1>
            <p>{T.homeHeroSub[l]}</p>
            <div className="hx-acts">
              <button type="button" className="st-btn" onClick={toDay}>{T.homePickRation[l]}</button>
              <button type="button" className="st-btn ghost" onClick={onCalculate}><Calculator size={19} />{T.homeCalc[l]}</button>
            </div>
          </div>
          <div className="hx-spread" aria-hidden>
            <TableDecor items={HERO_DECOR} />
            {SPREAD.map((t, i) => {
              const p = dishPhoto(`dish-xl-${t.key}`);
              if (!p) return null;
              return (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  key={t.key} src={p.src} alt="" width={p.width} height={p.height} fetchPriority={i < 2 ? 'high' : 'auto'} decoding="async"
                  className="tray-sway"
                  style={{
                    left: `${t.x}%`, top: `${t.y}%`, width: `${t.w}%`, '--r': `${t.r}deg`,
                    // each tray rocks on its own axis at its own pace, so they never move in step
                    '--sw': `${i % 2 ? -1.8 : 1.6}deg`, '--fy': `${-4 - (i % 3) * 1.5}px`, '--t': `${7.5 + ((i * 1.9) % 4.5)}s`,
                    animationDelay: `${120 + i * 90}ms, ${-i * 2.3}s`,
                  } as React.CSSProperties}
                />
              );
            })}
          </div>
          <dl className="hx-facts">
            {cals.length > 0 && <div><dt>{T.factKcal[l]}</dt><dd>{Math.min(...cals)}–{Math.max(...cals)}</dd></div>}
            {cheapest > 0 && <div><dt>{T.factPrice[l]}</dt><dd>{fill(T.factFrom[l], { n: cheapest })}</dd></div>}
            <div><dt>{T.factDelivery[l]}</dt><dd>20–23</dd></div>
          </dl>
        </div>
      </section>

      {/* ── one day for the chosen calories, with every level and its price ── */}
      <section className="st-day" id="day" aria-labelledby="day-title">
        <div className="st-day-head">
          <h2 id="day-title">{fill(T.dayTitle[l], { cal: calories })}</h2>
          <p>{T.homeChanges[l]} {T.homeSub[l]}</p>
        </div>

        <div className="st-shelf">
          <DayTable locale={l} day={day} meals={meals} loading={status === 'loading'} />
        </div>

        <div className="st-side">
          <LevelList locale={l} levels={levels} value={calories} onPick={onCalories} best={saved?.best} focus={justOpened} />
          <div className="st-buy">
            {level && !tooLow && (
              <p className="st-buy-price"><b>{perDay(level)} GEL</b><span>{T.dayPerDay[l]}</span></p>
            )}
            <p role="status">
              {tooLow && saved
                ? fill(T.homeTooLow[l], { cal: calories, who: saved.who })
                : day.length > 0 && fill(T.homeMacros[l], { p: Math.round(sum.p), f: Math.round(sum.f), c: Math.round(sum.c) })}
            </p>
            {tooLow
              ? <button type="button" className="st-btn" onClick={onRestart}>{T.homeRecalc[l]}</button>
              : <button type="button" className="st-btn" onClick={() => onOrder(1)}>{fill(T.homeOrderKcal[l], { n: calories })}</button>}
            {saved ? (
              <p className="st-help">
                <span>{fill(T.homeSaved[l], { who: saved.who })}</span>
                <button type="button" className="st-text-btn" onClick={onCalculate}>{T.quizEdit[l]}</button>
                <button type="button" className="st-text-btn" onClick={onReset}>{T.quizReset[l]}</button>
              </p>
            ) : (
              <p className="st-help"><span>{T.homeDontKnow[l]}</span><button type="button" className="st-text-btn" onClick={onCalculate}>{T.homeCalc[l]}</button></p>
            )}
          </div>
        </div>
      </section>

      {/* ── the whole menu, on the table ── */}
      {shot.length > 0 && (
        <section className="st-menu" id="menu" aria-labelledby="menu-title">
          <div className="st-menu-in">
            <div className="st-menu-head">
              <div>
                <h2 id="menu-title">{T.homeDishes[l]}</h2>
                <p>{fill(T.homeDishesText[l], { n: menuSize })}</p>
              </div>
              <button type="button" className="st-btn" onClick={() => onOrder(3)}>{T.homeOwnBtn[l]}</button>
            </div>
            <div className="st-kinds" role="group" aria-label={T.homeDishes[l]}>
              {(['all', ...kinds] as const).map(k => (
                <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)}>
                  {k === 'all' ? T.menuAll[l] : T.mealName[k]?.[l] ?? k}
                  <small>{k === 'all' ? shot.length : shot.filter(d => d.mealType === k).length}</small>
                </button>
              ))}
            </div>
            <ul className="st-grid">
              {visible.map(d => {
                const p = dishPhoto(d.id)!;
                return (
                  <li key={d.id}>
                    <button type="button" className="st-dish-btn" onClick={() => setOpen(d)} aria-haspopup="dialog">
                    <figure className="st-dish">
                      <div className="st-dish-img">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={p.src} alt="" width={p.width} height={p.height} loading="lazy" decoding="async" />
                      </div>
                      <figcaption>
                        <span>{T.mealName[d.mealType]?.[l]}</span>
                        <b>{d.name[l]}</b>
                        <small>{fill(T.dishProtein[l], { kcal: d.macros.calories, p: Math.round(d.macros.protein) })}</small>
                      </figcaption>
                    </figure>
                    </button>
                  </li>
                );
              })}
            </ul>
            <Link href="/menu" className="st-more">{fill(T.mpOpenAll[l], { n: menuSize })}</Link>
          </div>
        </section>
      )}

      {/* ── how ordering goes: a real sequence ── */}
      <section className="st-how" aria-labelledby="how-title">
        <h2 id="how-title">{T.stHowTitle[l]}</h2>
        <ol>
          {([[T.stHow1, T.stHow1Text], [T.stHow2, T.stHow2Text], [T.stHow3, T.stHow3Text], [T.stHow4, T.stHow4Text]] as const).map(([h, p], i) => (
            <li key={i}>
              <span aria-hidden>{i + 1}</span>
              <h3>{h[l]}</h3>
              <p>{p[l]}</p>
            </li>
          ))}
        </ol>
      </section>

      <KitchenFilm locale={l} />

      <section className="st-reels" aria-labelledby="reels-title">
        <div className="st-reels-head">
          <h2 id="reels-title">{T.reelsTitle[l]}</h2>
          <p>{T.reelsText[l]}</p>
        </div>
        <div className="st-reels-row">
          {REELS.map(r => <Reel key={r.file} file={r.file} poster={r.poster} locale={l} />)}
        </div>
      </section>

      {/* ── the label on the lid ── */}
      <section className="st-why" id="about" aria-labelledby="why-title">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/images/home/label.webp" alt="" width={1230} height={755} loading="lazy" />
        <div>
          <h2 id="why-title">{T.homeWhy[l]}</h2>
          <p>{T.homeWhyText[l]}</p>
          <ul>
            <li>{T.whyLid[l]}</li>
            <li>{T.whySite[l]}</li>
            <li>{T.homeWhyWho[l]}</li>
            <li>{T.whyFresh[l]}</li>
          </ul>
        </div>
      </section>

      {/* ── delivery and payment ── */}
      <section className="st-ship" id="delivery" aria-labelledby="ship-title">
        <div className="st-ship-head">
          <h2 id="ship-title">{T.homeDelivery[l]}</h2>
          <p>{T.startHint[l]}</p>
          <h3>{T.shipSlots[l]}</h3>
          <ul className="st-slots">{SLOTS.map(x => <li key={x.id}>{x.time.replace(/ /g, '')}</li>)}</ul>
        </div>
        <div>
          <h3>{T.shipZones[l]}</h3>
          <dl>
            {batumiZones.map(z => (
              <div key={z.id}><dt>{z.name[l]}</dt><dd>{z.priceGEL === 0 ? T.free[l] : `${z.priceGEL} GEL / ${T.perDay[l]}`}</dd></div>
            ))}
          </dl>
          <h3>{T.homePay[l]}</h3>
          <p className="st-ship-pay">{T.homePayText[l]}</p>
          <h3>{T.shipGyms[l]}</h3>
          <ul className="st-gyms">
            {GYMS.map(g => <li key={g.id}><b>{g.name}</b><span>{g.address[l]}</span></li>)}
          </ul>
        </div>
      </section>

      <SiteContacts locale={l} />

      {open && <DishCard dish={open} locale={l} onClose={() => setOpen(null)} onOrder={() => { setOpen(null); setTimeout(toDay, 0); }} />}
    </main>
  );
}
