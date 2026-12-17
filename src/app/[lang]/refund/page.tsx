import type { Metadata } from 'next';
import { LegalPage } from '@/components/order/LegalPage';
import { LEGAL } from '@/data/legal';
import { Locale } from '@/types';
import { BRAND, pageMetadata } from '@/lib/seo';

type Props = { params: Promise<{ lang: Locale }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  const doc = LEGAL.refund[lang];
  return pageMetadata(lang, '/refund', `${doc.title} — ${BRAND[lang]}`, doc.lead);
}

export default function Page() {
  return <LegalPage id="refund" />;
}
