import { NextRequest, NextResponse } from 'next/server';
import { DEFAULT_LOCALE, LOCALE_COOKIE, LOCALIZED_ROOTS, isLocale } from '@/lib/i18n';
import { Locale } from '@/types';

/** The visitor's language: the one they picked before, else the browser's, else Russian. */
function preferred(req: NextRequest): Locale {
  const saved = req.cookies.get(LOCALE_COOKIE)?.value;
  if (isLocale(saved)) return saved;
  const accept = (req.headers.get('accept-language') || '').toLowerCase();
  for (const part of accept.split(',')) {
    const code = part.trim().slice(0, 2);
    if (code === 'ka' || code === 'ru' || code === 'en') return code;
  }
  return DEFAULT_LOCALE;
}

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const first = pathname.split('/')[1];

  // a page in a language: tell the root layout which one, for <html lang>
  if (isLocale(first)) {
    const headers = new Headers(req.headers);
    headers.set('x-locale', first);
    return NextResponse.next({ request: { headers } });
  }

  // the old addresses without a language: send to the visitor's language, keeping the query
  if (pathname === '/' || LOCALIZED_ROOTS.some(r => pathname === r || pathname.startsWith(`${r}/`))) {
    const url = req.nextUrl.clone();
    url.pathname = `/${preferred(req)}${pathname === '/' ? '' : pathname}`;
    return NextResponse.redirect(url, 307);
  }

  return NextResponse.next();
}

export const config = {
  // pages only: no API, no Next internals, no files with an extension
  matcher: ['/((?!api|_next|.*\\..*).*)'],
};
