'use client';

import React, { useMemo, useState } from 'react';
import { FileSpreadsheet } from 'lucide-react';
import { useAdmin } from '@/context/AdminContext';
import { backtest, demandRange } from '@/lib/admin/demand';
import { dayName, num, plural, weekdayName } from '@/lib/admin/labels';
import { hallHistory } from '@/lib/admin/reports';
import { addDays, weekdayOf } from '@/lib/admin/time';
import { downloadXlsx } from '@/lib/admin/xlsx';
import type { KitchenItem } from '@/lib/kitchenPlanHelper';
import { computeSalesForecast, type ForecastConfidence, type TrendDirection } from '@/lib/salesForecastHelper';
import { Lines, Range } from '../charts';
import { DishCell, toDate, useActiveHalls, useKitchenPlan, useNames, useSpoilText } from '../data';
import { Btn, Card, Delta, Empty, Page, Seg, Stat, Table, todayKey, useT, type Col } from '../ui';

interface Row {
  key: string;
  dishId?: string;
  name: string;
  expected: number;
  low: number;
  high: number;
  stock: number;
  carry: number;
  preorders: number;
  cook: number;
  trend: TrendDirection;
  trendPercent: number;
  confidence: ForecastConfidence;
  isNew: boolean;
  items: KitchenItem[];
}

