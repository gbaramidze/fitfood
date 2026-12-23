'use client';

import React, { useEffect, useRef, useState } from 'react';
import { num } from '@/lib/admin/labels';

/** Validated on white: lightness, chroma and contrast pass; the first two also differ by line style. */
export const SERIES = { main: '#1c8a58', second: '#d97a1a', third: '#3a6fc4' } as const;

function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    if (!ref.current) return;
    const o = new ResizeObserver(e => setWidth(Math.round(e[0].contentRect.width)));
    o.observe(ref.current);
    return () => o.disconnect();
  }, []);
  return [ref, width] as const;
}

/** Round axis steps: 0, 200, 400 … */
function axis(max: number, count = 4): number[] {
  if (!(max > 0)) return [0, 1];
  const raw = max / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map(m => m * mag).find(s => s >= raw)!;
  const whole = max >= count ? Math.max(1, step) : step;
  const out: number[] = [];
  for (let v = 0; ; v += whole) {
    out.push(Math.round(v * 1000) / 1000);
    if (v >= max) return out;
  }
}
const short = (v: number) => num(v, Number.isInteger(v) ? 0 : 1);

const Legend: React.FC<{ items: { label: string; color: string; shape: 'bar' | 'tick' | 'line' | 'dash' }[] }> = ({ items }) => (
  <div className="ad-legend">{items.map(i => <span key={i.label}><i className={i.shape} style={{ '--c': i.color } as React.CSSProperties} />{i.label}</span>)}</div>
);

const Tip: React.FC<{ x: number; width: number; title: string; rows: [string, string][] }> = ({ x, width, title, rows }) => (
  <div className="ad-tip" style={x > width / 2 ? { right: Math.max(0, width - x + 14) } : { left: x + 14 }}>
    <b>{title}</b>
    {rows.map(([k, v]) => <span key={k}>{k}<em>{v}</em></span>)}
  </div>
);

export interface Column {
  key: string;
  /** under the axis */
  label: string;
  /** in the tooltip */
  title: string;
  value: number;
  /** the same day of the previous period */
  before?: number;
  rows?: [string, string][];
}

const PAD = { left: 44, right: 6, top: 18, bottom: 24 };

/** One measure over days, hours or weekdays, with an optional mark for the previous period. */
export const Columns: React.FC<{ data: Column[]; format: (v: number) => string; name: string; beforeName?: string; height?: number; label: string }> = ({ data, format, name, beforeName, height = 230, label }) => {
  const [ref, width] = useWidth();
  const [on, setOn] = useState<number | null>(null);
  const ticks = axis(Math.max(0, ...data.map(d => Math.max(d.value, beforeName ? d.before || 0 : 0))));
  const max = ticks[ticks.length - 1];
  const w = Math.max(0, width - PAD.left - PAD.right);
  const h = height - PAD.top - PAD.bottom;
  const slot = data.length ? w / data.length : 0;
  const bar = Math.max(2, Math.min(34, slot - Math.max(2, slot * 0.3)));
  const y = (v: number) => PAD.top + h - (Math.max(0, v) / max) * h;
  const every = Math.max(1, Math.ceil(data.length / Math.max(1, Math.floor(w / 58))));
  const top = data.reduce((best, d, i) => (d.value > (data[best]?.value ?? 0) ? i : best), 0);
  const d = on !== null ? data[on] : undefined;
  const move = (e: React.PointerEvent<SVGSVGElement>) => {
    const i = Math.floor((e.clientX - e.currentTarget.getBoundingClientRect().left - PAD.left) / slot);
    setOn(i >= 0 && i < data.length ? i : null);
  };
  return (
    <div className="ad-chart">
      {beforeName && <Legend items={[{ label: name, color: SERIES.main, shape: 'bar' }, { label: beforeName, color: '#7d8a81', shape: 'tick' }]} />}
      <div ref={ref} className="ad-chart-box" style={{ height }}>
        {width > 0 && (
          <svg width={width} height={height} role="img" aria-label={label} onPointerMove={move} onPointerDown={move} onPointerLeave={() => setOn(null)}>
            {ticks.map(v => (
              <g key={v}>
                <line x1={PAD.left} x2={width - PAD.right} y1={y(v)} y2={y(v)} className={v === 0 ? 'base' : 'grid'} />
                <text x={PAD.left - 8} y={y(v) + 4} textAnchor="end">{short(v)}</text>
              </g>
            ))}
            {on !== null && <rect x={PAD.left + on * slot} y={PAD.top} width={slot} height={h} className="hover" />}
            {data.map((c, i) => {
              const cx = PAD.left + (i + 0.5) * slot;
              const bh = (Math.max(0, c.value) / max) * h;
              const r = Math.min(4, bar / 2, bh);
              const x = cx - bar / 2;
              return (
                <g key={c.key}>
                  {bh > 0 && <path d={`M${x},${PAD.top + h}V${PAD.top + h - bh + r}q0,${-r} ${r},${-r}h${bar - 2 * r}q${r},0 ${r},${r}V${PAD.top + h}Z`} fill={SERIES.main} />}
                  {beforeName && c.before !== undefined && c.before > 0 && <line x1={cx - Math.min(slot / 2 - 1, bar / 2 + 3)} x2={cx + Math.min(slot / 2 - 1, bar / 2 + 3)} y1={y(c.before)} y2={y(c.before)} className="before" />}
                  {i % every === 0 && <text x={cx + 24 > width ? width : cx} y={height - 7} textAnchor={cx + 24 > width ? 'end' : 'middle'}>{c.label}</text>}
                </g>
              );
            })}
            {on === null && data[top]?.value > 0 && !(beforeName && (data[top].before || 0) > data[top].value) && (
              <text className="peak" x={Math.min(width - PAD.right - 26, Math.max(PAD.left + 26, PAD.left + (top + 0.5) * slot))} y={y(data[top].value) - 6} textAnchor="middle">{format(data[top].value)}</text>
            )}
          </svg>
        )}
        {d && (
          <Tip x={PAD.left + (on! + 0.5) * slot} width={width} title={d.title}
            rows={[[name, format(d.value)], ...(beforeName && d.before !== undefined ? [[beforeName, format(d.before)] as [string, string]] : []), ...(d.rows || [])]} />
        )}
      </div>
    </div>
  );
};

