import { Locale } from '@/types';

/** Every public page lives under its language: /ka, /ru, /en. Admin, partner, kitchen and account stay as they are. */
export const LOCALES: Locale[] = ['ka', 'ru', 'en'];
export const DEFAULT_LOCALE: Locale = 'ru';
export const LOCALE_COOKIE = 'fitfood_locale';

export const isLocale = (v: unknown): v is Locale => typeof v === 'string' && (LOCALES as string[]).includes(v);

/** The pages that have a version in each language (without the prefix). */
export const LOCALIZED_ROOTS = ['/menu', '/terms', '/refund', '/privacy', '/credits'];

/** '/#order' -> '/ru#order', '/menu' -> '/ru/menu', '/' -> '/ru' */
export function lp(l: Locale, path = '/'): string {
  const m = path.match(/^([^?#]*)(.*)$/)!;
  const p = m[1] === '/' || m[1] === '' ? '' : m[1];
  return `/${l}${p}${m[2]}`;
}

/** The address of a dish: the studio key for the ration dishes (bowl-trout), else the cleaned database slug. */
export const pageSlug = (d: { id: string; slug: string }) =>
  (d.id.startsWith('dish-xl-') ? d.id.slice(8) : d.slug).toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '') || d.id;

/** The own page of a dish: /ru/menu/bowl-trout */
export const dishHref = (l: Locale, d: { id: string; slug: string }) => lp(l, `/menu/${pageSlug(d)}`);

/** The same page in another language: '/ru/menu/x?y#z' -> '/ka/menu/x?y#z' */
export function swapLocale(pathname: string, l: Locale): string {
  const rest = pathname.replace(/^\/(ka|ru|en)(?=\/|$)/, '');
  return `/${l}${rest === '/' ? '' : rest}`;
}

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://fitnessfood.ge').replace(/\/$/, '');

/** og:locale and hreflang codes */
export const OG_LOCALE: Record<Locale, string> = { ka: 'ka_GE', ru: 'ru_RU', en: 'en_US' };

/** canonical and the language alternates of one page, for generateMetadata */
export function alternates(l: Locale, path = '/') {
  return {
    canonical: `${SITE_URL}${lp(l, path)}`,
    languages: {
      ...Object.fromEntries(LOCALES.map(x => [x, `${SITE_URL}${lp(x, path)}`])),
      'x-default': `${SITE_URL}${lp(DEFAULT_LOCALE, path)}`,
    },
  };
}
