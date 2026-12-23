'use client';

import React, { useMemo, useState } from 'react';
import { useAdmin } from '@/context/AdminContext';
import { buildAvailability, isPosDish, type StockRow, type StockState } from '@/lib/admin/availability';
import { CATEGORIES, num, type Pair } from '@/lib/admin/labels';
import { addDays } from '@/lib/admin/time';
import { isDishOnSale } from '@/lib/salesForecastHelper';
import type { AdminDish } from '@/types/admin';
import { DishCell, useActiveHalls, useFreshDishes, useKitchenPlan, useNames, useNeed } from '../data';
import { Badge, Btn, Card, Empty, Field, Modal, NumberInput, Page, SearchBox, Seg, Select, Stat, Table, todayKey, useSave, useT, type Col, type Tone } from '../ui';

const STATE: Record<StockState, { label: Pair; tone: Tone }> = {
  out: { label: ['Закончилось', 'დამთავრდა'], tone: 'bad' },
  low: { label: ['Не хватит', 'არ ეყოფა'], tone: 'warn' },
  new: { label: ['Новинка, привезти', 'ახალი, მისატანია'], tone: 'info' },
  ok: { label: ['Хватает', 'საკმარისია'], tone: 'good' },
  stopped: { label: ['СТОП', 'სტოპი'], tone: 'bad' },
  idle: { label: ['Нет в залах', 'დარბაზში არ არის'], tone: 'calm' },
};

/** Puts a dish on STOP or takes it off; used here and in the menu. */
export const StopButton: React.FC<{ dish: AdminDish }> = ({ dish }) => {
  const { setDishStopped } = useAdmin();
  const { t, name } = useT();
  const { busy, save } = useSave();
  const run = () => save(
    () => setDishStopped(dish.id, !dish.stopped),
    dish.stopped ? t(`«${name(dish.name)}» снова в продаже`, `«${name(dish.name)}» ისევ იყიდება`) : t(`«${name(dish.name)}» на СТОП`, `«${name(dish.name)}» სტოპზეა`),
    t('Не сохранилось. Проверьте интернет и нажмите ещё раз.', 'არ შეინახა. შეამოწმეთ ინტერნეტი და სცადეთ თავიდან.')
  );
  return <Btn small kind={dish.stopped ? 'primary' : 'danger'} busy={busy} onClick={run}>{dish.stopped ? t('Вернуть', 'დაბრუნება') : t('СТОП', 'სტოპი')}</Btn>;
};

type View = 'halls' | 'site' | 'drinks';

