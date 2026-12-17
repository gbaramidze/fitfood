import type { Metadata } from 'next';
import { unstable_cache } from 'next/cache';
import { Dish, Locale } from '@/types';
import { fetchRationDishes } from '@/lib/rationDishesData';
import { dishPhoto } from '@/data/dishPhotos';
import { CONTACT, T } from '@/components/order/orderData';
import { OG_LOCALE, LOCALES, SITE_URL, alternates, lp, pageSlug } from '@/lib/i18n';

/** Server side only: metadata, structured data and the menu for the dish pages and the sitemap. */

export const BRAND: Record<Locale, string> = { ka: 'Fitness Food ბათუმი', ru: 'Fitness Food Batumi', en: 'Fitness Food Batumi' };

const loadDishes = unstable_cache(
  async () => {
    const d = await fetchRationDishes();
    if (!d) throw new Error('menu unavailable'); // not cached: the next request tries again
    return d;
  },
  ['ration-dishes'],
  { revalidate: 600 }
);

/** The cooked dishes of the rations (the packaged snacks stay out). `[]` when the database cannot be reached. */
export async function getMenu(): Promise<Dish[]> {
  try {
    return (await loadDishes()).filter(d => !d.id.startsWith('dish-sn-'));
  } catch {
    return [];
  }
}

export const dishPath = (d: Pick<Dish, 'id' | 'slug'>) => `/menu/${pageSlug(d)}`;

/** An absolute address of the dish photo, for og:image and structured data. */
export function dishImageUrl(d: Dish): string | undefined {
  const src = dishPhoto(d.id)?.src || d.image;
  if (!src) return undefined;
  return src.startsWith('http') ? src : `${SITE_URL}${src}`;
}

const PAGES = {
  home: {
    title: {
      ka: 'Fitness Food ბათუმი — ჯანსაღი კვების რაციონები მიტანით',
      ru: 'Fitness Food Batumi — рационы правильного питания с доставкой',
      en: 'Fitness Food Batumi — healthy meal plans delivered',
    },
    description: {
      ka: 'მზა ჯანსაღი რაციონები ბათუმში: 1000-დან 3000 კკალ-მდე დღეში, კალორია და მაკროები ყველა თავსახურზე, კვირის მენიუ და საღამოს მიტანა.',
      ru: 'Готовые рационы правильного питания в Батуми: от 1000 до 3000 ккал в день, КБЖУ на каждой крышке, меню на неделю и доставка вечером.',
      en: 'Ready healthy meal plans in Batumi: 1000 to 3000 kcal a day, macros on every lid, a weekly menu and evening delivery.',
    },
  },
  menu: {
    title: {
      ka: 'მენიუ — რაციონის კერძები კალორიებით | Fitness Food ბათუმი',
      ru: 'Меню — блюда рационов с КБЖУ | Fitness Food Batumi',
      en: 'Menu — ration dishes with macros | Fitness Food Batumi',
    },
    description: {
      ka: 'რაციონის ყველა კერძი: ფოტო, კალორია, ცილა, ცხიმი, ნახშირწყალი და შემადგენლობა. ნებისმიერი კერძი შეგიძლია ჩასვა რაციონში ან შეცვალო.',
      ru: 'Все блюда рационов: фото, калории, белки, жиры, углеводы и состав. Любое блюдо можно поставить в рацион или заменить.',
      en: 'Every dish of the rations: photos, calories, protein, fat, carbs and ingredients. Put any dish in your ration or swap it.',
    },
  },
} as const;

/** Metadata of a page that exists in every language. */
export function pageMetadata(l: Locale, path: string, title: string, description: string, image?: string): Metadata {
  const images = [{ url: image ?? `${SITE_URL}/images/home/label.webp` }];
  return {
    title: { absolute: title },
    description,
    alternates: alternates(l, path),
    openGraph: {
      type: 'website', siteName: BRAND[l], title, description, url: `${SITE_URL}${lp(l, path)}`,
      locale: OG_LOCALE[l], alternateLocale: LOCALES.filter(x => x !== l).map(x => OG_LOCALE[x]), images,
    },
    twitter: { card: 'summary_large_image', title, description, images: images.map(i => i.url) },
  };
}

