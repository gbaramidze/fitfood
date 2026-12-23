import crypto from 'node:crypto';
import { SupabaseClient } from '@supabase/supabase-js';
import { createFlittPayment, onlinePaymentsConfigured } from '@/lib/payments/flitt';

/** 6-character payment code for cash payments at a gym (no 0/O/1/I so it is easy to read out loud). */
export const newPayCode = () => {
  const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  return Array.from({ length: 6 }, () => A[crypto.randomInt(A.length)]).join('');
};

export const newOrderId = () => `FF-${crypto.randomInt(100000, 1000000)}`;

/** Test card payments (?test=card): this id prefix keeps them out of every team notification. */
export const TEST_PREFIX = 'FF-TEST-';
export const TEST_AMOUNT = 1; // GEL, charged instead of the real price
export const newTestOrderId = () => `${TEST_PREFIX}${crypto.randomInt(100000, 1000000)}`;
export const isTestOrder = (id: string) => id.startsWith(TEST_PREFIX);

/**
 * The order is paid: the kitchen may see it. The order form stores the kitchen card as 'unpaid'; with `create` the card
 * is also made from the order when the customer's browser never managed to store it.
 * Returns false when the card could not be written.
 */
export async function releaseToKitchen(db: SupabaseClient, orderId: string, { create }: { create: boolean }): Promise<boolean> {
  const { data: opened, error } = await db
    .from('kitchen_clients')
    .update({ status: 'active' })
    .eq('id', orderId)
    .eq('status', 'unpaid')
    .select('id');
  if (error) return false;
  if (opened?.length || !create) return true;

  const { data: o } = await db.from('site_orders').select('*').eq('id', orderId).maybeSingle();
  if (!o) return false;
  const swaps: string[] = Array.isArray(o.swaps) ? o.swaps : [];
  const { error: insertError } = await db.from('kitchen_clients').upsert(
    {
      id: o.id,
      client_name: o.customer_name,
      phone: o.phone,
      address: o.address,
      zone: o.zone,
      program_id: o.program_id,
      program_title: o.program_title,
      calories: o.calories,
      total_days: o.days,
      delivered_days: 0,
      delivery_slot: 'evening',
      start_date: o.start_date,
      status: 'active',
      notes: [`🕗 ${o.delivery_slot}`, swaps.length ? `Замены: ${swaps.join('; ')}` : '', o.comment || ''].filter(Boolean).join(' | '),
    },
    { onConflict: 'id', ignoreDuplicates: true } // a card the staff already works with is left alone
  );
  return !insertError;
}

/**
 * A cancelled order must not be cooked: its kitchen card goes on pause. `hold: false` undoes that when the order is taken back.
 * Finished, unpaid and missing cards are left alone. Returns false when the card could not be written.
 */
export async function holdInKitchen(db: SupabaseClient, orderId: string, hold: boolean): Promise<boolean> {
  const { error } = await db
    .from('kitchen_clients')
    .update({ status: hold ? 'paused' : 'active' })
    .eq('id', orderId)
    .eq('status', hold ? 'active' : 'paused');
  return !error;
}

/** Creates the card-payment link for a stored order and marks it "pending". Returns null when online payment is not set up. */
export async function startOnlinePayment(
  db: SupabaseClient,
  order: { id: string; total: number; language?: string }
): Promise<{ url: string } | { error: string } | null> {
  if (!onlinePaymentsConfigured()) return null;
  try {
    const lang = order.language === 'ka' || order.language === 'en' ? order.language : 'ru';
    const { url, ref } = await createFlittPayment({ orderId: order.id, amountGEL: Number(order.total), language: lang });
    await db.from('site_orders').update({ payment_status: 'pending', payment_ref: ref || null }).eq('id', order.id);
    return { url };
  } catch (e: any) {
    return { error: e?.message || 'payment error' };
  }
}
