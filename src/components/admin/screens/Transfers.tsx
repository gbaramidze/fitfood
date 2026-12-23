'use client';

import React, { useMemo, useState } from 'react';
import { useAdmin } from '@/context/AdminContext';
import { isPosDish } from '@/lib/admin/availability';
import { dayName, exact, num, plural, timeName } from '@/lib/admin/labels';
import { addDays } from '@/lib/admin/time';
import type { AdminDish, AdminPointTransfer } from '@/types/admin';
import { DishCell, useActiveHalls, useKitchenPlan, useNames } from '../data';
import { Btn, Card, Empty, Field, Modal, Page, SearchBox, Seg, Stepper, Table, todayKey, useFeedback, useSave, useT, type Col } from '../ui';

export const TransfersScreen: React.FC = () => {
  const { dishes, stocks, transfers, createTransfer } = useAdmin();
  const halls = useActiveHalls();
  const { t, lang, name } = useT();
  const { say } = useFeedback();
  const { dishName, hallName } = useNames();
  const { busy, save } = useSave();
  const [picked, setPicked] = useState('');
  const [qty, setQty] = useState<Record<string, number>>({});
  const [query, setQuery] = useState('');
  const [onlyChosen, setOnlyChosen] = useState<'all' | 'chosen'>('all');
  const [note, setNote] = useState('');
  const [open, setOpen] = useState<AdminPointTransfer | null>(null);
  const hall = picked || halls[0]?.id || '';
  const tomorrow = addDays(todayKey(), 1);
  const plan = useKitchenPlan(tomorrow);

  const list = useMemo(() => dishes.filter(d => isPosDish(d) && d.category !== 'drinks' && !d.stopped), [dishes]);
  const toCook = useMemo(() => new Map((plan?.halls.find(h => h.pointId === hall)?.items || []).map(i => [i.productId || i.key, i.toPrepare])), [plan, hall]);
  const items = list.filter(d => qty[d.id] > 0).map(d => ({ dish: d, quantity: qty[d.id] }));
  const units = items.reduce((a, i) => a + i.quantity, 0);
  const cost = items.reduce((a, i) => a + i.quantity * i.dish.costPrice, 0);
  const retail = items.reduce((a, i) => a + i.quantity * i.dish.retailPrice, 0);
  const shown = list.filter(d => (onlyChosen === 'all' || qty[d.id] > 0) && (!query.trim() || Object.values(d.name).some(n => n.toLowerCase().includes(query.trim().toLowerCase()))));

  const fill = () => {
    const next = Object.fromEntries(list.map(d => [d.id, toCook.get(d.id) || 0]).filter(([, n]) => Number(n) > 0));
    if (Object.keys(next).length === 0) say(t('По прогнозу везти ничего не нужно: остатков хватает', 'პროგნოზით წასაღები არაფერია: ნაშთი საკმარისია'));
    setQty(next);
  };
  const addAll = (n: number) => setQty(q => Object.fromEntries(list.map(d => [d.id, (q[d.id] || 0) + n])));
  const send = async () => {
    const ok = await save(async () => Boolean(await createTransfer(hall, items.map(i => ({ productId: i.dish.id, quantity: i.quantity })), note.trim())), t(`${hallName(hall)}: добавлено ${units} ${plural(units, 'порция', 'порции', 'порций')}`, `${hallName(hall)}: დაემატა ${units} ულუფა`));
    if (ok) { setQty({}); setNote(''); setOnlyChosen('all'); }
  };

  const cols: Col<AdminDish>[] = [
    { id: 'dish', head: t('Блюдо', 'კერძი'), cell: d => <DishCell dish={d} />, sort: d => name(d.name) },
    { id: 'stock', head: t('Сейчас в зале', 'ახლა დარბაზში'), num: true, cell: d => num(stocks[hall]?.[d.id] || 0), sort: d => stocks[hall]?.[d.id] || 0 },
    { id: 'plan', head: t('По прогнозу', 'პროგნოზით'), num: true, cell: d => (plan ? (toCook.get(d.id) ? num(toCook.get(d.id)!) : <span className="ad-muted">0</span>) : '…'), sort: d => toCook.get(d.id) || 0 },
    { id: 'qty', head: t('Везём', 'მიგვაქვს'), num: true, cell: d => <Stepper value={qty[d.id] || 0} onChange={v => setQty(q => ({ ...q, [d.id]: v }))} label={name(d.name)} /> },
  ];
  const history: Col<AdminPointTransfer>[] = [
    { id: 'no', head: t('Поставка', 'მიწოდება'), cell: x => <>{timeName(x.dispatchedAt, lang)}<span className="ad-sub">{x.transferNumber}</span></>, sort: x => x.dispatchedAt },
    { id: 'hall', head: t('Зал', 'დარბაზი'), cell: x => hallName(x.pointId), sort: x => hallName(x.pointId) },
    { id: 'units', head: t('Порций', 'ულუფა'), num: true, cell: x => num(x.totalUnits), sort: x => x.totalUnits },
    { id: 'cost', head: t('Себестоимость', 'თვითღირებულება'), num: true, cell: x => exact(x.totalCost), sort: x => x.totalCost },
    { id: 'retail', head: t('По ценам зала', 'გასაყიდი ფასით'), num: true, cell: x => exact(x.totalRetail), sort: x => x.totalRetail },
    { id: 'note', head: t('Заметка', 'შენიშვნა'), cell: x => x.note || '' },
  ];

  return (
    <Page title={t('Поставки', 'მიწოდებები')} sub={t('Что отвезли в залы. Остаток зала увеличивается сразу после записи.', 'რა წავიღეთ დარბაზებში. ნაშთი ჩაწერისთანავე იზრდება.')}>
      <Card flush>
        <div className="ad-card-head">
          <div>
            <h2>{t('Новая поставка', 'ახალი მიწოდება')}</h2>
          </div>
          <div className="ad-card-actions">
            <Btn small disabled={!plan} onClick={fill}>{t(`Заполнить по прогнозу на ${dayName(tomorrow, lang)}`, `პროგნოზით შევსება, ${dayName(tomorrow, lang)}`)}</Btn>
            <Btn small onClick={() => addAll(5)}>{t('+5 ко всем', '+5 ყველას')}</Btn>
            <Btn small onClick={() => addAll(10)}>{t('+10 ко всем', '+10 ყველას')}</Btn>
            <Btn small kind="quiet" disabled={!units} onClick={() => setQty({})}>{t('Очистить', 'გასუფთავება')}</Btn>
          </div>
          <div className="ad-tools" style={{ width: '100%' }}>
            <Seg label={t('Куда везём', 'სად მიგვაქვს')} value={hall} onChange={setPicked} options={halls.map(h => ({ id: h.id, label: name(h.name) }))} />
            <Seg<'all' | 'chosen'> label={t('Список', 'სია')} value={onlyChosen} onChange={setOnlyChosen} options={[{ id: 'all', label: t('Все блюда', 'ყველა კერძი') }, { id: 'chosen', label: t('Выбранные', 'არჩეული'), count: items.length }]} />
            <SearchBox value={query} onChange={setQuery} placeholder={t('Найти блюдо', 'კერძის ძებნა')} />
          </div>
        </div>
        <Table cards label={t('Что везём', 'რა მიგვაქვს')} cols={cols} rows={shown} rowKey={d => d.id} pageSize={100} empty={<Empty title={onlyChosen === 'chosen' ? t('Пока ничего не выбрано', 'ჯერ არაფერია არჩეული') : t('Таких блюд нет', 'ასეთი კერძი არ არის')} />} />
      </Card>
      <Card>
        <div className="ad-grid side" style={{ alignItems: 'end' }}>
          <Field label={t('Заметка (необязательно)', 'შენიშვნა (არასავალდებულო)')}><input className="ad-input" value={note} onChange={e => setNote(e.target.value)} placeholder={t('Кто везёт, что важно знать', 'ვის მიაქვს, რა არის მნიშვნელოვანი')} /></Field>
          <div className="ad-stack" style={{ gap: 8 }}>
            <span className="ad-muted">{t(`Себестоимость ${exact(cost)}, по ценам зала ${exact(retail)}`, `თვითღირებულება ${exact(cost)}, გასაყიდი ფასით ${exact(retail)}`)}</span>
            <Btn kind="primary" busy={busy} disabled={!units || !hall} onClick={send}>{units ? t(`Записать ${units} ${plural(units, 'порцию', 'порции', 'порций')} в ${hallName(hall)}`, `${units} ულუფის ჩაწერა: ${hallName(hall)}`) : t('Выберите блюда', 'აირჩიეთ კერძები')}</Btn>
          </div>
        </div>
      </Card>
      <Card flush title={t('История поставок', 'მიწოდებების ისტორია')}>
        <Table cards label={t('История поставок', 'მიწოდებების ისტორია')} cols={history} rows={transfers} rowKey={x => x.id} pageSize={20} onRow={setOpen} rowLabel={x => t(`Открыть поставку ${x.transferNumber}`, `მიწოდების გახსნა ${x.transferNumber}`)} empty={<Empty title={t('Поставок ещё не было', 'მიწოდება ჯერ არ ყოფილა')} />} />
      </Card>
      {open && (
        <Modal title={hallName(open.pointId)} sub={`${timeName(open.dispatchedAt, lang)}, ${open.transferNumber}`} onClose={() => setOpen(null)}>
          <dl className="ad-pairs">
            {open.items.map((i, n) => <div key={n}><dt>{dishName(i.productId, i.productName)}</dt><dd>{num(i.quantity)}</dd></div>)}
            <div className="total"><dt>{t('Всего порций', 'სულ ულუფა')}</dt><dd>{num(open.totalUnits)}</dd></div>
          </dl>
          {open.note && <p className="ad-muted">{open.note}</p>}
        </Modal>
      )}
    </Page>
  );
};
