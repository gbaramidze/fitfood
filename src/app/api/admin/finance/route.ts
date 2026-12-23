import { NextRequest, NextResponse } from 'next/server';
import { denyUnlessAdmin } from '@/lib/admin/auth';
import { FINANCE_TABLES, financeRow, mapExpense, mapSalary, type FinanceTable } from '@/lib/admin/finance';
import { getServiceSupabase } from '@/lib/serverSupabase';

export const dynamic = 'force-dynamic';

const isTable = (v: unknown): v is FinanceTable => v === 'expense' || v === 'salary';

/** Expenses and salaries go through the server only, so the tables can be closed to the public key. */
async function open(): Promise<{ db: NonNullable<ReturnType<typeof getServiceSupabase>> } | { res: NextResponse }> {
  const denied = await denyUnlessAdmin();
  if (denied) return { res: denied };
  const db = getServiceSupabase();
  return db ? { db } : { res: NextResponse.json({ error: 'not_configured' }, { status: 503 }) };
}

export async function GET() {
  const o = await open();
  if ('res' in o) return o.res;
  const [e, s] = await Promise.all([
    o.db.from('admin_expenses').select('*').order('date', { ascending: false }),
    o.db.from('admin_salaries').select('*').order('created_at'),
  ]);
  if (e.error || s.error) return NextResponse.json({ error: 'db' }, { status: 502 });
  return NextResponse.json({ expenses: e.data.map(mapExpense), salaries: s.data.map(mapSalary) }, { headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(req: NextRequest) {
  const o = await open();
  if ('res' in o) return o.res;
  const b = await req.json().catch(() => null);
  const row = isTable(b?.table) ? financeRow(b.table, b.row) : null;
  if (!row) return NextResponse.json({ error: 'bad_request' }, { status: 400 });
  const { error } = await o.db.from(FINANCE_TABLES[b.table as FinanceTable]).upsert(row);
  if (error) {
    console.error('admin finance save failed:', error.message);
    return NextResponse.json({ error: 'db' }, { status: 502 });
  }
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest) {
  const o = await open();
  if ('res' in o) return o.res;
  const b = await req.json().catch(() => null);
  if (!isTable(b?.table) || typeof b.id !== 'string' || !b.id) return NextResponse.json({ error: 'bad_request' }, { status: 400 });
  const { error } = await o.db.from(FINANCE_TABLES[b.table as FinanceTable]).delete().eq('id', b.id);
  if (error) return NextResponse.json({ error: 'db' }, { status: 502 });
  return NextResponse.json({ ok: true });
}
