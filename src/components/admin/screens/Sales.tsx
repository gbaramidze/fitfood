'use client';

import React, { useMemo, useState } from 'react';
import { Copy, FileSpreadsheet } from 'lucide-react';
import { useAdmin } from '@/context/AdminContext';
import { cookBonus } from '@/lib/admin/cookBonus';
import { CATEGORIES, DISCOUNTS, PAYMENTS, exact, money, num, pick, timeName } from '@/lib/admin/labels';
import { buildReport } from '@/lib/admin/reports';
import { inRange, tbDayKey } from '@/lib/admin/time';
import { downloadXlsx } from '@/lib/admin/xlsx';
import { COOK_CATEGORIES, DEFAULT_EXCLUDED_CATEGORIES } from '@/lib/cookCommissionHelper';
import type { PartnerSale } from '@/types/partner';
import { Bars } from '../charts';
import { useNames } from '../data';
import { Badge, Btn, Card, Empty, Modal, Page, PeriodPicker, SearchBox, Seg, Select, Stat, Table, rangeName, rangeOf, startPeriod, useFeedback, useT, type Col } from '../ui';

type Tab = 'receipts' | 'categories' | 'cook';

export const SalesScreen: React.FC = () => {
  const { sales, writeOffs, dishes, points } = useAdmin();
  const { t, lang, p, name } = useT();
  const { say } = useFeedback();
  const { dishName, hallName } = useNames();
  const [period, setPeriod] = useState(() => startPeriod('7d'));
  const [hall, setHall] = useState('all');
  const [payment, setPayment] = useState('all');
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState<Tab>('receipts');
  const [excluded, setExcluded] = useState<string[]>(DEFAULT_EXCLUDED_CATEGORIES);
  const [open, setOpen] = useState<PartnerSale | null>(null);
  const range = rangeOf(period);

  /** Everything but the search, which only looks for a receipt and must not change the totals. */
  const chosen = useMemo(
    () => sales.filter(s => (hall === 'all' || s.pointId === hall) && (payment === 'all' || s.paymentMethod === payment) && inRange(tbDayKey(s.createdAt), range)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sales, hall, payment, range.from, range.to]
  );
  const itemsText = (s: PartnerSale) => (s.items || []).map(i => `${dishName(i.productId, i.productName)}${i.quantity > 1 ? ` × ${i.quantity}` : ''}`).join(', ');
  const found = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? chosen.filter(s => s.receiptNumber.toLowerCase().includes(q) || itemsText(s).toLowerCase().includes(q) || (s.items || []).some(i => i.productName.toLowerCase().includes(q))) : chosen;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chosen, query, dishName]);

  const report = useMemo(() => buildReport({ sales: chosen, writeOffs, dishes, points, range }), [chosen, writeOffs, dishes, points, range]);
  const cook = useMemo(() => cookBonus(chosen, dishes, null, excluded), [chosen, dishes, excluded]);
  const categories = useMemo(() => {
    const m = new Map<string, { units: number; revenue: number }>();
    report.dishes.forEach(d => { const c = m.get(d.category) || { units: 0, revenue: 0 }; c.units += d.units; c.revenue += d.revenue; m.set(d.category, c); });
    return [...m].map(([key, v]) => ({ key, ...v })).filter(c => c.units > 0).sort((a, b) => b.revenue - a.revenue);
  }, [report]);

  const status = (s: PartnerSale) => (s.status === 'refunded' ? <Badge tone="bad">{t('Возврат', 'დაბრუნება')}</Badge> : <Badge tone="good">{t('Продано', 'გაყიდულია')}</Badge>);
  const cols: Col<PartnerSale>[] = [
    { id: 'no', head: t('Чек', 'ჩეკი'), tight: true, cell: s => <>{s.receiptNumber}<span className="ad-sub">{timeName(s.createdAt, lang)}</span></>, sort: s => s.createdAt },
    { id: 'hall', head: t('Зал', 'დარბაზი'), cell: s => hallName(s.pointId), sort: s => hallName(s.pointId) },
    { id: 'items', head: t('Что купили', 'რა იყიდეს'), wide: true, cell: s => <span style={{ display: 'block', minWidth: 220, maxWidth: 460 }}>{itemsText(s)}</span> },
    { id: 'pay', head: t('Оплата', 'გადახდა'), cell: s => <>{pick(PAYMENTS, s.paymentMethod, lang)}{s.discountAmount > 0 && <span className="ad-sub">{pick(DISCOUNTS, s.discountType, lang)}</span>}</>, sort: s => s.paymentMethod },
    { id: 'full', head: t('Полная цена', 'სრული ფასი'), num: true, cell: s => exact(s.originalAmount), sort: s => s.originalAmount },
    { id: 'paid', head: t('Заплатили', 'გადაიხადეს'), num: true, cell: s => <b>{exact(s.totalAmount)}</b>, sort: s => s.totalAmount },
    { id: 'st', head: t('Состояние', 'სტატუსი'), cell: status, sort: s => s.status },
  ];

  const copy = async () => {
    const text = [
      `FITNESS FOOD, ${rangeName(range, lang)}${hall === 'all' ? '' : `, ${hallName(hall)}`}`,
      `${t('Блюда кухни по полной цене', 'სამზარეულოს კერძები სრული ფასით')}: ${exact(cook.cookGross)} (${num(cook.cookUnits)} ${t('порц.', 'ულ.')})`,
      `${t('Не входит', 'არ შედის')}: ${exact(cook.excludedGross)}`,
      `${t('Бонус повара 5%', 'მზარეულის ბონუსი 5%')}: ${exact(cook.cookCommission)}`,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      say(t('Итог скопирован', 'შედეგი დაკოპირდა'));
    } catch {
      say(t('Браузер не дал скопировать', 'ბრაუზერმა კოპირება არ დაუშვა'), 'bad');
    }
  };
  const exportReceipts = () => downloadXlsx(`fitfood-${t('чеки', 'chekebi')}-${range.from}_${range.to}.xlsx`, [{
    name: t('Чеки', 'ჩეკები'),
    header: [t('Чек', 'ჩეკი'), t('Дата', 'თარიღი'), t('Время', 'დრო'), t('Зал', 'დარბაზი'), t('Что купили', 'რა იყიდეს'), t('Полная цена, ₾', 'სრული ფასი, ₾'), t('Скидка, ₾', 'ფასდაკლება, ₾'), t('Заплатили, ₾', 'გადაიხადეს, ₾'), t('Скидка', 'ფასდაკლება'), t('Оплата', 'გადახდა'), t('Состояние', 'სტატუსი')],
    rows: found.map(s => [s.receiptNumber, tbDayKey(s.createdAt), timeName(s.createdAt, lang, false), hallName(s.pointId), itemsText(s), s.originalAmount, s.discountAmount, s.totalAmount, pick(DISCOUNTS, s.discountType, lang), pick(PAYMENTS, s.paymentMethod, lang), s.status === 'refunded' ? t('Возврат', 'დაბრუნება') : t('Продано', 'გაყიდულია')]),
  }]);

  return (
    <Page title={t('Продажи', 'გაყიდვები')} sub={t('Все чеки из залов', 'ყველა ჩეკი დარბაზებიდან')} actions={<Btn icon={<FileSpreadsheet size={17} aria-hidden />} disabled={found.length === 0} onClick={exportReceipts}>{t('Скачать чеки в Excel', 'ჩეკების ჩამოტვირთვა Excel-ში')}</Btn>}>
      <div className="ad-tools">
        <PeriodPicker value={period} onChange={setPeriod} />
        <Select label={t('Зал', 'დარბაზი')} value={hall} onChange={setHall} options={[{ id: 'all', label: t('Все залы', 'ყველა დარბაზი') }, ...points.map(x => ({ id: x.id, label: name(x.name) }))]} />
        <Select label={t('Оплата', 'გადახდა')} value={payment} onChange={setPayment} options={[{ id: 'all', label: t('Любая оплата', 'ნებისმიერი გადახდა') }, ...Object.keys(PAYMENTS).map(id => ({ id, label: pick(PAYMENTS, id, lang) }))]} />
      </div>
      <div className="ad-stats">
        <Stat label={t('Выручка', 'შემოსავალი')} value={money(report.revenue, 0)} note={t(`${num(report.receipts)} чеков`, `${num(report.receipts)} ჩეკი`)} />
        <Stat label={t('Полная цена', 'სრული ფასი')} value={money(report.gross, 0)} note={t(`скидки ${money(report.discount, 0)}`, `ფასდაკლება ${money(report.discount, 0)}`)} />
        <Stat label={t('Возвраты', 'დაბრუნებები')} value={money(report.refunds.amount, 0)} note={t(`${num(report.refunds.count)} чеков`, `${num(report.refunds.count)} ჩეკი`)} />
        <Stat label={t('Бонус повара 5%', 'მზარეულის ბონუსი 5%')} value={money(cook.cookCommission, 2)} note={t('от полной цены блюд', 'კერძების სრული ფასიდან')} onClick={() => setTab('cook')} />
      </div>
      <Card flush={tab === 'receipts'}>
        <div className="ad-card-head"><div className="ad-tools">
          <Seg<Tab> label={t('Что показать', 'რა ვაჩვენოთ')} value={tab} onChange={setTab} options={[{ id: 'receipts', label: t('Чеки', 'ჩეკები'), count: found.length }, { id: 'categories', label: t('По категориям', 'კატეგორიებით') }, { id: 'cook', label: t('Бонус повара', 'მზარეულის ბონუსი') }]} />
          {tab === 'receipts' && <SearchBox value={query} onChange={setQuery} placeholder={t('Номер чека или блюдо', 'ჩეკის ნომერი ან კერძი')} />}
        </div></div>
        {tab === 'receipts' && <Table cards label={t('Чеки', 'ჩეკები')} cols={cols} rows={found} rowKey={s => s.id} rowClass={s => (s.status === 'refunded' ? 'dim' : '')} onRow={setOpen} rowLabel={s => t(`Открыть чек ${s.receiptNumber}`, `ჩეკის გახსნა ${s.receiptNumber}`)} empty={<Empty title={t('Чеков нет', 'ჩეკები არ არის')} text={t('Измените даты, зал или поиск.', 'შეცვალეთ თარიღები, დარბაზი ან ძებნა.')} />} />}
        {tab === 'categories' && (categories.length ? <Bars rows={categories.map(c => ({ key: c.key, name: p(CATEGORIES[c.key], c.key), value: c.revenue, note: t(`${num(c.units)} порц.`, `${num(c.units)} ულ.`) }))} format={v => money(v, 0)} /> : <Empty title={t('Продаж нет', 'გაყიდვები არ არის')} />)}
        {tab === 'cook' && (
          <div className="ad-stack">
            <p className="ad-muted">{t('Повар получает 5% от полной цены блюд кухни, скидки не вычитаются. Уберите категории, которые готовит не он.', 'მზარეული იღებს 5%-ს სამზარეულოს კერძების სრული ფასიდან, ფასდაკლება არ აკლდება. მოხსენით კატეგორიები, რომლებსაც ის არ ამზადებს.')}</p>
            <div className="ad-chips" role="group" aria-label={t('Категории, которые готовит повар', 'კატეგორიები, რომლებსაც მზარეული ამზადებს')}>
              {COOK_CATEGORIES.map(c => { const on = !excluded.includes(c.id); return <button key={c.id} type="button" className="ad-chip" aria-pressed={on} onClick={() => setExcluded(e => (on ? [...e, c.id] : e.filter(x => x !== c.id)))}>{p(CATEGORIES[c.id], c.id)}</button>; })}
            </div>
            <dl className="ad-pairs">
              <div><dt>{t('Блюда кухни по полной цене', 'სამზარეულოს კერძები სრული ფასით')}, {num(cook.cookUnits)} {t('порц.', 'ულ.')}</dt><dd>{exact(cook.cookGross)}</dd></div>
              <div><dt>{t('Не входит', 'არ შედის')}, {num(cook.excludedUnits)} {t('шт.', 'ც.')}</dt><dd>{exact(cook.excludedGross)}</dd></div>
              <div className="total"><dt>{t('Бонус повара 5%', 'მზარეულის ბონუსი 5%')}</dt><dd>{exact(cook.cookCommission)}</dd></div>
            </dl>
            <div><Btn icon={<Copy size={16} aria-hidden />} onClick={copy}>{t('Скопировать итог', 'შედეგის კოპირება')}</Btn></div>
          </div>
        )}
      </Card>

      {open && (
        <Modal title={t(`Чек ${open.receiptNumber}`, `ჩეკი ${open.receiptNumber}`)} sub={`${hallName(open.pointId)}, ${timeName(open.createdAt, lang)}`} onClose={() => setOpen(null)}>
          <div className="ad-row">{status(open)}</div>
          <dl className="ad-pairs">
            {(open.items || []).map((i, n) => <div key={n}><dt>{dishName(i.productId, i.productName)}<span className="ad-sub">{num(i.quantity)} × {exact(i.pricePerUnit)}</span></dt><dd>{exact(i.totalPrice || i.pricePerUnit * i.quantity)}</dd></div>)}
            {open.discountAmount > 0 && <div><dt>{pick(DISCOUNTS, open.discountType, lang)}{open.discountComment && <span className="ad-sub">{open.discountComment}</span>}</dt><dd>{exact(-open.discountAmount)}</dd></div>}
            <div className="total"><dt>{t('Заплатили', 'გადაიხადეს')}</dt><dd>{exact(open.totalAmount)}</dd></div>
            <div><dt>{t('Оплата', 'გადახდა')}</dt><dd>{pick(PAYMENTS, open.paymentMethod, lang)}{open.splitDetails && <span className="ad-sub">{t('карта', 'ბარათი')} {exact(open.splitDetails.cardAmount)}, {t('наличные', 'ნაღდი')} {exact(open.splitDetails.cashAmount)}</span>}</dd></div>
            <div><dt>{t('Продал', 'გაყიდა')}</dt><dd>{open.sellerRole === 'manager' ? t('менеджер', 'მენეჯერი') : t('кассир', 'მოლარე')}</dd></div>
            <div><dt>{t('Бонус повара', 'მზარეულის ბონუსი')}</dt><dd>{exact(cookBonus([open], dishes, null, excluded).cookCommission)}</dd></div>
            {open.notes && <div><dt>{t('Заметка', 'შენიშვნა')}</dt><dd>{open.notes}</dd></div>}
            {open.status === 'refunded' && <div><dt>{t('Причина возврата', 'დაბრუნების მიზეზი')}</dt><dd>{open.refundReason || t('не указана', 'არ არის მითითებული')}{open.refundedAt && <span className="ad-sub">{timeName(open.refundedAt, lang)}</span>}</dd></div>}
          </dl>
        </Modal>
      )}
    </Page>
  );
};
