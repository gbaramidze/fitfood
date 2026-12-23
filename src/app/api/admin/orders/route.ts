import { NextRequest, NextResponse } from 'next/server';
import { denyUnlessAdmin } from '@/lib/admin/auth';
import { FINISHED, readOrderIds } from '@/lib/admin/orders';
import { getServiceSupabase } from '@/lib/serverSupabase';
import { TEST_PREFIX, holdInKitchen, isTestOrder, releaseToKitchen } from '@/lib/orderServer';

export const dynamic = 'force-dynamic';

const FIELDS =
  'id,customer_name,phone,address,zone,program_id,program_title,calories,days,start_date,delivery_slot,stop_list,swaps,comment,subtotal,delivery_fee,total,payment_method,payment_status,payment_code,pay_point_id,paid_at,paid_amount,status,language,created_at';
const STATUSES = ['new', 'confirmed', 'active', 'completed', 'cancelled'];

/** Site orders hold names, phones and addresses, so they are read only here, on the server, for a signed-in admin. */
export async function GET() {
  const denied = await denyUnlessAdmin();
  if (denied) return denied;
  const db = getServiceSupabase();
  if (!db) return NextResponse.json({ error: 'not_configured' }, { status: 503 });

  const rows: unknown[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db
      .from('site_orders')
      .select(FIELDS)
      .not('id', 'like', `${TEST_PREFIX}%`)
      .order('created_at', { ascending: false })
      .order('id')
      .range(from, from + 999);
    if (error) {
      console.error('admin orders read failed:', error.message);
      return NextResponse.json({ error: 'db' }, { status: 502 });
    }
    rows.push(...data);
    if (data.length < 1000) break;
  }
  return NextResponse.json({ orders: rows }, { headers: { 'Cache-Control': 'no-store' } });
}

/**
 * { id, status } moves an order on; { id, paid: true } records a transfer or a payment at the gym.
 * `kitchen: false` in the answer: the order is saved, but its card on the kitchen tablet could not be changed with it.
 */
export async function PATCH(req: NextRequest) {
  const denied = await denyUnlessAdmin();
  if (denied) return denied;
  const db = getServiceSupabase();
  if (!db) return NextResponse.json({ error: 'not_configured' }, { status: 503 });

  const b = await req.json().catch(() => null);
  const id = typeof b?.id === 'string' ? b.id : '';
  if (!id) return NextResponse.json({ error: 'bad_request' }, { status: 400 });

  if (b.paid === true) {
    const { data: order, error } = await db.from('site_orders').select('payment_method,payment_status,total,status').eq('id', id).maybeSingle();
    if (error) return NextResponse.json({ error: 'db' }, { status: 502 });
    if (!order) return NextResponse.json({ error: 'not_found' }, { status: 404 });
    // card payments are confirmed by the bank only
    if (order.payment_method === 'online' || order.payment_status === 'paid') return NextResponse.json({ error: 'not_allowed' }, { status: 409 });
    const { data, error: e2 } = await db
      .from('site_orders')
      .update({ payment_status: 'paid', paid_at: new Date().toISOString(), paid_amount: order.total, ...(order.status === 'new' ? { status: 'confirmed' } : {}) })
      .eq('id', id)
      .select(FIELDS)
      .single();
    if (e2) return NextResponse.json({ error: 'db' }, { status: 502 });
    // the kitchen sees an order only when it is paid; a cancelled one stays hidden until it is taken back
    const kitchen = isTestOrder(id) || order.status === 'cancelled' || (await releaseToKitchen(db, id, { create: true }));
    return NextResponse.json({ order: data, kitchen });
  }

  if (!STATUSES.includes(b.status)) return NextResponse.json({ error: 'bad_request' }, { status: 400 });
  const { data: before, error: e1 } = await db.from('site_orders').select('status').eq('id', id).maybeSingle();
  if (e1) return NextResponse.json({ error: 'db' }, { status: 502 });
  if (!before) return NextResponse.json({ error: 'not_found' }, { status: 404 });
  const { data, error } = await db.from('site_orders').update({ status: b.status }).eq('id', id).select(FIELDS).maybeSingle();
  if (error) return NextResponse.json({ error: 'db' }, { status: 502 });
  if (!data) return NextResponse.json({ error: 'not_found' }, { status: 404 });

  let kitchen = true;
  if (b.status === 'cancelled') kitchen = await holdInKitchen(db, id, true);
  else if (before.status === 'cancelled' && data.payment_status === 'paid' && !isTestOrder(id)) {
    // paid while it was cancelled: the card is still hidden; paid before that: it is on pause
    kitchen = (await holdInKitchen(db, id, false)) && (await releaseToKitchen(db, id, { create: false }));
  }
  return NextResponse.json({ order: data, kitchen });
}

/** { ids } deletes orders and their kitchen cards for good. Answers with the ids that are gone: paid orders still in work are left alone. */
export async function DELETE(req: NextRequest) {
  const denied = await denyUnlessAdmin();
  if (denied) return denied;
  const db = getServiceSupabase();
  if (!db) return NextResponse.json({ error: 'not_configured' }, { status: 503 });

  const ids = readOrderIds((await req.json().catch(() => null))?.ids);
  if (!ids) return NextResponse.json({ error: 'bad_request' }, { status: 400 });

  // the rule of canDeleteOrder, checked by the database at the moment of deletion
  const { data, error } = await db.from('site_orders').delete().in('id', ids).or(`payment_status.neq.paid,status.in.(${FINISHED.join(',')})`).select('id');
  if (error) {
    console.error('admin orders delete failed:', error.message);
    return NextResponse.json({ error: 'db' }, { status: 502 });
  }
  const deleted = data.map(o => o.id);
  let kitchen = true;
  if (deleted.length) {
    const { error: e2 } = await db.from('kitchen_clients').delete().in('id', deleted);
    if (e2) console.error('kitchen cards of deleted orders were not removed:', e2.message);
    kitchen = !e2;
  }
  return NextResponse.json({ deleted, kitchen });
}
