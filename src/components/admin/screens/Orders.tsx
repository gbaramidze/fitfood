'use client';

import React, { useMemo, useState } from 'react';
import { useAdmin } from '@/context/AdminContext';
import { SLOTS } from '@/components/order/orderData';
import { ORDER_PAY_METHOD, ORDER_PAY_STATUS, ORDER_STATUS, dayName, exact, num, pick, plural, timeName } from '@/lib/admin/labels';
import { FINISHED, canDeleteOrder } from '@/lib/admin/orders';
import { useNames, useSiteOrders, type OrderSaved, type SiteOrder } from '../data';
import { Badge, Btn, Card, Empty, Modal, Note, Page, SearchBox, Seg, Stat, Table, useFeedback, useSave, useT, type Col, type Tone } from '../ui';

const TONE: Record<string, Tone> = { new: 'warn', confirmed: 'info', active: 'good', completed: 'calm', cancelled: 'calm' };
const PAY_TONE: Record<string, Tone> = { paid: 'good', failed: 'bad', pending: 'warn', unpaid: 'warn' };

/** Stop-list and swaps are stored as lists of names or small objects. */
const words = (v: unknown): string => {
  if (!v) return '';
  if (typeof v === 'string' || typeof v === 'number') return String(v);
  if (Array.isArray(v)) return v.map(words).filter(Boolean).join(', ');
  return Object.entries(v as Record<string, unknown>).map(([k, x]) => `${k}: ${words(x)}`).join('; ');
};

