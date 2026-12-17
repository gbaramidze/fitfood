'use client';

import React from 'react';
import Link from 'next/link';
import { ChevronRight, ZoomIn } from 'lucide-react';
import { Dish } from '@/types';
import { useLanguage } from '@/context/LanguageContext';
import { dishHref, lp } from '@/lib/i18n';
import { SiteHeader } from './SiteHeader';
import { SiteContacts } from './HomeLanding';
import { TRAY_DECOR, TableDecor } from './TableDecor';
import { DishPic, hasPic } from './DishPic';
import { T } from './orderData';
import './order.css';
import './site.css';

/** "Chicken fillet — 130 g" -> "Chicken fillet" (the database keeps weights inside the ingredient lines) */
const plain = (x: string) => x.replace(/\s*[—–]\s*[\d.,]+\s*(გ|მლ|г|мл|g|ml)\.?\s*$/i, '').trim();

/** /{lang}/menu/{slug}: one dish on a page of its own — the tray, what is in it, its numbers, and the way to a ration. */
export function DishPage({ dish: d, related }: { dish: Dish; related: Dish[] }) {
  const { locale: l } = useLanguage();
  const m = d.macros;
  const items = d.ingredients[l].map(plain).filter(Boolean);
  const facts: [string, string][] = [
    [T.kcal[l], String(m.calories)],
    [T.homeProtein[l], `${Math.round(m.protein)} ${T.grams[l]}`],
    [T.homeFat[l], `${Math.round(m.fat)} ${T.grams[l]}`],
    [T.homeCarbs[l], `${Math.round(m.carbs)} ${T.grams[l]}`],
  ];

  return (
    <div className="ord-root">
      <SiteHeader active="menu" />
      <main className="dpg">
        <nav className="dpg-crumbs" aria-label="Breadcrumb">
          <ol>
            <li><Link href={lp(l)}>Fitness Food</Link><ChevronRight size={14} aria-hidden /></li>
            <li><Link href={lp(l, '/menu')}>{T.mpTitle[l]}</Link><ChevronRight size={14} aria-hidden /></li>
            <li aria-current="page">{d.name[l]}</li>
          </ol>
        </nav>

        <article className="dpg-main" aria-labelledby="dpg-title">
          <div className="dpg-photo">
            <TableDecor items={TRAY_DECOR} />
            {hasPic(d) ? <div className="dc-pic"><DishPic dish={d} sizes="(max-width: 760px) 90vw, 600px" priority /></div> : <span className="dpg-kcal">{m.calories}<small>{T.kcal[l]}</small></span>}
          </div>
          <div className="dpg-body">
            <span className="dpg-kind">{T.mealName[d.mealType]?.[l]}{m.weightGrams > 0 && ` · ${m.weightGrams} ${T.grams[l]}`}</span>
            <h1 id="dpg-title">{d.name[l]}</h1>
            {d.description[l] && <p className="dpg-desc">{d.description[l]}</p>}
            <dl className="dpg-facts">
              {facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
            </dl>
            {items.length > 0 && (
              <>
                <h2>{T.ingredients[l]}</h2>
                <p>{items.join(', ')}.</p>
              </>
            )}
            {d.allergens.length > 0 && (
              <>
                <h2>{T.dpAllergens[l]}</h2>
                <p>{d.allergens.join(', ')}.</p>
              </>
            )}
            <div className="dpg-buy">
              <p>{T.dpInRation[l]}</p>
              <Link href={lp(l, '/#order')} className="st-btn">{T.homePickRation[l]}</Link>
            </div>
          </div>
        </article>

        {related.length > 0 && (
          <section className="dpg-more" aria-labelledby="dpg-more-title">
            <div className="st-menu-head">
              <h2 id="dpg-more-title">{T.dpMore[l]}</h2>
              <Link href={lp(l, '/menu')} className="st-text-btn">{T.dpBack[l]}</Link>
            </div>
            <ul className="st-grid">
              {related.map(r => (
                <li key={r.id}>
                  <DishLink dish={r} />
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
      <SiteContacts locale={l} />
    </div>
  );
}

/** A dish in a grid that leads to its own page; the magnifier in the corner says it opens. */
export function DishLink({ dish: d, priority }: { dish: Dish; priority?: boolean }) {
  const { locale: l } = useLanguage();
  return (
    <Link href={dishHref(l, d)} className="st-dish-btn">
      <figure className="st-dish">
        <div className="st-dish-img">
          <DishPic dish={d} sizes="(max-width: 700px) 50vw, 25vw" priority={priority} />
          <span className="st-zoom" aria-hidden><ZoomIn size={17} strokeWidth={2.2} /></span>
        </div>
        <figcaption>
          <span>{T.mealName[d.mealType]?.[l]}</span>
          <b>{d.name[l]}</b>
          <small>{T.dishProtein[l].replace('{kcal}', String(d.macros.calories)).replace('{p}', String(Math.round(d.macros.protein)))}</small>
        </figcaption>
      </figure>
    </Link>
  );
}