/** Two lines on one axis; the second one is dashed so it never depends on colour alone. */
export const Lines: React.FC<{ data: { key: string; label: string; title: string; a: number; b: number }[]; names: [string, string]; format: (v: number) => string; height?: number; label: string }> = ({ data, names, format, height = 230, label }) => {
  const [ref, width] = useWidth();
  const [on, setOn] = useState<number | null>(null);
  const ticks = axis(Math.max(0, ...data.flatMap(d => [d.a, d.b])));
  const max = ticks[ticks.length - 1];
  const w = Math.max(0, width - PAD.left - PAD.right - 8);
  const h = height - PAD.top - PAD.bottom;
  const x = (i: number) => PAD.left + 8 + (data.length > 1 ? (i / (data.length - 1)) * (w - 8) : w / 2);
  const y = (v: number) => PAD.top + h - (v / max) * h;
  const path = (f: 'a' | 'b') => data.map((d, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(d[f]).toFixed(1)}`).join('');
  const every = Math.max(1, Math.ceil(data.length / Math.max(1, Math.floor(w / 58))));
  const move = (e: React.PointerEvent<SVGSVGElement>) => {
    const p = e.clientX - e.currentTarget.getBoundingClientRect().left - PAD.left - 8;
    setOn(Math.min(data.length - 1, Math.max(0, Math.round((p / Math.max(1, w - 8)) * (data.length - 1)))));
  };
  const d = on !== null ? data[on] : undefined;
  return (
    <div className="ad-chart">
      <Legend items={[{ label: names[0], color: SERIES.main, shape: 'line' }, { label: names[1], color: SERIES.second, shape: 'dash' }]} />
      <div ref={ref} className="ad-chart-box" style={{ height }}>
        {width > 0 && (
          <svg width={width} height={height} role="img" aria-label={label} onPointerMove={move} onPointerDown={move} onPointerLeave={() => setOn(null)}>
            {ticks.map(v => (
              <g key={v}>
                <line x1={PAD.left} x2={width - PAD.right} y1={y(v)} y2={y(v)} className={v === 0 ? 'base' : 'grid'} />
                <text x={PAD.left - 8} y={y(v) + 4} textAnchor="end">{short(v)}</text>
              </g>
            ))}
            {data.map((c, i) => i % every === 0 && <text key={c.key} x={x(i) + 24 > width ? width : x(i)} y={height - 7} textAnchor={x(i) + 24 > width ? 'end' : 'middle'}>{c.label}</text>)}
            {on !== null && <line x1={x(on)} x2={x(on)} y1={PAD.top} y2={PAD.top + h} className="cross" />}
            <path d={path('b')} fill="none" stroke={SERIES.second} strokeWidth={2} strokeDasharray="6 4" strokeLinejoin="round" />
            <path d={path('a')} fill="none" stroke={SERIES.main} strokeWidth={2} strokeLinejoin="round" />
            {d && on !== null && <>
              <circle cx={x(on)} cy={y(d.b)} r={5} fill={SERIES.second} className="dot" />
              <circle cx={x(on)} cy={y(d.a)} r={5} fill={SERIES.main} className="dot" />
            </>}
          </svg>
        )}
        {d && on !== null && <Tip x={x(on)} width={width} title={d.title} rows={[[names[0], format(d.a)], [names[1], format(d.b)]]} />}
      </div>
    </div>
  );
};

/** Named bars, longest first. */
export const Bars: React.FC<{ rows: { key: string; name: string; value: number; note?: string }[]; format: (v: number) => string }> = ({ rows, format }) => {
  const max = Math.max(1e-9, ...rows.map(r => r.value));
  return (
    <ul className="ad-bars">
      {rows.map(r => (
        <li key={r.key}>
          <span className="ad-bars-name">{r.name}</span>
          <span className="ad-bars-value">{format(r.value)}{r.note && <i>{r.note}</i>}</span>
          <span className="ad-bars-track" aria-hidden><i style={{ width: `${Math.max(0, (r.value / max) * 100)}%` }} /></span>
        </li>
      ))}
    </ul>
  );
};

/** The usual spread of a day's sales with the expected value marked on it. */
export const Range: React.FC<{ low: number; high: number; expected: number; max: number }> = ({ low, high, expected, max }) => {
  const at = (v: number) => `${Math.min(100, (v / Math.max(1, max)) * 100)}%`;
  return (
    <span className="ad-range">
      <span className="ad-range-track" aria-hidden>
        <i style={{ left: at(low), right: `calc(100% - ${at(high)})` }} />
        <b style={{ left: at(expected) }} />
      </span>
      <span className="ad-range-text">{low === high ? num(low) : `${num(low)}–${num(high)}`}</span>
    </span>
  );
};
