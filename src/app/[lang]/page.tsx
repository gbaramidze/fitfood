import type { Metadata } from 'next';
import { OrderExperience } from '@/components/order/OrderExperience';
import { Locale } from '@/types';
import { businessJsonLd, homeMetadata, ldJson } from '@/lib/seo';

type Props = { params: Promise<{ lang: Locale }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return homeMetadata((await params).lang);
}

export default async function HomePage({ params }: Props) {
  const { lang } = await params;
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldJson(businessJsonLd(lang)) }} />
      <OrderExperience />
    </>
  );
}
