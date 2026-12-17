import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { DishPage } from '@/components/order/DishPage';
import { Locale } from '@/types';
import { dishJsonLd, dishMetadata, getMenu, ldJson } from '@/lib/seo';
import { pageSlug } from '@/lib/i18n';

type Props = { params: Promise<{ lang: Locale; slug: string }> };

async function find(slug: string) {
  const menu = await getMenu();
  const key = decodeURIComponent(slug);
  return { menu, dish: menu.find(d => pageSlug(d) === key) };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, slug } = await params;
  const { dish } = await find(slug);
  return dish ? dishMetadata(lang, dish) : { title: 'Fitness Food Batumi', robots: { index: false } };
}

/** /ru/menu/bowl-trout: one dish, its own address, in each language. */
export default async function Page({ params }: Props) {
  const { lang, slug } = await params;
  const { menu, dish } = await find(slug);
  if (!dish) notFound();
  // more of the same meal first, then anything else with a photo
  const others = menu.filter(d => d.id !== dish.id);
  const related = [...others.filter(d => d.mealType === dish.mealType), ...others.filter(d => d.mealType !== dish.mealType)].slice(0, 4);
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldJson(dishJsonLd(lang, dish)) }} />
      <DishPage dish={dish} related={related} />
    </>
  );
}
