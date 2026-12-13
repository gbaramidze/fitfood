'use client';

import React, { useEffect } from 'react';

/**
 * The kitchen table seen from above, like the dish photos: real ingredients lying around the trays
 * (cherry tomato, lemon, cucumber, rosemary, spinach, bell pepper, chili, peppercorns) and quiet geometry under them.
 * Everything is decoration (aria-hidden). Layers shift a little with the mouse, each by its own depth.
 */

export type Photo = 'tomato' | 'lemon' | 'cucumber' | 'rosemary' | 'spinach' | 'lettuce' | 'bellpepper' | 'chili' | 'pepper1' | 'pepper2' | 'pepper3';
export type DecorKind = Photo | 'disc' | 'ring' | 'dots' | 'half';
/** x / y in % of the container, s = width in units (1 unit = 1px on desktop), r = rotation, z = mouse depth in px, top = above the trays */
export type DecorItem = { k: DecorKind; x: number; y: number; s: number; r?: number; z?: number; top?: boolean; sway?: boolean };

/** real photos, cut out (sources and licences: src/data/photoCredits.ts, page /credits) */
const PHOTOS: Photo[] = ['tomato', 'lemon', 'cucumber', 'rosemary', 'spinach', 'lettuce', 'bellpepper', 'chili', 'pepper1', 'pepper2', 'pepper3'];
const isPhoto = (k: DecorKind): k is Photo => (PHOTOS as string[]).includes(k);

function Shape({ k }: { k: DecorKind }) {
  if (isPhoto(k)) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={`/images/decor/${k}.webp`} alt="" draggable={false} decoding="async" loading="lazy" />;
  }
  switch (k) {
    case 'disc':
      return <svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="currentColor" /></svg>;
    case 'ring':
      return <svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="49" fill="none" stroke="currentColor" strokeWidth="1" vectorEffect="non-scaling-stroke" /></svg>;
    case 'dots':
      return (
        <svg viewBox="0 0 100 100">
          {Array.from({ length: 25 }, (_, i) => <circle key={i} cx={10 + (i % 5) * 20} cy={10 + Math.floor(i / 5) * 20} r="3.2" fill="currentColor" />)}
        </svg>
      );
    case 'half':
      return <svg viewBox="0 0 100 50"><path d="M0 50A50 50 0 0 1 100 50Z" fill="currentColor" /></svg>;
  }
}

/* one mouse listener for the whole page: --px / --py from -1 to 1 on <html> */
let listeners = 0;
let frame = 0;
const onMove = (e: PointerEvent) => {
  cancelAnimationFrame(frame);
  frame = requestAnimationFrame(() => {
    const s = document.documentElement.style;
    s.setProperty('--px', ((e.clientX / window.innerWidth) * 2 - 1).toFixed(3));
    s.setProperty('--py', ((e.clientY / window.innerHeight) * 2 - 1).toFixed(3));
  });
};

export function TableDecor({ items, className }: { items: DecorItem[]; className?: string }) {
  useEffect(() => {
    if (!window.matchMedia('(pointer: fine)').matches || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (listeners++ === 0) window.addEventListener('pointermove', onMove, { passive: true });
    return () => {
      if (--listeners === 0) window.removeEventListener('pointermove', onMove);
    };
  }, []);

  return (
    <div className={`td${className ? ` ${className}` : ''}`} aria-hidden>
      {items.map((d, i) => (
        <span
          key={i}
          className={`td-i td-${d.k}${isPhoto(d.k) ? ' food' : ''}${d.top ? ' top' : ''}${d.sway ? ' sway' : ''}`}
          style={{ left: `${d.x}%`, top: `${d.y}%`, '--s': d.s, '--r': `${d.r ?? 0}deg`, '--z': d.z ?? 0, '--t': `${8 + (i % 4) * 1.7}s` } as React.CSSProperties}
        >
          <Shape k={d.k} />
        </span>
      ))}
    </div>
  );
}

/* ── arrangements ── */

/** around the six trays in the home hero (positions in % of the tray spread) */
export const HERO_DECOR: DecorItem[] = [
  { k: 'disc', x: 6, y: 4, s: 620, z: 4 },
  { k: 'ring', x: -14, y: 46, s: 330, z: 8 },
  { k: 'dots', x: 90, y: 84, s: 92, z: 6 },
  { k: 'half', x: -9, y: 51, s: 46, r: -90, z: 10 },
  { k: 'spinach', x: -15, y: 16, s: 150, r: -18, z: 12 },
  { k: 'rosemary', x: 72, y: -14, s: 74, r: 74, z: 16, top: true, sway: true },
  { k: 'tomato', x: 41, y: 33, s: 50, z: 22, top: true },
  { k: 'tomato', x: 96, y: 29, s: 42, r: 130, z: 18 },
  { k: 'bellpepper', x: 93, y: 52, s: 78, r: 24, z: 14 },
  { k: 'lemon', x: -8, y: 82, s: 96, r: -24, z: 12 },
  { k: 'cucumber', x: 48, y: 93, s: 64, z: 14, top: true },
  { k: 'chili', x: 70, y: 99, s: 132, r: -8, z: 16 },
  { k: 'pepper1', x: 41, y: 60, s: 40, r: 10, z: 24, top: true },
  { k: 'pepper3', x: 96, y: 7, s: 13, z: 20 },
  { k: 'pepper2', x: -5, y: 64, s: 30, r: 40, z: 20 },
];

/** a smaller still life around one or two trays on the other pages (positions in % of the tray box) */
export const TRAY_DECOR: DecorItem[] = [
  { k: 'disc', x: 8, y: -4, s: 440, z: 4 },
  { k: 'ring', x: -16, y: 38, s: 250, z: 8 },
  { k: 'dots', x: 86, y: 86, s: 72, z: 6 },
  { k: 'half', x: 95, y: 18, s: 40, r: 90, z: 10 },
  { k: 'spinach', x: -16, y: 2, s: 116, r: -14, z: 12 },
  { k: 'rosemary', x: 58, y: -22, s: 62, r: 70, z: 16, top: true, sway: true },
  { k: 'tomato', x: 86, y: 64, s: 44, z: 20, top: true },
  { k: 'lemon', x: -6, y: 76, s: 76, r: -20, z: 12 },
  { k: 'pepper1', x: 40, y: 92, s: 36, r: 8, z: 22, top: true },
];

/** the menu page has no trays in its band: a few things on the table to the right of the title */
export const MENU_DECOR: DecorItem[] = [
  { k: 'disc', x: 44, y: -34, s: 360, z: 4 },
  { k: 'ring', x: 43, y: 26, s: 220, z: 8 },
  { k: 'half', x: 66, y: 14, s: 36, r: 24, z: 10 },
  { k: 'lettuce', x: 56, y: 2, s: 110, r: -34, z: 14, sway: true },
  { k: 'tomato', x: 51, y: 56, s: 44, z: 20 },
  { k: 'lemon', x: 44.5, y: 52, s: 68, r: -16, z: 12 },
  { k: 'cucumber', x: 60, y: 60, s: 52, z: 18 },
  { k: 'pepper1', x: 57, y: 44, s: 36, r: -10, z: 22 },
];
