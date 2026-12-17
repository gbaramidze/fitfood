import { notFound } from 'next/navigation';
import { LanguageProvider } from '@/context/LanguageContext';
import { LOCALES, isLocale } from '@/lib/i18n';

export const dynamicParams = false;
export function generateStaticParams() {
  return LOCALES.map(lang => ({ lang }));
}

/** /ka, /ru, /en: the address sets the language of everything inside. */
export default async function LangLayout({ children, params }: { children: React.ReactNode; params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  return <LanguageProvider locale={lang}>{children}</LanguageProvider>;
}
