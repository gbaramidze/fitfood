import type { Metadata } from 'next';
import { LegalPage } from '@/components/order/LegalPage';

export const metadata: Metadata = {
  title: 'Отмена и возврат денег — FitFood Batumi',
  description: 'Как отменить рацион FitFood и сколько денег вернётся.',
};

export default function Page() {
  return <LegalPage id="refund" />;
}
