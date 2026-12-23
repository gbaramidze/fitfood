'use client';

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AdminBlogPost, AdminDish, AdminExpense, AdminPointTransfer, AdminSalary } from '@/types/admin';
import { PartnerPoint, PartnerPreorder, PartnerSale, PartnerWriteOff } from '@/types/partner';
import { initialAdminBlogPosts } from '@/data/adminInitialData';
import { supabase, isSupabaseConfigured } from '@/lib/supabaseClient';
import { mapSupabaseProductToAdminDish } from '@/lib/adminDishMapper';
import { salaryTotal } from '@/lib/admin/finance';
import { CATEGORIES, CATEGORY_EN, WRITE_OFF_REASONS } from '@/lib/admin/labels';
import { partnerDbService } from '@/services/partnerDbService';

/**
 * Data of the halls: used by the admin panel and by the kitchen tablet (/kitchen).
 *
 * Every change is written to the database first and shown after it succeeded. The functions return false when
 * nothing was saved, so the screen can say so. A Supabase query only runs when it is awaited.
 */
export type AdminTab =
  | 'overview' | 'orders' | 'clients' | 'stock' | 'forecast'
  | 'sales' | 'reports' | 'transfers' | 'writeoffs' | 'expenses'
  | 'dishes' | 'programs' | 'points';

interface AdminContextType {
  activeTab: AdminTab;
  setActiveTab: (tab: AdminTab) => void;

  dishes: AdminDish[];
  expenses: AdminExpense[];
  salaries: AdminSalary[];
  transfers: AdminPointTransfer[];
  points: PartnerPoint[];
  stocks: Record<string, Record<string, number>>;
  sales: PartnerSale[];
  writeOffs: PartnerWriteOff[];
  preorders: PartnerPreorder[];
  blogPosts: AdminBlogPost[];

  /** true until stocks, write-offs and preorders have been read once */
  isLoading: boolean;
  /** when the hall data was last read */
  updatedAt: Date | null;
  refresh: () => Promise<void>;
  refreshDishes: () => Promise<void>;

  addDish: (dish: Omit<AdminDish, 'id' | 'createdAt'>) => Promise<AdminDish | null>;
  updateDish: (id: string, updates: Partial<AdminDish>) => Promise<boolean>;
  deleteDish: (id: string) => Promise<boolean>;
  /** Put a dish on the stop-list (or take it off). Needs supabase/add_dish_stop.sql. */
  setDishStopped: (id: string, stopped: boolean) => Promise<boolean>;
  setDishesOrder: (orderedDishes: AdminDish[]) => Promise<boolean>;

  createTransfer: (pointId: string, items: { productId: string; quantity: number }[], note?: string) => Promise<AdminPointTransfer | null>;
  updatePointStock: (pointId: string, productId: string, qty: number) => Promise<boolean>;

  createWriteOff: (pointId: string, productId: string, quantity: number, reason: string, notes?: string) => Promise<PartnerWriteOff | null>;
  deleteWriteOff: (id: string) => Promise<boolean>;

  saveExpense: (expense: Omit<AdminExpense, 'id' | 'createdAt'> & { id?: string }) => Promise<boolean>;
  deleteExpense: (id: string) => Promise<boolean>;
  saveSalary: (salary: Omit<AdminSalary, 'id' | 'totalToPay'> & { id?: string }) => Promise<boolean>;
  deleteSalary: (id: string) => Promise<boolean>;

  addPoint: (point: Omit<PartnerPoint, 'id'>) => Promise<boolean>;
  updatePoint: (id: string, updates: Partial<PartnerPoint>) => Promise<boolean>;

  addBlogPost: (post: Omit<AdminBlogPost, 'id' | 'viewsCount'>) => AdminBlogPost;
  updateBlogPost: (id: string, updates: Partial<AdminBlogPost>) => boolean;
  deleteBlogPost: (id: string) => boolean;
  togglePostPublished: (id: string) => boolean;
}

const AdminContext = createContext<AdminContextType | undefined>(undefined);

interface AdminProviderProps {
  children: React.ReactNode;
  initialTab?: AdminTab;
  initialServerDishes?: AdminDish[];
  initialServerExpenses?: AdminExpense[];
  initialServerSalaries?: AdminSalary[];
  initialServerPoints?: PartnerPoint[];
  initialServerSales?: PartnerSale[];
}

const byOrder = (list: AdminDish[]) => [...list].sort((a, b) => (a.sortOrder ?? 9999) - (b.sortOrder ?? 9999));
const newId = (prefix: string) => `${prefix}-${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36).padStart(2, '0')}`;

