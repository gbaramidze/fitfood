'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import { programs } from '@/data/programs';
import { CLIENT_SLOTS, CLIENT_STATUS, dayName, num, pick } from '@/lib/admin/labels';
import { addDays } from '@/lib/admin/time';
import { CALORIE_LEVELS } from '@/lib/rationOptions';
import { remainingDays, type SentLookup } from '@/lib/rationPlanHelper';
import { kitchenDbService } from '@/services/kitchenDbService';
import type { KitchenCheck, KitchenClient, KitchenClientStatus, KitchenDeliverySlot } from '@/types/kitchen';
import { Badge, Btn, Card, Empty, Field, FieldSelect, Modal, Note, NumberInput, Page, SearchBox, Seg, Table, todayKey, useFeedback, useSave, useT, type Col, type Tone } from '../ui';

const TONE: Record<string, Tone> = { active: 'good', paused: 'warn', completed: 'calm', unpaid: 'warn' };
const PREFIX = 'rsent:';

type Draft = Omit<KitchenClient, 'calories' | 'totalDays' | 'deliveredDays'> & { calories: string; totalDays: string; deliveredDays: string };
const toDraft = (c: KitchenClient): Draft => ({ ...c, calories: String(c.calories), totalDays: String(c.totalDays), deliveredDays: String(c.deliveredDays) });

