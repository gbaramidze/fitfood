'use client';

import React from 'react';
import { useLanguage } from '@/context/LanguageContext';
import { SiteHeader } from '@/components/order/SiteHeader';
import { SiteContacts } from '@/components/order/HomeLanding';
import { PHOTO_CREDITS } from '@/data/photoCredits';
import '@/components/order/order.css';
import '@/components/order/site.css';

const TXT = {
  title: { ka: 'ფოტოების წყაროები', ru: 'Источники фото', en: 'Photo credits' },
  lead: {
    ka: 'კერძები ჩვენი სამზარეულოდანაა. დეკორატიული ინგრედიენტები — Wikimedia Commons-იდან, ფონი მოშორებულია.',
    ru: 'Блюда — с нашей кухни. Ингредиенты вокруг контейнеров — фото с Wikimedia Commons, фон убран.',
    en: 'The dishes are from our kitchen. The ingredients around the trays are photos from Wikimedia Commons with the background removed.',
  },
  author: { ka: 'ავტორი', ru: 'Автор', en: 'Author' },
  source: { ka: 'ორიგინალი', ru: 'Оригинал', en: 'Original' },
  sa: {
    ka: 'CC BY-SA ფოტოების დამუშავებული ვერსიები ვრცელდება იმავე ლიცენზიით.',
    ru: 'Обработанные версии фото под CC BY-SA распространяются по той же лицензии.',
    en: 'The edited versions of the CC BY-SA photos are shared under the same licence.',
  },
};

export default function CreditsPage() {
  const { locale: l } = useLanguage();
  return (
    <div className="ord-root">
      <SiteHeader active={null} />
      <main className="cr">
        <section className="pg-band" aria-labelledby="cr-title">
          <div className="pg-band-in">
            <div className="pg-band-text">
              <h1 id="cr-title">{TXT.title[l]}</h1>
              <p>{TXT.lead[l]}</p>
            </div>
          </div>
        </section>
        <div className="cr-in">
          <ul className="cr-list">
            {PHOTO_CREDITS.map(c => (
              <li key={c.source}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/images/decor/${c.files[0]}`} alt="" loading="lazy" />
                <div>
                  <b>{c.what[l]}</b>
                  <span>{TXT.author[l]}: {c.author}, <a href={c.licenceUrl} target="_blank" rel="noopener noreferrer">{c.licence}</a></span>
                  <a href={c.source} target="_blank" rel="noopener noreferrer">{TXT.source[l]}</a>
                </div>
              </li>
            ))}
          </ul>
          <p className="cr-note">{TXT.sa[l]}</p>
        </div>
      </main>
      <SiteContacts locale={l} />
    </div>
  );
}