export const homeMetadata = (l: Locale) => pageMetadata(l, '/', PAGES.home.title[l], PAGES.home.description[l]);
export const menuMetadata = (l: Locale) => pageMetadata(l, '/menu', PAGES.menu.title[l], PAGES.menu.description[l]);

const clip = (s: string, n: number) => (s.length <= n ? s : `${s.slice(0, n - 1).replace(/[\s,.;:–—-]+\S*$/, '')}…`);

export function dishMetadata(l: Locale, d: Dish): Metadata {
  const m = d.macros;
  const title = `${d.name[l]} — ${m.calories} ${T.kcal[l]} | ${BRAND[l]}`;
  const numbers = `${m.calories} ${T.kcal[l]}, ${T.homeProtein[l].toLowerCase()} ${Math.round(m.protein)} ${T.grams[l]}, ${T.homeFat[l].toLowerCase()} ${Math.round(m.fat)} ${T.grams[l]}, ${T.homeCarbs[l].toLowerCase()} ${Math.round(m.carbs)} ${T.grams[l]}.`;
  const description = clip(`${d.description[l] ? `${d.description[l]} ` : ''}${numbers}`, 165);
  return pageMetadata(l, dishPath(d), title, description, dishImageUrl(d));
}

/* ── structured data (JSON-LD) ── */

export function businessJsonLd(l: Locale) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FoodEstablishment',
    '@id': `${SITE_URL}/#business`,
    name: BRAND[l],
    description: PAGES.home.description[l],
    url: `${SITE_URL}${lp(l)}`,
    telephone: CONTACT.phone.replace(/\s/g, ''),
    image: `${SITE_URL}/images/home/label.webp`,
    servesCuisine: l === 'ru' ? 'Правильное питание' : l === 'ka' ? 'ჯანსაღი კვება' : 'Healthy food',
    priceRange: '₾₾',
    address: { '@type': 'PostalAddress', streetAddress: CONTACT.address[l], addressLocality: l === 'ka' ? 'ბათუმი' : l === 'ru' ? 'Батуми' : 'Batumi', addressCountry: 'GE' },
    areaServed: { '@type': 'City', name: l === 'ka' ? 'ბათუმი' : l === 'ru' ? 'Батуми' : 'Batumi' },
    hasMenu: `${SITE_URL}${lp(l, '/menu')}`,
    sameAs: [CONTACT.instagram],
    inLanguage: l,
  };
}

export function menuJsonLd(l: Locale, dishes: Dish[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: PAGES.menu.title[l],
    numberOfItems: dishes.length,
    itemListElement: dishes.map((d, i) => ({ '@type': 'ListItem', position: i + 1, url: `${SITE_URL}${lp(l, dishPath(d))}`, name: d.name[l] })),
  };
}

export function dishJsonLd(l: Locale, d: Dish) {
  const m = d.macros;
  const url = `${SITE_URL}${lp(l, dishPath(d))}`;
  const g = (n: number) => `${Math.round(n)} g`;
  return [
    {
      '@context': 'https://schema.org',
      '@type': 'MenuItem',
      '@id': url,
      name: d.name[l],
      description: d.description[l] || undefined,
      url,
      image: dishImageUrl(d),
      inLanguage: l,
      nutrition: {
        '@type': 'NutritionInformation',
        calories: `${m.calories} kcal`, proteinContent: g(m.protein), fatContent: g(m.fat), carbohydrateContent: g(m.carbs),
        servingSize: m.weightGrams ? `${m.weightGrams} g` : undefined,
      },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: BRAND[l], item: `${SITE_URL}${lp(l)}` },
        { '@type': 'ListItem', position: 2, name: T.mpTitle[l], item: `${SITE_URL}${lp(l, '/menu')}` },
        { '@type': 'ListItem', position: 3, name: d.name[l], item: url },
      ],
    },
  ];
}

/** <script type="application/ld+json"> content, safe inside HTML */
export const ldJson = (data: unknown) => JSON.stringify(data).replace(/</g, '\\u003c');