export const ClientsScreen: React.FC = () => {
  const { t, lang, name } = useT();
  const { ask } = useFeedback();
  const { busy, save } = useSave();
  const [clients, setClients] = useState<KitchenClient[] | null>(null);
  const [checks, setChecks] = useState<KitchenCheck[]>([]);
  const [failed, setFailed] = useState(false);
  const [status, setStatus] = useState<KitchenClientStatus | 'all'>('active');
  const [query, setQuery] = useState('');
  const [draft, setDraft] = useState<Draft | null>(null);

  const load = useCallback(async () => {
    // a year back covers the longest ration with pauses
    const [c, k] = await Promise.all([kitchenDbService.getClients(), kitchenDbService.getChecks(addDays(todayKey(), -365))]);
    setFailed(!c || !k);
    if (c) setClients(c);
    if (k) setChecks(k);
  }, []);
  useEffect(() => { load(); }, [load]);

  const sent = useMemo<SentLookup>(() => {
    const days = new Map<string, Set<string>>();
    checks.forEach(c => {
      if (!c.done || !c.ref.startsWith(PREFIX)) return;
      const id = c.ref.slice(PREFIX.length);
      days.set(id, (days.get(id) || new Set()).add(c.planDate));
    });
    return { count: id => days.get(id)?.size || 0, on: (id, day) => days.get(id)?.has(day) || false };
  }, [checks]);

  const list = clients || [];
  const shown = list.filter(c => {
    const q = query.trim().toLowerCase();
    return (status === 'all' || c.status === status) && (!q || `${c.clientName} ${c.phone} ${c.address}`.toLowerCase().includes(q));
  });
  const program = (c: KitchenClient) => name(programs.find(p => p.id === c.programId)?.title, c.programTitle);

  const cols: Col<KitchenClient>[] = [
    { id: 'name', head: t('Клиент', 'კლიენტი'), cell: c => <>{c.clientName}<span className="ad-sub">{c.phone}</span></>, sort: c => c.clientName },
    { id: 'status', head: t('Состояние', 'სტატუსი'), cell: c => <Badge tone={TONE[c.status]}>{pick(CLIENT_STATUS, c.status, lang)}</Badge>, sort: c => c.status },
    { id: 'left', head: t('Осталось дней', 'დარჩა დღე'), num: true, cell: c => { const left = remainingDays(c, sent); return <>{c.status === 'active' && left <= 2 ? <Badge tone={left ? 'warn' : 'bad'}>{num(left)}</Badge> : num(left)}<span className="ad-sub">{t(`из ${c.totalDays}`, `${c.totalDays}-დან`)}</span></>; }, sort: c => remainingDays(c, sent) },
    { id: 'kcal', head: t('Рацион', 'რაციონი'), cell: c => <>{num(c.calories)} {t('ккал', 'კკალ')}<span className="ad-sub">{program(c)}</span></>, sort: c => c.calories },
    { id: 'start', head: t('Начало', 'დაწყება'), cell: c => dayName(c.startDate, lang), sort: c => c.startDate },
    { id: 'addr', head: t('Куда и когда', 'სად და როდის'), cell: c => <>{c.address}<span className="ad-sub">{pick(CLIENT_SLOTS, c.deliverySlot, lang)}</span></>, sort: c => c.address },
    { id: 'notes', head: t('Заметка для кухни', 'შენიშვნა სამზარეულოსთვის'), cell: c => c.notes || '' },
  ];

  const add = () => setDraft({ id: '', clientName: '', phone: '', address: '', zone: '', programId: programs[0].id, programTitle: '', calories: '1500', totalDays: '', deliveredDays: '0', deliverySlot: 'evening', startDate: addDays(todayKey(), 1), status: 'active', notes: '', createdAt: '' });
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft) return;
    const row: KitchenClient = {
      ...draft,
      id: draft.id || `client-${Date.now()}`,
      clientName: draft.clientName.trim(),
      programTitle: draft.programTitle || programs.find(p => p.id === draft.programId)?.title.ka || '',
      calories: Number(draft.calories), totalDays: Number(draft.totalDays), deliveredDays: Number(draft.deliveredDays) || 0,
      createdAt: draft.createdAt || new Date().toISOString(),
    };
    if (await save(() => kitchenDbService.upsertClient(row), t('Клиент сохранён', 'კლიენტი შენახულია'))) {
      setClients(prev => (draft.id ? (prev || []).map(c => (c.id === row.id ? row : c)) : [row, ...(prev || [])]));
      setDraft(null);
    }
  };
  const remove = async () => {
    if (!draft?.id || !(await ask({ title: t(`Удалить карточку «${draft.clientName}»?`, `წავშალოთ «${draft.clientName}»?`), text: t('Кухня перестанет видеть этого клиента. Вернуть карточку нельзя. Если он просто закончил, выберите состояние «Завершён».', 'სამზარეულო ამ კლიენტს ვეღარ დაინახავს. ბარათის აღდგენა შეუძლებელია. თუ უბრალოდ დაასრულა, აირჩიეთ «დასრულებული».'), yes: t('Удалить карточку', 'ბარათის წაშლა'), danger: true }))) return;
    if (await save(() => kitchenDbService.deleteClient(draft.id), t('Карточка удалена', 'ბარათი წაიშალა'))) {
      setClients(prev => (prev || []).filter(c => c.id !== draft.id));
      setDraft(null);
    }
  };
  const set = (patch: Partial<Draft>) => setDraft(d => d && { ...d, ...patch });

  return (
    <Page title={t('Клиенты', 'კლიენტები')} sub={t('Кому возим рационы. По этим карточкам кухня собирает коробки. Заказ с сайта создаёт карточку сам.', 'ვისთვის ვამზადებთ რაციონებს. ამ ბარათებით სამზარეულო ყუთებს აწყობს. საიტის შეკვეთა ბარათს თავად ქმნის.')} actions={<Btn kind="primary" icon={<Plus size={17} aria-hidden />} onClick={add}>{t('Добавить клиента', 'კლიენტის დამატება')}</Btn>}>
      {failed && <Note tone="bad" action={<Btn small onClick={load}>{t('Повторить', 'გამეორება')}</Btn>}>{t('Клиенты загрузились не полностью. Проверьте интернет.', 'კლიენტები სრულად ვერ ჩაიტვირთა. შეამოწმეთ ინტერნეტი.')}</Note>}
      {!clients ? !failed && <div className="ad-skeleton tall" /> : (
        <Card flush>
          <div className="ad-card-head"><div className="ad-tools">
            <Seg<KitchenClientStatus | 'all'> label={t('Состояние', 'სტატუსი')} value={status} onChange={setStatus} options={[...(['active', 'unpaid', 'paused', 'completed'] as const).filter(id => id !== 'unpaid' || id === status || list.some(c => c.status === id)).map(id => ({ id, label: pick(CLIENT_STATUS, id, lang), count: list.filter(c => c.status === id).length })), { id: 'all', label: t('Все', 'ყველა'), count: list.length }]} />
            <SearchBox value={query} onChange={setQuery} placeholder={t('Имя, телефон, адрес', 'სახელი, ტელეფონი, მისამართი')} />
          </div></div>
          <Table cards label={t('Клиенты', 'კლიენტები')} cols={cols} rows={shown} rowKey={c => c.id} onRow={c => setDraft(toDraft(c))} rowLabel={c => t(`Изменить: ${c.clientName}`, `შეცვლა: ${c.clientName}`)}
            empty={<Empty title={list.length ? t('Таких клиентов нет', 'ასეთი კლიენტი არ არის') : t('Клиентов пока нет', 'კლიენტები ჯერ არ არის')} action={list.length ? <Btn onClick={() => { setStatus('all'); setQuery(''); }}>{t('Показать всех', 'ყველას ჩვენება')}</Btn> : undefined} />} />
        </Card>
      )}
      {draft && (
        <Modal title={draft.id ? draft.clientName : t('Новый клиент', 'ახალი კლიენტი')} onClose={() => setDraft(null)} wide
          footer={<>
            {draft.id && <Btn kind="danger" disabled={busy} onClick={remove}>{t('Удалить', 'წაშლა')}</Btn>}
            <Btn onClick={() => setDraft(null)}>{t('Отмена', 'გაუქმება')}</Btn>
            <Btn kind="primary" type="submit" form="client-form" busy={busy}>{t('Сохранить клиента', 'კლიენტის შენახვა')}</Btn>
          </>}>
          <form id="client-form" className="ad-form" onSubmit={submit}>
            <Field label={t('Имя', 'სახელი')}><input className="ad-input" required value={draft.clientName} onChange={e => set({ clientName: e.target.value })} /></Field>
            <Field label={t('Телефон', 'ტელეფონი')}><input className="ad-input" type="tel" value={draft.phone} onChange={e => set({ phone: e.target.value })} /></Field>
            <Field label={t('Адрес', 'მისამართი')} wide><input className="ad-input" value={draft.address} onChange={e => set({ address: e.target.value })} /></Field>
            <Field label={t('Программа', 'პროგრამა')}><FieldSelect value={draft.programId} onChange={programId => set({ programId, programTitle: programs.find(p => p.id === programId)?.title.ka || '' })} options={[...programs.map(p => ({ id: p.id, label: name(p.title) })), ...(programs.some(p => p.id === draft.programId) ? [] : [{ id: draft.programId, label: draft.programTitle || draft.programId }])]} /></Field>
            <Field label={t('Калории в день', 'კალორია დღეში')}><FieldSelect value={draft.calories} onChange={calories => set({ calories })} options={[...new Set([...CALORIE_LEVELS.filter(o => o.enabled !== false).map(o => String(o.cal)), draft.calories])].map(id => ({ id, label: `${num(Number(id))} ${t('ккал', 'კკალ')}` }))} /></Field>
            <Field label={t('Куплено дней', 'შეძენილი დღე')}><NumberInput required min={1} step="1" value={draft.totalDays} onChange={totalDays => set({ totalDays })} /></Field>
            <Field label={t('Доставлено до планшета, дней', 'მიწოდებული პლანშეტამდე, დღე')} hint={draft.id ? t(`Ещё ${sent.count(draft.id)} отмечено на планшете`, `კიდევ ${sent.count(draft.id)} მონიშნულია პლანშეტზე`) : undefined}><NumberInput step="1" value={draft.deliveredDays} onChange={deliveredDays => set({ deliveredDays })} /></Field>
            <Field label={t('Первый день', 'პირველი დღე')}><input className="ad-input" type="date" required value={draft.startDate} onChange={e => set({ startDate: e.target.value })} /></Field>
            <Field label={t('Время доставки', 'მიწოდების დრო')}><FieldSelect value={draft.deliverySlot} onChange={v => set({ deliverySlot: v as KitchenDeliverySlot })} options={Object.keys(CLIENT_SLOTS).map(id => ({ id, label: pick(CLIENT_SLOTS, id, lang) }))} /></Field>
            <Field label={t('Состояние', 'სტატუსი')}><FieldSelect value={draft.status} onChange={v => set({ status: v as KitchenClientStatus })} options={Object.keys(CLIENT_STATUS).map(id => ({ id, label: pick(CLIENT_STATUS, id, lang) }))} /></Field>
            <Field label={t('Заметка для кухни и курьера', 'შენიშვნა სამზარეულოსა და კურიერისთვის')} hint={t('Аллергии, что не класть, как пройти', 'ალერგია, რა არ ჩავდოთ, როგორ მივიდეთ')} wide><textarea className="ad-input" value={draft.notes || ''} onChange={e => set({ notes: e.target.value })} /></Field>
          </form>
        </Modal>
      )}
    </Page>
  );
};
