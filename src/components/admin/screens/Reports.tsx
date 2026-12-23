'use client';

import React, { useMemo, useState } from 'react';
import { FileSpreadsheet } from 'lucide-react';
import { useAdmin } from '@/context/AdminContext';
import { CATEGORIES, DISCOUNTS, PAYMENTS, WRITE_OFF_REASONS, dayName, exact, money, num, pick, weekdayName } from '@/lib/admin/labels';
import { buildReport, hasFullHistory, previousReport, type DishRow, type Report } from '@/lib/admin/reports';
import { changePct, eachDay, inRange, previousRange, rangeLength, weekdayOf } from '@/lib/admin/time';
import { downloadXlsx, type Cell, type Sheet } from '@/lib/admin/xlsx';
import { Bars, Columns, type Column } from '../charts';
import { DishCell, costDoubt, useNames } from '../data';
import { Badge, Btn, Card, Delta, Empty, Note, Page, PeriodPicker, SearchBox, Seg, Select, Stat, Table, rangeName, rangeOf, startPeriod, useT, type Col } from '../ui';

type Tab = 'days' | 'points' | 'dishes' | 'discounts' | 'writeoffs' | 'margin' | 'payments';
type Day = Report['days'][number];
const round = (v: number, d = 2) => Math.round(v * 10 ** d) / 10 ** d;
/** Food bought for the kitchen is already inside the cost price of the dishes. */
const isExtraExpense = (e: { category: string }) => e.category !== 'ingredients';

