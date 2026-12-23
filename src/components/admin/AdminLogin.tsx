'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import { Btn, Field, Note, useT } from './ui';

export const LanguageSwitch: React.FC = () => {
  const { setLocale } = useLanguage();
  const { lang, t } = useT();
  return (
    <div className="ad-lang" role="group" aria-label={t('Язык', 'ენა')}>
      <button type="button" aria-pressed={lang === 'ru'} onClick={() => setLocale('ru')} lang="ru">Русский</button>
      <button type="button" aria-pressed={lang === 'ka'} onClick={() => setLocale('ka')} lang="ka">ქართული</button>
    </div>
  );
};

export const AdminLogin: React.FC<{ state: 'ready' | 'no_key' | 'other_key' }> = ({ state }) => {
  const { t } = useT();
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [shown, setShown] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    const r = await fetch('/api/admin/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password }) }).catch(() => null);
    if (r?.ok) {
      router.refresh(); // the server now sends the panel instead of this form
      return;
    }
    const wait = r?.status === 429 ? Math.ceil(((await r.json().catch(() => ({})))?.wait || 900) / 60) : 0;
    setBusy(false);
    setError(
      !r ? t('Нет связи с сервером. Проверьте интернет.', 'სერვერთან კავშირი არ არის. შეამოწმეთ ინტერნეტი.')
        : wait ? t(`Слишком много попыток. Попробуйте через ${wait} мин.`, `ძალიან ბევრი მცდელობა. სცადეთ ${wait} წუთში.`)
        : r.status === 401 ? t('Пароль не подошёл.', 'პაროლი არასწორია.')
        : t('Вход сейчас недоступен.', 'შესვლა ახლა მიუწვდომელია.')
    );
  };

  return (
    <main className="ad-root ad-login">
      <form onSubmit={submit}>
        <LanguageSwitch />
        <div className="ad-brand">FITNESS FOOD</div>
        <h1>{t('Вход в админку', 'ადმინისტრირებაში შესვლა')}</h1>
        {state === 'ready' ? (
          <>
            <Field label={t('Пароль', 'პაროლი')}>
              <PasswordInput value={password} onChange={setPassword} shown={shown} toggle={() => setShown(v => !v)} toggleLabel={shown ? t('Скрыть пароль', 'პაროლის დამალვა') : t('Показать пароль', 'პაროლის ჩვენება')} />
            </Field>
            {error && <Note tone="bad">{error}</Note>}
            <Btn kind="primary" type="submit" busy={busy} disabled={!password}>{t('Войти', 'შესვლა')}</Btn>
          </>
        ) : (
          <Note tone="warn">
            {state === 'no_key' ? t('На хостинге нет переменной ', 'ჰოსტინგზე არ არის ცვლადი ') : t('На хостинге другой ключ в переменной ', 'ჰოსტინგზე სხვა გასაღებია ცვლადში ')}
            <code>SUPABASE_SERVICE_ROLE_KEY</code>
            {state === 'no_key'
              ? t('. Без неё не работают ни вход, ни заказы.', '. მის გარეშე არ მუშაობს არც შესვლა, არც შეკვეთები.')
              : t(', не тот, с которым задан пароль. Поставьте такой же ключ, как в .env.local.', ', არა ის, რომლითაც პაროლი დაყენდა. ჩასვით იგივე გასაღები, რაც .env.local-შია.')}
          </Note>
        )}
      </form>
    </main>
  );
};

const PasswordInput: React.FC<{ id?: string; value: string; onChange: (v: string) => void; shown: boolean; toggle: () => void; toggleLabel: string }> = ({ id, value, onChange, shown, toggle, toggleLabel }) => (
  <div className="ad-pass">
    <input id={id} className="ad-input" type={shown ? 'text' : 'password'} autoComplete="current-password" autoFocus value={value} onChange={e => onChange(e.target.value)} />
    <button type="button" onClick={toggle} aria-label={toggleLabel}>{shown ? <EyeOff size={18} aria-hidden /> : <Eye size={18} aria-hidden />}</button>
  </div>
);
