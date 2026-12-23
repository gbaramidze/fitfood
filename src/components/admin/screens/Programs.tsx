'use client';

import React, { useMemo, useState } from 'react';
import { useAdmin } from '@/context/AdminContext';
import { DISCOUNT, DURATIONS, dayCost, kitchenWork, rationPrice } from '@/components/order/orderData';
import { programs } from '@/data/programs';
import { money, num } from '@/lib/admin/labels';
import { foodPerDay, rationMoney } from '@/lib/admin/rations';
import { useRationDishes } from '@/lib/rationDishesService';
import { enabledOptions } from '@/lib/rationOptions';
import { buildMenu } from '@/lib/rationRotation';
import { Card, Note, Page, Seg, Table, useT, type Col } from '../ui';

type Row = ReturnType<typeof enabledOptions>[number];
const MENU_DAYS = 28;

/** Read-only: the prices are worked out by the same function the site charges with. */
export const ProgramsScreen: React.FC = () => {
  const { t, name } = useT();
  const { dishes } = useAdmin();
  const { dishes: menu, status } = useRationDishes();
  const [show, setShow] = useState<'total' | 'day'>('total');

  // the dishes the site will really put into each ration over the next weeks, at their cost prices
  const food = useMemo(() => {
    const cost = new Map(dishes.map(d => [d.id, d.costPrice]));
    const now = new Date();
    const days = Array.from({ length: MENU_DAYS }, (_, i) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + i));
    return new Map(enabledOptions().map(o => [o.cal, menu.length ? foodPerDay(days.map(d => buildMenu(d, o.meals, menu, o.cal).map(m => m.dish.id)), id => cost.get(id)) : null]));
  }, [dishes, menu]);
  const noCost = useMemo(() => {
    const known = new Set(dishes.filter(d => d.costPrice > 0).map(d => d.id));
    return menu.filter(d => !known.has(d.id)).length;
  }, [dishes, menu]);
  const costOf = (o: Row) => {
    const f = food.get(o.cal);
    return f == null ? dayCost(o.meals) : f + kitchenWork(o.meals);
  };
  const cols: Col<Row>[] = [
    { id: 'cal', head: t('Калории', 'კალორია'), cell: o => <b>{num(o.cal)} {t('ккал', 'კკალ')}</b> },
    { id: 'meals', head: t('Блюд в день', 'კერძი დღეში'), num: true, cell: o => o.meals },
    ...DURATIONS.map(({ days }): Col<Row> => ({
      id: String(days),
      head: `${days} ${t(days === 2 ? 'дня' : 'дней', 'დღე')}${DISCOUNT[days] ? `, −${Math.round(DISCOUNT[days] * 100)}%` : ''}`,
      num: true,
      cell: o => {
        const n = show === 'total' ? days : 1;
        const m = rationMoney((rationPrice(o.meals, o.cal, days) / days) * n, costOf(o) * n);
        const digits = show === 'total' ? 0 : 1;
        return <>
          <b>{money(m.price, digits)}</b>
          <span className="ad-sub">{t('расход', 'ხარჯი')} {money(m.cost, digits)}</span>
          <span className="ad-sub" style={{ color: `var(--${m.left < 0 ? 'bad' : Math.round(m.share * 100) < 10 ? 'warn' : 'good'})` }}>{t('доход', 'მოგება')} {money(m.left, digits)}, {num(m.share * 100)}%</span>
        </>;
      },
    })),
    {
      id: 'cost', head: t('Расход в день', 'ხარჯი დღეში'), num: true,
      cell: o => {
        const f = food.get(o.cal);
        return <>{money(costOf(o), 1)}{f != null && <><span className="ad-sub">{t('продукты', 'პროდუქტი')} {money(f, 1)}</span><span className="ad-sub">{t('кухня', 'სამზარეულო')} {money(kitchenWork(o.meals), 1)}</span></>}</>;
      },
    },
  ];
  return (
    <Page title={t('Рационы', 'რაციონები')} sub={t('Цены, которые сейчас видит и платит клиент на сайте.', 'ფასები, რომლებსაც ახლა კლიენტი ხედავს და იხდის საიტზე.')}>
      <Note>{t('Здесь только просмотр. Цены считаются по формуле в коде сайта, поэтому менять их нужно там: иначе клиент увидит одну цену, а спишется другая.', 'აქ მხოლოდ ნახვაა. ფასები საიტის კოდში ფორმულით ითვლება, ამიტომ იქ უნდა შეიცვალოს: სხვაგვარად კლიენტი ერთ ფასს დაინახავს და მეორე ჩამოეჭრება.')}</Note>
      {status === 'error' && <Note tone="warn">{t('Меню рационов не загрузилось, поэтому расход взят средний. Проверьте интернет и обновите страницу.', 'რაციონების მენიუ ვერ ჩაიტვირთა, ამიტომ ხარჯი საშუალოა. შეამოწმეთ ინტერნეტი და განაახლეთ გვერდი.')}</Note>}
      {noCost > 0 && dishes.length > 0 && <Note tone="warn">{t(`Себестоимость не указана у ${noCost} из ${menu.length} блюд рационов, для них взята средняя. Впишите её в «Меню и СТОП», и расход станет точнее.`, `თვითღირებულება არ აქვს რაციონების ${menu.length} კერძიდან ${noCost}-ს, მათთვის საშუალოა აღებული. ჩაწერეთ «მენიუ და სტოპში» და ხარჯი უფრო ზუსტი გახდება.`)}</Note>}
      <Card flush title={t('Цены, расход и доход', 'ფასები, ხარჯი და მოგება')} sub={t('Расход примерный: себестоимость блюд из меню на 4 недели и работа кухни. Доход: цена минус расход. Доставка, комиссия банка и налоги не вычтены.', 'ხარჯი მიახლოებითია: 4 კვირის მენიუს კერძების თვითღირებულება და სამზარეულოს შრომა. მოგება: ფასს გამოკლებული ხარჯი. მიწოდება, ბანკის საკომისიო და გადასახადები გამოკლებული არ არის.')} actions={<Seg<'total' | 'day'> label={t('Цена', 'ფასი')} value={show} onChange={setShow} options={[{ id: 'total', label: t('За весь срок', 'მთელ ვადაზე') }, { id: 'day', label: t('За день', 'დღეში') }]} />}>
        <Table cards label={t('Цены рационов', 'რაციონების ფასები')} cols={cols} rows={enabledOptions()} rowKey={o => String(o.cal)} empty={null} />
      </Card>
      <Card title={t('Программы', 'პროგრამები')} sub={t('Программа не влияет на цену, только на описание и подбор блюд', 'პროგრამა ფასზე არ მოქმედებს, მხოლოდ აღწერასა და კერძების შერჩევაზე')}>
        <dl className="ad-pairs">{programs.map(x => <div key={x.id}><dt>{name(x.title)}</dt><dd style={{ fontWeight: 400 }}>{name(x.target)}</dd></div>)}</dl>
      </Card>
    </Page>
  );
};
