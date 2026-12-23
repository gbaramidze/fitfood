'use client';

import React, { useMemo, useState } from 'react';
import { BarChart3, GripVertical, ChevronDown, ChevronUp, ChevronsDown, ChevronsUp, FileJson, Plus } from 'lucide-react';
import { useAdmin } from '@/context/AdminContext';
import { CATEGORIES, DAY_KEYS, dayName, exact, money, num, weekdayName } from '@/lib/admin/labels';
import { addDays, rangeLength, weekdayOf } from '@/lib/admin/time';
import { computeDishDailySales, computeDishSalesByPoint, computeDishTrend } from '@/lib/dishSalesHelper';
import type { AdminDish } from '@/types/admin';
import { Bars, Columns } from '../charts';
import { DishCell, toDate, useNames, costDoubt, photoOf } from '../data';
import { Badge, Btn, Card, Delta, Empty, Modal, Page, SearchBox, Seg, Select, Stat, Table, todayKey, useSave, useT, type Col } from '../ui';
import { DishForm, JsonImport } from './DishForm';
import { StopButton } from './Stock';
import type { DishDraft } from '@/lib/admin/dishJson';

type Channel = 'all' | 'pos' | 'site';
type State = 'all' | 'on' | 'stop' | 'nophoto' | 'nocost';
const inChannel = (d: AdminDish, c: 'pos' | 'site') => !d.targetChannels?.length || d.targetChannels.includes(c);

