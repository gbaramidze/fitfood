import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/i18n';

/** /robots.txt: the public pages are open; the workstations and the account are not for search. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: ['/admin', '/partner', '/kitchen', '/account', '/api/'] }],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
