'use client';

import React, { useMemo, useState } from 'react';
import { Ban, ChevronRight, Sparkles, CircleDollarSign, PackageX, ShoppingBag, TrendingDown, TriangleAlert } from 'lucide-react';
import { useAdmin, type AdminTab } from '@/context/AdminContext';
import { buildAvailability } from '@/lib/admin/availability';
import { demandRange } from '@/lib/admin/demand';
import { dayName, money, num, plural, weekdayName } from '@/lib/admin/labels';
import { buildReport, hasFullHistory, previousReport } from '@/lib/admin/reports';
import { addDays, changePct, eachDay, inRange, previousRange, tbDayKey, weekdayOf } from '@/lib/admin/time';
import { computeSalesForecast } from '@/lib/salesForecastHelper';
import { Bars, Columns } from '../charts';
import { costDoubt, toDate, useFreshDishes, useKitchenPlan, useNames, useNeed, useSiteOrders } from '../data';
import { Btn, Card, Delta, Empty, Page, PeriodPicker, Seg, Stat, rangeName, rangeOf, startPeriod, todayKey, useT } from '../ui';

export const OverviewScreen: React.FC = () => {
  const { sales, writeOffs, dishes, points, stocks, preorders, setActiveTab } = useAdmin();
  const { orders } = useSiteOrders();
  const { t, lang } = useT();
  const { dishName, hallName } = useNames();
  const [period, setPeriod] = useState(() => startPeriod('28d'));
  const [measure, setMeasure] = useState<'revenue' | 'units'>('revenue');
  const today = todayKey();
  const tomorrow = addDays(today, 1);
  const range = rangeOf(period);

  const input = { sales, writeOffs, dishes, points, range };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const now = useMemo(() => buildReport(input), [sales, writeOffs, dishes, points, range.from, range.to]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const before = useMemo(() => (hasFullHistory(sales, previousRange(range)) ? previousReport(input) : null), [sales, writeOffs, dishes, points, range.from, range.to]);
  const todayReport = useMemo(() => buildReport({ sales, writeOffs, dishes, points, range: { from: today, to: today } }), [sales, writeOffs, dishes, points, today]);

  const plan = useKitchenPlan(tomorrow);
  const need = useNeed(plan);
  const fresh = useFreshDishes(plan);
  const forecast = useMemo(() => {
    const expected = computeSalesForecast(sales, points, dishes, toDate(tomorrow), preorders).points.reduce((a, p) => a + p.items.reduce((b, i) => b + i.avgQuantity, 0), 0);
    return { expected, range: demandRange(expected) };
  }, [sales, points, dishes, preorders, tomorrow]);

  const site = useMemo(() => {
    const inPeriod = orders.filter(o => o.payment_status === 'paid' && o.status !== 'cancelled' && inRange(tbDayKey(o.paid_at || o.created_at), { from: range.from, to: range.to }));
    return { fresh: orders.filter(o => o.status === 'new').length, paid: inPeriod.length, revenue: inPeriod.reduce((a, o) => a + Number(o.paid_amount ?? o.total ?? 0), 0) };
  }, [orders, range.from, range.to]);

  const alerts = useMemo(() => {
    const rows = plan ? buildAvailability({ dishes, points, stocks, need, fresh }) : [];
    const names = (list: { dish: { id: string } }[]) => list.slice(0, 3).map(r => dishName(r.dish.id)).join(', ') + (list.length > 3 ? t(` и ещё ${list.length - 3}`, ` და კიდევ ${list.length - 3}`) : '');
    const out = rows.filter(r => r.state === 'out');
    const low = rows.filter(r => r.state === 'low');
    const untried = rows.filter(r => r.state === 'new');
    const stopped = dishes.filter(d => d.stopped).map(dish => ({ dish }));
    const risky = (plan?.halls || []).flatMap(h => h.items.filter(i => i.stockNow > 0 && (i.spoilage.level === 'high' || i.spoilage.level === 'stale')).map(i => i.productId || i.key));
    const riskyDishes = [...new Set(risky)].map(id => ({ dish: { id } }));
    const doubtful = new Set(dishes.filter(costDoubt).map(d => d.id));
    const noCost = now.dishes.filter(d => d.units > 0 && (d.cost === null || doubtful.has(d.key))).map(d => ({ dish: { id: d.key } }));
    const list: { id: string; tab: AdminTab; Icon: typeof Ban; title: string; text: string }[] = [];
    if (site.fresh) list.push({ id: 'orders', tab: 'orders', Icon: ShoppingBag, title: t(`${site.fresh} ${plural(site.fresh, 'новый заказ', 'новых заказа', 'новых заказов')} с сайта`, `${site.fresh} ახალი შეკვეთა საიტიდან`), text: t('Нужно подтвердить', 'საჭიროა დადასტურება') });
    if (out.length) list.push({ id: 'out', tab: 'stock', Icon: PackageX, title: t(`Закончилось: ${out.length} ${plural(out.length, 'блюдо', 'блюда', 'блюд')}`, `დამთავრდა: ${out.length} კერძი`), text: names(out) });
    if (low.length) list.push({ id: 'low', tab: 'stock', Icon: TriangleAlert, title: t(`Не хватит на завтра: ${low.length} ${plural(low.length, 'блюдо', 'блюда', 'блюд')}`, `ხვალისთვის არ ეყოფა: ${low.length} კერძი`), text: names(low) });
    if (untried.length) list.push({ id: 'new', tab: 'stock', Icon: Sparkles, title: t(`Новинки, которых ещё нет в залах: ${untried.length}`, `ახალი კერძი, რომელიც ჯერ არ არის დარბაზებში: ${untried.length}`), text: names(untried) });
    if (riskyDishes.length) list.push({ id: 'risk', tab: 'forecast', Icon: TrendingDown, title: t(`Могут испортиться: ${riskyDishes.length} ${plural(riskyDishes.length, 'блюдо', 'блюда', 'блюд')}`, `შეიძლება გაფუჭდეს: ${riskyDishes.length} კერძი`), text: names(riskyDishes) });
    if (stopped.length) list.push({ id: 'stop', tab: 'dishes', Icon: Ban, title: t(`На СТОП: ${stopped.length}`, `სტოპზე: ${stopped.length}`), text: names(stopped) });
    if (noCost.length) list.push({ id: 'cost', tab: 'dishes', Icon: CircleDollarSign, title: t(`Проверьте себестоимость: ${noCost.length}`, `შეამოწმეთ თვითღირებულება: ${noCost.length}`), text: t(`Не указана или не меньше цены: ${names(noCost)}`, `არ არის ან ფასზე ნაკლები არაა: ${names(noCost)}`) });
    return list;
  }, [plan, dishes, points, stocks, need, fresh, now, site.fresh, dishName, t]);

  const beforeDays = useMemo(() => {
    if (!before) return null;
    const list = eachDay(before.range);
    const byDay = new Map(before.days.map(d => [d.day, d]));
    return list.map(day => byDay.get(day));
  }, [before]);
  const versus = before ? t('к прошлому периоду', 'წინა პერიოდთან') : t('сравнить не с чем', 'შედარება შეუძლებელია');
  const single = now.days.length === 1;

  return (
    <Page title={t('Обзор', 'მიმოხილვა')} sub={t(`Продажи в залах, ${rangeName(range, lang)}`, `გაყიდვები დარბაზებში, ${rangeName(range, lang)}`)}>
      <div className="ad-tools"><PeriodPicker value={period} onChange={setPeriod} /></div>

      <div className="ad-stats">
        <Stat label={t('Выручка залов', 'დარბაზების შემოსავალი')} value={money(now.revenue, 0)} delta={<Delta value={before && changePct(now.revenue, before.revenue)} note={versus} />} />
        <Stat label={t('Продано блюд', 'გაყიდული კერძი')} value={num(now.dishUnits)} delta={<Delta value={before && changePct(now.dishUnits, before.dishUnits)} />} note={t(`и ${num(now.drinkUnits)} напитков`, `და ${num(now.drinkUnits)} სასმელი`)} />
        <Stat label={t('Средний чек', 'საშუალო ჩეკი')} value={money(now.averageReceipt, 2)} delta={<Delta value={before && changePct(now.averageReceipt, before.averageReceipt)} />} note={t(`${num(now.receipts)} ${plural(now.receipts, 'чек', 'чека', 'чеков')}`, `${num(now.receipts)} ჩეკი`)} />
        <Stat label={t('Списано', 'ჩამოწერილი')} value={<>{num(now.writeOffUnits)} <small>{t('порц.', 'ულ.')}</small></>} delta={<Delta inverse value={before && changePct(now.writeOffUnits, before.writeOffUnits)} />} note={t(`себестоимость ${money(now.writeOffCost, 0)}`, `თვითღირებულება ${money(now.writeOffCost, 0)}`)} onClick={() => setActiveTab('writeoffs')} />
      </div>

      <div className="ad-grid side board">
        <Card
          title={single ? t('По часам', 'საათების მიხედვით') : t('По дням', 'დღეების მიხედვით')}
          actions={!single && <Seg label={t('Что показать', 'რა ვაჩვენოთ')} value={measure} onChange={setMeasure} options={[{ id: 'revenue', label: t('Выручка', 'შემოსავალი') }, { id: 'units', label: t('Блюда', 'კერძები') }]} />}
        >
          {now.receipts === 0 ? <Empty title={t('За этот период продаж нет', 'ამ პერიოდში გაყიდვები არ არის')} /> : single ? (
            <Columns
              data={now.hours.map(h => ({ key: String(h.hour), label: `${h.hour}:00`, title: `${h.hour}:00–${h.hour + 1}:00`, value: h.revenue, rows: [[t('Чеков', 'ჩეკი'), num(h.receipts)]] }))}
              name={t('Выручка', 'შემოსავალი')} format={v => money(v, 0)} label={t('Выручка по часам', 'შემოსავალი საათების მიხედვით')}
            />
          ) : (
            <Columns
              data={now.days.map((d, i) => ({
                key: d.day,
                label: dayName(d.day, lang),
                title: `${dayName(d.day, lang)}, ${weekdayName(weekdayOf(d.day), lang, true)}`,
                value: measure === 'revenue' ? d.revenue : d.units,
                before: beforeDays?.[i] ? (measure === 'revenue' ? beforeDays[i]!.revenue : beforeDays[i]!.units) : undefined,
                rows: [measure === 'revenue' ? [t('Блюд', 'კერძი'), num(d.units)] : [t('Выручка', 'შემოსავალი'), money(d.revenue, 0)], [t('Чеков', 'ჩეკი'), num(d.receipts)]],
              }))}
              name={measure === 'revenue' ? t('Выручка', 'შემოსავალი') : t('Блюда', 'კერძები')}
              beforeName={before ? t(`${now.days.length} дн. назад`, `${now.days.length} დღით ადრე`) : undefined}
              format={v => (measure === 'revenue' ? money(v, 0) : num(v))}
              label={t('Продажи по дням', 'გაყიდვები დღეების მიხედვით')}
            />
          )}
        </Card>

        <div className="ad-stack">
          <Card title={t('Сегодня и завтра', 'დღეს და ხვალ')}>
            <dl className="ad-pairs">
              <div><dt>{t('Выручка сегодня', 'დღევანდელი შემოსავალი')}</dt><dd>{money(todayReport.revenue, 0)}</dd></div>
              <div><dt>{t('Продано блюд сегодня', 'დღეს გაყიდული კერძი')}</dt><dd>{num(todayReport.dishUnits)}</dd></div>
              <div><dt>{t(`Ожидаем завтра, ${weekdayName(weekdayOf(tomorrow), lang)}`, `ველით ხვალ, ${weekdayName(weekdayOf(tomorrow), lang)}`)}</dt><dd>{num(forecast.range[0])}–{num(forecast.range[1])} {t('блюд', 'კერძი')}</dd></div>
              <div><dt>{t('Приготовить на завтра', 'ხვალისთვის მოსამზადებელი')}</dt><dd>{plan ? num(plan.totalToPrepare) : '…'}</dd></div>
            </dl>
            <div className="ad-row end" style={{ marginTop: 12 }}><Btn onClick={() => setActiveTab('forecast')}>{t('Открыть прогноз', 'პროგნოზის გახსნა')}</Btn></div>
          </Card>
          <Card title={t('Требует внимания', 'ყურადღებას მოითხოვს')}>
            {alerts.length === 0 ? <p className="ad-muted">{plan ? t('Всё в порядке: блюд хватает, новых заказов нет.', 'ყველაფერი რიგზეა: კერძი საკმარისია, ახალი შეკვეთა არ არის.') : t('Загружаем остатки…', 'ნაშთები იტვირთება…')}</p> : (
              <ul className="ad-list">
                {alerts.map(a => (
                  <li key={a.id}><button type="button" className="ad-list-btn" onClick={() => setActiveTab(a.tab)}><a.Icon size={19} aria-hidden /><span><b>{a.title}</b><small>{a.text}</small></span><ChevronRight size={18} aria-hidden /></button></li>
                ))}
              </ul>
            )}
          </Card>
        </div>
        <div className="ad-grid two under">
          <Card title={t('По точкам', 'წერტილების მიხედვით')}>
            <Bars rows={now.points.map(p => ({ key: p.key, name: hallName(p.key), value: p.revenue, note: t(`${num(p.dishUnits)} ${plural(p.dishUnits, 'блюдо', 'блюда', 'блюд')}`, `${num(p.dishUnits)} კერძი`) }))} format={v => money(v, 0)} />
            {site.paid > 0 && <p className="ad-muted" style={{ marginTop: 14 }}>{t(`Отдельно оплачены рационы на сайте: ${site.paid} на ${money(site.revenue, 0)}.`, `ცალკე, საიტზე გადახდილი რაციონები: ${site.paid}, ${money(site.revenue, 0)}.`)}</p>}
          </Card>
          <Card title={t('Лучше всего продаются', 'ყველაზე გაყიდვადი')} sub={t('Блюда по количеству, без напитков', 'კერძები რაოდენობით, სასმელების გარეშე')} actions={<Btn small onClick={() => setActiveTab('reports')}>{t('Все отчёты', 'ყველა ანგარიში')}</Btn>}>
            {now.dishUnits === 0 ? <Empty title={t('Блюда не продавались', 'კერძები არ გაყიდულა')} /> : (
              <Bars rows={now.dishes.filter(d => !d.isDrink && d.units > 0).sort((a, b) => b.units - a.units).slice(0, 7).map(d => ({ key: d.key, name: dishName(d.key, d.name), value: d.units, note: money(d.revenue, 0) }))} format={v => num(v)} />
            )}
          </Card>
        </div>
      </div>
    </Page>
  );
};
