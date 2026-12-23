'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Check, ChevronLeft, ChevronRight, CircleAlert, Loader2, Minus, Plus, Search, X } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import { addDays, tbDayKey, type DayRange, type PeriodId, periodRange } from '@/lib/admin/time';
import { dayName, num, type Lang, type Pair } from '@/lib/admin/labels';

// ---------- language ----------
/** t('Выручка', 'შემოსავალი'). The admin panel speaks Russian and Georgian; an English site setting shows Russian. */
export function useT() {
  const { locale } = useLanguage();
  const lang: Lang = locale === 'ka' ? 'ka' : 'ru';
  const t = useCallback((ru: string, ka: string) => (lang === 'ka' ? ka : ru), [lang]);
  const p = useCallback((pair: Pair | undefined, fallback = '') => pair?.[lang === 'ka' ? 1 : 0] || fallback, [lang]);
  /** Name of a dish or a hall in the current language. */
  const name = useCallback((n: { ka: string; ru: string; en: string } | undefined, fallback = '') => n?.[lang] || n?.ka || n?.ru || fallback, [lang]);
  return { lang, t, p, name };
}

// ---------- layout ----------
export const Page: React.FC<{ title: string; sub?: React.ReactNode; actions?: React.ReactNode; children: React.ReactNode }> = ({ title, sub, actions, children }) => (
  <div className="ad-page">
    <header className="ad-page-head">
      <div>
        <h1>{title}</h1>
        {sub && <p>{sub}</p>}
      </div>
      {actions && <div className="ad-page-actions">{actions}</div>}
    </header>
    {children}
  </div>
);

export const Card: React.FC<{ title?: React.ReactNode; sub?: React.ReactNode; actions?: React.ReactNode; flush?: boolean; className?: string; children: React.ReactNode }> = ({ title, sub, actions, flush, className, children }) => (
  <section className={`ad-card${flush ? ' flush' : ''}${className ? ` ${className}` : ''}`}>
    {(title || actions) && (
      <div className="ad-card-head">
        <div>
          {title && <h2>{title}</h2>}
          {sub && <p>{sub}</p>}
        </div>
        {actions && <div className="ad-card-actions">{actions}</div>}
      </div>
    )}
    {children}
  </section>
);

export const Btn = React.forwardRef<HTMLButtonElement, React.ButtonHTMLAttributes<HTMLButtonElement> & { kind?: 'primary' | 'plain' | 'danger' | 'quiet'; small?: boolean; busy?: boolean; icon?: React.ReactNode }>(
  function Btn({ kind = 'plain', small, busy, icon, children, className, disabled, type = 'button', ...rest }, ref) {
    return (
      <button ref={ref} type={type} disabled={disabled || busy} className={`ad-btn ${kind}${small ? ' small' : ''}${children ? '' : ' only-icon'}${className ? ` ${className}` : ''}`} {...rest}>
        {busy ? <Loader2 size={16} className="ad-spin" aria-hidden /> : icon}
        {children && <span>{children}</span>}
      </button>
    );
  }
);

export type Tone = 'good' | 'warn' | 'bad' | 'calm' | 'info';
export const Badge: React.FC<{ tone?: Tone; children: React.ReactNode }> = ({ tone = 'calm', children }) => <span className={`ad-badge ${tone}`}>{children}</span>;

/** "+12%" next to a figure; `inverse` when growth is bad (write-offs). */
export const Delta: React.FC<{ value: number | null; inverse?: boolean; note?: string }> = ({ value, inverse, note }) => {
  if (value === null) return note ? <span className="ad-delta flat">{note}</span> : null;
  const good = value === 0 ? null : inverse ? value < 0 : value > 0;
  const Icon = value > 0 ? ArrowUp : value < 0 ? ArrowDown : Minus;
  return (
    <span className={`ad-delta ${good === null ? 'flat' : good ? 'up' : 'down'}`}>
      <Icon size={14} aria-hidden />
      {num(Math.abs(value))}%{note && <i>{note}</i>}
    </span>
  );
};