export const DishesScreen: React.FC = () => {
  const { dishes, sales } = useAdmin();
  const { t, p, lang, name } = useT();
  const [channel, setChannel] = useState<Channel>('all');
  const [category, setCategory] = useState('all');
  const [day, setDay] = useState('all');
  const [state, setState] = useState<State>('all');
  const [query, setQuery] = useState('');
  const [sorting, setSorting] = useState(false);
  const [json, setJson] = useState(false);
  const [form, setForm] = useState<{ dish?: AdminDish; fill?: Partial<DishDraft> } | null>(null);
  const [chart, setChart] = useState<AdminDish | null>(null);

  const trends = useMemo(() => new Map(dishes.map(d => [d.id, computeDishTrend(sales, d)])), [dishes, sales]);
  const categories = [...new Set(dishes.map(d => d.category as string))];
  const q = query.trim().toLowerCase();
  const shown = dishes.filter(d =>
    (channel === 'all' || inChannel(d, channel)) && (category === 'all' || d.category === category) && (day === 'all' || (inChannel(d, 'site') && (d.day || 'mon') === day)) &&
    (state === 'all' || (state === 'on' && !d.stopped) || (state === 'stop' && d.stopped) || (state === 'nophoto' && !photoOf(d)) || (state === 'nocost' && costDoubt(d))) &&
    (!q || Object.values(d.name).some(n => n.toLowerCase().includes(q)))
  );
  const weekday = (k: string) => weekdayName((DAY_KEYS.indexOf(k as (typeof DAY_KEYS)[number]) + 1) % 7, lang);
  const reset = () => { setChannel('all'); setCategory('all'); setDay('all'); setState('all'); setQuery(''); };

  const cols: Col<AdminDish>[] = [
    { id: 'dish', head: t('Блюдо', 'კერძი'), cell: d => <DishCell dish={d} />, sort: d => name(d.name) },
    { id: 'where', head: t('Продаётся', 'იყიდება'), cell: d => (d.stopped ? <Badge tone="bad">{t('СТОП', 'სტოპი')}</Badge> : <>{[inChannel(d, 'pos') && t('в залах', 'დარბაზებში'), inChannel(d, 'site') && t('на сайте', 'საიტზე')].filter(Boolean).join(', ')}{inChannel(d, 'site') && d.category !== 'drinks' && <span className="ad-sub">{weekday(d.day || 'mon')}</span>}</>), sort: d => (d.stopped ? 'z' : `${inChannel(d, 'pos')}${inChannel(d, 'site')}`) },
    { id: 'kcal', head: t('Ккал', 'კკალ'), num: true, cell: d => <>{num(d.macros.calories)}<span className="ad-sub">{num(d.macros.weightGrams)} {t('г', 'გ')}</span></>, sort: d => d.macros.calories },
    { id: 'macros', head: t('Б / Ж / У', 'ც / ც / ნ'), num: true, cell: d => `${num(d.macros.protein)} / ${num(d.macros.fat)} / ${num(d.macros.carbs)}`, sort: d => d.macros.protein },
    { id: 'price', head: t('Цена', 'ფასი'), num: true, cell: d => exact(d.retailPrice), sort: d => d.retailPrice },
    { id: 'cost', head: t('Себестоимость', 'თვითღირებულება'), num: true, cell: d => (d.costPrice ? <>{exact(d.costPrice)}{costDoubt(d) ? <span className="ad-sub" style={{ color: 'var(--bad)' }}>{t('не меньше цены', 'ფასზე ნაკლები არაა')}</span> : <span className="ad-sub">{t('маржа', 'მარჟა')} {d.retailPrice ? num((1 - d.costPrice / d.retailPrice) * 100) : 0}%</span>}</> : <Badge tone="warn">{t('не указана', 'არ არის')}</Badge>), sort: d => d.costPrice },
    { id: 'trend', head: t('За неделю', 'კვირაში'), num: true, cell: d => { const x = trends.get(d.id); return x?.hasData ? <Delta value={x.percent} /> : <span className="ad-muted">{t('нет продаж', 'არ იყიდება')}</span>; }, sort: d => { const x = trends.get(d.id); return x?.hasData ? x.percent : -1e6; } },
    { id: 'act', head: '', cell: d => <span className="ad-row" style={{ flexWrap: 'nowrap' }} onClick={e => e.stopPropagation()}><Btn small onClick={() => setChart(d)} aria-label={t(`Продажи: ${name(d.name)}`, `გაყიდვები: ${name(d.name)}`)} title={t('Продажи блюда', 'კერძის გაყიდვები')} icon={<BarChart3 size={17} aria-hidden />} /><StopButton dish={d} /></span> },
  ];

  if (sorting) return <SortDishes done={() => setSorting(false)} />;
  return (
    <Page title={t('Меню и СТОП', 'მენიუ და სტოპი')} sub={t('Нажмите на блюдо, чтобы изменить. СТОП убирает его с сайта и из плана кухни.', 'შესაცვლელად დააჭირეთ კერძს. სტოპი მას საიტიდან და სამზარეულოს გეგმიდან ხსნის.')} actions={<>
      <Btn onClick={() => setSorting(true)}>{t('Порядок в меню', 'თანმიმდევრობა')}</Btn>
      <Btn icon={<FileJson size={17} aria-hidden />} onClick={() => setJson(true)}>{t('Вставить JSON', 'JSON-ის ჩასმა')}</Btn>
      <Btn kind="primary" icon={<Plus size={17} aria-hidden />} onClick={() => setForm({})}>{t('Добавить блюдо', 'კერძის დამატება')}</Btn>
    </>}>
      <Card flush>
        <div className="ad-card-head"><div className="ad-tools">
          <Seg<Channel> label={t('Где продаётся', 'სად იყიდება')} value={channel} onChange={setChannel} options={[{ id: 'all', label: t('Все', 'ყველა'), count: dishes.length }, { id: 'pos', label: t('В залах', 'დარბაზებში'), count: dishes.filter(d => inChannel(d, 'pos')).length }, { id: 'site', label: t('На сайте', 'საიტზე'), count: dishes.filter(d => inChannel(d, 'site')).length }]} />
          <Select<State> label={t('Состояние', 'სტატუსი')} value={state} onChange={setState} options={[{ id: 'all', label: t('Любое состояние', 'ნებისმიერი სტატუსი') }, { id: 'on', label: t('Продаются', 'იყიდება') }, { id: 'stop', label: t('На СТОП', 'სტოპზე') }, { id: 'nophoto', label: t('Без фото', 'ფოტოს გარეშე') }, { id: 'nocost', label: t('Себестоимость под вопросом', 'თვითღირებულება საეჭვოა') }]} />
          <Select label={t('Категория', 'კატეგორია')} value={category} onChange={setCategory} options={[{ id: 'all', label: t('Все категории', 'ყველა კატეგორია') }, ...categories.map(c => ({ id: c, label: p(CATEGORIES[c], c) }))]} />
          <Select label={t('День меню сайта', 'საიტის მენიუს დღე')} value={day} onChange={setDay} options={[{ id: 'all', label: t('Любой день', 'ნებისმიერი დღე') }, ...DAY_KEYS.map(k => ({ id: k as string, label: weekday(k) }))]} />
          <SearchBox value={query} onChange={setQuery} placeholder={t('Найти блюдо', 'კერძის ძებნა')} />
        </div></div>
        <Table cards label={t('Меню', 'მენიუ')} cols={cols} rows={shown} rowKey={d => d.id} pageSize={100} rowClass={d => (d.stopped ? 'dim' : '')} onRow={dish => setForm({ dish })} rowLabel={d => t(`Изменить: ${name(d.name)}`, `შეცვლა: ${name(d.name)}`)}
          empty={<Empty title={t('Таких блюд нет', 'ასეთი კერძი არ არის')} action={<Btn onClick={reset}>{t('Показать все', 'ყველას ჩვენება')}</Btn>} />} />
      </Card>
      {json && <JsonImport onClose={() => setJson(false)} onRead={fill => { setJson(false); setForm({ fill }); }} />}
      {form && <DishForm dish={form.dish} fill={form.fill} onClose={() => setForm(null)} />}
      {chart && <DishSales dish={chart} onClose={() => setChart(null)} />}
    </Page>
  );
};

