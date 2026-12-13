'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import { Locale } from '@/types';
import { T } from './orderData';

/** Silent film from the real kitchen. It loads and plays only while on screen, and never by itself if the visitor asked for less motion. */
export function KitchenFilm({ locale: l }: { locale: Locale }) {
  const video = useRef<HTMLVideoElement>(null);
  const stopped = useRef(false); // paused by the visitor: scrolling back must not start it again
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const el = video.current;
    if (!el) return;
    stopped.current = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) el.pause();
      else if (!stopped.current) el.play().catch(() => undefined);
    }, { threshold: 0.2 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const toggle = () => {
    const el = video.current;
    if (!el) return;
    stopped.current = !el.paused;
    if (el.paused) el.play().catch(() => undefined);
    else el.pause();
  };

  return (
    <section className="st-film" aria-labelledby="st-film-title">
      <div className="st-film-in">
        <video
          ref={video} src="/video/kitchen.mp4" poster="/images/home/kitchen.webp" muted loop playsInline preload="none" aria-hidden
          onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
        />
        <div className="st-film-text">
          <h2 id="st-film-title">{T.homeKitchen[l]}</h2>
          <p>{T.homeKitchenText[l]}</p>
        </div>
        <button type="button" onClick={toggle} aria-label={(playing ? T.homePause : T.homePlay)[l]}>
          {playing ? <Pause size={20} /> : <Play size={20} />}
        </button>
      </div>
    </section>
  );
}
