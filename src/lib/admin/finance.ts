import type { AdminExpense, AdminSalary } from '@/types/admin';

/** Database rows of admin_expenses / admin_salaries <-> the objects the admin panel works with. */
export type FinanceTable = 'expense' | 'salary';
export const FINANCE_TABLES: Record<FinanceTable, string> = { expense: 'admin_expenses', salary: 'admin_salaries' };

/* eslint-disable @typescript-eslint/no-explicit-any */
const day = (v: any) => (typeof v === 'string' ? v.slice(0, 10) : '');
const text = (v: unknown, max = 300) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const money = (v: unknown) => Math.max(0, Math.round((Number(v) || 0) * 100) / 100);

export const mapExpense = (r: any): AdminExpense => ({
  id: r.id,
  title: r.title || '',
  category: r.category || 'other',
  amount: Number(r.amount) || 0,
  date: day(r.date),
  pointId: r.point_id || 'hq',
  paymentMethod: r.payment_method || 'bank',
  receiptNumber: r.receipt_number || undefined,
  notes: r.notes || undefined,
  createdAt: r.created_at || '',
});

export const mapSalary = (r: any): AdminSalary => ({
  id: r.id,
  employeeName: r.employee_name || '',
  role: r.role || 'cook',
  phone: r.phone || '',
  monthlySalary: Number(r.monthly_salary) || 0,
  shiftsCount: Number(r.shifts_count) || 0,
  bonus: Number(r.bonus) || 0,
  deductions: Number(r.deductions) || 0,
  totalToPay: Number(r.total_to_pay) || 0,
  paymentStatus: r.payment_status === 'paid' ? 'paid' : 'pending',
  lastPaidDate: day(r.last_paid_date) || undefined,
  notes: r.notes || undefined,
});

export const salaryTotal = (s: Pick<AdminSalary, 'monthlySalary' | 'bonus' | 'deductions'>) => money(money(s.monthlySalary) + money(s.bonus) - money(s.deductions));

/** Checked and trimmed; null when something required is missing. */
export function financeRow(table: FinanceTable, x: any): Record<string, unknown> | null {
  const id = text(x?.id, 60);
  if (!id) return null;
  if (table === 'expense') {
    const title = text(x.title);
    if (!title || !(Number(x.amount) > 0) || !/^\d{4}-\d{2}-\d{2}$/.test(day(x.date))) return null;
    return {
      id,
      title,
      category: text(x.category, 40) || 'other',
      amount: money(x.amount),
      date: day(x.date),
      point_id: text(x.pointId, 60) || 'hq',
      payment_method: ['bank', 'card', 'cash'].includes(x.paymentMethod) ? x.paymentMethod : 'bank',
      receipt_number: text(x.receiptNumber, 60) || null,
      notes: text(x.notes, 1000) || null,
    };
  }
  const name = text(x.employeeName, 120);
  if (!name) return null;
  return {
    id,
    employee_name: name,
    role: text(x.role, 40) || 'cook',
    phone: text(x.phone, 40) || null,
    monthly_salary: money(x.monthlySalary),
    shifts_count: Math.max(0, Math.round(Number(x.shiftsCount) || 0)),
    bonus: money(x.bonus),
    deductions: money(x.deductions),
    total_to_pay: salaryTotal(x),
    payment_status: x.paymentStatus === 'paid' ? 'paid' : 'pending',
    last_paid_date: day(x.lastPaidDate) || null,
    notes: text(x.notes, 1000) || null,
  };
}
