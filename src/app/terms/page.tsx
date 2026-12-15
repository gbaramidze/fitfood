import type { Metadata } from 'next';
import { LegalPage } from '@/components/order/LegalPage';

export const metadata: Metadata = {
  title: 'Условия пользования — FitFood Batumi',
  description: 'Правила заказа, оплаты и доставки рационов FitFood в Батуми.',
};

export default function Page() {
  return <LegalPage id="terms" />;
}