/** The site adds the point on the map to the comment; it is shown as a link. Only coordinates are taken from the text. */
const OrderComment: React.FC<{ text: string }> = ({ text }) => {
  const { t } = useT();
  const at = /(?:\|\s*)?\p{Extended_Pictographic}\s*https:\/\/www\.google\.com\/maps\?q=(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/u.exec(text);
  const rest = (at ? text.replace(at[0], '') : text).trim();
  return <>{rest}{at && <a className="ad-sub" style={{ textDecoration: 'underline' }} href={`https://www.google.com/maps?q=${at[1]},${at[2]}`} target="_blank" rel="noreferrer">{t('Открыть на карте', 'რუკაზე გახსნა')}</a>}</>;
};

export const OrdersScreen: React.FC = () => {
  const { orders, state, reload, change, remove } = useSiteOrders();
  const { setActiveTab } = useAdmin();
  const { hallName } = useNames();
  const { t, lang } = useT();
  const { ask } = useFeedback();
  const { busy, save } = useSave();
  const [status, setStatus] = useState('all');
  const [query, setQuery] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const open = orders.find(o => o.id === openId);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    const digits = q.replace(/\D/g, '');
    return orders.filter(o => (status === 'all' || o.status === status) && (!q || `${o.id} ${o.customer_name} ${o.address}`.toLowerCase().includes(q) || (digits.length > 2 && o.phone.replace(/\D/g, '').includes(digits))));
  }, [orders, status, query]);
  const paid = orders.filter(o => o.payment_status === 'paid' && o.status !== 'cancelled');
  const waiting = orders.filter(o => o.payment_status !== 'paid' && o.status !== 'cancelled');
  const sum = (list: SiteOrder[]) => list.reduce((a, o) => a + Number(o.total || 0), 0);

  const payment = (o: SiteOrder) => <Badge tone={PAY_TONE[o.payment_status] || 'calm'}>{pick(ORDER_PAY_STATUS, o.payment_status, lang)}</Badge>;
  const cols: Col<SiteOrder>[] = [
    { id: 'id', head: t('Заказ', 'შეკვეთა'), tight: true, cell: o => <>{o.id}<span className="ad-sub">{timeName(o.created_at, lang)}</span></>, sort: o => o.created_at },
    { id: 'status', head: t('Состояние', 'სტატუსი'), cell: o => <Badge tone={TONE[o.status] || 'calm'}>{pick(ORDER_STATUS, o.status, lang)}</Badge>, sort: o => o.status },
    { id: 'client', head: t('Клиент', 'კლიენტი'), cell: o => <>{o.customer_name}<span className="ad-sub">{o.phone}</span></>, sort: o => o.customer_name },
    { id: 'ration', head: t('Рацион', 'რაციონი'), cell: o => <>{num(o.calories)} {t('ккал', 'კკალ')}, {o.days} {t('дн.', 'დღე')}<span className="ad-sub">{t(`с ${dayName(o.start_date, lang)}`, `${dayName(o.start_date, lang)}-დან`)}</span></>, sort: o => o.start_date },
    { id: 'pay', head: t('Оплата', 'გადახდა'), cell: o => <>{payment(o)}<span className="ad-sub">{pick(ORDER_PAY_METHOD, o.payment_method, lang)}</span></>, sort: o => o.payment_status },
    { id: 'total', head: t('Сумма', 'თანხა'), num: true, cell: o => exact(Number(o.total)), sort: o => Number(o.total) },
  ];

  const next: Record<string, { to: string; label: string } | undefined> = {
    new: { to: 'confirmed', label: t('Подтвердить заказ', 'შეკვეთის დადასტურება') },
    confirmed: { to: 'active', label: t('Начать доставку', 'მიწოდების დაწყება') },
    active: { to: 'completed', label: t('Завершить заказ', 'შეკვეთის დასრულება') },
  };
  const withKitchen = async (saved: Promise<OrderSaved>, partly?: string) => {
    const r = await saved;
    return r === 'kitchen' ? partly || t('Заказ сохранён, а карточка на кухне осталась прежней. Поправьте её в разделе «Клиенты» или на планшете.', 'შეკვეთა შენახულია, მაგრამ სამზარეულოს ბარათი იგივე დარჩა. შეასწორეთ «კლიენტებში» ან პლანშეტზე.') : r;
  };
  const move = (o: SiteOrder, to: string) => save(() => withKitchen(change(o.id, { status: to })), t(`Заказ ${o.id}: ${pick(ORDER_STATUS, to, 'ru').toLowerCase()}`, `შეკვეთა ${o.id}: ${pick(ORDER_STATUS, to, 'ka')}`));
  const cancel = async (o: SiteOrder) => {
    if (await ask({ title: t(`Отменить заказ ${o.id}?`, `გავაუქმოთ შეკვეთა ${o.id}?`), text: t(o.payment_status === 'paid' ? 'Кухня перестанет его готовить. Он уже оплачен: деньги сами не вернутся, возврат делается в банке.' : 'Клиенту сообщение не отправляется, позвоните сами.', o.payment_status === 'paid' ? 'სამზარეულო მის მომზადებას შეწყვეტს. უკვე გადახდილია: თანხა ავტომატურად არ დაბრუნდება, დაბრუნება ბანკში კეთდება.' : 'კლიენტს შეტყობინება არ ეგზავნება, დაურეკეთ.'), yes: t('Отменить заказ', 'შეკვეთის გაუქმება'), danger: true })) await move(o, 'cancelled');
  };
  const markPaid = async (o: SiteOrder) => {
    if (await ask({ title: t(`Деньги за ${o.id} получены?`, `${o.id}-ის თანხა მიღებულია?`), text: t(`${exact(Number(o.total))}, ${pick(ORDER_PAY_METHOD, o.payment_method, 'ru').toLowerCase()}. Новый заказ сразу станет подтверждённым и появится на кухне.`, `${exact(Number(o.total))}, ${pick(ORDER_PAY_METHOD, o.payment_method, 'ka')}. ახალი შეკვეთა მაშინვე დადასტურდება და სამზარეულოში გამოჩნდება.`), yes: t('Да, получены', 'დიახ, მიღებულია') })) {
      await save(() => withKitchen(change(o.id, { paid: true })), t('Оплата отмечена', 'გადახდა მონიშნულია'));
    }
  };
  const cardLeft = t('Из админки удалено, а карточка на кухне осталась. Удалите её на планшете кухни.', 'ადმინიდან წაიშალა, მაგრამ სამზარეულოს ბარათი დარჩა. წაშალეთ სამზარეულოს პლანშეტზე.');
  const drop = async (o: SiteOrder) => {
    const paidNow = o.payment_status === 'paid';
    const paying = o.payment_method === 'online' && o.payment_status === 'pending';
    const text = [
      t('Вернуть его будет нельзя. Он пропадёт и с планшета кухни, и из личного кабинета клиента.', 'დაბრუნება შეუძლებელი იქნება. შეკვეთა სამზარეულოს პლანშეტიდანაც და კლიენტის პირადი კაბინეტიდანაც გაქრება.'),
      paidNow && t(`Заказ оплачен (${exact(Number(o.paid_amount ?? o.total))}): запись об оплате тоже удалится, а деньги клиенту сами не вернутся.`, `შეკვეთა გადახდილია (${exact(Number(o.paid_amount ?? o.total))}): გადახდის ჩანაწერიც წაიშლება, თანხა კი კლიენტს ავტომატურად არ დაუბრუნდება.`),
      paying && t('Клиент открыл оплату картой и мог ещё не закончить.', 'კლიენტმა ბარათით გადახდა გახსნა და შესაძლოა ჯერ არ დაუსრულებია.'),
    ].filter(Boolean).join(' ');
    if (await ask({ title: t(`Удалить заказ ${o.id} навсегда?`, `წავშალოთ შეკვეთა ${o.id} სამუდამოდ?`), text, yes: t('Удалить навсегда', 'სამუდამოდ წაშლა'), danger: true })) {
      await save(() => withKitchen(remove([o.id]), cardLeft), t(`Заказ ${o.id} удалён`, `შეკვეთა ${o.id} წაიშალა`), t('Заказ не удалён. Проверьте интернет и повторите.', 'შეკვეთა არ წაიშალა. შეამოწმეთ ინტერნეტი და სცადეთ თავიდან.'));
    }
  };
  // paid ones are left out: each of them is a payment to look at, so they are deleted one by one
  const junk = status === 'cancelled' ? shown.filter(o => o.status === 'cancelled' && o.payment_status !== 'paid').slice(0, 200) : [];
  const dropJunk = async () => {
    const ids = junk.map(o => o.id);
    const n = `${ids.length} ${plural(ids.length, 'заказ', 'заказа', 'заказов')}`;
    if (await ask({ title: t(`Удалить ${n} навсегда?`, `წავშალოთ ${ids.length} შეკვეთა სამუდამოდ?`), text: t(`Вернуть их будет нельзя: ${ids.join(', ')}. Оплаченные останутся в списке.`, `დაბრუნება შეუძლებელი იქნება: ${ids.join(', ')}. გადახდილები სიაში დარჩება.`), yes: t('Удалить навсегда', 'სამუდამოდ წაშლა'), danger: true })) {
      await save(() => withKitchen(remove(ids), cardLeft), t(`Удалено: ${n}`, `წაიშალა ${ids.length} შეკვეთა`), t('Удалились не все заказы. Проверьте список и повторите.', 'ყველა შეკვეთა არ წაიშალა. შეამოწმეთ სია და სცადეთ თავიდან.'));
    }
  };
  const slot = (o: SiteOrder) => SLOTS.find(s => s.id === o.delivery_slot)?.time || o.delivery_slot || '';

  return (
    <Page title={t('Заказы сайта', 'საიტის შეკვეთები')} sub={t('Рационы, заказанные на сайте. Список обновляется сам раз в минуту.', 'საიტზე შეკვეთილი რაციონები. სია წუთში ერთხელ თავად ახლდება.')}>
      {state === 'error' && <Note tone="bad" action={<Btn small onClick={reload}>{t('Повторить', 'გამეორება')}</Btn>}>{t('Заказы не загрузились. Проверьте интернет.', 'შეკვეთები ვერ ჩაიტვირთა. შეამოწმეთ ინტერნეტი.')}</Note>}
      {state === 'not_configured' && <Note tone="warn">{t('На сервере не задан ключ ', 'სერვერზე არ არის მითითებული ')}<code>SUPABASE_SERVICE_ROLE_KEY</code>{t(', без него заказы прочитать нельзя.', ', მის გარეშე შეკვეთების წაკითხვა შეუძლებელია.')}</Note>}
      {state === 'loading' && <div className="ad-skeleton tall" />}
      {(state === 'ready' || orders.length > 0) && <>
        <div className="ad-stats">
          <Stat label={t('Новые', 'ახალი')} value={num(orders.filter(o => o.status === 'new').length)} note={t('ждут подтверждения', 'ელოდება დადასტურებას')} onClick={() => setStatus('new')} />
          <Stat label={t('Оплачено', 'გადახდილი')} value={exact(sum(paid))} note={t(`${paid.length} ${plural(paid.length, 'заказ', 'заказа', 'заказов')}`, `${paid.length} შეკვეთა`)} />
          <Stat label={t('Ждём оплату', 'გადახდის მოლოდინში')} value={exact(sum(waiting))} note={t(`${waiting.length} ${plural(waiting.length, 'заказ', 'заказа', 'заказов')}`, `${waiting.length} შეკვეთა`)} />
        </div>
        <Card flush>
          <div className="ad-card-head"><div className="ad-tools">
            <Seg label={t('Состояние', 'სტატუსი')} value={status} onChange={setStatus} options={[{ id: 'all', label: t('Все', 'ყველა'), count: orders.length }, ...Object.keys(ORDER_STATUS).map(id => ({ id, label: pick(ORDER_STATUS, id, lang), count: orders.filter(o => o.status === id).length }))]} />
            <SearchBox value={query} onChange={setQuery} placeholder={t('Имя, телефон или номер', 'სახელი, ტელეფონი ან ნომერი')} />
            {junk.length > 0 && <Btn kind="danger" busy={busy} onClick={dropJunk}>{t(`Удалить неоплаченные: ${junk.length}`, `გადაუხდელების წაშლა: ${junk.length}`)}</Btn>}
          </div></div>
          <Table cards label={t('Заказы сайта', 'საიტის შეკვეთები')} cols={cols} rows={shown} rowKey={o => o.id} onRow={o => setOpenId(o.id)} rowLabel={o => t(`Открыть заказ ${o.id}`, `შეკვეთის გახსნა ${o.id}`)}
            empty={orders.length === 0 ? <Empty title={t('Заказов с сайта пока нет', 'საიტიდან შეკვეთები ჯერ არ არის')} text={t('Как только клиент оформит рацион, заказ появится здесь.', 'როგორც კი კლიენტი რაციონს შეუკვეთავს, შეკვეთა აქ გამოჩნდება.')} /> : <Empty title={t('Таких заказов нет', 'ასეთი შეკვეთა არ არის')} action={<Btn onClick={() => { setStatus('all'); setQuery(''); }}>{t('Показать все', 'ყველას ჩვენება')}</Btn>} />} />
        </Card>
      </>}

      {open && (
        <Modal title={t(`Заказ ${open.id}`, `შეკვეთა ${open.id}`)} sub={timeName(open.created_at, lang)} onClose={() => setOpenId(null)}
          footer={<>
            {!FINISHED.includes(open.status) && <Btn kind="danger" disabled={busy} onClick={() => cancel(open)}>{t('Отменить заказ', 'შეკვეთის გაუქმება')}</Btn>}
            {open.payment_status !== 'paid' && open.payment_method !== 'online' && open.status !== 'cancelled' && <Btn disabled={busy} onClick={() => markPaid(open)}>{t('Отметить оплату', 'გადახდის მონიშვნა')}</Btn>}
            {FINISHED.includes(open.status) && <Btn busy={busy} onClick={() => move(open, 'confirmed')}>{t('Вернуть в работу', 'დაბრუნება სამუშაოში')}</Btn>}
            {next[open.status] && <Btn kind="primary" busy={busy} onClick={() => move(open, next[open.status]!.to)}>{next[open.status]!.label}</Btn>}
          </>}>
          <div className="ad-row"><Badge tone={TONE[open.status] || 'calm'}>{pick(ORDER_STATUS, open.status, lang)}</Badge>{payment(open)}</div>
          <dl className="ad-pairs">
            <div><dt>{t('Клиент', 'კლიენტი')}</dt><dd>{open.customer_name}</dd></div>
            <div><dt>{t('Телефон', 'ტელეფონი')}</dt><dd><a href={`tel:${open.phone.replace(/[^\d+]/g, '')}`} style={{ textDecoration: 'underline' }}>{open.phone}</a></dd></div>
            <div><dt>{t('Адрес', 'მისამართი')}</dt><dd>{open.address}{open.zone && <span className="ad-sub">{open.zone}</span>}</dd></div>
            <div><dt>{t('Рацион', 'რაციონი')}</dt><dd>{open.program_title && <>{open.program_title}<br /></>}{num(open.calories)} {t('ккал', 'კკალ')}, {open.days} {t('дн.', 'დღე')}</dd></div>
            <div><dt>{t('Первая доставка', 'პირველი მიწოდება')}</dt><dd>{dayName(open.start_date, lang, 'weekday')}{slot(open) && `, ${slot(open)}`}</dd></div>
            {words(open.stop_list) && <div><dt>{t('Не класть', 'არ ჩავდოთ')}</dt><dd>{words(open.stop_list)}</dd></div>}
            {words(open.swaps) && <div><dt>{t('Замены блюд', 'კერძების შეცვლა')}</dt><dd>{words(open.swaps)}</dd></div>}
            {open.comment && <div><dt>{t('Комментарий', 'კომენტარი')}</dt><dd><OrderComment text={open.comment} /></dd></div>}
            <div><dt>{t('Оплата', 'გადახდა')}</dt><dd>{pick(ORDER_PAY_METHOD, open.payment_method, lang)}{open.pay_point_id && <span className="ad-sub">{hallName(open.pay_point_id)}</span>}{open.payment_code && <span className="ad-sub">{t('код', 'კოდი')} {open.payment_code}</span>}{open.paid_at && <span className="ad-sub">{timeName(open.paid_at, lang)}</span>}</dd></div>
            <div><dt>{t('Доставка', 'მიწოდება')}</dt><dd>{Number(open.delivery_fee) ? exact(Number(open.delivery_fee)) : t('бесплатно', 'უფასო')}</dd></div>
            <div className="total"><dt>{t('Сумма', 'თანხა')}</dt><dd>{exact(Number(open.total))}</dd></div>
          </dl>
          <div className="ad-row">
            <Btn onClick={() => setActiveTab('clients')}>{t('Открыть клиентов', 'კლიენტების გახსნა')}</Btn>
            {canDeleteOrder(open) && <Btn kind="danger" disabled={busy} onClick={() => drop(open)}>{t('Удалить заказ', 'შეკვეთის წაშლა')}</Btn>}
          </div>
          {!canDeleteOrder(open) && <span className="ad-sub">{t('Оплаченный заказ можно удалить, когда он завершён или отменён.', 'გადახდილი შეკვეთის წაშლა შეიძლება დასრულების ან გაუქმების შემდეგ.')}</span>}
        </Modal>
      )}
    </Page>
  );
};
