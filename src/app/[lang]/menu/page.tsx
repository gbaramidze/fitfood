import type { Metadata } from 'next';
import { MenuPage } from '@/components/order/MenuPage';
import { Locale } from '@/types';
import { getMenu, ldJson, menuJsonLd, menuMetadata } from '@/lib/seo';

type Props = { params: Promise<{ lang: Locale }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return menuMetadata((await params).lang);
}

export default async function Page({ params }: Props) {
  const { lang } = await params;
  const dishes = await getMenu();
  return (
    <>
      {dishes.length > 0 && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldJson(menuJsonLd(lang, dishes)) }} />}
      <MenuPage initial={dishes} />
    </>
  );
}