export const ReportsScreen: React.FC = () => {
  const { sales, writeOffs, dishes, points, expenses } = useAdmin();
  const { t, lang, p, name } = useT();
  const { dish, dishName, hallName } = useNames();
  const [period, setPeriod] = useState(() => startPeriod('28d'));
  const [hall, setHall] = useState('all');
  const [tab, setTab] = useState<Tab>('days');
  const [kind, setKind] = useState<'dish' | 'drink'>('dish');
  const [query, setQuery] = useState('');
  const range = rangeOf(period);
  const pointId = hall === 'all' ? undefined : hall;

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const input = useMemo(() => ({ sales, writeOffs, dishes, points, range, pointId }), [sales, writeOffs, dishes, points, range.from, range.to, pointId]);
  const r = useMemo(() => buildReport(input), [input]);
  const before = useMemo(() => {
    const own = pointId ? sales.filter(s => s.pointId === pointId) : sales;
    return hasFullHistory(own, previousRange(input.range)) ? previousReport(input) : null;
  }, [input, sales, pointId]);
  const spent = useMemo(
    () => expenses.filter(e => inRange(e.date, input.range) && (!pointId || e.pointId === pointId) && isExtraExpense(e)).reduce((a, e) => a + e.amount, 0),
    [expenses, input.range, pointId]
  );
  const left = r.revenue - r.cost - r.writeOffCost - spent;
  const share = (v: number) => (r.revenue > 0 ? `${num((v / r.revenue) * 100, 1)}%` : '0%');
  const catName = (c: string) => p(CATEGORIES[c], c);

  // ---- charts ----
  const byWeek = r.days.length > 62;
  const columns = useMemo<Column[]>(() => {
    const prev = before ? new Map(before.days.map(d => [d.day, d.revenue])) : null;
    const prevDays = before ? eachDay(before.range) : [];
    const days = r.days.map((d, i) => ({ ...d, before: prev ? prev.get(prevDays[i]) || 0 : undefined }));
    if (!byWeek) {
      return days.map(d => ({
        key: d.day, label: dayName(d.day, lang), title: `${dayName(d.day, lang)}, ${weekdayName(weekdayOf(d.day), lang, true)}`, value: d.revenue, before: d.before,
        rows: [[t('Блюд', 'კერძი'), num(d.units)], [t('Чеков', 'ჩეკი'), num(d.receipts)]],
      }));
    }
    const out: Column[] = [];
    for (let i = 0; i < days.length; i += 7) {
      const w = days.slice(i, i + 7);
      const sum = (f: (d: (typeof w)[number]) => number) => w.reduce((a, d) => a + f(d), 0);
      out.push({ key: w[0].day, label: dayName(w[0].day, lang), title: `${dayName(w[0].day, lang)} – ${dayName(w[w.length - 1].day, lang)}`, value: sum(d => d.revenue), before: before ? sum(d => d.before || 0) : undefined, rows: [[t('Блюд', 'კერძი'), num(sum(d => d.units))]] });
    }
    return out;
  }, [r, before, byWeek, lang, t]);

  // ---- tables ----
  const dayCols: Col<Day>[] = [
    { id: 'day', head: t('День', 'დღე'), cell: d => `${dayName(d.day, lang)}, ${weekdayName(weekdayOf(d.day), lang, true)}`, sort: d => d.day, foot: t('Итого', 'ჯამი') },
    { id: 'rev', head: t('Выручка', 'შემოსავალი'), num: true, cell: d => exact(d.revenue), sort: d => d.revenue, foot: exact(r.revenue) },
    { id: 'units', head: t('Блюд', 'კერძი'), num: true, cell: d => num(d.units), sort: d => d.units, foot: num(r.dishUnits) },
    { id: 'receipts', head: t('Чеков', 'ჩეკი'), num: true, cell: d => num(d.receipts), sort: d => d.receipts, foot: num(r.receipts) },
    { id: 'avg', head: t('Средний чек', 'საშუალო ჩეკი'), num: true, cell: d => exact(d.receipts ? d.revenue / d.receipts : 0), sort: d => (d.receipts ? d.revenue / d.receipts : 0), foot: exact(r.averageReceipt) },
    { id: 'wo', head: t('Списано', 'ჩამოწერილი'), num: true, cell: d => num(d.writtenOff), sort: d => d.writtenOff, foot: num(r.writeOffUnits) },
  ];
  const pointCols: Col<Report['points'][number]>[] = [
    { id: 'name', head: t('Точка', 'წერტილი'), cell: x => hallName(x.key), sort: x => hallName(x.key), foot: t('Итого', 'ჯამი') },
    { id: 'rev', head: t('Выручка', 'შემოსავალი'), num: true, cell: x => exact(x.revenue), sort: x => x.revenue, foot: exact(r.revenue) },
    { id: 'share', head: t('Доля', 'წილი'), num: true, cell: x => share(x.revenue), sort: x => x.revenue, foot: '100%' },
    { id: 'units', head: t('Блюд', 'კერძი'), num: true, cell: x => num(x.dishUnits), sort: x => x.dishUnits, foot: num(r.dishUnits) },
    { id: 'receipts', head: t('Чеков', 'ჩეკი'), num: true, cell: x => num(x.receipts), sort: x => x.receipts, foot: num(r.receipts) },
    { id: 'disc', head: t('Скидки', 'ფასდაკლება'), num: true, cell: x => exact(x.discount), sort: x => x.discount, foot: exact(r.discount) },
    { id: 'wo', head: t('Списано', 'ჩამოწერილი'), num: true, cell: x => num(x.writtenOff), sort: x => x.writtenOff, foot: num(r.writeOffUnits) },
  ];
  const profit = (d: DishRow) => (d.cost === null ? null : d.revenue - d.cost);
  const dishRows = r.dishes.filter(d => d.isDrink === (kind === 'drink') && (d.units > 0 || d.writtenOff > 0) && (!query.trim() || dishName(d.key, d.name).toLowerCase().includes(query.trim().toLowerCase())));
  const dishCols: Col<DishRow>[] = [
    { id: 'name', head: kind === 'dish' ? t('Блюдо', 'კერძი') : t('Напиток', 'სასმელი'), cell: d => <DishCell dish={dish(d.key)} name={d.name} sub={catName(d.category)} />, sort: d => dishName(d.key, d.name), foot: t('Итого', 'ჯამი') },
    { id: 'units', head: t('Продано', 'გაიყიდა'), num: true, cell: d => num(d.units), sort: d => d.units, foot: num(dishRows.reduce((a, d) => a + d.units, 0)) },
    { id: 'rev', head: t('Выручка', 'შემოსავალი'), num: true, cell: d => exact(d.revenue), sort: d => d.revenue, foot: exact(dishRows.reduce((a, d) => a + d.revenue, 0)) },
    { id: 'avg', head: t('Средняя цена', 'საშუალო ფასი'), num: true, cell: d => (d.units ? exact(d.revenue / d.units) : ''), sort: d => (d.units ? d.revenue / d.units : 0) },
    { id: 'cost', head: t('Себестоимость', 'თვითღირებულება'), num: true, cell: d => (d.cost === null ? <Badge tone="warn">{t('не указана', 'არ არის')}</Badge> : exact(d.cost)), sort: d => d.cost ?? -1, foot: exact(dishRows.reduce((a, d) => a + (d.cost || 0), 0)) },
    { id: 'profit', head: t('Заработали', 'მოგება'), num: true, cell: d => { const v = profit(d); return v === null ? '' : exact(v); }, sort: d => profit(d) ?? -1e9, foot: exact(dishRows.reduce((a, d) => a + (profit(d) || 0), 0)) },
    { id: 'pct', head: t('Маржа', 'მარჟა'), num: true, cell: d => { const v = profit(d); return v === null || d.revenue <= 0 ? '' : `${num((v / d.revenue) * 100)}%`; }, sort: d => { const v = profit(d); return v === null || d.revenue <= 0 ? -1e9 : v / d.revenue; } },
    { id: 'wo', head: t('Списано', 'ჩამოწერილი'), num: true, cell: d => num(d.writtenOff), sort: d => d.writtenOff, foot: num(dishRows.reduce((a, d) => a + d.writtenOff, 0)) },
  ];

  const tooCostly = dishes.filter(d => d.costPrice > 0 && costDoubt(d) && r.dishes.some(x => x.key === d.id && x.units > 0)).map(d => name(d.name));
  const lost = r.dishes.filter(d => d.writtenOff > 0).sort((a, b) => b.writtenOff - a.writtenOff);

  // ---- Excel: every report of the chosen period on its own sheet ----
  const exportAll = () => {
    const discount = t('Скидки, ₾', 'ფასდაკლება, ₾');
    const rev = t('Выручка, ₾', 'შემოსავალი, ₾');
    const units = t('Блюд', 'კერძი');
    const receipts = t('Чеков', 'ჩეკი');
    const off = t('Списано, порций', 'ჩამოწერილი, ულუფა');
    const pair = (a: string, b: Cell): Cell[] => [a, typeof b === 'number' ? round(b) : b];
    const sheets: Sheet[] = [
      { name: t('Итоги', 'ჯამი'), header: [t('Показатель', 'მაჩვენებელი'), t('Значение', 'მნიშვნელობა')], rows: [
        pair(t('Период', 'პერიოდი'), rangeName(range, lang)), pair(t('Точка', 'წერტილი'), pointId ? hallName(pointId) : t('Все точки', 'ყველა წერტილი')),
        pair(rev, r.revenue), pair(receipts, r.receipts), pair(t('Средний чек, ₾', 'საშუალო ჩეკი, ₾'), r.averageReceipt), pair(units, r.dishUnits), pair(t('Напитков', 'სასმელი'), r.drinkUnits), pair(discount, r.discount),
        pair(t('Себестоимость проданного, ₾', 'გაყიდულის თვითღირებულება, ₾'), r.cost), pair(t('Выручка блюд без себестоимости, ₾', 'შემოსავალი თვითღირებულების გარეშე, ₾'), r.revenueWithoutCost), pair(off, r.writeOffUnits), pair(t('Списано по себестоимости, ₾', 'ჩამოწერილი თვითღირებულებით, ₾'), r.writeOffCost),
        pair(t('Расходы, ₾', 'ხარჯები, ₾'), spent), pair(t('Осталось, ₾', 'დარჩა, ₾'), left), pair(t('Возвратов', 'დაბრუნება'), r.refunds.count), pair(t('Возвраты, ₾', 'დაბრუნებები, ₾'), r.refunds.amount),
      ] },
      { name: t('По дням', 'დღეებით'), header: [t('Дата', 'თარიღი'), t('День недели', 'კვირის დღე'), rev, units, receipts, off], rows: r.days.map(d => [d.day, weekdayName(weekdayOf(d.day), lang), round(d.revenue), d.units, d.receipts, d.writtenOff]) },
      { name: t('По точкам', 'წერტილებით'), header: [t('Точка', 'წერტილი'), rev, units, receipts, discount, off], rows: r.points.map(x => [hallName(x.key), round(x.revenue), x.dishUnits, x.receipts, round(x.discount), x.writtenOff]) },
      { name: t('По блюдам', 'კერძებით'), header: [t('Блюдо', 'კერძი'), t('Категория', 'კატეგორია'), t('Продано', 'გაიყიდა'), rev, t('Себестоимость, ₾', 'თვითღირებულება, ₾'), t('Заработали, ₾', 'მოგება, ₾'), off], rows: r.dishes.map(d => { const v = profit(d); return [dishName(d.key, d.name), catName(d.category), d.units, round(d.revenue), d.cost === null ? null : round(d.cost), v === null ? null : round(v), d.writtenOff]; }) },
      { name: t('Скидки', 'ფასდაკლებები'), header: [t('Скидка', 'ფასდაკლება'), receipts, rev, discount], rows: r.discounts.map(x => [pick(DISCOUNTS, x.key, lang), x.receipts, round(x.revenue), round(x.given)]) },
      { name: t('Списания', 'ჩამოწერები'), header: [t('Причина', 'მიზეზი'), t('Порций', 'ულუფა'), t('Себестоимость, ₾', 'თვითღირებულება, ₾')], rows: r.writeOffs.map(x => [pick(WRITE_OFF_REASONS, x.key, lang), x.units, round(x.cost)]) },
      { name: t('Оплата', 'გადახდა'), header: [t('Способ', 'მეთოდი'), receipts, rev], rows: r.payments.map(x => [pick(PAYMENTS, x.key, lang), x.receipts, round(x.revenue)]) },
    ];
    downloadXlsx(`fitfood-${range.from}_${range.to}${pointId ? `-${pointId.replace('point-', '')}` : ''}.xlsx`, sheets);
  };

  const nothing = r.receipts === 0 && r.writeOffUnits === 0;
  const versus = before ? t('к прошлому периоду', 'წინა პერიოდთან') : t('сравнить не с чем', 'შედარება შეუძლებელია');

  return (
    <Page title={t('Отчёты', 'ანგარიშები')} sub={rangeName(range, lang)} actions={<Btn icon={<FileSpreadsheet size={17} aria-hidden />} onClick={exportAll} disabled={nothing}>{t('Скачать Excel', 'Excel-ის ჩამოტვირთვა')}</Btn>}>
      <div className="ad-tools">
        <PeriodPicker value={period} onChange={setPeriod} />
        <Select label={t('Точка', 'წერტილი')} value={hall} onChange={setHall} options={[{ id: 'all', label: t('Все точки', 'ყველა წერტილი') }, ...points.map(x => ({ id: x.id, label: name(x.name) }))]} />
      </div>
      <Seg<Tab> label={t('Отчёт', 'ანგარიში')} value={tab} onChange={setTab} options={[
        { id: 'days', label: t('По дням', 'დღეებით') }, { id: 'points', label: t('По точкам', 'წერტილებით') }, { id: 'dishes', label: t('По блюдам', 'კერძებით') }, { id: 'discounts', label: t('Скидки', 'ფასდაკლებები') },
        { id: 'writeoffs', label: t('Списания', 'ჩამოწერები') }, { id: 'margin', label: t('Прибыль', 'მოგება') }, { id: 'payments', label: t('Оплата', 'გადახდა') },
      ]} />

      {nothing ? <Card><Empty title={t('За этот период данных нет', 'ამ პერიოდში მონაცემები არ არის')} text={t('Выберите другие даты или другую точку.', 'აირჩიეთ სხვა თარიღები ან სხვა წერტილი.')} /></Card> : (
        <>
          {tab === 'days' && <>
            <div className="ad-stats">
              <Stat label={t('Выручка', 'შემოსავალი')} value={money(r.revenue, 0)} delta={<Delta value={before && changePct(r.revenue, before.revenue)} note={versus} />} />
              <Stat label={t('В среднем за день', 'საშუალოდ დღეში')} value={money(r.revenue / rangeLength(range), 0)} note={t(`${num(r.dishUnits / rangeLength(range), 1)} блюда`, `${num(r.dishUnits / rangeLength(range), 1)} კერძი`)} />
              <Stat label={t('Чеков', 'ჩეკი')} value={num(r.receipts)} delta={<Delta value={before && changePct(r.receipts, before.receipts)} />} note={t(`средний ${money(r.averageReceipt, 2)}`, `საშუალო ${money(r.averageReceipt, 2)}`)} />
              <Stat label={t('Возвраты', 'დაბრუნებები')} value={money(r.refunds.amount, 0)} note={t(`${num(r.refunds.count)} чеков, в выручку не входят`, `${num(r.refunds.count)} ჩეკი, შემოსავალში არ შედის`)} />
            </div>
            {r.days.length > 1 && (
              <Card title={byWeek ? t('Выручка по неделям', 'შემოსავალი კვირებით') : t('Выручка по дням', 'შემოსავალი დღეებით')}>
                <Columns data={columns} name={t('Выручка', 'შემოსავალი')} beforeName={before ? t('Прошлый период', 'წინა პერიოდი') : undefined} format={v => money(v, 0)} label={t('Выручка по дням', 'შემოსავალი დღეებით')} />
              </Card>
            )}
            <div className="ad-grid two">
              {r.days.length >= 7 && (
                <Card title={t('Дни недели', 'კვირის დღეები')} sub={t('Средняя выручка за такой день', 'საშუალო შემოსავალი ასეთ დღეს')}>
                  <Columns data={r.weekdays.map(w => ({ key: String(w.weekday), label: weekdayName(w.weekday, lang, true), title: weekdayName(w.weekday, lang), value: w.averageRevenue, rows: [[t('Блюд в среднем', 'საშუალოდ კერძი'), num(w.averageUnits, 1)]] }))} name={t('Выручка', 'შემოსავალი')} format={v => money(v, 0)} height={200} label={t('Выручка по дням недели', 'შემოსავალი კვირის დღეებით')} />
                </Card>
              )}
              <Card title={t('Часы', 'საათები')} sub={t('Сколько чеков пробито в этот час за период', 'რამდენი ჩეკი გაიცა ამ საათში')}>
                <Columns data={r.hours.map(h => ({ key: String(h.hour), label: `${h.hour}`, title: `${h.hour}:00–${h.hour + 1}:00`, value: h.receipts, rows: [[t('Выручка', 'შემოსავალი'), money(h.revenue, 0)]] }))} name={t('Чеков', 'ჩეკი')} format={v => num(v)} height={200} label={t('Чеки по часам', 'ჩეკები საათებით')} />
              </Card>
            </div>
            <Card flush title={t('Таблица по дням', 'ცხრილი დღეებით')}><Table label={t('По дням', 'დღეებით')} cols={dayCols} rows={r.days} rowKey={d => d.day} empty={null} /></Card>
          </>}

          {tab === 'points' && <>
            <Card title={t('Выручка по точкам', 'შემოსავალი წერტილებით')}><Bars rows={r.points.map(x => ({ key: x.key, name: hallName(x.key), value: x.revenue, note: share(x.revenue) }))} format={v => money(v, 0)} /></Card>
            <Card flush><Table label={t('По точкам', 'წერტილებით')} cols={pointCols} rows={r.points} rowKey={x => x.key} empty={null} /></Card>
          </>}

          {tab === 'dishes' && (
            <Card flush>
              <div className="ad-card-head"><div className="ad-tools">
                <Seg<'dish' | 'drink'> label={t('Что показать', 'რა ვაჩვენოთ')} value={kind} onChange={setKind} options={[{ id: 'dish', label: t('Блюда', 'კერძები') }, { id: 'drink', label: t('Напитки', 'სასმელები') }]} />
                <SearchBox value={query} onChange={setQuery} placeholder={t('Найти блюдо', 'კერძის ძებნა')} />
              </div></div>
              <Table key={kind} label={t('По блюдам', 'კერძებით')} cols={dishCols} rows={dishRows} rowKey={d => d.key} pageSize={100} empty={<Empty title={t('Ничего не найдено', 'ვერაფერი მოიძებნა')} />} />
            </Card>
          )}

          {tab === 'discounts' && <>
            <div className="ad-stats">
              <Stat label={t('Полная цена проданного', 'გაყიდულის სრული ფასი')} value={money(r.gross, 0)} />
              <Stat label={t('Отдали скидками', 'გაცემული ფასდაკლება')} value={money(r.discount, 0)} delta={<Delta inverse value={before && changePct(r.discount, before.discount)} />} note={t(`${r.gross ? num((r.discount / r.gross) * 100, 1) : 0}% от полной цены`, `სრული ფასის ${r.gross ? num((r.discount / r.gross) * 100, 1) : 0}%`)} />
              <Stat label={t('Получили', 'მივიღეთ')} value={money(r.revenue, 0)} />
            </div>
            <Card flush title={t('Какие скидки давали', 'რა ფასდაკლებები გაიცა')}>
              <Table label={t('Скидки', 'ფასდაკლებები')} rows={r.discounts} rowKey={x => x.key} empty={null} cols={[
                { id: 'n', head: t('Скидка', 'ფასდაკლება'), cell: x => pick(DISCOUNTS, x.key, lang), sort: x => pick(DISCOUNTS, x.key, lang), foot: t('Итого', 'ჯამი') },
                { id: 'c', head: t('Чеков', 'ჩეკი'), num: true, cell: x => num(x.receipts), sort: x => x.receipts, foot: num(r.receipts) },
                { id: 'r', head: t('Получили', 'მივიღეთ'), num: true, cell: x => exact(x.revenue), sort: x => x.revenue, foot: exact(r.revenue) },
                { id: 'g', head: t('Отдали скидкой', 'ფასდაკლება'), num: true, cell: x => exact(x.given), sort: x => x.given, foot: exact(r.discounts.reduce((a, x) => a + x.given, 0)) },
              ]} />
            </Card>
          </>}

          {tab === 'writeoffs' && <>
            <div className="ad-stats">
              <Stat label={t('Списано порций', 'ჩამოწერილი ულუფა')} value={num(r.writeOffUnits)} delta={<Delta inverse value={before && changePct(r.writeOffUnits, before.writeOffUnits)} note={versus} />} />
              <Stat label={t('Себестоимость списанного', 'ჩამოწერილის თვითღირებულება')} value={money(r.writeOffCost, 0)} note={t(`${share(r.writeOffCost)} от выручки`, `შემოსავლის ${share(r.writeOffCost)}`)} />
              <Stat label={t('Списано на 100 проданных', 'ჩამოწერილი 100 გაყიდულზე')} value={r.dishUnits ? num((r.writeOffUnits / r.dishUnits) * 100) : '0'} note={t('чем меньше, тем лучше', 'რაც ნაკლები, მით უკეთესი')} />
            </div>
            {lost.length === 0 ? <Card><Empty title={t('Списаний не было', 'ჩამოწერა არ ყოფილა')} /></Card> : (
              <div className="ad-grid two">
                <Card title={t('Что списывали чаще', 'რა ჩამოიწერა ყველაზე ხშირად')}><Bars rows={lost.slice(0, 12).map(d => ({ key: d.key, name: dishName(d.key, d.name), value: d.writtenOff, note: t(`продано ${num(d.units)}`, `გაიყიდა ${num(d.units)}`) }))} format={v => num(v)} /></Card>
                <Card title={t('Причины', 'მიზეზები')}><Bars rows={r.writeOffs.map(x => ({ key: x.key, name: pick(WRITE_OFF_REASONS, x.key, lang), value: x.units, note: money(x.cost, 0) }))} format={v => num(v)} /></Card>
              </div>
            )}
          </>}

          {tab === 'margin' && <>
            {tooCostly.length > 0 && <Note tone="warn">{t(`Прибыль может быть неверной: у этих позиций себестоимость не меньше цены: ${tooCostly.join(', ')}. Исправьте её в «Меню и СТОП».`, `მოგება შეიძლება არასწორი იყოს: ამ პოზიციების თვითღირებულება ფასზე ნაკლები არ არის: ${tooCostly.join(', ')}. შეასწორეთ «მენიუ და სტოპში».`)}</Note>}
            {r.revenueWithoutCost > 0 && <Note tone="warn">{t(`У части блюд не указана себестоимость (выручка ${money(r.revenueWithoutCost, 0)}). Пока её нет, прибыль выглядит больше настоящей. Себестоимость вносится в «Меню и СТОП».`, `ზოგ კერძს თვითღირებულება არ აქვს მითითებული (შემოსავალი ${money(r.revenueWithoutCost, 0)}). სანამ არ შეივსება, მოგება რეალურზე მეტი ჩანს. შეავსეთ «მენიუ და სტოპში».`)}</Note>}
            <div className="ad-grid two">
              <Card title={t('Что осталось от выручки', 'რა დარჩა შემოსავლიდან')}>
                <dl className="ad-pairs">
                  <div><dt>{t('Выручка', 'შემოსავალი')}</dt><dd>{exact(r.revenue)}</dd></div>
                  <div><dt>{t('Себестоимость проданного', 'გაყიდულის თვითღირებულება')}</dt><dd>{exact(-r.cost)}</dd></div>
                  <div><dt>{t('Списания по себестоимости', 'ჩამოწერილი თვითღირებულებით')}</dt><dd>{exact(-r.writeOffCost)}</dd></div>
                  <div><dt>{t('Записанные расходы', 'ჩაწერილი ხარჯები')}</dt><dd>{exact(-spent)}</dd></div>
                  <div className="total"><dt>{t('Осталось', 'დარჩა')}</dt><dd>{exact(left)}</dd></div>
                </dl>
                <p className="ad-muted" style={{ marginTop: 12 }}>{t('Зарплаты сюда не входят: они считаются за месяц в разделе «Расходы и зарплаты». Закупка продуктов не вычитается второй раз, она уже в себестоимости.', 'ხელფასები აქ არ შედის: ისინი თვის მიხედვით ითვლება «ხარჯები და ხელფასებში». პროდუქტების შესყიდვა მეორედ არ აკლდება, ის უკვე თვითღირებულებაშია.')}</p>
              </Card>
              <Card title={t('Больше всего заработали', 'ყველაზე მომგებიანი')} sub={t('Выручка минус себестоимость', 'შემოსავალი მინუს თვითღირებულება')}>
                <Bars rows={r.dishes.filter(d => (profit(d) || 0) > 0).sort((a, b) => profit(b)! - profit(a)!).slice(0, 10).map(d => ({ key: d.key, name: dishName(d.key, d.name), value: profit(d)!, note: d.revenue > 0 ? `${num((profit(d)! / d.revenue) * 100)}%` : '' }))} format={v => money(v, 0)} />
              </Card>
            </div>
          </>}

          {tab === 'payments' && (
            <Card title={t('Как платили', 'როგორ იხდიდნენ')}><Bars rows={r.payments.map(x => ({ key: x.key, name: pick(PAYMENTS, x.key, lang), value: x.revenue, note: t(`${num(x.receipts)} чеков, ${share(x.revenue)}`, `${num(x.receipts)} ჩეკი, ${share(x.revenue)}`) }))} format={v => exact(v)} /></Card>
          )}
        </>
      )}
    </Page>
  );
};