// ---------- sales of one dish ----------
const DishSales: React.FC<{ dish: AdminDish; onClose: () => void }> = ({ dish, onClose }) => {
  const { sales, points } = useAdmin();
  const { t, lang, name } = useT();
  const { hallName } = useNames();
  const [span, setSpan] = useState<'7' | '14' | '30' | '90' | 'custom'>('30');
  const today = todayKey();
  const [custom, setCustom] = useState({ from: addDays(today, -29), to: today });
  const range = span === 'custom' ? custom : { from: addDays(today, 1 - Number(span)), to: today };
  const days = useMemo(() => computeDishDailySales(sales, dish, toDate(range.from), toDate(range.to)), [sales, dish, range.from, range.to]);
  const halls = useMemo(() => computeDishSalesByPoint(sales, points, dish, toDate(range.from), toDate(range.to)), [sales, points, dish, range.from, range.to]);
  const units = days.reduce((a, d) => a + d.quantity, 0);
  const revenue = days.reduce((a, d) => a + d.revenue, 0);
  return (
    <Modal wide title={name(dish.name)} sub={t('Продажи в залах, по полной цене', 'გაყიდვები დარბაზებში, სრული ფასით')} onClose={onClose}>
      <div className="ad-tools">
        <Seg<typeof span> label={t('Период', 'პერიოდი')} value={span} onChange={setSpan} options={[...(['7', '14', '30', '90'] as const).map(id => ({ id, label: t(`${id} дней`, `${id} დღე`) })), { id: 'custom', label: t('Свои даты', 'თარიღებით') }]} />
        {span === 'custom' && <div className="ad-dates">
          <input type="date" className="ad-input" aria-label={t('С даты', 'თარიღიდან')} value={custom.from} max={custom.to} onChange={e => e.target.value && e.target.value <= custom.to && setCustom({ ...custom, from: e.target.value })} />
          <span aria-hidden>–</span>
          <input type="date" className="ad-input" aria-label={t('По дату', 'თარიღამდე')} value={custom.to} min={custom.from} max={today} onChange={e => e.target.value && e.target.value >= custom.from && setCustom({ ...custom, to: e.target.value })} />
        </div>}
      </div>
      <div className="ad-stats">
        <Stat label={t('Продано', 'გაიყიდა')} value={num(units)} />
        <Stat label={t('На сумму', 'თანხა')} value={money(revenue, 0)} />
        <Stat label={t('В среднем за день', 'საშუალოდ დღეში')} value={num(units / rangeLength(range), 1)} />
      </div>
      {units === 0 ? <Empty title={t('За эти дни не продавалось', 'ამ დღეებში არ გაყიდულა')} /> : <>
        <Columns data={days.map(d => ({ key: d.dateKey, label: dayName(d.dateKey, lang), title: `${dayName(d.dateKey, lang)}, ${weekdayName(weekdayOf(d.dateKey), lang, true)}`, value: d.quantity, rows: [[t('Сумма', 'თანხა'), money(d.revenue, 0)]] }))} name={t('Порций', 'ულუფა')} format={v => num(v)} label={t('Продажи блюда по дням', 'კერძის გაყიდვები დღეებით')} />
        <Bars rows={halls.map(h => ({ key: h.pointId, name: hallName(h.pointId), value: h.quantity, note: `${h.sharePercent}%` }))} format={v => num(v)} />
      </>}
    </Modal>
  );
};

