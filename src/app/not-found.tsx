'use client';

import React from 'react';
import Link from 'next/link';
import { useLanguage } from '@/context/LanguageContext';
import { SiteHeader } from '@/components/order/SiteHeader';
import { TRAY_DECOR, TableDecor } from '@/components/order/TableDecor';
import { SiteContacts } from '@/components/order/HomeLanding';
import { T } from '@/components/order/orderData';
import '@/components/order/order.css';
import '@/components/order/site.css';
import { lp } from '@/lib/i18n';

/** A missing page: say so plainly and lead back to the menu and the rations. */
export default function NotFound() {
  const { locale: l } = useLanguage();
  return (
    <div className="ord-root">
      <SiteHeader active={null} />
      <main className="nf">
        <div className="nf-in">
          <div className="nf-text">
            <h1>{T.nfTitle[l]}</h1>
            <p>{T.nfText[l]}</p>
            <div className="hx-acts">
              <Link href={lp(l)} className="st-btn">{T.nfHome[l]}</Link>
              <Link href={lp(l, '/menu')} className="st-btn ghost">{T.mpTitle[l]}</Link>
            </div>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <div className="nf-art" aria-hidden>
            <TableDecor items={TRAY_DECOR} />
            <img className="nf-tray tray-sway" src="/images/dishes/bowl-trout.webp" alt="" width={720} height={613} />
          </div>
        </div>
      </main>
      <SiteContacts locale={l} />
    </div>
  );
}
