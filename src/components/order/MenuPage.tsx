'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { Search, X } from 'lucide-react';
import { Dish, MealType } from '@/types';
import { useLanguage } from '@/context/LanguageContext';
import { useRationDishes } from '@/lib/rationDishesService';
import { SiteHeader } from './SiteHeader';
import { SiteContacts } from './HomeLanding';
import { DishCard } from './DishCard';
import { MENU_DECOR, TableDecor } from './TableDecor';
import { DishPic, hasPic } from './DishPic';
import { CONTACT, T } from './orderData';
import './order.css';
import './site.css';

const KINDS: MealType[] = ['breakfast', 'lunch', 'dinner', 'snack', 'dessert', 'smoothie'];
type Sort = 'menu' | 'kcal' | 'protein';

const fill = (text: string, values: Record<string, string | number>) =>
  text.replace(/\{(\w+)\}/g, (_, k) => String(values[k] ?? ''));

/** /menu: every dish of the rations, with photos, numbers and what is inside. */
export function MenuPage() {
  const { locale: l } = useLanguage();
  const { dishes, status } = useRationDishes();
  const [kind, setKind] = useState<MealType | 'all'>('all');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<Sort>('menu');
  const [open, setOpen] = useState<Dish | null>(null);

  // the packaged snacks (an apple, nuts) are not cooked dishes and stay out of the menu
  const menu = useMemo(() => dishes.filter(d => !d.id.startsWith('dish-sn-')), [dishes]);
  const kinds = useMemo(() => KINDS.filter(k => menu.some(d => d.mealType === k)), [menu]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = menu.filter(d =>
      (kind === 'all' || d.mealType === kind) &&
      (!q || [d.name[l], d.name.ru, d.name.en, d.name.ka, ...d.ingredients[l]].some(x => x?.toLowerCase().includes(q)))
    );
    if (sort === 'kcal') return [...list].sort((a, b) => a.macros.calories - b.macros.calories);
    if (sort === 'protein') return [...list].sort((a, b) => b.macros.protein - a.macros.protein);
    // menu order: by meal of the day
    return [...list].sort((a, b) => KINDS.indexOf(a.mealType) - KINDS.indexOf(b.mealType));
  }, [menu, kind, query, sort, l]);

  const withPic = shown.filter(hasPic);
  const rest = shown.filter(d => !hasPic(d));

  const kcals = menu.map(d => d.macros.calories).filter(Boolean);
  const maxProtein = Math.max(0, ...menu.map(d => Math.round(d.macros.protein)));

  return (
    <div className="ord-root">
      <SiteHeader active="menu" />
      <main className="mp">
        <section className="mp-head" aria-labelledby="mp-title">
          <TableDecor items={MENU_DECOR} className="mp-decor" />
          <div className="mp-head-in">
            <div>
              <h1 id="mp-title">{T.mpTitle[l]}</h1>
              <p>{fill(T.mpSub[l], { n: menu.length || '…' })}</p>
            </div>
            {menu.length > 0 && (
              <dl className="hx-facts mp-facts">
                <div><dt>{T.mpFactDishes[l]}</dt><dd>{menu.length}</dd></div>
                <div><dt>{T.mpFactKcal[l]}</dt><dd>{Math.min(...kcals)}–{Math.max(...kcals)}</dd></div>
                <div><dt>{T.mpFactProtein[l]}</dt><dd>{maxProtein} {T.grams[l]}</dd></div>
              </dl>
            )}
          </div>
        </section>

        {/* the tools stay under the header while scrolling */}
        <div className="mp-bar">
          <div className="mp-bar-in">
            <div className="st-kinds mp-kinds" role="group" aria-label={T.mpTitle[l]}>
              {(['all', ...kinds] as const).map(k => (
                <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)}>
                  {k === 'all' ? T.menuAll[l] : T.mealName[k]?.[l] ?? k}
                  <small>{k === 'all' ? menu.length : menu.filter(d => d.mealType === k).length}</small>
                </button>
              ))}
            </div>
            <div className="mp-tools">
              <label className="mp-search">
                <Search size={18} aria-hidden />
                <input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder={T.mpSearch[l]} aria-label={T.mpSearch[l]} />
                {query && <button type="button" onClick={() => setQuery('')} aria-label="Clear"><X size={16} /></button>}
              </label>
              <label className="mp-sort">
                <span>{T.mpSort[l]}</span>
                <select value={sort} onChange={e => setSort(e.target.value as Sort)}>
                  <option value="menu">{T.mpSortMenu[l]}</option>
                  <option value="kcal">{T.mpSortKcal[l]}</option>
                  <option value="protein">{T.mpSortProtein[l]}</option>
                </select>
              </label>
            </div>
          </div>
        </div>

        <div className="mp-body">
          {status === 'loading' && <p className="mp-note">{T.loadingMenu[l]}</p>}
          {status === 'error' && <p className="mp-note">{T.menuError[l]} <a href={CONTACT.phoneHref}>{CONTACT.phone}</a></p>}
          {status === 'ready' && shown.length === 0 && <p className="mp-note">{T.mpNone[l]}</p>}

          {withPic.length > 0 && (
            <ul className="st-grid mp-grid">
              {withPic.map((d, i) => (
                <li key={d.id}>
                  <button type="button" className="st-dish-btn" onClick={() => setOpen(d)} aria-haspopup="dialog">
                    <figure className="st-dish">
                      <div className="st-dish-img"><DishPic dish={d} sizes="(max-width: 700px) 50vw, 25vw" priority={i < 4} /></div>
                      <figcaption>
                        <span>{T.mealName[d.mealType]?.[l]}</span>
                        <b>{d.name[l]}</b>
                        <small>{fill(T.dishProtein[l], { kcal: d.macros.calories, p: Math.round(d.macros.protein) })}</small>
                      </figcaption>
                    </figure>
                  </button>
                </li>
              ))}
            </ul>
          )}

          {rest.length > 0 && (
            <section className="mp-more" aria-labelledby="mp-more-title">
              <h2 id="mp-more-title">{T.mpMore[l]}</h2>
              <table>
                <thead>
                  <tr>
                    <th scope="col">{T.mpDish[l]}</th>
                    <th scope="col">{T.kcal[l]}</th>
                    <th scope="col" title={T.homeProtein[l]}>{T.mpP[l]}</th>
                    <th scope="col" title={T.homeFat[l]}>{T.mpF[l]}</th>
                    <th scope="col" title={T.homeCarbs[l]}>{T.mpC[l]}</th>
                  </tr>
                </thead>
                <tbody>
                  {rest.map(d => (
                    <tr key={d.id}>
                      <th scope="row">
                        <button type="button" onClick={() => setOpen(d)} aria-haspopup="dialog">
                          <small>{T.mealName[d.mealType]?.[l]}</small>
                          {d.name[l]}
                        </button>
                      </th>
                      <td>{d.macros.calories}</td>
                      <td>{Math.round(d.macros.protein)}</td>
                      <td>{Math.round(d.macros.fat)}</td>
                      <td>{Math.round(d.macros.carbs)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}
        </div>

        <section className="mp-cta" aria-labelledby="mp-cta-title">
          <div>
            <h2 id="mp-cta-title">{T.mpCtaTitle[l]}</h2>
            <p>{T.mpCtaText[l]}</p>
          </div>
          <Link href="/#order" className="st-btn">{T.homePickRation[l]}</Link>
        </section>
      </main>
      <SiteContacts locale={l} />

      {open && <DishCard dish={open} locale={l} onClose={() => setOpen(null)} onOrder={() => { window.location.href = '/#order'; }} />}
    </div>
  );
}