export const ForecastScreen: React.FC = () => {
  const { sales, points, dishes, preorders } = useAdmin();
  const halls = useActiveHalls();
  const { t, lang, name } = useT();
  const { dish, dishName } = useNames();
  const spoilText = useSpoilText();
  const today = todayKey();
  const [day, setDay] = useState(addDays(today, 1));
  const [hall, setHall] = useState('all');
  const plan = useKitchenPlan(day);

  const forecast = useMemo(() => computeSalesForecast(sales, points, dishes, toDate(day), preorders), [sales, points, dishes, day, preorders]);

  const rows = useMemo<Row[]>(() => {
    const map = new Map<string, Row & { recent: number }>();
    const get = (key: string, fallback: string) => {
      let r = map.get(key);
      if (!r) map.set(key, (r = { key, dishId: key, name: dishName(key, fallback), expected: 0, low: 0, high: 0, stock: 0, carry: 0, preorders: 0, cook: 0, trend: 'stable', trendPercent: 0, confidence: 'low', isNew: false, items: [], recent: 0 }));
      return r;
    };
    const better: Record<ForecastConfidence, number> = { low: 0, medium: 1, high: 2 };
    forecast.points.filter(p => hall === 'all' || p.pointId === hall).forEach(p => p.items.forEach(i => {
      const r = get(i.productId || i.key, i.productName);
      r.expected += i.avgQuantity;
      r.preorders += i.preorderQuantity;
      if (better[i.confidence] >= better[r.confidence]) r.confidence = i.confidence;
      if (i.avgQuantity > r.recent) { r.recent = i.avgQuantity; r.trend = i.trend; r.trendPercent = i.trendPercent; } // the hall that sells most of it
    }));
    (plan?.halls || []).filter(h => hall === 'all' || h.pointId === hall).forEach(h => h.items.forEach((i: KitchenItem) => {
      const r = get(i.productId || i.key, i.productName);
      r.stock += i.stockNow;
      r.carry += i.carryOver;
      r.cook += i.toPrepare;
      r.isNew ||= i.isNew;
      r.items.push(i);
    }));
    return [...map.values()]
      .map(r => { const [low, high] = demandRange(r.expected); return { ...r, low, high }; })
      .filter(r => r.expected >= 0.05 || r.cook > 0 || r.preorders > 0 || r.stock > 0)
      .sort((a, b) => b.cook - a.cook || b.expected - a.expected);
  }, [forecast, plan, hall, dishName]);

  const check = useMemo(() => backtest(halls.filter(h => hall === 'all' || h.id === hall).map(h => hallHistory(sales, dishes, h.id)), today, 28), [sales, dishes, halls, hall, today]);

  const expected = rows.reduce((a, r) => a + r.expected, 0);
  const cook = rows.reduce((a, r) => a + r.cook, 0);
  const trial = rows.reduce((a, r) => a + (r.isNew ? r.cook : 0), 0);
  const pre = rows.reduce((a, r) => a + r.preorders, 0);
  const [low, high] = demandRange(expected);
  const widest = Math.max(4, ...rows.map(r => r.high));

  const cols: Col<Row>[] = [
    { id: 'dish', head: t('Блюдо', 'კერძი'), cell: r => <DishCell dish={dish(r.dishId)} name={r.name} sub={r.isNew ? t('новинка, пробная партия', 'ახალი, საცდელი პარტია') : spoilText(r.items) || undefined} />, sort: r => r.name },
    { id: 'expected', head: t('Обычно купят', 'ჩვეულებრივ იყიდიან'), cell: r => <><Range low={r.low} high={r.high} expected={r.expected} max={widest} />{r.confidence === 'low' && !r.isNew && <span className="ad-sub">{t('мало продаж, прогноз грубый', 'ცოტა გაყიდვაა, პროგნოზი უხეშია')}</span>}</>, sort: r => r.expected },
    { id: 'pre', head: t('Предзаказы', 'წინასწარი'), num: true, cell: r => (r.preorders ? num(r.preorders) : <span className="ad-muted">0</span>), sort: r => r.preorders, foot: num(pre) },
    { id: 'stock', head: t('Сейчас', 'ახლა'), num: true, cell: r => num(r.stock), sort: r => r.stock, foot: num(rows.reduce((a, r) => a + r.stock, 0)) },
    { id: 'carry', head: t('К началу дня', 'დღის დასაწყისში'), num: true, cell: r => num(r.carry), sort: r => r.carry, foot: num(rows.reduce((a, r) => a + r.carry, 0)) },
    { id: 'cook', head: t('Приготовить', 'მოსამზადებელი'), num: true, cell: r => (r.cook ? <b className="ad-strong">{num(r.cook)}</b> : <span className="ad-muted">0</span>), sort: r => r.cook, foot: num(cook) },
    { id: 'trend', head: t('За 2 недели', '2 კვირაში'), num: true, cell: r => (r.trend === 'stable' ? <span className="ad-muted">{t('ровно', 'სტაბილური')}</span> : <Delta value={r.trendPercent} />), sort: r => (r.trend === 'stable' ? 0 : r.trendPercent) },
  ];

  const exportPlan = () => downloadXlsx(`fitfood-${t('прогноз', 'prognozi')}-${day}.xlsx`, [{
    name: dayName(day, lang, 'long'),
    header: cols.map(c => c.head).flatMap((h, i) => (i === 1 ? [h, t('От', 'დან'), t('До', 'მდე')] : [h])).filter((_, i) => i < 8),
    rows: rows.map(r => [r.name, Math.round(r.expected * 10) / 10, r.low, r.high, r.preorders, r.stock, r.carry, r.cook]),
  }]);

  const bias = check?.biasPct ?? null;
  const dayLabel = day === today ? t('сегодня', 'დღეს') : day === addDays(today, 1) ? t('завтра', 'ხვალ') : dayName(day, lang, 'long');

  return (
    <Page
      title={t('Прогноз', 'პროგნოზი')}
      sub={t('Сколько блюд купят в залах и сколько приготовить. Эти же числа видит кухня на планшете. Напитки не входят.', 'რამდენ კერძს იყიდიან დარბაზებში და რამდენი უნდა მომზადდეს. იგივე რიცხვებს ხედავს სამზარეულო პლანშეტზე. სასმელები არ შედის.')}
      actions={<Btn icon={<FileSpreadsheet size={17} aria-hidden />} onClick={exportPlan}>{t('Скачать Excel', 'Excel-ის ჩამოტვირთვა')}</Btn>}
    >
      <div className="ad-tools">
        <Seg label={t('День', 'დღე')} value={day} onChange={setDay} options={[0, 1, 2].map(n => addDays(today, n)).map((d, i) => ({ id: d, label: `${[t('Сегодня', 'დღეს'), t('Завтра', 'ხვალ'), t('Послезавтра', 'ზეგ')][i]}, ${weekdayName(weekdayOf(d), lang, true)}` }))} />
        <input type="date" className="ad-input" aria-label={t('Другой день', 'სხვა დღე')} value={day} min={today} max={addDays(today, 14)} onChange={e => e.target.value && e.target.value >= today && setDay(e.target.value)} />
        <Seg label={t('Зал', 'დარბაზი')} value={hall} onChange={setHall} options={[{ id: 'all', label: t('Все залы', 'ყველა დარბაზი') }, ...halls.map(h => ({ id: h.id, label: name(h.name) }))]} />
      </div>

      <div className="ad-stats">
        <Stat label={t(`Купят ${dayLabel}`, `იყიდიან ${dayLabel}`)} value={<>{num(low)}–{num(high)}</>} note={t(`скорее всего около ${num(expected)}`, `სავარაუდოდ დაახლოებით ${num(expected)}`)} />
        <Stat label={day === today ? t('Приготовить ещё сегодня', 'დღეს კიდევ მოსამზადებელი') : t('Приготовить', 'მოსამზადებელი')} value={plan ? num(cook) : '…'} note={trial > 0 ? t(`с учётом остатков; из них ${num(trial)} на пробу, это новинки`, `ნაშთების გათვალისწინებით; აქედან ${num(trial)} საცდელად, ახალი კერძები`) : t('с учётом остатков и предзаказов', 'ნაშთებისა და წინასწარი შეკვეთების გათვალისწინებით')} />
        <Stat label={t('Предзаказы на этот день', 'ამ დღის წინასწარი შეკვეთები')} value={num(pre)} note={t('уже оплачены', 'უკვე გადახდილია')} />
        <Stat label={t('Ошибка за 28 дней', 'ცდომილება 28 დღეში')} value={bias === null ? '…' : `${bias > 0 ? '+' : bias < 0 ? '−' : ''}${num(Math.abs(bias))}%`}
          note={check ? t(`прогноз ${num(check.forecast)}, продано ${num(check.sold)}; за один день в среднем ${num(check.dayErrorPct)}%`, `პროგნოზი ${num(check.forecast)}, გაიყიდა ${num(check.sold)}; ერთ დღეზე საშუალოდ ${num(check.dayErrorPct)}%`) : t('мало данных для проверки', 'შესამოწმებლად ცოტა მონაცემია')} />
      </div>

      <Card flush title={t(`Что приготовить: ${dayName(day, lang, 'weekday')}`, `რა მოვამზადოთ: ${dayName(day, lang, 'weekday')}`)}
        sub={t('Полоса показывает, сколько обычно покупают за такой день, отметка на ней: самое вероятное число. «Сейчас» и «К началу дня»: сколько порций лежит в залах.', 'ზოლი აჩვენებს, რამდენს ყიდულობენ ჩვეულებრივ ასეთ დღეს, ნიშნული კი ყველაზე სავარაუდო რიცხვს. «ახლა» და «დღის დასაწყისში»: რამდენი ულუფაა დარბაზებში.')}>
        {!plan ? <div className="ad-skeleton tall" /> : (
          <Table cards label={t('Прогноз по блюдам', 'პროგნოზი კერძების მიხედვით')} cols={cols} rows={rows} rowKey={r => r.key} pageSize={100}
            empty={<Empty title={t('Прогноза пока нет', 'პროგნოზი ჯერ არ არის')} text={t('В этом зале ещё не было продаж. Прогноз появится после первых дней работы.', 'ამ დარბაზში გაყიდვები ჯერ არ ყოფილა. პროგნოზი პირველი დღეების შემდეგ გამოჩნდება.')} />} />
        )}
      </Card>

      {check && (
        <Card title={t('Как прогноз сработал раньше', 'როგორ გაამართლა პროგნოზმა')}
          sub={t(`Для каждого из ${check.days} ${plural(check.days, 'дня', 'дней', 'дней')} прогноз посчитан только по продажам до этого дня и сравнен с тем, что продали.`, `${check.days} დღიდან თითოეულზე პროგნოზი გამოთვლილია მხოლოდ მანამდე არსებული გაყიდვებით და შედარებულია რეალურთან.`)}>
          <Lines data={check.series.map(s => ({ key: s.day, label: dayName(s.day, lang), title: `${dayName(s.day, lang)}, ${weekdayName(weekdayOf(s.day), lang, true)}`, a: s.sold, b: s.forecast }))}
            names={[t('Продано', 'გაიყიდა'), t('Прогноз', 'პროგნოზი')]} format={v => num(v, Number.isInteger(v) ? 0 : 1)} label={t('Прогноз и продажи за 28 дней', 'პროგნოზი და გაყიდვები 28 დღეში')} />
        </Card>
      )}
    </Page>
  );
};
