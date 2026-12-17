import type { Metadata } from 'next';
import { LegalPage } from '@/components/order/LegalPage';
import { LEGAL } from '@/data/legal';
import { Locale } from '@/types';
import { BRAND, pageMetadata } from '@/lib/seo';

type Props = { params: Promise<{ lang: Locale }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  const doc = LEGAL.privacy[lang];
  return pageMetadata(lang, '/privacy', `${doc.title} — ${BRAND[lang]}`, doc.lead);
}

export default function Page() {
  return <LegalPage id="privacy" />;
}