export const Stat: React.FC<{ label: string; value: React.ReactNode; delta?: React.ReactNode; note?: React.ReactNode; onClick?: () => void }> = ({ label, value, delta, note, onClick }) => {
  const body = (
    <>
      <span className="ad-stat-label">{label}</span>
      <span className="ad-stat-value">{value}</span>
      {(delta || note) && <span className="ad-stat-note">{delta}{note && <span>{note}</span>}</span>}
    </>
  );
  return onClick ? <button type="button" className="ad-stat link" onClick={onClick}>{body}</button> : <div className="ad-stat">{body}</div>;
};

export const Empty: React.FC<{ title: string; text?: string; action?: React.ReactNode }> = ({ title, text, action }) => (
  <div className="ad-empty">
    <b>{title}</b>
    {text && <p>{text}</p>}
    {action}
  </div>
);

export const Note: React.FC<{ tone?: Tone; children: React.ReactNode; action?: React.ReactNode }> = ({ tone = 'info', children, action }) => (
  <div className={`ad-note ${tone}`} role={tone === 'bad' ? 'alert' : undefined}>
    <div>{children}</div>
    {action}
  </div>
);

// ---------- inputs ----------
export interface Option<T extends string> { id: T; label: React.ReactNode; count?: number }

export function Seg<T extends string>({ value, options, onChange, label }: { value: T; options: Option<T>[]; onChange: (v: T) => void; label: string }) {
  return (
    <div className="ad-seg" role="group" aria-label={label}>
      {options.map(o => (
        <button key={o.id} type="button" aria-pressed={o.id === value} onClick={() => onChange(o.id)}>
          {o.label}
          {o.count !== undefined && <i>{num(o.count)}</i>}
        </button>
      ))}
    </div>
  );
}

export function Select<T extends string>({ value, options, onChange, label }: { value: T; options: { id: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <select className="ad-input ad-select" aria-label={label} value={value} onChange={e => onChange(e.target.value as T)}>
      {options.map(o => <option key={o.id} value={o.id}>{o.label}</option>)}
    </select>
  );
}

export const SearchBox: React.FC<{ value: string; onChange: (v: string) => void; placeholder: string }> = ({ value, onChange, placeholder }) => {
  const { t } = useT();
  return (
    <div className="ad-search">
      <Search size={17} aria-hidden />
      <input type="search" value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} />
      {value && <button type="button" onClick={() => onChange('')} aria-label={t('Очистить поиск', 'ძებნის გასუფთავება')}><X size={16} aria-hidden /></button>}
    </div>
  );
};

export const Field: React.FC<{ label: string; hint?: React.ReactNode; wide?: boolean; children: React.ReactElement<{ id?: string }> }> = ({ label, hint, wide, children }) => {
  const id = React.useId();
  return (
    <div className={`ad-field${wide ? ' wide' : ''}`}>
      <label htmlFor={id}>{label}</label>
      {React.cloneElement(children, { id })}
      {hint && <small>{hint}</small>}
    </div>
  );
};

/** A select that takes its label from the surrounding Field. */
export const FieldSelect: React.FC<{ id?: string; value: string; onChange: (v: string) => void; options: { id: string; label: string }[] }> = ({ id, value, onChange, options }) => (
  <select id={id} className="ad-input ad-select" value={value} onChange={e => onChange(e.target.value)}>
    {options.map(o => <option key={o.id} value={o.id}>{o.label}</option>)}
  </select>
);

/** A number typed as text, so it can be empty while editing and never jumps to a made-up value. */
export const NumberInput: React.FC<{ id?: string; value: string; onChange: (v: string) => void; required?: boolean; placeholder?: string; step?: string; max?: number; min?: number }> = ({ value, onChange, step = 'any', min = 0, ...rest }) => (
  <input {...rest} className="ad-input" type="number" inputMode="decimal" min={min} step={step} value={value} onChange={e => onChange(e.target.value)} />
);