// ---------- order of the menu ----------
const SortDishes: React.FC<{ done: () => void }> = ({ done }) => {
  const { dishes, setDishesOrder } = useAdmin();
  const { t, p, name, lang } = useT();
  const { busy, save } = useSave();
  const [list, setList] = useState(dishes);
  const [category, setCategory] = useState('all');
  const [drag, setDrag] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const shown = list.filter(d => category === 'all' || d.category === category);
  const changed = list.some((d, i) => d.id !== dishes[i]?.id);

  /** Moves a dish next to its neighbour in the visible list; dishes of other categories keep their places. */
  const move = (id: string, to: number) => {
    const from = shown.findIndex(d => d.id === id);
    const target = Math.max(0, Math.min(shown.length - 1, to));
    if (from < 0 || from === target) return;
    const anchor = shown[target].id;
    const next = list.filter(d => d.id !== id);
    next.splice(next.findIndex(d => d.id === anchor) + (target > from ? 1 : 0), 0, list.find(d => d.id === id)!);
    setList(next);
  };
  const by = (f: (a: AdminDish, b: AdminDish) => number) => setList([...list].sort(f));
  const store = async () => { if (await save(() => setDishesOrder(list), t('Порядок сохранён', 'თანმიმდევრობა შენახულია'))) done(); };

  return (
    <Page title={t('Порядок в меню', 'თანმიმდევრობა მენიუში')} sub={t('В таком порядке блюда видят на кассе. Перетащите строку или нажимайте стрелки.', 'ამ თანმიმდევრობით ჩანს კერძები სალაროზე. გადაათრიეთ სტრიქონი ან დააჭირეთ ისრებს.')} actions={<>
      <Btn onClick={done}>{t('Вернуться к меню', 'მენიუში დაბრუნება')}</Btn>
      <Btn kind="primary" busy={busy} disabled={!changed} onClick={store}>{t('Сохранить порядок', 'თანმიმდევრობის შენახვა')}</Btn>
    </>}>
      <div className="ad-tools">
        <Select label={t('Категория', 'კატეგორია')} value={category} onChange={setCategory} options={[{ id: 'all', label: t('Все категории', 'ყველა კატეგორია') }, ...[...new Set(dishes.map(d => d.category as string))].map(c => ({ id: c, label: p(CATEGORIES[c], c) }))]} />
        <span className="ad-muted">{t('Расставить:', 'დალაგება:')}</span>
        <Btn small onClick={() => by((a, b) => name(a.name).localeCompare(name(b.name), lang))}>{t('по алфавиту', 'ანბანით')}</Btn>
        <Btn small onClick={() => by((a, b) => a.retailPrice - b.retailPrice)}>{t('сначала дешевле', 'ჯერ იაფი')}</Btn>
        <Btn small onClick={() => by((a, b) => b.retailPrice - a.retailPrice)}>{t('сначала дороже', 'ჯერ ძვირი')}</Btn>
        <Btn small onClick={() => by((a, b) => a.macros.calories - b.macros.calories)}>{t('по калориям', 'კალორიებით')}</Btn>
        <Btn small kind="quiet" disabled={!changed} onClick={() => setList(dishes)}>{t('Вернуть как было', 'საწყისის აღდგენა')}</Btn>
      </div>
      <Card flush>
        <ol className="ad-sort">
          {shown.map((d, i) => (
            <li key={d.id} draggable className={`${drag === d.id ? 'drag' : ''}${over === d.id && drag !== d.id ? ' over' : ''}`}
              onDragStart={e => { setDrag(d.id); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', d.id); }}
              onDragOver={e => { e.preventDefault(); if (over !== d.id) setOver(d.id); }}
              onDrop={e => { e.preventDefault(); if (drag) move(drag, i); setDrag(null); setOver(null); }}
              onDragEnd={() => { setDrag(null); setOver(null); }}>
              <GripVertical size={18} className="grip" aria-hidden />
              <span className="pos">{i + 1}</span>
              <DishCell dish={d} sub={`${p(CATEGORIES[d.category], d.category)}, ${money(d.retailPrice)}`} />
              <span className="ad-row" style={{ flexWrap: 'nowrap', gap: 4 }}>
                <Btn small className="far" disabled={i === 0} onClick={() => move(d.id, 0)} aria-label={t(`${name(d.name)}: в начало`, `${name(d.name)}: თავში`)} icon={<ChevronsUp size={17} aria-hidden />} />
                <Btn small disabled={i === 0} onClick={() => move(d.id, i - 1)} aria-label={t(`${name(d.name)}: выше`, `${name(d.name)}: ზემოთ`)} icon={<ChevronUp size={17} aria-hidden />} />
                <Btn small disabled={i === shown.length - 1} onClick={() => move(d.id, i + 1)} aria-label={t(`${name(d.name)}: ниже`, `${name(d.name)}: ქვემოთ`)} icon={<ChevronDown size={17} aria-hidden />} />
                <Btn small className="far" disabled={i === shown.length - 1} onClick={() => move(d.id, shown.length - 1)} aria-label={t(`${name(d.name)}: в конец`, `${name(d.name)}: ბოლოში`)} icon={<ChevronsDown size={17} aria-hidden />} />
              </span>
            </li>
          ))}
        </ol>
      </Card>
    </Page>
  );
};
