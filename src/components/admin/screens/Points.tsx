'use client';

import React, { useState } from 'react';
import { Download, Eye, EyeOff, Plus } from 'lucide-react';
import { useAdmin } from '@/context/AdminContext';
import { getPointLogo } from '@/data/partnerData';
import type { PartnerPoint } from '@/types/partner';
import { Badge, Btn, Card, Field, FieldSelect, Modal, NumberInput, Page, todayKey, useSave, useT } from '../ui';

interface Draft { id?: string; name: string; addressRu: string; addressKa: string; cashierPin: string; managerPin: string; commission: string; phone: string; status: PartnerPoint['status'] }

export const PointsScreen: React.FC = () => {
  const { points, dishes, stocks, sales, writeOffs, transfers, preorders, addPoint, updatePoint } = useAdmin();
  const { t, name } = useT();
  const { busy, save } = useSave();
  const [shown, setShown] = useState<string[]>([]);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [error, setError] = useState('');
  const set = (patch: Partial<Draft>) => { setError(''); setDraft(d => d && { ...d, ...patch }); };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft) return;
    if (draft.cashierPin === draft.managerPin) return setError(t('PIN кассира и менеджера должны отличаться: по нему касса понимает, кто вошёл.', 'მოლარისა და მენეჯერის PIN უნდა განსხვავდებოდეს: სალარო ამით ხვდება, ვინ შევიდა.'));
    const old = points.find(p => p.id === draft.id);
    const title = draft.name.trim();
    const ru = draft.addressRu.trim();
    const ka = draft.addressKa.trim() || ru;
    const row = {
      // one name in all languages, unless it was already translated and has not been changed here
      name: old && name(old.name) === title ? old.name : { ka: title, ru: title, en: title },
      city: old?.city || 'Batumi',
      address: { ru, ka, en: old && old.address.ru === ru ? old.address.en : ru },
      cashierPin: draft.cashierPin, managerPin: draft.managerPin, commissionPercent: Number(draft.commission) || 0, phone: draft.phone.trim(), status: draft.status,
    };
    if (await save(() => (draft.id ? updatePoint(draft.id, row) : addPoint(row)), t('Точка сохранена', 'წერტილი შენახულია'))) setDraft(null);
  };

  const backup = () => {
    const data = { savedAt: new Date().toISOString(), points: points.map(({ cashierPin: _c, managerPin: _m, ...p }) => p), dishes, stocks, sales, writeOffs, transfers, preorders };
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `fitfood-backup-${todayKey()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <Page title={t('Точки', 'წერტილები')} sub={t('Залы, где стоят наши витрины, и PIN-коды их касс', 'დარბაზები, სადაც ჩვენი ვიტრინები დგას, და სალაროების PIN-კოდები')} actions={<Btn kind="primary" icon={<Plus size={17} aria-hidden />} onClick={() => setDraft({ name: '', addressRu: '', addressKa: '', cashierPin: '', managerPin: '', commission: '0', phone: '', status: 'active' })}>{t('Добавить точку', 'წერტილის დამატება')}</Btn>}>
      <div className="ad-points">
        {points.map(pt => {
          const open = shown.includes(pt.id);
          return (
            <Card key={pt.id} title={<span className="ad-row">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <span className="ad-thumb" style={{ background: pt.logo || !getPointLogo(pt).includes('logo-white') ? undefined : 'var(--brand)' }}><img src={getPointLogo(pt)} alt="" style={{ objectFit: 'contain' }} /></span>
              {name(pt.name)}
            </span>} actions={<Badge tone={pt.status === 'active' ? 'good' : 'calm'}>{pt.status === 'active' ? t('Работает', 'მუშაობს') : t('Выключена', 'გამორთულია')}</Badge>}>
              <dl className="ad-pairs">
                <div><dt>{t('Адрес', 'მისამართი')}</dt><dd>{name(pt.address)}</dd></div>
                <div><dt>{t('Телефон', 'ტელეფონი')}</dt><dd>{pt.phone || t('не указан', 'არ არის')}</dd></div>
                <div><dt>{t('Комиссия зала', 'დარბაზის საკომისიო')}</dt><dd>{pt.commissionPercent}%</dd></div>
                <div><dt>{t('PIN кассира', 'მოლარის PIN')}</dt><dd>{open ? pt.cashierPin : '••••'}</dd></div>
                <div><dt>{t('PIN менеджера', 'მენეჯერის PIN')}</dt><dd>{open ? pt.managerPin : '••••'}</dd></div>
              </dl>
              <div className="ad-row" style={{ marginTop: 12 }}>
                <Btn onClick={() => setDraft({ id: pt.id, name: name(pt.name), addressRu: pt.address.ru, addressKa: pt.address.ka, cashierPin: pt.cashierPin, managerPin: pt.managerPin, commission: String(pt.commissionPercent), phone: pt.phone, status: pt.status })}>{t('Изменить', 'შეცვლა')}</Btn>
                <Btn kind="quiet" icon={open ? <EyeOff size={17} aria-hidden /> : <Eye size={17} aria-hidden />} onClick={() => setShown(s => (open ? s.filter(x => x !== pt.id) : [...s, pt.id]))}>{open ? t('Скрыть PIN', 'PIN-ის დამალვა') : t('Показать PIN', 'PIN-ის ჩვენება')}</Btn>
              </div>
            </Card>
          );
        })}
      </div>
      <Card title={t('Копия данных', 'მონაცემების ასლი')} sub={t('Меню, остатки, чеки, списания, поставки и предзаказы одним файлом. PIN-кодов, зарплат и клиентов в нём нет.', 'მენიუ, ნაშთები, ჩეკები, ჩამოწერები, მიწოდებები და წინასწარი შეკვეთები ერთ ფაილში. PIN-კოდები, ხელფასები და კლიენტები არ შედის.')}>
        <Btn icon={<Download size={17} aria-hidden />} onClick={backup}>{t('Скачать копию', 'ასლის ჩამოტვირთვა')}</Btn>
      </Card>
      {draft && (
        <Modal title={draft.id ? draft.name : t('Новая точка', 'ახალი წერტილი')} onClose={() => setDraft(null)} footer={<>
          <Btn onClick={() => setDraft(null)}>{t('Отмена', 'გაუქმება')}</Btn>
          <Btn kind="primary" type="submit" form="point" busy={busy}>{t('Сохранить точку', 'წერტილის შენახვა')}</Btn>
        </>}>
          <form id="point" className="ad-form" onSubmit={submit}>
            <Field label={t('Название', 'დასახელება')} wide><input className="ad-input" required value={draft.name} onChange={e => set({ name: e.target.value })} /></Field>
            <Field label={t('Адрес по-русски', 'მისამართი რუსულად')} wide><input className="ad-input" required value={draft.addressRu} onChange={e => set({ addressRu: e.target.value })} /></Field>
            <Field label={t('Адрес по-грузински', 'მისამართი ქართულად')} wide><input className="ad-input" value={draft.addressKa} onChange={e => set({ addressKa: e.target.value })} /></Field>
            {(['cashierPin', 'managerPin'] as const).map(k => (
              <Field key={k} label={k === 'cashierPin' ? t('PIN кассира', 'მოლარის PIN') : t('PIN менеджера', 'მენეჯერის PIN')} hint={t('4 цифры', '4 ციფრი')}>
                <input className="ad-input" required inputMode="numeric" autoComplete="off" pattern="\d{4}" maxLength={4} title={t('Ровно 4 цифры', 'ზუსტად 4 ციფრი')} value={draft[k]} onChange={e => set({ [k]: e.target.value.replace(/\D/g, '') })} />
              </Field>
            ))}
            <Field label={t('Комиссия зала, %', 'დარბაზის საკომისიო, %')}><NumberInput max={100} value={draft.commission} onChange={commission => set({ commission })} /></Field>
            <Field label={t('Телефон', 'ტელეფონი')}><input className="ad-input" type="tel" value={draft.phone} onChange={e => set({ phone: e.target.value })} /></Field>
            <Field label={t('Состояние', 'სტატუსი')} hint={t('Выключенная точка не попадает в прогноз и план кухни', 'გამორთული წერტილი პროგნოზსა და სამზარეულოს გეგმაში არ ხვდება')} wide><FieldSelect value={draft.status} onChange={v => set({ status: v as PartnerPoint['status'] })} options={[{ id: 'active', label: t('Работает', 'მუშაობს') }, { id: 'inactive', label: t('Выключена', 'გამორთულია') }]} /></Field>
          </form>
          {error && <p style={{ color: 'var(--bad)' }} role="alert">{error}</p>}
        </Modal>
      )}
    </Page>
  );
};
