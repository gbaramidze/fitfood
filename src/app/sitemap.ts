import type { MetadataRoute } from 'next';
import { LOCALES, SITE_URL, alternates, lp } from '@/lib/i18n';
import { dishPath, getMenu } from '@/lib/seo';

/** /sitemap.xml: every public page in every language, each with its language alternates. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const menu = await getMenu();
  const pages: { path: string; priority: number; freq: 'daily' | 'weekly' | 'monthly' }[] = [
    { path: '/', priority: 1, freq: 'daily' },
    { path: '/menu', priority: 0.9, freq: 'daily' },
    ...menu.map(d => ({ path: dishPath(d), priority: 0.7, freq: 'weekly' as const })),
    { path: '/terms', priority: 0.2, freq: 'monthly' },
    { path: '/refund', priority: 0.2, freq: 'monthly' },
    { path: '/privacy', priority: 0.2, freq: 'monthly' },
  ];
  const now = new Date();
  return pages.flatMap(p =>
    LOCALES.map(l => ({
      url: `${SITE_URL}${lp(l, p.path)}`,
      lastModified: now,
      changeFrequency: p.freq,
      priority: p.priority,
      alternates: { languages: alternates(l, p.path).languages },
    }))
  );
}