export const StockScreen: React.FC = () => {
  const { dishes, points, stocks, updatePointStock } = useAdmin();
  const halls = useActiveHalls();
  const { t, p, name } = useT();
  const { hallName } = useNames();
  const { busy, save } = useSave();
  const plan = useKitchenPlan(addDays(todayKey(), 1));
  const need = useNeed(plan);
  const fresh = useFreshDishes(plan);
  const [view, setView] = useState<View>('halls');
  const [state, setState] = useState<StockState | 'all'>('all');
  const [category, setCategory] = useState('all');
  const [query, setQuery] = useState('');
  const [edit, setEdit] = useState<{ dish: AdminDish; pointId: string; value: string } | null>(null);

  const rows = useMemo(() => buildAvailability({ dishes, points, stocks, need, fresh }), [dishes, points, stocks, need, fresh]);
  const count = (s: StockState) => rows.filter(r => r.state === s).length;
  const siteDishes = dishes.filter(d => d.category !== 'drinks' && (!d.targetChannels?.length || d.targetChannels.includes('site')));
  const drinks = dishes.filter(d => d.category === 'drinks');
  const nowhere = dishes.filter(d => d.stopped);
  const match = (d: AdminDish) => (category === 'all' || d.category === category) && (!query.trim() || Object.values(d.name).some(n => n.toLowerCase().includes(query.trim().toLowerCase())));
  const categories = [...new Set((view === 'site' ? siteDishes : rows.map(r => r.dish)).map(d => d.category as string))];

  const stockCell = (dish: AdminDish, pointId: string, stock: number, need?: number, s?: StockState) => (
    <button type="button" className={`ad-cell-stock ${s === 'out' || s === 'low' ? s : ''}`} onClick={() => setEdit({ dish, pointId, value: String(stock) })}
      aria-label={t(`${name(dish.name)}, ${hallName(pointId)}: ${stock}. Исправить остаток`, `${name(dish.name)}, ${hallName(pointId)}: ${stock}. ნაშთის შესწორება`)}>
      <b>{num(stock)}</b>
      {need !== undefined && need > 0 && <small>{t(`нужно ${num(need)}`, `საჭიროა ${num(need)}`)}</small>}
    </button>
  );

  const cols: Col<StockRow>[] = [
    { id: 'dish', head: t('Блюдо', 'კერძი'), cell: r => <DishCell dish={r.dish} sub={fresh.has(r.dish.id) ? t(`${p(CATEGORIES[r.dish.category], r.dish.category)}, новинка`, `${p(CATEGORIES[r.dish.category], r.dish.category)}, ახალი`) : undefined} />, sort: r => name(r.dish.name) },
    { id: 'state', head: t('Состояние', 'მდგომარეობა'), cell: r => <Badge tone={STATE[r.state].tone}>{p(STATE[r.state].label)}</Badge>, sort: r => Object.keys(STATE).indexOf(r.state) },
    ...halls.map((h, i): Col<StockRow> => ({ id: h.id, head: name(h.name), num: true, cell: r => stockCell(r.dish, h.id, r.cells[i].stock, r.cells[i].need, r.cells[i].state), sort: r => r.cells[i].stock })),
    { id: 'need', head: t('Нужно до завтра', 'საჭიროა ხვალამდე'), num: true, cell: r => num(r.need), sort: r => r.need },
    { id: 'stop', head: '', cell: r => <StopButton dish={r.dish} /> },
  ];

  const shown = rows.filter(r => (state === 'all' || r.state === state) && match(r.dish));

  return (
    <Page title={t('Наличие', 'ნაშთები')} sub={t('Что лежит в залах, чего нет и хватит ли до завтрашнего вечера. Нажмите на число, чтобы исправить остаток.', 'რა არის დარბაზებში, რა აკლია და ეყოფა თუ არა ხვალ საღამომდე. ნაშთის შესასწორებლად დააჭირეთ რიცხვს.')}>
      <div className="ad-stats">
        <Stat label={t('Закончилось', 'დამთავრდა')} value={plan ? num(count('out')) : '…'} note={t('блюда, которые спрашивают', 'კერძი, რომელზეც მოთხოვნაა')} onClick={() => { setView('halls'); setState('out'); }} />
        <Stat label={t('Не хватит на завтра', 'ხვალისთვის არ ეყოფა')} value={plan ? num(count('low')) : '…'} note={t('остаток меньше прогноза', 'ნაშთი პროგნოზზე ნაკლებია')} onClick={() => { setView('halls'); setState('low'); }} />
        <Stat label={t('Хватает', 'საკმარისია')} value={plan ? num(count('ok')) : '…'} onClick={() => { setView('halls'); setState('ok'); }} />
        <Stat label={t('На СТОП', 'სტოპზე')} value={num(nowhere.length)} note={t('нигде не продаётся', 'არსად იყიდება')} onClick={() => { setView('halls'); setState('stopped'); }} />
      </div>

      <Card flush>
        <div className="ad-card-head">
          <div className="ad-tools">
            <Seg<View> label={t('Где продаётся', 'სად იყიდება')} value={view} onChange={v => { setView(v); setCategory('all'); }} options={[
              { id: 'halls', label: t('В залах', 'დარბაზებში'), count: rows.length },
              { id: 'site', label: t('На сайте', 'საიტზე'), count: siteDishes.length },
              { id: 'drinks', label: t('Напитки', 'სასმელები'), count: drinks.length },
            ]} />
            {view === 'halls' && <Select label={t('Состояние', 'მდგომარეობა')} value={state} onChange={setState} options={[{ id: 'all', label: t('Любое состояние', 'ნებისმიერი მდგომარეობა') }, ...(Object.keys(STATE) as StockState[]).map(id => ({ id, label: p(STATE[id].label) }))]} />}
            {view !== 'drinks' && <Select label={t('Категория', 'კატეგორია')} value={category} onChange={setCategory} options={[{ id: 'all', label: t('Все категории', 'ყველა კატეგორია') }, ...categories.map(c => ({ id: c, label: p(CATEGORIES[c], c) }))]} />}
            <SearchBox value={query} onChange={setQuery} placeholder={t('Найти блюдо', 'კერძის ძებნა')} />
          </div>
        </div>
        {view === 'halls' && (!plan ? <div className="ad-skeleton tall" /> : (
          <Table cards label={t('Остатки по залам', 'ნაშთები დარბაზებში')} cols={cols} rows={shown} rowKey={r => r.dish.id} pageSize={100} empty={<Empty title={t('Таких блюд нет', 'ასეთი კერძი არ არის')} action={<Btn onClick={() => { setState('all'); setCategory('all'); setQuery(''); }}>{t('Показать все', 'ყველას ჩვენება')}</Btn>} />} />
        ))}
        {view === 'site' && (
          <Table<AdminDish> cards
            label={t('Блюда на сайте', 'კერძები საიტზე')} rows={siteDishes.filter(match)} rowKey={d => d.id} pageSize={100}
            empty={<Empty title={t('Таких блюд нет', 'ასეთი კერძი არ არის')} />}
            cols={[
              { id: 'dish', head: t('Блюдо', 'კერძი'), cell: d => <DishCell dish={d} />, sort: d => name(d.name) },
              { id: 'site', head: t('В рационах на сайте', 'საიტის რაციონებში'), cell: d => (isDishOnSale(d, 'site') ? <Badge tone="good">{t('Продаётся', 'იყიდება')}</Badge> : <Badge tone="bad">{t('СТОП', 'სტოპი')}</Badge>), sort: d => Number(isDishOnSale(d, 'site')) },
              { id: 'pos', head: t('В залах', 'დარბაზებში'), cell: d => (!isPosDish(d) ? <span className="ad-muted">{t('Не продаётся', 'არ იყიდება')}</span> : isDishOnSale(d, 'pos') ? <Badge tone="good">{t('Продаётся', 'იყიდება')}</Badge> : <Badge tone="bad">{t('СТОП', 'სტოპი')}</Badge>), sort: d => Number(isPosDish(d)) },
              { id: 'stop', head: '', cell: d => <StopButton dish={d} /> },
            ]}
          />
        )}
        {view === 'drinks' && (
          <Table<AdminDish> cards
            label={t('Напитки', 'სასმელები')} rows={drinks.filter(match)} rowKey={d => d.id} empty={<Empty title={t('Напитков нет', 'სასმელი არ არის')} />}
            cols={[
              { id: 'dish', head: t('Напиток', 'სასმელი'), cell: d => <DishCell dish={d} sub={t('остаток не считается', 'ნაშთი არ ითვლება')} />, sort: d => name(d.name) },
              { id: 'state', head: t('Состояние', 'მდგომარეობა'), cell: d => (d.stopped ? <Badge tone="bad">{t('СТОП', 'სტოპი')}</Badge> : <Badge tone="good">{t('Продаётся', 'იყიდება')}</Badge>) },
              ...halls.map((h): Col<AdminDish> => ({ id: h.id, head: name(h.name), num: true, cell: d => stockCell(d, h.id, stocks[h.id]?.[d.id] || 0) })),
              { id: 'stop', head: '', cell: d => <StopButton dish={d} /> },
            ]}
          />
        )}
      </Card>

      {edit && (
        <Modal title={t('Исправить остаток', 'ნაშთის შესწორება')} sub={`${name(edit.dish.name)}, ${hallName(edit.pointId)}`} onClose={() => setEdit(null)}
          footer={<>
            <Btn onClick={() => setEdit(null)}>{t('Отмена', 'გაუქმება')}</Btn>
            <Btn kind="primary" type="submit" form="stock-edit" busy={busy}>{t('Сохранить остаток', 'ნაშთის შენახვა')}</Btn>
          </>}>
          <form id="stock-edit" onSubmit={async e => {
            e.preventDefault();
            if (await save(() => updatePointStock(edit.pointId, edit.dish.id, Number(edit.value)), t('Остаток сохранён', 'ნაშთი შენახულია'))) setEdit(null);
          }}>
            <Field label={t('Сейчас на полке, порций', 'ახლა თაროზე, ულუფა')} hint={t('Испорченное лучше провести через «Списания»: тогда оно попадёт в отчёт.', 'გაფუჭებული უმჯობესია «ჩამოწერებით» გაატაროთ: მაშინ ანგარიშში მოხვდება.')}>
              <NumberInput required step="1" value={edit.value} onChange={value => setEdit({ ...edit, value })} />
            </Field>
          </form>
        </Modal>
      )}
    </Page>
  );
};
