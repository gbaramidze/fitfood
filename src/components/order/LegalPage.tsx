'use client';

import React from 'react';
import Link from 'next/link';
import { useLanguage } from '@/context/LanguageContext';
import { LEGAL, LEGAL_DATE, LegalId } from '@/data/legal';
import { SiteHeader } from './SiteHeader';
import { SiteContacts } from './HomeLanding';
import { COMPANY, CONTACT, T } from './orderData';
import './order.css';
import './site.css';
import { lp } from '@/lib/i18n';

const IDS: LegalId[] = ['terms', 'refund', 'privacy'];

/** /terms, /refund and /privacy: one layout, the texts are in data/legal.ts */
export function LegalPage({ id }: { id: LegalId }) {
  const { locale: l } = useLanguage();
  const doc = LEGAL[id][l];
  return (
    <div className="ord-root">
      <SiteHeader active={null} />
      <main lang={l}>
        <section className="pg-band" aria-labelledby="lg-title">
          <div className="pg-band-in lg-band">
            <div className="pg-band-text">
              <h1 id="lg-title">{doc.title}</h1>
              <p>{doc.lead}</p>
            </div>
          </div>
        </section>
        <div className="lg-in">
          <nav className="lg-nav" aria-label={T.legalDocs[l]}>
            {IDS.map(x => (
              <Link key={x} href={lp(l, `/${x}`)} aria-current={x === id ? 'page' : undefined}>{LEGAL[x][l].title}</Link>
            ))}
          </nav>
          <article className="lg-text">
            {doc.sections.map(s => (
              <section key={s.h}>
                <h2>{s.h}</h2>
                {s.body.map((b, i) => typeof b === 'string'
                  ? <p key={i}>{b}</p>
                  : <ul key={i}>{b.map(x => <li key={x}>{x}</li>)}</ul>)}
              </section>
            ))}
            <section>
              <h2>{T.companyDetails[l]}</h2>
              <dl className="lg-company">
                <div><dt>{T.company[l]}</dt><dd>{COMPANY.name[l]}</dd></div>
                <div><dt>{T.companyId[l]}</dt><dd>{COMPANY.id}</dd></div>
                <div><dt>{T.address[l]}</dt><dd>{COMPANY.address[l]}</dd></div>
                <div><dt>{T.email[l]}</dt><dd>{COMPANY.emails.map(e => <a key={e} href={`mailto:${e}`}>{e}</a>)}</dd></div>
                <div><dt>{T.phoneOrders[l]}</dt><dd><a href={CONTACT.phoneHref}>{CONTACT.phone}</a></dd></div>
                <div><dt>{T.phoneCompany[l]}</dt><dd><a href={COMPANY.phoneHref}>{COMPANY.phone}</a></dd></div>
                <div><dt>{T.website[l]}</dt><dd><a href={COMPANY.site} target="_blank" rel="noopener noreferrer">{COMPANY.site.replace('https://', '')}</a></dd></div>
              </dl>
              <p className="lg-date">{T.legalDate[l]}: {LEGAL_DATE[l]}</p>
            </section>
          </article>
        </div>
      </main>
      <SiteContacts locale={l} />
    </div>
  );
}
