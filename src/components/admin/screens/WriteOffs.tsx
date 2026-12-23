'use client';

import React, { useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import { useAdmin } from '@/context/AdminContext';
import { isPosDish } from '@/lib/admin/availability';
import { WRITE_OFF_REASONS, exact, money, num, pick, timeName } from '@/lib/admin/labels';
import { buildReport } from '@/lib/admin/reports';
import type { PartnerWriteOff } from '@/types/partner';
import { Bars } from '../charts';
import { DishCell, useActiveHalls, useNames } from '../data';
import { Btn, Card, Empty, Field, FieldSelect, Modal, Page, PeriodPicker, SearchBox, Select, Stat, Stepper, Table, rangeOf, startPeriod, useFeedback, useSave, useT, type Col } from '../ui';

const reasonOf = (w: PartnerWriteOff) => (WRITE_OFF_REASONS[w.reason] ? w.reason : 'other');
const costOf = (w: PartnerWriteOff) => (Number(w.costPrice) || 0) * (Number(w.quantity) || 0);

export const WriteOffsScreen: React.FC = () => {
  const { writeOffs, dishes, points, deleteWriteOff } = useAdmin();
  const { t, lang, name } = useT();
  const { ask } = useFeedback();
  const { dish, dishName, hallName } = useNames();
  const { busy, save } = useSave();
  const [period, setPeriod] = useState(() => startPeriod('28d'));
  const [hall, setHall] = useState('all');
  const [reason, setReason] = useState('all');
  const [query, setQuery] = useState('');
  const [adding, setAdding] = useState(false);
  const range = rangeOf(period);

  const chosen = useMemo(
    () => writeOffs.filter(w => (hall === 'all' || w.pointId === hall) && (reason === 'all' || reasonOf(w) === reason) && (!query.trim() || `${dishName(w.productId, w.productName)} ${w.productName} ${w.notes || ''}`.toLowerCase().includes(query.trim().toLowerCase()))),
    [writeOffs, hall, reason, query, dishName]
  );
  const report = useMemo(() => buildReport({ sales: [], writeOffs: chosen, dishes, points, range }), [chosen, dishes, points, range]);
  const rows = useMemo(() => {
    const keys = new Set(report.days.map(d => d.day));
    return chosen.filter(w => keys.has(new Date(Date.parse(w.createdAt) + 4 * 3_600_000).toISOString().slice(0, 10))).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [chosen, report]);
  const retail = rows.reduce((a, w) => a + (Number(w.retailPrice) || 0) * w.quantity, 0);

  const undo = async (w: PartnerWriteOff) => {
    if (await ask({ title: t('Отменить списание?', 'გავაუქმოთ ჩამოწერა?'), text: t(`${dishName(w.productId, w.productName)}, ${w.quantity} порц. Запись исчезнет, порции вернутся в остаток «${hallName(w.pointId)}».`, `${dishName(w.productId, w.productName)}, ${w.quantity} ულუფა. ჩანაწერი წაიშლება, ულუფები დაბრუნდება «${hallName(w.pointId)}»-ის ნაშთში.`), yes: t('Отменить списание', 'ჩამოწერის გაუქმება'), danger: true })) {
      await save(() => deleteWriteOff(w.id), t('Списание отменено, остаток восстановлен', 'ჩამოწერა გაუქმდა, ნაშთი აღდგა'));
    }
  };

  const cols: Col<PartnerWriteOff>[] = [
    { id: 'dish', head: t('Блюдо', 'კერძი'), cell: w => <DishCell dish={dish(w.productId)} name={w.productName} sub={timeName(w.createdAt, lang)} />, sort: w => dishName(w.productId, w.productName) },
    { id: 'hall', head: t('Зал', 'დარბაზი'), cell: w => hallName(w.pointId), sort: w => hallName(w.pointId) },
    { id: 'qty', head: t('Порций', 'ულუფა'), num: true, cell: w => num(w.quantity), sort: w => w.quantity, foot: num(report.writeOffUnits) },
    { id: 'cost', head: t('Себестоимость', 'თვითღირებულება'), num: true, cell: w => exact(costOf(w)), sort: costOf, foot: exact(rows.reduce((a, w) => a + costOf(w), 0)) },
    { id: 'reason', head: t('Причина', 'მიზეზი'), cell: w => <>{pick(WRITE_OFF_REASONS, reasonOf(w), lang)}{w.notes && <span className="ad-sub">{w.notes}</span>}</>, sort: reasonOf },
    { id: 'undo', head: '', cell: w => <Btn small kind="quiet" disabled={busy} onClick={() => undo(w)}>{t('Отменить', 'გაუქმება')}</Btn> },
  ];

  return (
    <Page title={t('Списания', 'ჩამოწერები')} sub={t('Что испортилось или ушло не на продажу', 'რა გაფუჭდა ან არ გაიყიდა')} actions={<Btn kind="primary" icon={<Plus size={17} aria-hidden />} onClick={() => setAdding(true)}>{t('Записать списание', 'ჩამოწერის ჩაწერა')}</Btn>}>
      <div className="ad-tools">
        <PeriodPicker value={period} onChange={setPeriod} />
        <Select label={t('Зал', 'დარბაზი')} value={hall} onChange={setHall} options={[{ id: 'all', label: t('Все залы', 'ყველა დარბაზი') }, ...points.map(x => ({ id: x.id, label: name(x.name) }))]} />
        <Select label={t('Причина', 'მიზეზი')} value={reason} onChange={setReason} options={[{ id: 'all', label: t('Любая причина', 'ნებისმიერი მიზეზი') }, ...Object.keys(WRITE_OFF_REASONS).map(id => ({ id, label: pick(WRITE_OFF_REASONS, id, lang) }))]} />
        <SearchBox value={query} onChange={setQuery} placeholder={t('Найти блюдо', 'კერძის ძებნა')} />
      </div>
      <div className="ad-stats">
        <Stat label={t('Списано порций', 'ჩამოწერილი ულუფა')} value={num(report.writeOffUnits)} note={t(`${rows.length} записей`, `${rows.length} ჩანაწერი`)} />
        <Stat label={t('Потеряли по себестоимости', 'დანაკარგი თვითღირებულებით')} value={money(report.writeOffCost, 0)} />
        <Stat label={t('По ценам зала', 'გასაყიდი ფასით')} value={money(retail, 0)} />
      </div>
      {rows.length > 0 && (
        <div className="ad-grid two">
          <Card title={t('По причинам', 'მიზეზების მიხედვით')}><Bars rows={report.writeOffs.map(x => ({ key: x.key, name: pick(WRITE_OFF_REASONS, x.key, lang), value: x.units, note: money(x.cost, 0) }))} format={v => num(v)} /></Card>
          <Card title={t('По залам', 'დარბაზების მიხედვით')}><Bars rows={points.map(x => ({ key: x.id, name: name(x.name), value: rows.filter(w => w.pointId === x.id).reduce((a, w) => a + w.quantity, 0) })).filter(x => x.value > 0).sort((a, b) => b.value - a.value)} format={v => num(v)} /></Card>
        </div>
      )}
      <Card flush title={t('Журнал', 'ჟურნალი')}>
        <Table cards label={t('Журнал списаний', 'ჩამოწერების ჟურნალი')} cols={cols} rows={rows} rowKey={w => w.id} empty={<Empty title={t('Списаний нет', 'ჩამოწერა არ არის')} text={t('За выбранные даты ничего не списывали.', 'არჩეულ თარიღებში არაფერი ჩამოწერილა.')} />} />
      </Card>
      {adding && <NewWriteOff startHall={hall} onClose={() => setAdding(false)} />}
    </Page>
  );
};

const NewWriteOff: React.FC<{ startHall: string; onClose: () => void }> = ({ startHall, onClose }) => {
  const { dishes, stocks, createWriteOff } = useAdmin();
  const halls = useActiveHalls();
  const { t, lang, name } = useT();
  const { busy, save } = useSave();
  const [hall, setHall] = useState(halls.some(h => h.id === startHall) ? startHall : halls[0]?.id || '');
  const [id, setId] = useState('');
  const [qty, setQty] = useState(1);
  const [reason, setReason] = useState('expired');
  const [notes, setNotes] = useState('');
  const [query, setQuery] = useState('');

  const stockOf = (d: string) => stocks[hall]?.[d] || 0;
  const list = dishes
    .filter(d => isPosDish(d) && stockOf(d.id) > 0 && (!query.trim() || Object.values(d.name).some(n => n.toLowerCase().includes(query.trim().toLowerCase()))))
    .sort((a, b) => Number(a.category === 'drinks') - Number(b.category === 'drinks') || stockOf(b.id) - stockOf(a.id));
  const dish = dishes.find(d => d.id === id && stockOf(d.id) > 0);
  const amount = dish ? Math.min(qty, stockOf(dish.id)) : 0;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dish) return;
    if (await save(async () => Boolean(await createWriteOff(hall, dish.id, amount, reason, notes.trim())), t(`Списано: ${name(dish.name)}, ${amount}`, `ჩამოიწერა: ${name(dish.name)}, ${amount}`))) onClose();
  };

  return (
    <Modal wide title={t('Записать списание', 'ჩამოწერის ჩაწერა')} onClose={onClose} footer={<>
      {dish && <span className="ad-muted" style={{ marginRight: 'auto', alignSelf: 'center' }}>{t(`Потеряем ${exact(dish.costPrice * amount)} по себестоимости`, `დანაკარგი ${exact(dish.costPrice * amount)} თვითღირებულებით`)}</span>}
      <Btn onClick={onClose}>{t('Отмена', 'გაუქმება')}</Btn>
      <Btn kind="primary" type="submit" form="write-off" busy={busy} disabled={!dish}>{dish ? t(`Списать ${amount} порц.`, `${amount} ულუფის ჩამოწერა`) : t('Выберите блюдо', 'აირჩიეთ კერძი')}</Btn>
    </>}>
      <form id="write-off" className="ad-grid two" onSubmit={submit}>
        <div className="ad-stack">
          <Field label={t('Зал', 'დარბაზი')}><FieldSelect value={hall} onChange={v => { setHall(v); setId(''); }} options={halls.map(h => ({ id: h.id, label: name(h.name) }))} /></Field>
          <SearchBox value={query} onChange={setQuery} placeholder={t('Найти блюдо', 'კერძის ძებნა')} />
          {list.length === 0 ? <Empty title={t('В этом зале ничего не осталось', 'ამ დარბაზში არაფერი დარჩა')} /> : (
            <div className="ad-pick" role="group" aria-label={t('Блюдо', 'კერძი')}>
              {list.map(d => <button key={d.id} type="button" aria-pressed={d.id === id} onClick={() => { setId(d.id); setQty(1); }}><DishCell dish={d} /><span>{t(`есть ${num(stockOf(d.id))}`, `არის ${num(stockOf(d.id))}`)}</span></button>)}
            </div>
          )}
        </div>
        <div className="ad-stack">
          <div className="ad-field">
            <span className="ad-legend-title">{t('Сколько порций', 'რამდენი ულუფა')}</span>
            <div className="ad-row">
              <Stepper min={1} value={amount || 1} onChange={v => setQty(dish ? Math.min(v, stockOf(dish.id)) : v)} label={t('Порций', 'ულუფა')} />
              {dish && <Btn small onClick={() => setQty(stockOf(dish.id))}>{t(`Все ${num(stockOf(dish.id))}`, `ყველა ${num(stockOf(dish.id))}`)}</Btn>}
            </div>
          </div>
          <fieldset className="ad-fieldset">
            <legend className="ad-legend-title">{t('Причина', 'მიზეზი')}</legend>
            <div className="ad-choices" style={{ marginTop: 6 }}>
              {Object.keys(WRITE_OFF_REASONS).map(r => <label key={r} className="ad-choice"><input type="radio" name="reason" value={r} checked={reason === r} onChange={() => setReason(r)} />{pick(WRITE_OFF_REASONS, r, lang)}</label>)}
            </div>
          </fieldset>
          <Field label={t('Комментарий (необязательно)', 'კომენტარი (არასავალდებულო)')}><input className="ad-input" value={notes} onChange={e => setNotes(e.target.value)} /></Field>
        </div>
      </form>
    </Modal>
  );
};
