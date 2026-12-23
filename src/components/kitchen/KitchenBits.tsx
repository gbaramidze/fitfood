'use client';

import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, LayoutGrid, List, X } from 'lucide-react';
import { LazyProductImage } from '@/components/partner/LazyProductImage';
import { useKitchen } from '@/context/KitchenContext';
import { isCutout } from '@/data/dishPhotos';
import { SpoilageInfo } from '@/lib/kitchenPlanHelper';

/** Big thumb-sized tick. `label` is the action word, e.g. "მომზადებულია". */
export const TickButton: React.FC<{
  done: boolean;
  label: string;
  doneLabel?: string;
  onToggle: () => void;
  disabled?: boolean;
}> = ({ done, label, doneLabel, onToggle, disabled }) => (
  <button
    type="button"
    className={`kt-tick ${done ? 'is-done' : ''}`}
    onClick={onToggle}
    disabled={disabled}
    aria-pressed={done}
  >
    <span className="kt-tick-box" aria-hidden="true">
      <Check size={22} strokeWidth={3.2} />
    </span>
    <span className="kt-tick-label">{done ? doneLabel || label : label}</span>
  </button>
);

export const ProgressBar: React.FC<{ done: number; total: number; label?: string }> = ({ done, total, label }) => {
  const pct = total > 0 ? Math.round((done / total) * 100) : 0;
  return (
    <div className="kt-progress" role="progressbar" aria-valuenow={done} aria-valuemin={0} aria-valuemax={total}>
      <div className="kt-progress-track">
        <div className="kt-progress-fill" style={{ width: `${pct}%` }} />
      </div>
      <span className="kt-progress-text">
        {label ? `${label} ` : ''}
        <b>{done}</b> / {total}
      </span>
    </div>
  );
};

export const SPOIL_LABEL: Record<SpoilageInfo['level'], string> = {
  none: '',
  watch: 'დააკვირდით',
  high: 'ყურადღება',
  stale: 'არ მოამზადოთ',
};

/** Spoilage / stale warning with the reasons behind it, so the kitchen sees why a number was cut. */
export const SpoilNote: React.FC<{ spoilage: SpoilageInfo; stockNow: number; reduced: boolean }> = ({ spoilage, stockNow, reduced }) => {
  if (spoilage.level === 'none' || spoilage.reasons.length === 0) return null;
  return (
    <div className={`kt-spoil kt-spoil-${spoilage.level}`}>
      <span className="kt-spoil-tag">{SPOIL_LABEL[spoilage.level]}</span>
      <ul>
        {spoilage.reasons.map(r => (
          <li key={r}>{r}</li>
        ))}
        {reduced && spoilage.factor < 1 && spoilage.factor > 0 && (
          <li>პროგნოზი შემცირებულია {Math.round((1 - spoilage.factor) * 100)}%-ით</li>
        )}
        {spoilage.level === 'stale' && stockNow > 0 && <li>დარბაზში დარჩენილია {stockNow} ც — ჩამოწერის რისკი</li>}
      </ul>
    </div>
  );
};

/** Compact list / large cards. One setting for the cooking list and the halls. */
export const ViewToggle: React.FC = () => {
  const { view, setView } = useKitchen();
  return (
    <div className="kt-view-toggle" role="group" aria-label="ხედი">
      <button type="button" className={view === 'list' ? 'is-active' : ''} aria-pressed={view === 'list'} onClick={() => setView('list')}>
        <List size={20} aria-hidden="true" /> სია
      </button>
      <button type="button" className={view === 'cards' ? 'is-active' : ''} aria-pressed={view === 'cards'} onClick={() => setView('cards')}>
        <LayoutGrid size={20} aria-hidden="true" /> ბარათები
      </button>
    </div>
  );
};

