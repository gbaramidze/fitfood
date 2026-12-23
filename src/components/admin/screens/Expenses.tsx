'use client';

import React, { useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import { useAdmin } from '@/context/AdminContext';
import { cookBonus } from '@/lib/admin/cookBonus';
import { salaryTotal } from '@/lib/admin/finance';
import { EXPENSES, EXPENSE_PAYMENTS, ROLES, dayName, exact, money, num, pick } from '@/lib/admin/labels';
import { inRange, periodRange } from '@/lib/admin/time';
import type { AdminExpense, AdminSalary, EmployeeRole, ExpenseCategory } from '@/types/admin';
import { Bars } from '../charts';
import { useNames } from '../data';
import { Badge, Btn, Card, Empty, Field, FieldSelect, Modal, NumberInput, Page, PeriodPicker, Seg, Stat, Table, rangeName, rangeOf, startPeriod, todayKey, useFeedback, useSave, useT, type Col } from '../ui';

type ExpenseDraft = Omit<AdminExpense, 'id' | 'amount' | 'createdAt'> & { id?: string; amount: string };
type SalaryDraft = Omit<AdminSalary, 'id' | 'totalToPay' | 'monthlySalary' | 'shiftsCount' | 'bonus' | 'deductions'> & { id?: string; monthlySalary: string; shiftsCount: string; bonus: string; deductions: string };
const text = (v: number | undefined) => (v ? String(v) : '');

export const ExpensesScreen: React.FC = () => {
  const { t } = useT();
  const [tab, setTab] = useState<'expenses' | 'salaries'>('expenses');
  const [adding, setAdding] = useState(false);
  return (
    <Page title={t('Расходы и зарплаты', 'ხარჯები და ხელფასები')} actions={<Btn kind="primary" icon={<Plus size={17} aria-hidden />} onClick={() => setAdding(true)}>{tab === 'expenses' ? t('Добавить расход', 'ხარჯის დამატება') : t('Добавить сотрудника', 'თანამშრომლის დამატება')}</Btn>}>
      <div><Seg<'expenses' | 'salaries'> label={t('Раздел', 'სექცია')} value={tab} onChange={v => { setTab(v); setAdding(false); }} options={[{ id: 'expenses', label: t('Расходы', 'ხარჯები') }, { id: 'salaries', label: t('Зарплаты', 'ხელფასები') }]} /></div>
      {tab === 'expenses' ? <Expenses adding={adding} done={() => setAdding(false)} /> : <Salaries adding={adding} done={() => setAdding(false)} />}
    </Page>
  );
};

const Expenses: React.FC<{ adding: boolean; done: () => void }> = ({ adding, done }) => {
  const { expenses, points, saveExpense, deleteExpense } = useAdmin();
  const { t, lang, name } = useT();
  const { ask } = useFeedback();
  const { busy, save } = useSave();
  const { hallName } = useNames();
  const [period, setPeriod] = useState(() => startPeriod('month'));
  const [draft, setDraft] = useState<ExpenseDraft | null>(null);
  const range = rangeOf(period);
  const blank: ExpenseDraft = { title: '', category: 'rent', amount: '', date: todayKey(), pointId: 'hq', paymentMethod: 'bank', notes: '' };
  const d = draft || (adding ? blank : null);
  const set = (patch: Partial<ExpenseDraft>) => setDraft({ ...(d || blank), ...patch });
  const close = () => { setDraft(null); done(); };

  const rows = expenses.filter(e => inRange(e.date, range));
  const total = rows.reduce((a, e) => a + e.amount, 0);
  const byCategory = Object.keys(EXPENSES).map(key => ({ key, name: pick(EXPENSES, key, lang), value: rows.filter(e => (EXPENSES[e.category] ? e.category : 'other') === key).reduce((a, e) => a + e.amount, 0) })).filter(c => c.value > 0).sort((a, b) => b.value - a.value);
  const place = (id: string) => (id === 'hq' ? t('Общие', 'საერთო') : hallName(id));

  const cols: Col<AdminExpense>[] = [
    { id: 'title', head: t('Расход', 'ხარჯი'), cell: e => <>{e.title}{e.notes && <span className="ad-sub">{e.notes}</span>}</>, sort: e => e.title, foot: t('Итого', 'ჯამი') },
    { id: 'date', head: t('Дата', 'თარიღი'), cell: e => dayName(e.date, lang), sort: e => e.date },
    { id: 'cat', head: t('Вид', 'სახე'), cell: e => pick(EXPENSES, e.category, lang), sort: e => pick(EXPENSES, e.category, lang) },
    { id: 'where', head: t('Куда относится', 'რას ეკუთვნის'), cell: e => place(e.pointId), sort: e => place(e.pointId) },
    { id: 'pay', head: t('Оплата', 'გადახდა'), cell: e => pick(EXPENSE_PAYMENTS, e.paymentMethod, lang), sort: e => e.paymentMethod },
    { id: 'sum', head: t('Сумма', 'თანხა'), num: true, cell: e => exact(e.amount), sort: e => e.amount, foot: exact(total) },
  ];
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (d && (await save(() => saveExpense({ ...d, title: d.title.trim(), amount: Number(d.amount) }), t('Расход сохранён', 'ხარჯი შენახულია')))) close();
  };
  const remove = async () => {
    if (d?.id && (await ask({ title: t(`Удалить расход «${d.title}»?`, `წავშალოთ ხარჯი «${d.title}»?`), text: t('Вернуть его будет нельзя.', 'აღდგენა შეუძლებელია.'), yes: t('Удалить расход', 'ხარჯის წაშლა'), danger: true })) && (await save(() => deleteExpense(d.id!), t('Расход удалён', 'ხარჯი წაიშალა')))) close();
  };

  return (
    <>
      <div className="ad-tools"><PeriodPicker value={period} onChange={setPeriod} /></div>
      <div className={byCategory.length ? 'ad-grid side' : 'ad-grid'}>
        <Card flush title={rangeName(range, lang)} sub={t(`Всего ${money(total)}`, `სულ ${money(total)}`)}>
          <Table cards label={t('Расходы', 'ხარჯები')} cols={cols} rows={rows} rowKey={e => e.id} onRow={e => setDraft({ ...e, amount: String(e.amount) })} rowLabel={e => t(`Изменить: ${e.title}`, `შეცვლა: ${e.title}`)}
            empty={<Empty title={t('Расходов за эти даты нет', 'ამ თარიღებში ხარჯები არ არის')} text={t('Записывайте аренду, коммунальные, рекламу: они вычтутся из прибыли в «Отчётах».', 'ჩაწერეთ იჯარა, კომუნალური, რეკლამა: ისინი «ანგარიშებში» მოგებას გამოაკლდება.')} />} />
        </Card>
        {byCategory.length > 0 && <Card title={t('На что ушло', 'რაში დაიხარჯა')}><Bars rows={byCategory} format={v => money(v)} /></Card>}
      </div>
      {d && (
        <Modal title={d.id ? t('Изменить расход', 'ხარჯის შეცვლა') : t('Новый расход', 'ახალი ხარჯი')} onClose={close} footer={<>
          {d.id && <Btn kind="danger" disabled={busy} onClick={remove}>{t('Удалить', 'წაშლა')}</Btn>}
          <Btn onClick={close}>{t('Отмена', 'გაუქმება')}</Btn>
          <Btn kind="primary" type="submit" form="expense" busy={busy}>{t('Сохранить расход', 'ხარჯის შენახვა')}</Btn>
        </>}>
          <form id="expense" className="ad-form" onSubmit={submit}>
            <Field label={t('Что оплатили', 'რა გადავიხადეთ')} wide><input className="ad-input" required value={d.title} onChange={e => set({ title: e.target.value })} placeholder={t('Контейнеры, 5000 шт.', 'კონტეინერები, 5000 ცალი')} /></Field>
            <Field label={t('Сумма, ₾', 'თანხა, ₾')}><NumberInput required min={0.01} step="0.01" value={d.amount} onChange={amount => set({ amount })} /></Field>
            <Field label={t('Дата', 'თარიღი')}><input className="ad-input" type="date" required value={d.date} onChange={e => set({ date: e.target.value })} /></Field>
            <Field label={t('Вид расхода', 'ხარჯის სახე')}><FieldSelect value={d.category} onChange={v => set({ category: v as ExpenseCategory })} options={Object.keys(EXPENSES).map(id => ({ id, label: pick(EXPENSES, id, lang) }))} /></Field>
            <Field label={t('Чем оплатили', 'რით გადავიხადეთ')}><FieldSelect value={d.paymentMethod} onChange={v => set({ paymentMethod: v as AdminExpense['paymentMethod'] })} options={Object.keys(EXPENSE_PAYMENTS).map(id => ({ id, label: pick(EXPENSE_PAYMENTS, id, lang) }))} /></Field>
            <Field label={t('Куда относится', 'რას ეკუთვნის')} wide><FieldSelect value={d.pointId} onChange={pointId => set({ pointId })} options={[{ id: 'hq', label: t('Общие расходы', 'საერთო ხარჯი') }, ...points.map(x => ({ id: x.id, label: name(x.name) }))]} /></Field>
            <Field label={t('Заметка (необязательно)', 'შენიშვნა (არასავალდებულო)')} wide><input className="ad-input" value={d.notes || ''} onChange={e => set({ notes: e.target.value })} /></Field>
          </form>
        </Modal>
      )}
    </>
  );
};

