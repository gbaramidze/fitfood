'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Locale } from '@/types';
import { translations } from '@/data/translations';
import { LOCALE_COOKIE, swapLocale } from '@/lib/i18n';

interface LanguageContextType {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: typeof translations.ru;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

/** remember the choice: the middleware reads the cookie, the old pages read localStorage */
function remember(l: Locale) {
  try { localStorage.setItem('fitfood_locale', l); } catch { /* storage unavailable */ }
  document.cookie = `${LOCALE_COOKIE}=${l}; path=/; max-age=31536000; samesite=lax`;
}

/**
 * Without `locale` (admin, partner, kitchen, account): the language comes from the device.
 * With `locale` (the public pages under /ka, /ru, /en): the address decides, and switching opens the same page in the other language.
 */
export const LanguageProvider: React.FC<{ children: React.ReactNode; locale?: Locale }> = ({ children, locale: fixed }) => {
  const router = useRouter();
  const [own, setOwn] = useState<Locale>(fixed ?? 'ru');

  useEffect(() => {
    if (fixed) {
      remember(fixed);
      document.documentElement.lang = fixed; // the server sets it on load; a switch in the browser keeps it right
      return;
    }
    const saved = localStorage.getItem('fitfood_locale') as Locale;
    if (saved && (saved === 'ka' || saved === 'ru' || saved === 'en')) {
      setOwn(saved);
    } else {
      const navLang = navigator.language.toLowerCase();
      if (navLang.includes('ka')) setOwn('ka');
      else if (navLang.includes('en')) setOwn('en');
      else setOwn('ru');
    }
  }, [fixed]);

  const locale = fixed ?? own;

  const setLocale = (next: Locale) => {
    remember(next);
    if (fixed) {
      if (next !== fixed) router.push(`${swapLocale(window.location.pathname, next)}${window.location.search}${window.location.hash}`);
      return;
    }
    setOwn(next);
  };

  const t = translations[locale] || translations.ru;

  return (
    <LanguageContext.Provider value={{ locale, setLocale, t }}>
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
};
