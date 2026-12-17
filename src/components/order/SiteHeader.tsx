'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Check, ChevronDown, Globe, Menu, User, X } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import { Locale } from '@/types';
import { T } from './orderData';
import { lp } from '@/lib/i18n';
import './site.css';

/** Where a menu item leads. Everything except the account lives on the home page. */
export type NavTarget = 'home' | 'order' | 'menu' | 'calculator' | 'about' | 'delivery' | 'contacts';

const HREF: Record<NavTarget, string> = {
  home: '/', order: '/#order', menu: '/menu', calculator: '/#calculator', about: '/#about', delivery: '/#delivery', contacts: '/#contacts',
};
const ITEMS: { id: NavTarget; label: Record<Locale, string> }[] = [
  { id: 'menu', label: T.navMenu },
  { id: 'calculator', label: T.navCalc },
  { id: 'about', label: T.navAbout },
  { id: 'delivery', label: T.navDelivery },
  { id: 'contacts', label: T.navContacts },
];
const LANGS: { code: Locale; label: string }[] = [
  { code: 'ka', label: 'ქართული' },
  { code: 'ru', label: 'Русский' },
  { code: 'en', label: 'English' },
];

interface Props {
  active: 'home' | 'order' | 'menu' | 'account' | null;
  /** the home page handles its own sections; other pages simply follow the link */
  onNav?: (target: NavTarget) => void;
}

export function SiteHeader({ active, onNav }: Props) {
  const { locale: l, setLocale } = useLanguage();
  const [menuOpen, setMenuOpen] = useState(false);
  const [langOpen, setLangOpen] = useState(false);
  const root = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!menuOpen && !langOpen) return;
    const close = () => { setMenuOpen(false); setLangOpen(false); };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    const onDown = (e: MouseEvent) => { if (!root.current?.contains(e.target as Node)) close(); };
    window.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onDown);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onDown);
    };
  }, [menuOpen, langOpen]);

  // scrolling down hides the header, any scroll up brings it straight back; it stays while a menu is open or a key is in it
  useEffect(() => {
    const html = document.documentElement;
    let last = window.scrollY;
    let frame = 0;
    const update = () => {
      frame = 0;
      const y = window.scrollY;
      const dy = y - last;
      last = y;
      const keep = y < (root.current?.offsetHeight ?? 72) || root.current?.contains(document.activeElement) || root.current?.querySelector('[aria-expanded="true"]');
      if (keep || dy < 0) html.classList.remove('hdr-off');
      else if (dy > 2) html.classList.add('hdr-off');
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(update); };
    const onFocus = () => { if (root.current?.contains(document.activeElement)) html.classList.remove('hdr-off'); };
    window.addEventListener('scroll', onScroll, { passive: true });
    document.addEventListener('focusin', onFocus);
    return () => {
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('focusin', onFocus);
      cancelAnimationFrame(frame);
      html.classList.remove('hdr-off');
    };
  }, []);

  const follow = (target: NavTarget) => (e: React.MouseEvent) => {
    setMenuOpen(false);
    if (!onNav || target === 'menu' || e.metaKey || e.ctrlKey || e.shiftKey) return; // the menu is a page of its own
    e.preventDefault();
    onNav(target);
  };

  return (
    <header className="st-header" ref={root}>
      <div className="st-header-in">
        <Link href={lp(l)} className="st-logo" aria-label="FitFood" onClick={follow('home')}><span aria-hidden /></Link>
        <nav id="st-nav" className={`st-nav${menuOpen ? ' open' : ''}`}>
          {ITEMS.map(i => (
            <Link key={i.id} href={lp(l, HREF[i.id])} aria-current={active === i.id ? 'page' : undefined} onClick={follow(i.id)}>{i.label[l]}</Link>
          ))}
        </nav>
        <div className="st-tools">
          <Link href={lp(l, HREF.order)} className="st-order" aria-current={active === 'order' ? 'page' : undefined} onClick={follow('order')}>{T.order[l]}</Link>
          <Link href="/account" className="st-icon" aria-label={T.account[l]} title={T.account[l]} aria-current={active === 'account' ? 'page' : undefined}><User size={21} /></Link>
          <div className="st-lang">
            <button
              type="button" className="st-icon wide" aria-expanded={langOpen} aria-label={`${T.navLang[l]}: ${LANGS.find(x => x.code === l)?.label}`}
              onClick={() => { setLangOpen(o => !o); setMenuOpen(false); }}
            >
              <Globe size={21} /><ChevronDown size={15} />
            </button>
            {langOpen && (
              <div className="st-lang-list">
                {LANGS.map(x => (
                  <button key={x.code} type="button" lang={x.code} aria-pressed={l === x.code} onClick={() => { setLocale(x.code); setLangOpen(false); }}>
                    {x.label}{l === x.code && <Check size={16} />}
                  </button>
                ))}
              </div>
            )}
          </div>
          <button
            type="button" className="st-icon st-burger" aria-expanded={menuOpen} aria-controls="st-nav" aria-label={T.navOpen[l]}
            onClick={() => { setMenuOpen(o => !o); setLangOpen(false); }}
          >
            {menuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </div>
    </header>
  );
}
