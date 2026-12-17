'use client';

import React, { useEffect, useRef } from 'react';
import Link from 'next/link';
import { ArrowRight, X } from 'lucide-react';
import { dishHref } from '@/lib/i18n';
import { Dish, Locale } from '@/types';
import { DishPic, hasPic } from './DishPic';
import { T } from './orderData';

/** "Chicken fillet — 130 g" -> "Chicken fillet" (the database keeps weights inside the ingredient lines) */
const plainIngredient = (x: string) => x.replace(/\s*[—–]\s*[\d.,]+\s*(გ|მლ|г|мл|g|ml)\.?\s*$/i, '').trim();

interface Props { dish: Dish; locale: Locale; onClose: () => void; onOrder: () => void }

/** One dish from the home menu: the whole tray, what is in it, and its numbers. */
export function DishCard({ dish, locale: l, onClose, onOrder }: Props) {
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const back = document.activeElement as HTMLElement | null; // the dish that was pressed gets the focus back
    close.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    const scroll = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = scroll;
      back?.focus?.();
    };
  }, [onClose]);

  const pic = hasPic(dish);
  const m = dish.macros;
  const items = dish.ingredients[l].map(plainIngredient).filter(Boolean);
  const facts: [string, string][] = [
    [T.kcal[l], String(m.calories)],
    [T.homeProtein[l], `${Math.round(m.protein)} ${T.grams[l]}`],
    [T.homeFat[l], `${Math.round(m.fat)} ${T.grams[l]}`],
    [T.homeCarbs[l], `${Math.round(m.carbs)} ${T.grams[l]}`],
  ];

  return (
    <div className="ord-sheet-back" onClick={onClose} role="presentation">
      <div className={`dc${pic ? '' : ' nopic'}`} role="dialog" aria-modal="true" aria-labelledby="dc-title" onClick={e => e.stopPropagation()}>
        <button ref={close} type="button" className="dc-x" onClick={onClose} aria-label="Close"><X size={20} /></button>
        {pic && <div className="dc-photo"><div className="dc-pic"><DishPic dish={dish} sizes="(max-width: 760px) 90vw, 480px" priority /></div></div>}
        <div className="dc-body">
          <span>{T.mealName[dish.mealType]?.[l]}{m.weightGrams > 0 && `, ${m.weightGrams} ${T.grams[l]}`}</span>
          <h3 id="dc-title">{dish.name[l]}</h3>
          {dish.description?.[l] && <p className="dc-desc">{dish.description[l]}</p>}
          <dl>
            {facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
          </dl>
          {items.length > 0 && (
            <>
              <h4>{T.ingredients[l]}</h4>
              <p>{items.join(', ')}.</p>
            </>
          )}
          <button type="button" className="st-btn" onClick={onOrder}>{T.homePickRation[l]}</button>
          <Link href={dishHref(l, dish)} className="dc-page">{T.dpPage[l]}<ArrowRight size={17} /></Link>
        </div>
      </div>
    </div>
  );
}
