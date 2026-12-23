'use client';

import React, { useState } from 'react';
import { DISCOUNT, DURATIONS, dayCost, rationPrice } from '@/components/order/orderData';
import { programs } from '@/data/programs';
import { money, num } from '@/lib/admin/labels';
import { enabledOptions } from '@/lib/rationOptions';
import { Card, Note, Page, Seg, Table, useT, type Col } from '../ui';

type Row = ReturnType<typeof enabledOptions>[number];

/** Read-only: the prices are worked out by the same function the site charges with. */
export const ProgramsScreen: React.FC = () => {
  const { t, name } = useT();
  const [show, setShow] = useState<'total' | 'day'>('total');
  const cols: Col<Row>[] = [
    { id: 'cal', head: t('Калории', 'კალორია'), cell: o => <b>{num(o.cal)} {t('ккал', 'კკალ')}</b> },
    { id: 'meals', head: t('Блюд в день', 'კერძი დღეში'), num: true, cell: o => o.meals },
    ...DURATIONS.map(({ days }): Col<Row> => ({
      id: String(days),
      head: `${days} ${t(days === 2 ? 'дня' : 'дней', 'დღე')}${DISCOUNT[days] ? `, −${Math.round(DISCOUNT[days] * 100)}%` : ''}`,
      num: true,
      cell: o => (show === 'total' ? money(rationPrice(o.meals, o.cal, days), 0) : money(rationPrice(o.meals, o.cal, days) / days, 2)),
    })),
    { id: 'cost', head: t('Наши затраты в день', 'ჩვენი ხარჯი დღეში'), num: true, cell: o => <span className="ad-muted">{money(dayCost(o.meals), 2)}</span> },
  ];
  return (
    <Page title={t('Рационы', 'რაციონები')} sub={t('Цены, которые сейчас видит и платит клиент на сайте.', 'ფასები, რომლებსაც ახლა კლიენტი ხედავს და იხდის საიტზე.')}>
      <Note>{t('Здесь только просмотр. Цены считаются по формуле в коде сайта, поэтому менять их нужно там: иначе клиент увидит одну цену, а спишется другая.', 'აქ მხოლოდ ნახვაა. ფასები საიტის კოდში ფორმულით ითვლება, ამიტომ იქ უნდა შეიცვალოს: სხვაგვარად კლიენტი ერთ ფასს დაინახავს და მეორე ჩამოეჭრება.')}</Note>
      <Card flush title={t('Цены', 'ფასები')} sub={t('Затраты: продукты, упаковка и работа кухни на один день рациона', 'ხარჯი: პროდუქტი, შეფუთვა და სამზარეულოს შრომა ერთ დღეზე')} actions={<Seg<'total' | 'day'> label={t('Цена', 'ფასი')} value={show} onChange={setShow} options={[{ id: 'total', label: t('За весь срок', 'მთელ ვადაზე') }, { id: 'day', label: t('За день', 'დღეში') }]} />}>
        <Table label={t('Цены рационов', 'რაციონების ფასები')} cols={cols} rows={enabledOptions()} rowKey={o => String(o.cal)} empty={null} />
      </Card>
      <Card title={t('Программы', 'პროგრამები')} sub={t('Программа не влияет на цену, только на описание и подбор блюд', 'პროგრამა ფასზე არ მოქმედებს, მხოლოდ აღწერასა და კერძების შერჩევაზე')}>
        <dl className="ad-pairs">{programs.map(x => <div key={x.id}><dt>{name(x.title)}</dt><dd style={{ fontWeight: 400 }}>{name(x.target)}</dd></div>)}</dl>
      </Card>
    </Page>
  );
};
