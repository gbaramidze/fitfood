'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX, X } from 'lucide-react';
import { Locale } from '@/types';
import { T } from './orderData';

/** Four dishes from the menu, filmed from chopping to packing. */
const STORIES = [
  { file: 'Italian Balance', title: 'Italian Balance', poster: 0 },
  { file: 'Tuna Energy', title: 'Tuna Energy', poster: 1 },
  { file: 'hake royale', title: 'Hake Royale', poster: 2 },
  { file: 'mexican balance', title: 'Mexican Balance', poster: 3 },
];

const SEEN_KEY = 'ff-stories-seen';
const src = (file: string) => `/video/${encodeURIComponent(`${file} 9x16.mp4`)}`;
const poster = (n: number) => `/images/home/reel-${n}.webp`;

/** Small rounded squares above the hero; a press opens the film full screen, one after another, like stories. */
export function Stories({ locale: l, onOrder }: { locale: Locale; onOrder: () => void }) {
  const [open, setOpen] = useState<number | null>(null);
  const [seen, setSeen] = useState<string[]>([]);
  const tiles = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    try { setSeen(JSON.parse(localStorage.getItem(SEEN_KEY) || '[]')); } catch { /* private mode */ }
  }, []);

  const markSeen = useCallback((file: string) => {
    setSeen(prev => {
      if (prev.includes(file)) return prev;
      const next = [...prev, file];
      try { localStorage.setItem(SEEN_KEY, JSON.stringify(next)); } catch { /* private mode */ }
      return next;
    });
  }, []);

  const close = useCallback((last: number) => {
    setOpen(null);
    tiles.current[last]?.focus({ preventScroll: true });
  }, []);

  return (
    <>
      <ul className="hx-stories" aria-label={T.reelsTitle[l]}>
        {STORIES.map((s, i) => (
          <li key={s.file}>
            <button
              type="button" ref={el => { tiles.current[i] = el; }} className={`hx-story${seen.includes(s.file) ? ' seen' : ''}`}
              onClick={() => setOpen(i)} aria-haspopup="dialog" aria-label={s.title}
            >
              <span className="hx-story-ring">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={poster(s.poster)} alt="" width={74} height={74} decoding="async" />
              </span>
            </button>
          </li>
        ))}
      </ul>
      {open !== null && (
        <StoryViewer
          locale={l} start={open} onSeen={markSeen} onClose={close}
          onOrder={() => { setOpen(null); onOrder(); }}
        />
      )}
    </>
  );
}

interface ViewerProps {
  locale: Locale;
  start: number;
  onSeen: (file: string) => void;
  onClose: (last: number) => void;
  onOrder: () => void;
}

function StoryViewer({ locale: l, start, onSeen, onClose, onOrder }: ViewerProps) {
  const [i, setI] = useState(start);
  const [progress, setProgress] = useState(0);
  const [muted, setMuted] = useState(true);
  const video = useRef<HTMLVideoElement>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);
  const press = useRef<{ x: number; y: number; t: number; held: boolean; timer: number } | null>(null);
  const story = STORIES[i];

  const go = useCallback((step: number) => {
    const next = i + step;
    if (next < 0) {
      if (video.current) video.current.currentTime = 0;
      return;
    }
    if (next >= STORIES.length) { onClose(i); return; }
    setProgress(0);
    setI(next);
  }, [i, onClose]);

  useEffect(() => { onSeen(story.file); }, [story.file, onSeen]);

  // the page under the film stays put
  useEffect(() => {
    const html = document.documentElement;
    const before = html.style.overflow;
    html.style.overflow = 'hidden';
    closeBtn.current?.focus({ preventScroll: true });
    return () => { html.style.overflow = before; };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose(i);
      else if (e.key === 'ArrowRight') go(1);
      else if (e.key === 'ArrowLeft') go(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go, i, onClose]);

  useEffect(() => {
    video.current?.play().catch(() => undefined);
  }, [i]);

  // a tap on the left goes back, on the right goes on; holding pauses; a swipe down closes
  const onDown = (e: React.PointerEvent) => {
    const timer = window.setTimeout(() => {
      if (press.current) press.current.held = true;
      video.current?.pause();
    }, 220);
    press.current = { x: e.clientX, y: e.clientY, t: Date.now(), held: false, timer };
  };
  const onUp = (e: React.PointerEvent) => {
    const p = press.current;
    press.current = null;
    if (!p) return;
    window.clearTimeout(p.timer);
    if (e.clientY - p.y > 90) { onClose(i); return; }
    if (p.held) { video.current?.play().catch(() => undefined); return; }
    const box = (e.currentTarget as HTMLElement).getBoundingClientRect();
    go(e.clientX - box.left < box.width * 0.3 ? -1 : 1);
  };
  const onCancel = () => {
    if (press.current) window.clearTimeout(press.current.timer);
    press.current = null;
    video.current?.play().catch(() => undefined);
  };

  return (
    <div className="sv" role="dialog" aria-modal="true" aria-label={story.title} onClick={e => { if (e.target === e.currentTarget) onClose(i); }}>
      <div className="sv-frame">
        <video
          key={story.file} ref={video} src={src(story.file)} poster={poster(story.poster)}
          autoPlay muted={muted} playsInline preload="auto"
          onTimeUpdate={e => { const v = e.currentTarget; if (v.duration) setProgress(v.currentTime / v.duration); }}
          onEnded={() => go(1)}
        />
        <div className="sv-tap" onPointerDown={onDown} onPointerUp={onUp} onPointerCancel={onCancel} onContextMenu={e => e.preventDefault()} aria-hidden />
        <div className="sv-top">
          <div className="sv-bars" aria-hidden>
            {STORIES.map((s, n) => (
              <span key={s.file}><i style={{ transform: `scaleX(${n < i ? 1 : n > i ? 0 : progress})` }} /></span>
            ))}
          </div>
          <div className="sv-head">
            <b>{story.title}</b>
            <button type="button" className="sv-cta" onClick={onOrder}>{T.homePickRation[l]}</button>
            <button type="button" onClick={() => setMuted(m => !m)} aria-label={(muted ? T.storySoundOn : T.storySoundOff)[l]} aria-pressed={!muted}>
              {muted ? <VolumeX size={22} /> : <Volume2 size={22} />}
            </button>
            <button type="button" ref={closeBtn} onClick={() => onClose(i)} aria-label={T.storyClose[l]}><X size={24} /></button>
          </div>
        </div>
      </div>
    </div>
  );
}
