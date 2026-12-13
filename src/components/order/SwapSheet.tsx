'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, X } from 'lucide-react';
import { Dish, Locale } from '@/types';
import { swapCandidates } from '@/lib/rationRotation';
import { T } from './orderData';
import { DishThumb, hasPic } from './DishPic';

interface Props {
  locale: Locale;
  current: Dish;
  pool: Dish[];
  /** allergens a dish contains, in the customer's language */
  allergensOf: (d: Dish) => string[];
  /** hide: never offer the current dish again, on any day */
  onPick: (d: Dish, hide: boolean) => void;
  onClose: () => void;
}

/** Pick another dish for one slot of the day: photos first to look at, nearest calories first. */
export function SwapSheet({ locale: l, current, pool, allergensOf, onPick, onClose }: Props) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const [kind, setKind] = useState<'same' | 'all'>('same');
  const [hide, setHide] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  const kcal = current.macros.calories;
  const all = useMemo(
    () => swapCandidates(current, pool)
      .map(d => ({ d, has: allergensOf(d), diff: d.macros.calories - kcal }))
      // nearest calories first: such a swap keeps the day on target
      .sort((a, b) => Math.abs(a.diff) - Math.abs(b.diff)),
    [current, pool, allergensOf, kcal]
  );
  const same = all.filter(c => c.d.mealType === current.mealType);
  // the meal filter only helps when it leaves something and still hides something
  const showFilter = same.length > 0 && same.length < all.length;
  const list = showFilter && kind === 'same' ? same : all;
  const meal = T.mealName[current.mealType]?.[l] ?? current.mealType;
  // dishes with a photo are shown as cards to look at, the rest as a short list under them
  const pics = list.filter(c => hasPic(c.d));
  const plain = list.filter(c => !hasPic(c.d));
  const numbers = (d: Dish) => `${d.macros.calories} ${T.kcal[l]}, ${T.homeProtein[l].toLowerCase()} ${Math.round(d.macros.protein)}\u00a0${T.grams[l]}`;
  const Diff = ({ diff }: { diff: number }) => (
    <em className={Math.abs(diff) < 15 ? 'eq' : diff > 0 ? 'up' : 'down'}>
      {Math.abs(diff) < 15 ? T.swapSame[l] : `${diff > 0 ? '+' : '−'}${Math.abs(diff)} ${T.kcal[l]}`}
    </em>
  );

  return (
    <div className="ord-sheet-back" onClick={onClose} role="presentation">
      <div className="ord-sheet sw" role="dialog" aria-modal="true" aria-labelledby="sw-title" onClick={e => e.stopPropagation()}>
        <header className="sw-head">
          <div className="sw-now">
            <span className="sw-now-pic"><DishThumb dish={current} sizes="88px" kcalWord={T.kcal[l]} /></span>
            <div>
              <h3 id="sw-title">{T.swapTitle[l]}</h3>
              <p>{current.name[l]}, {kcal} {T.kcal[l]}</p>
            </div>
          </div>
          <button ref={closeRef} type="button" className="dc-x sw-x" onClick={onClose} aria-label="Close"><X size={20} /></button>
          <div className="sw-bar">
            {showFilter && (
              <div className="st-kinds sw-kinds" role="group" aria-label={T.swapTitle[l]}>
                <button type="button" aria-pressed={kind === 'same'} onClick={() => setKind('same')}>{meal}<small>{same.length}</small></button>
                <button type="button" aria-pressed={kind === 'all'} onClick={() => setKind('all')}>{T.menuAll[l]}<small>{all.length}</small></button>
              </div>
            )}
            <p>{T.swapNear[l]}</p>
          </div>
          <label className="sw-hide">
            <input type="checkbox" checked={hide} onChange={e => setHide(e.target.checked)} />
            <span className="sw-box" aria-hidden><Check size={16} strokeWidth={3} /></span>
            <span><b>{T.hideDish[l]}</b><small>{T.hideDishSub[l]}</small></span>
          </label>
        </header>
        <div className="sw-body">
          {pics.length > 0 && (
            <ul className="sw-grid">
              {pics.map(({ d, has, diff }) => (
                <li key={d.id}>
                  <button type="button" className="sw-card" onClick={() => onPick(d, hide)}>
                    <span className="sw-pic"><DishThumb dish={d} sizes="(max-width: 700px) 45vw, 220px" kcalWord={T.kcal[l]} /></span>
                    <span className="sw-meta">{T.mealName[d.mealType]?.[l]}</span>
                    <b>{d.name[l]}</b>
                    <span className="sw-kcal">{numbers(d)}</span>
                    <Diff diff={diff} />
                    {has.length > 0 && <small className="sw-has">{T.contains[l]}: {has.join(', ').toLowerCase()}</small>}
                  </button>
                </li>
              ))}
            </ul>
          )}
          {plain.length > 0 && (
            <ul className="sw-rows">
              {plain.map(({ d, has, diff }) => (
                <li key={d.id}>
                  <button type="button" className="sw-row" onClick={() => onPick(d, hide)}>
                    <span className="sw-row-text">
                      <span className="sw-meta">{T.mealName[d.mealType]?.[l]}</span>
                      <b>{d.name[l]}</b>
                      <span className="sw-kcal">{numbers(d)}</span>
                      {has.length > 0 && <small className="sw-has">{T.contains[l]}: {has.join(', ').toLowerCase()}</small>}
                    </span>
                    <Diff diff={diff} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