/** Runs a write and reports whether it reached the database. */
async function wrote(what: string, run: () => PromiseLike<{ error: { message: string } | null }>): Promise<boolean> {
  if (!isSupabaseConfigured) return false;
  try {
    const { error } = await run();
    if (error) console.error(`${what} failed:`, error.message);
    return !error;
  } catch (e) {
    console.error(`${what} failed:`, e);
    return false;
  }
}

const dishRow = (d: AdminDish) => ({
  id: d.id,
  slug: d.slug,
  name: d.name,
  description: d.description,
  category: d.category,
  category_name: { ka: CATEGORIES[d.category]?.[1] ?? d.category, ru: CATEGORIES[d.category]?.[0] ?? d.category, en: CATEGORY_EN[d.category] ?? d.category },
  meal_type: d.mealType,
  day: d.day,
  price: d.retailPrice,
  cost_price: d.costPrice,
  calories: d.macros.calories,
  protein: d.macros.protein,
  fat: d.macros.fat,
  carbs: d.macros.carbs,
  weight_grams: d.macros.weightGrams,
  image: d.image,
  ingredients: d.ingredients,
  allergens: d.allergens,
  cooking_method: d.cookingMethod,
  target_channels: d.targetChannels,
  updated_at: new Date().toISOString(),
});

const pointRow = (p: PartnerPoint) => ({
  id: p.id,
  name: p.name,
  city: p.city,
  address: p.address,
  cashier_pin: p.cashierPin,
  manager_pin: p.managerPin,
  commission_percent: p.commissionPercent || 0,
  phone: p.phone,
  status: p.status,
});

