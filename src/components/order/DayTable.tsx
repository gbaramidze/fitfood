'use client';

import React, { useMemo } from 'react';
import { ZoomIn } from 'lucide-react';
import { Dish, Locale } from '@/types';
import { dishPhoto } from '@/data/dishPhotos';
import { buildMenu } from '@/lib/rationRotation';
import { T } from './orderData';

/** One day for these calories, made only of dishes that have a studio photo. */
export function useExampleDay(dishes: Dish[], date: Date, meals: number, calories: number): Dish[] {
  return useMemo(() => {
    const shot = dishes.filter(d => dishPhoto(d.id));
    return shot.length ? buildMenu(date, meals, shot, calories).map(m => m.dish) : [];
  }, [dishes, date, meals, calories]);
}

/** A row this short (sum of width / height) keeps its size instead of blowing its containers up. */
const MIN_ROW = 3.5;
const ratio = (d?: Dish) => {
  const p = d && dishPhoto(d.id);
  return p ? p.width / p.height : 1.3;
};

interface Props {
  locale: Locale; day: Dish[]; meals: number; loading?: boolean; small?: boolean;
  /** each tray opens its card; on a phone the trays become a two-column grid with words under each */
  onOpen?: (dish: Dish) => void;
}

/** Every container of one day, whole, on the table. Containers in a row share one height and fill the row. */
export function DayTable({ locale: l, day, meals, loading, small, onOpen }: Props) {
  const count = day.length || meals;
  const first = small ? count : count <= 3 ? 2 : Math.floor(count / 2);
  const all = Array.from({ length: count }, (_, i) => i);
  const rows = [all.slice(0, first), all.slice(first)].filter(r => r.length);
  return (
    <div className={`st-table${small ? ' small' : ''}${onOpen ? ' open' : ''}`} aria-busy={loading}>
      {rows.map((row, r) => {
        const total = Math.max(small ? 5.2 : MIN_ROW, row.reduce((a, i) => a + ratio(day[i]), 0));
        return (
          <div key={r} className="st-table-row" style={{ '--gaps': row.length - 1 } as React.CSSProperties}>
            {row.map(i => {
              const d = day[i];
              const photo = d && dishPhoto(d.id);
              const pic = photo
                // eslint-disable-next-line @next/next/no-img-element
                ? <img src={photo.src} alt="" width={photo.width} height={photo.height} decoding="async" />
                : <i aria-hidden />;
              const desc = d?.description?.[l];
              const body = (
                <>
                  {onOpen && d ? <span className="st-table-pic">{pic}<span className="st-zoom" aria-hidden><ZoomIn size={17} strokeWidth={2.2} /></span></span> : pic}
                  {d && (
                    <figcaption>
                      <span>{T.mealName[d.mealType]?.[l]} · {d.macros.calories} {T.kcal[l]}</span>
                      <b>{d.name[l]}</b>
                      {onOpen && desc ? <em>{desc}</em> : <small>{d.macros.calories} {T.kcal[l]}</small>}
                    </figcaption>
                  )}
                </>
              );
              return (
                <figure key={`${i}-${d?.id ?? ''}`} style={{ '--share': (ratio(d) / total).toFixed(4), animationDelay: `${i * 45}ms` } as React.CSSProperties}>
                  {onOpen && d
                    ? <button type="button" className="st-table-btn" onClick={() => onOpen(d)} aria-haspopup="dialog">{body}</button>
                    : body}
                </figure>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}