export const Stepper: React.FC<{ value: number; onChange: (v: number) => void; label: string; min?: number }> = ({ value, onChange, label, min = 0 }) => {
  const { t } = useT();
  return (
    <div className="ad-stepper" role="group" aria-label={label}>
      <button type="button" disabled={value <= min} onClick={() => onChange(Math.max(min, value - 1))} aria-label={`${label}: ${t('меньше', 'ნაკლები')}`}><Minus size={16} aria-hidden /></button>
      <input type="number" inputMode="numeric" min={min} value={value || (min > 0 ? value : '')} placeholder="0" aria-label={label} onChange={e => onChange(Math.max(min, Math.round(Number(e.target.value)) || min))} />
      <button type="button" onClick={() => onChange(value + 1)} aria-label={`${label}: ${t('больше', 'მეტი')}`}><Plus size={16} aria-hidden /></button>
    </div>
  );
};

// ---------- period ----------
export interface Period { id: PeriodId; custom: DayRange }
export const todayKey = () => tbDayKey(new Date());
export const startPeriod = (id: PeriodId): Period => ({ id, custom: { from: addDays(todayKey(), -28), to: addDays(todayKey(), -1) } });
export const rangeOf = (p: Period) => periodRange(p.id, todayKey(), p.custom);

export const PeriodPicker: React.FC<{ value: Period; onChange: (p: Period) => void }> = ({ value, onChange }) => {
  const { t } = useT();
  const set = (patch: Partial<DayRange>) => {
    const c = { ...value.custom, ...patch };
    if (!c.from || !c.to) return;
    onChange({ id: 'custom', custom: c.from <= c.to ? c : patch.from ? { from: c.from, to: c.from } : { from: c.to, to: c.to } });
  };
  return (
    <div className="ad-period">
      <Seg<PeriodId>
        label={t('Период', 'პერიოდი')}
        value={value.id}
        onChange={id => onChange(id === 'custom' ? { id, custom: rangeOf(value) } : { ...value, id })}
        options={[
          { id: 'today', label: t('Сегодня', 'დღეს') },
          { id: 'yesterday', label: t('Вчера', 'გუშინ') },
          { id: '7d', label: t('7 дней', '7 დღე') },
          { id: '28d', label: t('28 дней', '28 დღე') },
          { id: 'month', label: t('Этот месяц', 'ეს თვე') },
          { id: 'last_month', label: t('Прошлый месяц', 'წინა თვე') },
          { id: 'custom', label: t('Свои даты', 'თარიღებით') },
        ]}
      />
      {value.id === 'custom' && (
        <div className="ad-dates">
          <input type="date" className="ad-input" aria-label={t('С даты', 'თარიღიდან')} value={value.custom.from} max={todayKey()} onChange={e => set({ from: e.target.value })} />
          <span aria-hidden>–</span>
          <input type="date" className="ad-input" aria-label={t('По дату', 'თარიღამდე')} value={value.custom.to} max={todayKey()} onChange={e => set({ to: e.target.value })} />
        </div>
      )}
    </div>
  );
};

export function rangeName(r: DayRange, lang: Lang): string {
  return r.from === r.to ? dayName(r.from, lang, 'weekday') : `${dayName(r.from, lang)} – ${dayName(r.to, lang)}`;
}

// ---------- table ----------
export interface Col<T> {
  id: string;
  head: string;
  cell: (r: T) => React.ReactNode;
  /** makes the column sortable */
  sort?: (r: T) => number | string;
  num?: boolean;
  /** never wrap: numbers of receipts and orders */
  tight?: boolean;
  /** on a phone card this value takes the whole width */
  wide?: boolean;
  foot?: React.ReactNode;
}

interface TableProps<T> {
  cols: Col<T>[];
  rows: T[];
  rowKey: (r: T) => string;
  empty: React.ReactNode;
  pageSize?: number;
  onRow?: (r: T) => void;
  rowLabel?: (r: T) => string;
  rowClass?: (r: T) => string;
  label: string;
  /** on a phone every row becomes a small card, so nothing hides behind the edge */
  cards?: boolean;
}