/** Expenses and salaries go through the server, behind the admin password. */
async function finance(method: 'POST' | 'DELETE', body: unknown): Promise<boolean> {
  try {
    const r = await fetch('/api/admin/finance', { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (!r.ok) console.error('Finance save failed:', r.status);
    return r.ok;
  } catch (e) {
    console.error('Finance save failed:', e);
    return false;
  }
}

/* eslint-disable @typescript-eslint/no-explicit-any */
const mapTransfer = (s: any): AdminPointTransfer => {
  const items = Array.isArray(s.items) ? s.items : [];
  const sum = (field: string) => items.reduce((a: number, it: any) => a + (Number(it[field]) || 0) * (Number(it.quantity) || 0), 0);
  return {
    id: s.id,
    transferNumber: s.shipment_number || s.id,
    pointId: s.point_id,
    pointName: s.point_id,
    items,
    totalUnits: s.total_units || items.reduce((a: number, it: any) => a + (Number(it.quantity) || 0), 0),
    totalCost: sum('costPrice'),
    totalRetail: sum('retailPrice'),
    status: s.status === 'delivered' || s.status === 'received' ? 'received' : 'in_transit',
    dispatchedAt: s.created_at,
    note: s.note || '',
  };
};
/* eslint-enable @typescript-eslint/no-explicit-any */

export const AdminProvider: React.FC<AdminProviderProps> = ({
  children,
  initialTab = 'overview',
  initialServerDishes = [],
  initialServerExpenses = [],
  initialServerSalaries = [],
  initialServerPoints = [],
  initialServerSales = [],
}) => {
  const [activeTab, setActiveTab] = useState<AdminTab>(initialTab);
  const [dishes, setDishes] = useState<AdminDish[]>(() => byOrder(initialServerDishes));
  const [expenses, setExpenses] = useState<AdminExpense[]>(initialServerExpenses);
  const [salaries, setSalaries] = useState<AdminSalary[]>(initialServerSalaries);
  const [transfers, setTransfers] = useState<AdminPointTransfer[]>([]);
  const [points, setPoints] = useState<PartnerPoint[]>(initialServerPoints);
  const [stocks, setStocks] = useState<Record<string, Record<string, number>>>({});
  const [sales, setSales] = useState<PartnerSale[]>(initialServerSales);
  const [writeOffs, setWriteOffs] = useState<PartnerWriteOff[]>([]);
  const [preorders, setPreorders] = useState<PartnerPreorder[]>([]);
  const [blogPosts, setBlogPosts] = useState<AdminBlogPost[]>(initialAdminBlogPosts);
  const [isLoading, setIsLoading] = useState(isSupabaseConfigured);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  const hasServerData = useRef(initialServerSales.length > 0 && initialServerDishes.length > 0 && initialServerPoints.length > 0);

  const refreshDishes = useCallback(async () => {
    if (!isSupabaseConfigured) return;
    // not a column list: naming `stopped` fails the whole query until add_dish_stop.sql is run
    const { data, error } = await supabase.from('partner_products').select('*');
    if (error) console.warn('Dishes read failed:', error.message);
    else if (data && data.length > 0) setDishes(byOrder(data.map(mapSupabaseProductToAdminDish)));
  }, []);

  const loadSales = useCallback(async () => {
    const r = await partnerDbService.getSales();
    if (r && r.length > 0) setSales(r);
  }, []);
  const loadStocks = useCallback(async () => {
    const r = await partnerDbService.getStocks();
    if (r) setStocks(r);
  }, []);
  const loadPreorders = useCallback(async () => {
    const r = await partnerDbService.getPreorders();
    if (r) setPreorders(r);
  }, []);
  const loadWriteOffs = useCallback(async () => {
    const r = await partnerDbService.getWriteOffs();
    if (r) setWriteOffs(r);
  }, []);
  const loadTransfers = useCallback(async () => {
    const { data, error } = await supabase.from('partner_shipments').select('*').order('created_at', { ascending: false });
    if (!error && data) setTransfers(data.map(mapTransfer));
  }, []);

  const load = useCallback(async (everything: boolean) => {
    if (!isSupabaseConfigured) return;
    const jobs = [loadStocks(), loadPreorders(), loadWriteOffs(), loadTransfers()];
    if (everything) {
      jobs.push(refreshDishes(), loadSales(), partnerDbService.getPoints().then(p => { if (p && p.length > 0) setPoints(p); }));
    }
    await Promise.allSettled(jobs);
    setIsLoading(false);
    setUpdatedAt(new Date());
  }, [loadStocks, loadPreorders, loadWriteOffs, loadTransfers, refreshDishes, loadSales]);

  const refresh = useCallback(() => load(true), [load]);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    load(!hasServerData.current); // the admin page already brought dishes, points and sales

    const jobs: [string, () => Promise<void>][] = [
      ['partner_products', refreshDishes],
      ['partner_sales', loadSales],
      ['partner_stocks', loadStocks],
      ['partner_preorders', loadPreorders],
      ['partner_write_offs', loadWriteOffs],
    ];
    // one sale changes several rows: read once they have all arrived
    const timers = new Map<string, ReturnType<typeof setTimeout>>();
    const channels = jobs.map(([table, run]) =>
      supabase
        .channel(`admin_${table}`)
        .on('postgres_changes', { event: '*', schema: 'public', table }, () => {
          clearTimeout(timers.get(table));
          timers.set(table, setTimeout(() => { run().then(() => setUpdatedAt(new Date())); }, 600));
        })
        .subscribe()
    );
    return () => {
      timers.forEach(t => clearTimeout(t));
      channels.forEach(c => { supabase.removeChannel(c); });
    };
  }, [load, refreshDishes, loadSales, loadStocks, loadPreorders, loadWriteOffs]);

  // ---------- dishes ----------
  const cacheImage = async (id: string, image: string | undefined) => {
    const { productImageService } = await import('@/services/productImageService');
    if (image) productImageService.setCachedImage(id, image);
    else productImageService.invalidateImage(id);
  };

  const addDish: AdminContextType['addDish'] = async dish => {
    const created: AdminDish = { ...dish, id: newId('dish'), createdAt: new Date().toISOString() };
    if (!(await wrote('Dish insert', () => supabase.from('partner_products').insert({ ...dishRow(created), created_at: created.createdAt })))) return null;
    await cacheImage(created.id, created.image);
    setDishes(prev => [created, ...prev]);
    return created;
  };

  const updateDish: AdminContextType['updateDish'] = async (id, updates) => {
    const current = dishes.find(d => d.id === id);
    if (!current) return false;
    const next = { ...current, ...updates };
    const { id: _id, ...row } = dishRow(next);
    if (!(await wrote('Dish update', () => supabase.from('partner_products').update(row).eq('id', id)))) return false;
    if (updates.image !== undefined) await cacheImage(id, updates.image);
    setDishes(prev => prev.map(d => (d.id === id ? next : d)));
    return true;
  };

  const setDishStopped: AdminContextType['setDishStopped'] = async (id, stopped) => {
    // a targeted update: the full-row saves never touch this column, and an old database without it just says so
    if (!(await wrote('Stop-list update', () => supabase.from('partner_products').update({ stopped }).eq('id', id)))) return false;
    setDishes(prev => prev.map(d => (d.id === id ? { ...d, stopped } : d)));
    return true;
  };

  const deleteDish: AdminContextType['deleteDish'] = async id => {
    if (!(await wrote('Dish delete', () => supabase.from('partner_products').delete().eq('id', id)))) return false;
    await cacheImage(id, undefined);
    setDishes(prev => prev.filter(d => d.id !== id));
    return true;
  };

  const setDishesOrder: AdminContextType['setDishesOrder'] = async ordered => {
    const results = await Promise.all(
      ordered.map((dish, index) =>
        dish.sortOrder === index ? true : wrote('Order update', () => supabase.from('partner_products').update({ sort_order: index }).eq('id', dish.id))
      )
    );
    if (results.includes(false)) {
      await refreshDishes();
      return false;
    }
    setDishes(ordered.map((d, index) => ({ ...d, sortOrder: index })));
    return true;
  };

  // ---------- stock ----------
  /** Adds to (or takes from) what the hall has right now: the tills may have sold something since this page was opened. */
  const changeStock = async (pointId: string, change: Record<string, number>): Promise<boolean> => {
    const ids = Object.keys(change);
    const fresh = await supabase.from('partner_stocks').select('product_id,quantity').eq('point_id', pointId).in('product_id', ids);
    if (fresh.error) return false;
    const now = Object.fromEntries((fresh.data || []).map(r => [r.product_id, Number(r.quantity) || 0]));
    const next = Object.fromEntries(ids.map(id => [id, Math.max(0, (now[id] || 0) + change[id])]));
    const ok = await wrote('Stock update', () =>
      supabase.from('partner_stocks').upsert(ids.map(id => ({ point_id: pointId, product_id: id, quantity: next[id], updated_at: new Date().toISOString() })))
    );
    if (ok) setStocks(prev => ({ ...prev, [pointId]: { ...(prev[pointId] || {}), ...next } }));
    return ok;
  };

  const updatePointStock: AdminContextType['updatePointStock'] = async (pointId, productId, qty) => {
    const quantity = Math.max(0, Math.round(qty) || 0);
    const ok = await wrote('Stock update', () =>
      supabase.from('partner_stocks').upsert({ point_id: pointId, product_id: productId, quantity, updated_at: new Date().toISOString() })
    );
    if (ok) setStocks(prev => ({ ...prev, [pointId]: { ...(prev[pointId] || {}), [productId]: quantity } }));
    return ok;
  };

  const createTransfer: AdminContextType['createTransfer'] = async (pointId, items, note) => {
    const createdAt = new Date().toISOString();
    const row = {
      id: newId('tr'),
      shipment_number: `TR-${createdAt.slice(0, 10).replace(/-/g, '')}-${Math.floor(100 + Math.random() * 900)}`,
      point_id: pointId,
      items: items.map(it => {
        const dish = dishes.find(d => d.id === it.productId);
        return { productId: it.productId, productName: dish?.name.ka || it.productId, quantity: it.quantity, costPrice: dish?.costPrice || 0, retailPrice: dish?.retailPrice || 0 };
      }),
      total_units: items.reduce((a, it) => a + it.quantity, 0),
      status: 'pending',
      note: note || '',
      created_at: createdAt,
    };
    if (!(await wrote('Shipment insert', () => supabase.from('partner_shipments').insert(row)))) return null;
    if (!(await changeStock(pointId, Object.fromEntries(items.map(it => [it.productId, it.quantity]))))) {
      // no shipment on paper that never reached the shelf
      await wrote('Shipment rollback', () => supabase.from('partner_shipments').delete().eq('id', row.id));
      return null;
    }
    const created = mapTransfer(row);
    setTransfers(prev => [created, ...prev]);
    return created;
  };

  // ---------- write-offs ----------
  const createWriteOff: AdminContextType['createWriteOff'] = async (pointId, productId, quantity, reason, notes) => {
    const dish = dishes.find(d => d.id === productId);
    const w: PartnerWriteOff = {
      id: newId('wo'),
      pointId,
      productId,
      productName: dish?.name.ka || productId,
      quantity,
      reason,
      reasonText: WRITE_OFF_REASONS[reason]?.[1] || reason,
      notes: notes || '',
      costPrice: dish?.costPrice || 0,
      retailPrice: dish?.retailPrice || 0,
      createdAt: new Date().toISOString(),
    };
    const saved = await wrote('Write-off insert', () =>
      supabase.from('partner_write_offs').insert({
        id: w.id, point_id: w.pointId, product_id: w.productId, product_name: w.productName, quantity: w.quantity, reason: w.reason,
        reason_text: w.reasonText, notes: w.notes, cost_price: w.costPrice, retail_price: w.retailPrice, created_at: w.createdAt,
      })
    );
    if (!saved) return null;
    if (!(await changeStock(pointId, { [productId]: -quantity }))) {
      await wrote('Write-off rollback', () => supabase.from('partner_write_offs').delete().eq('id', w.id));
      return null;
    }
    setWriteOffs(prev => [w, ...prev]);
    return w;
  };

  const deleteWriteOff: AdminContextType['deleteWriteOff'] = async id => {
    const target = writeOffs.find(w => w.id === id);
    if (!target || !(await wrote('Write-off delete', () => supabase.from('partner_write_offs').delete().eq('id', id)))) return false;
    setWriteOffs(prev => prev.filter(w => w.id !== id));
    return changeStock(target.pointId, { [target.productId]: target.quantity });
  };

  // ---------- expenses and salaries ----------
  const saveExpense: AdminContextType['saveExpense'] = async data => {
    const old = expenses.find(e => e.id === data.id);
    const row: AdminExpense = { ...data, id: data.id || newId('exp'), createdAt: old?.createdAt || new Date().toISOString() };
    if (!(await finance('POST', { table: 'expense', row }))) return false;
    setExpenses(prev => [row, ...prev.filter(e => e.id !== row.id)].sort((a, b) => b.date.localeCompare(a.date)));
    return true;
  };
  const deleteExpense: AdminContextType['deleteExpense'] = async id => {
    if (!(await finance('DELETE', { table: 'expense', id }))) return false;
    setExpenses(prev => prev.filter(e => e.id !== id));
    return true;
  };
  const saveSalary: AdminContextType['saveSalary'] = async data => {
    const row: AdminSalary = { ...data, id: data.id || newId('sal'), totalToPay: salaryTotal(data) };
    if (!(await finance('POST', { table: 'salary', row }))) return false;
    setSalaries(prev => (prev.some(s => s.id === row.id) ? prev.map(s => (s.id === row.id ? row : s)) : [...prev, row]));
    return true;
  };
  const deleteSalary: AdminContextType['deleteSalary'] = async id => {
    if (!(await finance('DELETE', { table: 'salary', id }))) return false;
    setSalaries(prev => prev.filter(s => s.id !== id));
    return true;
  };

  // ---------- halls ----------
  const addPoint: AdminContextType['addPoint'] = async data => {
    const point: PartnerPoint = { ...data, id: newId('point') };
    if (!(await wrote('Point insert', () => supabase.from('partner_points').insert(pointRow(point))))) return false;
    setPoints(prev => [...prev, point]);
    return true;
  };
  const updatePoint: AdminContextType['updatePoint'] = async (id, updates) => {
    const current = points.find(p => p.id === id);
    if (!current) return false;
    const next = { ...current, ...updates };
    const { id: _id, ...row } = pointRow(next);
    if (!(await wrote('Point update', () => supabase.from('partner_points').update(row).eq('id', id)))) return false;
    setPoints(prev => prev.map(p => (p.id === id ? next : p)));
    return true;
  };

  // ---------- blog (kept in memory, not shown in the menu) ----------
  const addBlogPost = (postData: Omit<AdminBlogPost, 'id' | 'viewsCount'>): AdminBlogPost => {
    const post: AdminBlogPost = { ...postData, id: newId('blog'), viewsCount: 0 };
    setBlogPosts(prev => [post, ...prev]);
    return post;
  };
  const updateBlogPost = (id: string, updates: Partial<AdminBlogPost>) => {
    setBlogPosts(prev => prev.map(p => (p.id === id ? { ...p, ...updates } : p)));
    return true;
  };
  const deleteBlogPost = (id: string) => {
    setBlogPosts(prev => prev.filter(p => p.id !== id));
    return true;
  };
  const togglePostPublished = (id: string) => {
    setBlogPosts(prev => prev.map(p => (p.id === id ? { ...p, published: !p.published } : p)));
    return true;
  };

  return (
    <AdminContext.Provider
      value={{
        activeTab, setActiveTab,
        dishes, expenses, salaries, transfers, points, stocks, sales, writeOffs, preorders, blogPosts,
        isLoading, updatedAt, refresh, refreshDishes,
        addDish, updateDish, deleteDish, setDishStopped, setDishesOrder,
        createTransfer, updatePointStock, createWriteOff, deleteWriteOff,
        saveExpense, deleteExpense, saveSalary, deleteSalary,
        addPoint, updatePoint,
        addBlogPost, updateBlogPost, deleteBlogPost, togglePostPublished,
      }}
    >
      {children}
    </AdminContext.Provider>
  );
};

export const useAdmin = () => {
  const context = useContext(AdminContext);
  if (!context) throw new Error('useAdmin must be used within an AdminProvider');
  return context;
};
