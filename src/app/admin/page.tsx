import React from 'react';
import type { Metadata } from 'next';
import { AdminLogin } from '@/components/admin/AdminLogin';
import { isAdmin, loginState } from '@/lib/admin/auth';
import { mapExpense, mapSalary } from '@/lib/admin/finance';
import { mapSupabaseProductToAdminDish } from '@/lib/adminDishMapper';
import { getServiceSupabase } from '@/lib/serverSupabase';
import { isSupabaseConfigured, supabase } from '@/lib/supabaseClient';
import { partnerDbService } from '@/services/partnerDbService';
import { AdminClientLayout } from './AdminClientLayout';
import './admin.css';

export const dynamic = 'force-dynamic';
export const revalidate = 0;
export const metadata: Metadata = { title: 'FitFood Admin', robots: { index: false, follow: false } };

export default async function AdminPage() {
  // before anything is read: without a session the page holds no data at all
  if (!(await isAdmin())) return <AdminLogin state={loginState()} />;
  if (!isSupabaseConfigured) return <AdminClientLayout />;

  const service = getServiceSupabase();
  const [products, points, sales, expenses, salaries] = await Promise.all([
    supabase.from('partner_products').select('*'), // not a column list: `stopped` may not exist yet
    partnerDbService.getPoints(),
    partnerDbService.getSales(),
    service?.from('admin_expenses').select('*').order('date', { ascending: false }),
    service?.from('admin_salaries').select('*').order('created_at'),
  ]);

  return (
    <AdminClientLayout
      initialDishes={(products.data || []).map(mapSupabaseProductToAdminDish)}
      initialPoints={points || []}
      initialSales={sales || []}
      initialExpenses={(expenses?.data || []).map(mapExpense)}
      initialSalaries={(salaries?.data || []).map(mapSalary)}
    />
  );
}
