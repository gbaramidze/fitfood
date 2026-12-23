import { calculateCookBreakdownFromProducts, DEFAULT_EXCLUDED_CATEGORIES } from '@/lib/cookCommissionHelper';
import { inRange, tbDayKey, type DayRange } from '@/lib/admin/time';
import type { AdminDish } from '@/types/admin';
import type { PartnerSale } from '@/types/partner';

/**
 * The cook gets 5% of the full (undiscounted) price of kitchen dishes, drinks excluded. Same rule and same numbers as
 * pos_sales_summary in the database, counted from the receipts the panel already has.
 */
export function cookBonus(sales: PartnerSale[], dishes: AdminDish[], range: DayRange | null, excluded: string[] = DEFAULT_EXCLUDED_CATEGORIES) {
  const products = new Map<string, { productId?: string; productName: string; quantity: number; revenue: number }>();
  const noItems = { receipts: 0, gross: 0 };
  sales.forEach(s => {
    if (s.status !== 'completed' || (range && !inRange(tbDayKey(s.createdAt), range))) return;
    if (!s.items?.length) {
      noItems.receipts += 1;
      noItems.gross += Number(s.originalAmount) || Number(s.totalAmount) || 0;
      return;
    }
    s.items.forEach(it => {
      const key = `${it.productId || ''}|${it.productName}`;
      const p = products.get(key) || { productId: it.productId, productName: it.productName, quantity: 0, revenue: 0 };
      const quantity = Number(it.quantity) || 0;
      p.quantity += quantity;
      p.revenue += Number(it.totalPrice) || (Number(it.pricePerUnit) || 0) * quantity;
      products.set(key, p);
    });
  });
  return calculateCookBreakdownFromProducts([...products.values()], dishes, excluded, noItems);
}
