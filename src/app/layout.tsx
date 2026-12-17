import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { SITE_URL, isLocale } from '@/lib/i18n';
import { Noto_Sans, Noto_Sans_Georgian } from 'next/font/google';
import './globals.css';
import { LanguageProvider } from '@/context/LanguageContext';
import { StoreProvider } from '@/context/StoreContext';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: 'Fitness Food Batumi',
  description: 'Готовые рационы правильного питания с доставкой в Батуми.',
  applicationName: 'Fitness Food Batumi',
  formatDetection: { telephone: false },
};

import { SiteNavigationWrapper } from '@/components/SiteNavigationWrapper';

// One superfamily for all three scripts; the width axis gives the condensed headings and numbers (like the label on the lid).
const notoSans = Noto_Sans({ subsets: ['latin', 'cyrillic'], axes: ['wdth'], variable: '--ff-sans', display: 'swap' });
const notoGeo = Noto_Sans_Georgian({ subsets: ['georgian'], axes: ['wdth'], variable: '--ff-geo', display: 'swap' });

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // the middleware passes the language of /ka, /ru, /en pages; the rest (admin, kitchen) stays Georgian
  const hdr = (await headers()).get('x-locale');
  return (
    <html lang={isLocale(hdr) ? hdr : 'ka'} className={`${notoSans.variable} ${notoGeo.variable}`}>
      <body>
        <LanguageProvider>
          <StoreProvider>
            <SiteNavigationWrapper>
              {children}
            </SiteNavigationWrapper>
          </StoreProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
