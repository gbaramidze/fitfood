'use client';

import React, { useEffect, useRef } from 'react';
import { Calculator, ListChecks } from 'lucide-react';
import { Locale } from '@/types';
import { CalorieOption } from '@/lib/rationOptions';
import { T, dishesWord, rationPrice } from './orderData';

/** The price of one day in a 30-day order: the lowest one, the note under the list says so. */
const perDay = (o: CalorieOption) => Math.round(rationPrice(o.meals, o.cal, 30) / 30);

interface ChoiceProps { locale: Locale; levels: CalorieOption[]; onPick: () => void; onCalculate: () => void }

/** The first question, on the home page and in the builder: choose a ration yourself, or have it worked out. */
export function RationChoice({ locale: l, levels, onPick, onCalculate }: ChoiceProps) {
  const cals = levels.map(o => o.cal);
  const range = T.choPickText[l]
    .replace('{a}', String(Math.min(...cals)))
    .replace('{b}', String(Math.max(...cals)))
    .replace('{gel}', String(Math.min(...levels.map(perDay))));
  return (
    <section className="ch" aria-labelledby="ch-title">
      <h2 id="ch-title">{T.choAsk[l]}</h2>
      <div>
        <button type="button" className="ch-card main" onClick={onPick}>
          <ListChecks size={30} strokeWidth={1.75} />
          <b>{T.choPick[l]}</b>
          <span>{range}</span>
        </button>
        <button type="button" className="ch-card" onClick={onCalculate}>
          <Calculator size={30} strokeWidth={1.75} />
          <b>{T.homeCalcShort[l]}</b>
          <span>{T.choCalcText[l]}</span>
        </button>
      </div>
    </section>
  );
}

interface LevelsProps {
  locale: Locale;
  levels: CalorieOption[];
  /** the pressed level, or null when nothing is chosen yet */
  value: number | null;
  onPick: (kcal: number) => void;
  /** marked "for you": the level from the saved quiz */
  best?: number;
  /** levels below this one cannot be pressed */
  min?: number;
  /** shows the calculator next to the levels */
  onCalculate?: () => void;
  /** always a grid (the builder), not a column beside the food (the home page) */
  wide?: boolean;
  /** opened by a press: take the keyboard focus from the button that has just gone */
  focus?: boolean;
}

/** Every calorie level with its number of dishes and its price. */
export function LevelList({ locale: l, levels, value, onPick, best, min = 0, onCalculate, wide, focus }: LevelsProps) {
  const box = useRef<HTMLElement>(null);
  const row = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (focus) box.current?.focus({ preventScroll: true });
  }, [focus]);
  // on a phone the levels are one sliding row: keep the chosen one in sight, without moving the page
  useEffect(() => {
    const el = row.current;
    const on = el?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!el || !on || el.scrollWidth <= el.clientWidth) return;
    el.scrollTo({ left: on.offsetLeft - (el.clientWidth - on.offsetWidth) / 2, behavior: 'smooth' });
  }, [value]);
  return (
    <section className={`st-levels${wide ? ' wide' : ''}`} ref={box} tabIndex={-1} aria-labelledby="lv-title">
      <h2 id="lv-title">{T.homeKcalLabel[l]}</h2>
      <div ref={row}>
        {levels.map(o => (
          <button key={o.cal} type="button" className="op lv" aria-pressed={o.cal === value} disabled={o.cal < min} onClick={() => onPick(o.cal)}>
            <b>{o.cal}<i> {T.kcal[l]}</i></b>
            {best === o.cal ? <em>{T.homeBest[l]}</em> : <small>{o.cal < min ? T.tooLow[l] : dishesWord(o.meals, l)}</small>}
            <strong>{perDay(o)} GEL</strong>
          </button>
        ))}
        {onCalculate && <button type="button" className="st-calc" onClick={onCalculate}><Calculator size={20} />{T.homeCalcShort[l]}</button>}
      </div>
      <p>{T.homePriceNote[l]}</p>
    </section>
  );
}