export function Table<T>({ cols, rows, rowKey, empty, pageSize = 50, onRow, rowLabel, rowClass, label, cards }: TableProps<T>) {
  const { t } = useT();
  const [sort, setSort] = useState<{ id: string; down: boolean } | null>(null);
  const [page, setPage] = useState(0);

  const sorted = useMemo(() => {
    const by = sort && cols.find(c => c.id === sort.id)?.sort;
    if (!sort || !by) return rows;
    return [...rows].sort((a, b) => {
      const x = by(a);
      const y = by(b);
      const d = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y));
      return sort.down ? -d : d;
    });
  }, [rows, sort, cols]);

  const pages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const at = Math.min(page, pages - 1);
  const shown = sorted.slice(at * pageSize, (at + 1) * pageSize);
  if (rows.length === 0) return <>{empty}</>;

  return (
    <>
      <div className="ad-table-wrap" tabIndex={0} role="region" aria-label={label}>
        <table className={`ad-table${cards ? ' cards' : ''}`}>
          <thead>
            <tr>
              {cols.map(c => {
                const on = sort?.id === c.id;
                return (
                  <th key={c.id} className={c.num ? 'num' : undefined} aria-sort={on ? (sort.down ? 'descending' : 'ascending') : undefined}>
                    {c.sort ? (
                      <button type="button" onClick={() => { setSort(on ? { id: c.id, down: !sort.down } : { id: c.id, down: Boolean(c.num) }); setPage(0); }}>
                        {c.head}
                        {on && (sort.down ? <ArrowDown size={13} aria-hidden /> : <ArrowUp size={13} aria-hidden />)}
                      </button>
                    ) : c.head}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {shown.map(r => (
              <tr key={rowKey(r)} className={`${onRow ? 'link' : ''}${rowClass ? ` ${rowClass(r)}` : ''}`} onClick={onRow ? () => onRow(r) : undefined}>
                {cols.map((c, i) => (
                  <td key={c.id} className={[c.num && 'num', c.tight && 'tight', c.wide && 'wide'].filter(Boolean).join(' ') || undefined} data-label={c.head || undefined}>
                    {i === 0 && onRow ? <button type="button" className="ad-row-open" aria-label={rowLabel?.(r)} onClick={e => { e.stopPropagation(); onRow(r); }}>{c.cell(r)}</button> : c.cell(r)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
          {cols.some(c => c.foot !== undefined) && (
            <tfoot><tr>{cols.map(c => <td key={c.id} className={c.num ? 'num' : undefined} data-label={c.head || undefined}>{c.foot}</td>)}</tr></tfoot>
          )}
        </table>
      </div>
      {pages > 1 && (
        <nav className="ad-pager" aria-label={t('Страницы', 'გვერდები')}>
          <span>{t(`${num(at * pageSize + 1)}–${num(Math.min(sorted.length, (at + 1) * pageSize))} из ${num(sorted.length)}`, `${num(at * pageSize + 1)}–${num(Math.min(sorted.length, (at + 1) * pageSize))} / ${num(sorted.length)}`)}</span>
          <Btn small disabled={at === 0} onClick={() => setPage(at - 1)} aria-label={t(`Страница ${at}`, `გვერდი ${at}`)} icon={<ChevronLeft size={17} aria-hidden />} />
          <span aria-current="page">{at + 1} / {pages}</span>
          <Btn small disabled={at >= pages - 1} onClick={() => setPage(at + 1)} aria-label={t(`Страница ${at + 2}`, `გვერდი ${at + 2}`)} icon={<ChevronRight size={17} aria-hidden />} />
        </nav>
      )}
    </>
  );
}

// ---------- dialogs ----------
export const Modal: React.FC<{ title: string; sub?: React.ReactNode; onClose: () => void; footer?: React.ReactNode; wide?: boolean; children?: React.ReactNode }> = ({ title, sub, onClose, footer, wide, children }) => {
  const { t } = useT();
  const ref = useRef<HTMLDialogElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
    return () => d?.close();
  }, []);
  return (
    <dialog ref={ref} className={`ad-modal${wide ? ' wide' : ''}`} aria-label={title} onCancel={e => { e.preventDefault(); close.current(); }} onMouseDown={e => { if (e.target === ref.current) close.current(); }}>
      <div className="ad-modal-box">
        <header>
          <div>
            <h2>{title}</h2>
            {sub && <p>{sub}</p>}
          </div>
          <Btn kind="quiet" onClick={onClose} aria-label={t('Закрыть', 'დახურვა')} icon={<X size={20} aria-hidden />} />
        </header>
        <div className="ad-modal-body">{children}</div>
        {footer && <footer>{footer}</footer>}
      </div>
    </dialog>
  );
};

interface AskOptions { title: string; text?: string; yes: string; danger?: boolean }
interface Feedback { say: (text: string, tone?: 'good' | 'bad') => void; ask: (o: AskOptions) => Promise<boolean> }
const FeedbackContext = createContext<Feedback | null>(null);

/** Short messages at the bottom of the screen and "are you sure" questions. */
export const FeedbackProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { t } = useT();
  const [msg, setMsg] = useState<{ id: number; text: string; tone: 'good' | 'bad' } | null>(null);
  const [question, setQuestion] = useState<(AskOptions & { answer: (v: boolean) => void }) | null>(null);

  useEffect(() => {
    if (!msg) return;
    const timer = setTimeout(() => setMsg(null), msg.tone === 'bad' ? 9000 : 4000);
    return () => clearTimeout(timer);
  }, [msg]);

  const value = useMemo<Feedback>(() => ({
    say: (text, tone = 'good') => setMsg({ id: Date.now(), text, tone }),
    ask: o => new Promise(resolve => setQuestion({ ...o, answer: v => { setQuestion(null); resolve(v); } })),
  }), []);

  return (
    <FeedbackContext.Provider value={value}>
      {children}
      {question && (
        <Modal
          title={question.title}
          onClose={() => question.answer(false)}
          footer={<>
            <Btn onClick={() => question.answer(false)}>{t('Отмена', 'გაუქმება')}</Btn>
            <Btn kind={question.danger ? 'danger' : 'primary'} onClick={() => question.answer(true)}>{question.yes}</Btn>
          </>}
        >
          {question.text && <p>{question.text}</p>}
        </Modal>
      )}
      <div className="ad-toasts" role="status" aria-live="polite">
        {msg && (
          <div key={msg.id} className={`ad-toast ${msg.tone}`}>
            {msg.tone === 'good' ? <Check size={18} aria-hidden /> : <CircleAlert size={18} aria-hidden />}
            <span>{msg.text}</span>
            <button type="button" onClick={() => setMsg(null)} aria-label={t('Закрыть сообщение', 'შეტყობინების დახურვა')}><X size={16} aria-hidden /></button>
          </div>
        )}
      </div>
    </FeedbackContext.Provider>
  );
};

export function useFeedback(): Feedback {
  const c = useContext(FeedbackContext);
  if (!c) throw new Error('useFeedback must be used within FeedbackProvider');
  return c;
}

/** Runs a save with a busy flag and says how it ended. */
export function useSave() {
  const { t } = useT();
  const { say } = useFeedback();
  const [busy, setBusy] = useState(false);
  /** `run` answers true when all is saved, or a text to show when only a part of it is. */
  const save = useCallback(async (run: () => Promise<boolean | string>, done: string, failed?: string) => {
    setBusy(true);
    const result = await run().catch(() => false);
    const ok = result === true;
    setBusy(false);
    say(ok ? done : (typeof result === 'string' && result) || failed || t('Не сохранилось. Проверьте интернет и повторите.', 'არ შეინახა. შეამოწმეთ ინტერნეტი და სცადეთ ხელახლა.'), ok ? 'good' : 'bad');
    return ok;
  }, [say, t]);
  return { busy, save };
}
