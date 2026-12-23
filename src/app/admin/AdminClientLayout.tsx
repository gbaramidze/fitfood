'use client';

import React, { useEffect, useState } from 'react';
import {
  BarChart3, Boxes, ChefHat, ExternalLink, LayoutDashboard, LogOut, MapPin, Menu, Receipt, RefreshCw, Salad, ShoppingBag, Trash2, Truck, Users, UtensilsCrossed, Wallet,
} from 'lucide-react';
import { AdminProvider, useAdmin, type AdminTab } from '@/context/AdminContext';
import { LanguageSwitch } from '@/components/admin/AdminLogin';
import { SiteOrdersProvider, useSiteOrders } from '@/components/admin/data';
import { Btn, FeedbackProvider, useT } from '@/components/admin/ui';
import { OverviewScreen } from '@/components/admin/screens/Overview';
import { StockScreen } from '@/components/admin/screens/Stock';
import { ForecastScreen } from '@/components/admin/screens/Forecast';
import { ReportsScreen } from '@/components/admin/screens/Reports';
import { SalesScreen } from '@/components/admin/screens/Sales';
import { OrdersScreen } from '@/components/admin/screens/Orders';
import { ClientsScreen } from '@/components/admin/screens/Clients';
import { TransfersScreen } from '@/components/admin/screens/Transfers';
import { WriteOffsScreen } from '@/components/admin/screens/WriteOffs';
import { ExpensesScreen } from '@/components/admin/screens/Expenses';
import { DishesScreen } from '@/components/admin/screens/Dishes';
import { ProgramsScreen } from '@/components/admin/screens/Programs';
import { PointsScreen } from '@/components/admin/screens/Points';
import { timeName, type Pair } from '@/lib/admin/labels';
import type { AdminDish, AdminExpense, AdminSalary } from '@/types/admin';
import type { PartnerPoint, PartnerSale } from '@/types/partner';

interface Section { id: AdminTab; label: Pair; Icon: typeof Boxes; Screen: React.FC }

const MENU: { title: Pair; items: Section[] }[] = [
  {
    title: ['Каждый день', 'ყოველდღე'],
    items: [
      { id: 'overview', label: ['Обзор', 'მიმოხილვა'], Icon: LayoutDashboard, Screen: OverviewScreen },
      { id: 'orders', label: ['Заказы сайта', 'საიტის შეკვეთები'], Icon: ShoppingBag, Screen: OrdersScreen },
      { id: 'clients', label: ['Клиенты', 'კლიენტები'], Icon: Users, Screen: ClientsScreen },
      { id: 'stock', label: ['Наличие', 'ნაშთები'], Icon: Boxes, Screen: StockScreen },
      { id: 'forecast', label: ['Прогноз', 'პროგნოზი'], Icon: ChefHat, Screen: ForecastScreen },
    ],
  },
  {
    title: ['Учёт', 'აღრიცხვა'],
    items: [
      { id: 'sales', label: ['Продажи', 'გაყიდვები'], Icon: Receipt, Screen: SalesScreen },
      { id: 'reports', label: ['Отчёты', 'ანგარიშები'], Icon: BarChart3, Screen: ReportsScreen },
      { id: 'transfers', label: ['Поставки', 'მიწოდებები'], Icon: Truck, Screen: TransfersScreen },
      { id: 'writeoffs', label: ['Списания', 'ჩამოწერები'], Icon: Trash2, Screen: WriteOffsScreen },
      { id: 'expenses', label: ['Расходы и зарплаты', 'ხარჯები და ხელფასები'], Icon: Wallet, Screen: ExpensesScreen },
    ],
  },
  {
    title: ['Настройка', 'პარამეტრები'],
    items: [
      { id: 'dishes', label: ['Меню и СТОП', 'მენიუ და სტოპი'], Icon: UtensilsCrossed, Screen: DishesScreen },
      { id: 'programs', label: ['Рационы', 'რაციონები'], Icon: Salad, Screen: ProgramsScreen },
      { id: 'points', label: ['Точки', 'წერტილები'], Icon: MapPin, Screen: PointsScreen },
    ],
  },
];
const SECTIONS = MENU.flatMap(g => g.items);
const fromHash = () => SECTIONS.find(s => `#${s.id}` === window.location.hash)?.id;