const Salaries: React.FC<{ adding: boolean; done: () => void }> = ({ adding, done }) => {
  const { salaries, sales, dishes, saveSalary, deleteSalary } = useAdmin();
  const { t, lang } = useT();
  const { ask } = useFeedback();
  const { busy, save } = useSave();
  const [draft, setDraft] = useState<SalaryDraft | null>(null);
  const [when, setWhen] = useState<'month' | 'last_month' | 'all'>('month');
  const blank: SalaryDraft = { employeeName: '', role: 'cook', phone: '', monthlySalary: '', shiftsCount: '', bonus: '', deductions: '', paymentStatus: 'pending', notes: '' };
  const d = draft || (adding ? blank : null);
  const set = (patch: Partial<SalaryDraft>) => setDraft({ ...(d || blank), ...patch });
  const close = () => { setDraft(null); done(); };
  const numbers = (x: SalaryDraft) => ({ monthlySalary: Number(x.monthlySalary) || 0, shiftsCount: Number(x.shiftsCount) || 0, bonus: Number(x.bonus) || 0, deductions: Number(x.deductions) || 0 });

  const range = when === 'all' ? null : periodRange(when, todayKey());
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const cook = useMemo(() => cookBonus(sales, dishes, range), [sales, dishes, range?.from, range?.to]);
  const cooks = salaries.filter(s => s.role === 'cook' || s.role === 'chef');
  const total = salaries.reduce((a, s) => a + s.totalToPay, 0);
  const due = salaries.filter(s => s.paymentStatus !== 'paid').reduce((a, s) => a + s.totalToPay, 0);

  const pay = async (s: AdminSalary) => {
    if (await ask({ title: t(`Зарплата выдана: ${s.employeeName}?`, `ხელფასი გაიცა: ${s.employeeName}?`), text: t(`${exact(s.totalToPay)}. Здесь это только отметка, деньги никуда не переводятся.`, `${exact(s.totalToPay)}. ეს მხოლოდ აღნიშვნაა, თანხა არსად ირიცხება.`), yes: t('Да, выдана', 'დიახ, გაიცა') })) {
      await save(() => saveSalary({ ...s, paymentStatus: 'paid', lastPaidDate: todayKey() }), t('Отмечено', 'მონიშნულია'));
    }
  };
  const giveBonus = async (s: AdminSalary) => {
    if (await ask({ title: t(`Бонус ${exact(cook.cookCommission)} для ${s.employeeName}?`, `ბონუსი ${exact(cook.cookCommission)}: ${s.employeeName}?`), text: t(`Сейчас записан бонус ${exact(s.bonus)}. Он заменится на новый.`, `ახლა ჩაწერილია ბონუსი ${exact(s.bonus)}. ის ახლით შეიცვლება.`), yes: t('Записать бонус', 'ბონუსის ჩაწერა') })) {
      await save(() => saveSalary({ ...s, bonus: cook.cookCommission }), t('Бонус записан', 'ბონუსი ჩაიწერა'));
    }
  };
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (d && (await save(() => saveSalary({ ...d, ...numbers(d), employeeName: d.employeeName.trim(), lastPaidDate: d.paymentStatus === 'paid' ? d.lastPaidDate || todayKey() : d.lastPaidDate }), t('Сотрудник сохранён', 'თანამშრომელი შენახულია')))) close();
  };
  const remove = async () => {
    if (d?.id && (await ask({ title: t(`Удалить «${d.employeeName}» из ведомости?`, `წავშალოთ «${d.employeeName}» უწყისიდან?`), text: t('Вернуть запись будет нельзя.', 'ჩანაწერის აღდგენა შეუძლებელია.'), yes: t('Удалить сотрудника', 'თანამშრომლის წაშლა'), danger: true })) && (await save(() => deleteSalary(d.id!), t('Запись удалена', 'ჩანაწერი წაიშალა')))) close();
  };

  const cols: Col<AdminSalary>[] = [
    { id: 'n', head: t('Сотрудник', 'თანამშრომელი'), cell: s => <>{s.employeeName}<span className="ad-sub">{pick(ROLES, s.role, lang)}{s.phone && `, ${s.phone}`}</span></>, sort: s => s.employeeName, foot: t('Итого', 'ჯამი') },
    { id: 'm', head: t('Оклад', 'განაკვეთი'), num: true, cell: s => exact(s.monthlySalary), sort: s => s.monthlySalary, foot: exact(salaries.reduce((a, s) => a + s.monthlySalary, 0)) },
    { id: 's', head: t('Смен', 'ცვლა'), num: true, cell: s => (s.shiftsCount ? num(s.shiftsCount) : ''), sort: s => s.shiftsCount || 0 },
    { id: 'b', head: t('Бонус', 'ბონუსი'), num: true, cell: s => exact(s.bonus), sort: s => s.bonus, foot: exact(salaries.reduce((a, s) => a + s.bonus, 0)) },
    { id: 'x', head: t('Удержано', 'დაკავებული'), num: true, cell: s => exact(s.deductions), sort: s => s.deductions },
    { id: 't', head: t('К выдаче', 'გასაცემი'), num: true, cell: s => <b>{exact(s.totalToPay)}</b>, sort: s => s.totalToPay, foot: exact(total) },
    { id: 'st', head: t('Состояние', 'სტატუსი'), cell: s => (s.paymentStatus === 'paid' ? <Badge tone="good">{t('Выдана', 'გაცემულია')}{s.lastPaidDate && ` ${dayName(s.lastPaidDate, lang)}`}</Badge> : <Btn small disabled={busy} onClick={e => { e.stopPropagation(); pay(s); }}>{t('Отметить выдачу', 'გაცემის მონიშვნა')}</Btn>), sort: s => s.paymentStatus },
  ];

  return (
    <>
      <div className="ad-stats">
        <Stat label={t('Всего к выдаче', 'სულ გასაცემი')} value={money(total)} note={t(`${salaries.length} сотр.`, `${salaries.length} თანამშრ.`)} />
        <Stat label={t('Ещё не выдано', 'ჯერ არ გაცემულა')} value={money(due)} />
      </div>
      <Card title={t('Бонус повара 5%', 'მზარეულის ბონუსი 5%')} sub={t('От полной цены проданных блюд, напитки не входят', 'გაყიდული კერძების სრული ფასიდან, სასმელების გარეშე')} actions={<Seg<'month' | 'last_month' | 'all'> label={t('Период', 'პერიოდი')} value={when} onChange={setWhen} options={[{ id: 'month', label: t('Этот месяц', 'ეს თვე') }, { id: 'last_month', label: t('Прошлый месяц', 'წინა თვე') }, { id: 'all', label: t('Всё время', 'მთელი დრო') }]} />}>
        <dl className="ad-pairs">
          <div><dt>{t('Блюда кухни по полной цене', 'სამზარეულოს კერძები სრული ფასით')}, {num(cook.cookUnits)} {t('порц.', 'ულ.')}</dt><dd>{exact(cook.cookGross)}</dd></div>
          <div className="total"><dt>{t('Бонус', 'ბონუსი')}</dt><dd>{exact(cook.cookCommission)}</dd></div>
        </dl>
        {cooks.length > 0 ? <div className="ad-row" style={{ marginTop: 12 }}>{cooks.map(s => <Btn key={s.id} disabled={busy || cook.cookCommission <= 0} onClick={() => giveBonus(s)}>{t(`Записать бонус: ${s.employeeName}`, `ბონუსის ჩაწერა: ${s.employeeName}`)}</Btn>)}</div> : <p className="ad-muted" style={{ marginTop: 10 }}>{t('Добавьте повара в ведомость, чтобы записать ему бонус.', 'ბონუსის ჩასაწერად დაამატეთ მზარეული უწყისში.')}</p>}
      </Card>
      <Card flush title={t('Ведомость', 'უწყისი')}>
        <Table cards label={t('Зарплаты', 'ხელფასები')} cols={cols} rows={salaries} rowKey={s => s.id} onRow={s => setDraft({ ...s, monthlySalary: text(s.monthlySalary), shiftsCount: text(s.shiftsCount), bonus: text(s.bonus), deductions: text(s.deductions) })} rowLabel={s => t(`Изменить: ${s.employeeName}`, `შეცვლა: ${s.employeeName}`)} empty={<Empty title={t('Ведомость пустая', 'უწყისი ცარიელია')} text={t('Добавьте сотрудников кнопкой наверху.', 'დაამატეთ თანამშრომლები ზედა ღილაკით.')} />} />
      </Card>
      {d && (
        <Modal title={d.id ? d.employeeName : t('Новый сотрудник', 'ახალი თანამშრომელი')} onClose={close} footer={<>
          <span className="ad-muted" style={{ marginRight: 'auto', alignSelf: 'center' }}>{t('К выдаче', 'გასაცემი')} <b>{exact(salaryTotal(numbers(d)))}</b></span>
          {d.id && <Btn kind="danger" disabled={busy} onClick={remove}>{t('Удалить', 'წაშლა')}</Btn>}
          <Btn onClick={close}>{t('Отмена', 'გაუქმება')}</Btn>
          <Btn kind="primary" type="submit" form="salary" busy={busy}>{t('Сохранить сотрудника', 'თანამშრომლის შენახვა')}</Btn>
        </>}>
          <form id="salary" className="ad-form" onSubmit={submit}>
            <Field label={t('Имя', 'სახელი')}><input className="ad-input" required value={d.employeeName} onChange={e => set({ employeeName: e.target.value })} /></Field>
            <Field label={t('Должность', 'პოზიცია')}><FieldSelect value={d.role} onChange={v => set({ role: v as EmployeeRole })} options={Object.keys(ROLES).map(id => ({ id, label: pick(ROLES, id, lang) }))} /></Field>
            <Field label={t('Телефон', 'ტელეფონი')}><input className="ad-input" type="tel" value={d.phone} onChange={e => set({ phone: e.target.value })} /></Field>
            <Field label={t('Смен в месяце', 'ცვლა თვეში')}><NumberInput step="1" value={d.shiftsCount} onChange={shiftsCount => set({ shiftsCount })} /></Field>
            <Field label={t('Оклад, ₾', 'განაკვეთი, ₾')}><NumberInput required step="0.01" value={d.monthlySalary} onChange={monthlySalary => set({ monthlySalary })} /></Field>
            <Field label={t('Бонус, ₾', 'ბონუსი, ₾')}><NumberInput step="0.01" value={d.bonus} onChange={bonus => set({ bonus })} /></Field>
            <Field label={t('Удержано, ₾', 'დაკავებული, ₾')}><NumberInput step="0.01" value={d.deductions} onChange={deductions => set({ deductions })} /></Field>
            <Field label={t('Состояние', 'სტატუსი')}><FieldSelect value={d.paymentStatus} onChange={v => set({ paymentStatus: v as AdminSalary['paymentStatus'] })} options={[{ id: 'pending', label: t('Ещё не выдана', 'ჯერ არ გაცემულა') }, { id: 'paid', label: t('Выдана', 'გაცემულია') }]} /></Field>
            <Field label={t('Заметка (необязательно)', 'შენიშვნა (არასავალდებულო)')} wide><input className="ad-input" value={d.notes || ''} onChange={e => set({ notes: e.target.value })} /></Field>
          </form>
        </Modal>
      )}
    </>
  );
};