/** One dish as a line of the compact list: photo, name with details, quantity, tick. */
export const CompactRow: React.FC<{
  photo: React.ReactNode;
  title: string;
  isNew?: boolean;
  warn?: string;
  qty: number;
  unit: string;
  done: boolean;
  tickLabel: string;
  /** no handler = nothing to do for this dish, so no tick */
  onToggle?: () => void;
  children?: React.ReactNode;
}> = ({ photo, title, isNew, warn, qty, unit, done, tickLabel, onToggle, children }) => (
  <article className={`kt-compact ${done ? 'is-done' : ''} ${onToggle ? '' : 'is-enough'}`}>
    {photo}
    <div className="kt-compact-text">
      <h4 className="kt-compact-title">
        {title} {isNew && <NewTag />}
      </h4>
      {children}
      {warn && <div className="kt-warn-line">⚠ {warn}</div>}
    </div>
    <div className="kt-compact-qty">{qty}<small> {unit}</small></div>
    {onToggle ? (
      <button type="button" className={`kt-tick kt-tick-only ${done ? 'is-done' : ''}`} onClick={onToggle} aria-pressed={done} aria-label={`${title} — ${tickLabel}`}>
        <span className="kt-tick-box" aria-hidden="true"><Check size={22} strokeWidth={3.2} /></span>
      </button>
    ) : (
      <span className="kt-tick-only" />
    )}
  </article>
);

/** Marks a dish that was just put on sale and is planned as a trial, not from sales history. */
export const NewTag: React.FC = () => <span className="kt-new-tag">✨ ახალი · საცდელად</span>;

export const EmptyState: React.FC<{ icon: string; title: string; hint?: string }> = ({ icon, title, hint }) => (
  <div className="kt-empty">
    <div className="kt-empty-icon" aria-hidden="true">{icon}</div>
    <div className="kt-empty-title">{title}</div>
    {hint && <div className="kt-empty-hint">{hint}</div>}
  </div>
);

export const MONTHS_KA = [
  'იანვარი', 'თებერვალი', 'მარტი', 'აპრილი', 'მაისი', 'ივნისი',
  'ივლისი', 'აგვისტო', 'სექტემბერი', 'ოქტომბერი', 'ნოემბერი', 'დეკემბერი',
];

export const formatDateKa = (d: Date, weekday: string) => `${weekday}, ${d.getDate()} ${MONTHS_KA[d.getMonth()]}`;

/**
 * Dish photo, the same one the site shows. A dish without a real photo gets its category icon:
 * LazyProductImage without a `src` would show a stand-in picture of another dish.
 * Tap to enlarge — handy for checking plating on a tablet propped up in the kitchen.
 */
export const DishPhoto: React.FC<{
  productId?: string;
  src?: string;
  alt: string;
  icon?: string;
  size?: 'sm' | 'md' | 'lg';
}> = ({ productId, src, alt, icon = '🍽️', size = 'md' }) => {
  const { dishImage } = useKitchen();
  const [open, setOpen] = useState(false);
  const image = src || dishImage(productId);

  if (!image) {
    return <div className={`kt-photo kt-photo-${size} kt-photo-empty`} aria-hidden="true">{icon}</div>;
  }

  const cutout = isCutout(image) ? ' is-cutout' : '';

  return (
    <>
      <button type="button" className={`kt-photo kt-photo-${size}${cutout}`} onClick={() => setOpen(true)} aria-label={`${alt} — გადიდება`}>
        <LazyProductImage productId={productId || alt} src={image} alt={alt} sizes="160px" />
      </button>
      {open &&
        createPortal(
          <div className="kt-portal kt-lightbox" onClick={() => setOpen(false)} role="dialog" aria-modal="true" aria-label={alt}>
            <div className={`kt-lightbox-frame${cutout}`} onClick={e => e.stopPropagation()}>
              <LazyProductImage productId={productId || alt} src={image} alt={alt} sizes="90vw" />
            </div>
            <div className="kt-lightbox-caption">{alt}</div>
            <button type="button" className="kt-icon-btn kt-lightbox-close" onClick={() => setOpen(false)} aria-label="დახურვა">
              <X size={26} />
            </button>
          </div>,
          document.body
        )}
    </>
  );
};