const Shell: React.FC = () => {
  const { activeTab, setActiveTab, updatedAt, refresh } = useAdmin();
  const { orders } = useSiteOrders();
  const { t, p, lang } = useT();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const fresh = orders.filter(o => o.status === 'new').length;
  const current = SECTIONS.find(s => s.id === activeTab) || SECTIONS[0];

  // the address remembers the section: reload and the Back button work
  useEffect(() => {
    const read = () => setActiveTab(fromHash() || 'overview');
    window.addEventListener('hashchange', read);
    return () => window.removeEventListener('hashchange', read);
  }, [setActiveTab]);
  useEffect(() => {
    if ((fromHash() || 'overview') !== activeTab) window.location.hash = activeTab;
    window.scrollTo(0, 0);
  }, [activeTab]);
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [open]);

  const logout = async () => {
    await fetch('/api/admin/logout', { method: 'POST' }).catch(() => null);
    window.location.reload();
  };

  return (
    <div className="ad-shell">
      <div className="ad-top">
        <Btn kind="quiet" onClick={() => setOpen(true)} aria-label={t('Открыть меню', 'მენიუს გახსნა')} aria-expanded={open} icon={<Menu size={22} aria-hidden />} />
        <b>{p(current.label)}</b>
        {fresh > 0 && activeTab !== 'orders' && <Btn small onClick={() => setActiveTab('orders')}>{t(`Новых заказов: ${fresh}`, `ახალი შეკვეთა: ${fresh}`)}</Btn>}
      </div>
      {open && <div className="ad-scrim" onClick={() => setOpen(false)} />}
      <nav className={`ad-side${open ? ' open' : ''}`} aria-label={t('Разделы админки', 'ადმინის სექციები')}>
        <div className="ad-brand">FITNESS FOOD<small>{t('Админка', 'ადმინისტრირება')}</small></div>
        {MENU.map(g => (
          <React.Fragment key={g.title[0]}>
            <div className="ad-nav-group">{p(g.title)}</div>
            {g.items.map(({ id, label, Icon }) => (
              <button key={id} type="button" className="ad-nav" aria-current={id === activeTab ? 'page' : undefined} onClick={() => { setActiveTab(id); setOpen(false); }}>
                <Icon size={18} aria-hidden />
                <span>{p(label)}</span>
                {id === 'orders' && fresh > 0 && <b aria-label={t(`новых: ${fresh}`, `ახალი: ${fresh}`)}>{fresh}</b>}
              </button>
            ))}
          </React.Fragment>
        ))}
        <div className="ad-side-foot">
          <LanguageSwitch />
          <button type="button" className="ad-nav" disabled={busy} onClick={async () => { setBusy(true); await refresh(); setBusy(false); }}>
            <RefreshCw size={18} className={busy ? 'ad-spin' : undefined} aria-hidden />
            <span>{t('Обновить данные', 'მონაცემების განახლება')}<small className="ad-sub">{updatedAt ? t(`в ${timeName(updatedAt.toISOString(), lang, false)}`, timeName(updatedAt.toISOString(), lang, false)) : t('загружаем', 'იტვირთება')}</small></span>
          </button>
          <a className="ad-nav" href="/" target="_blank" rel="noreferrer"><ExternalLink size={18} aria-hidden /><span>{t('Открыть сайт', 'საიტის გახსნა')}</span></a>
          <button type="button" className="ad-nav" onClick={logout}><LogOut size={18} aria-hidden /><span>{t('Выйти', 'გასვლა')}</span></button>
        </div>
      </nav>
      <main className="ad-main" key={activeTab}><current.Screen /></main>
    </div>
  );
};

interface AdminClientLayoutProps {
  initialDishes?: AdminDish[];
  initialExpenses?: AdminExpense[];
  initialSalaries?: AdminSalary[];
  initialPoints?: PartnerPoint[];
  initialSales?: PartnerSale[];
}

export const AdminClientLayout: React.FC<AdminClientLayoutProps> = ({ initialDishes, initialExpenses, initialSalaries, initialPoints, initialSales }) => {
  // dates, language and the section in the address belong to the browser, so the panel is drawn there
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  if (!ready) return <div className="ad-root" aria-busy="true" />;
  return (
    <AdminProvider
      initialTab={fromHash()}
      initialServerDishes={initialDishes}
      initialServerExpenses={initialExpenses}
      initialServerSalaries={initialSalaries}
      initialServerPoints={initialPoints}
      initialServerSales={initialSales}
    >
      <SiteOrdersProvider>
        <div className="ad-root"><FeedbackProvider><Shell /></FeedbackProvider></div>
      </SiteOrdersProvider>
    </AdminProvider>
  );
};
