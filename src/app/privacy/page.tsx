import type { Metadata } from 'next';
import { LegalPage } from '@/components/order/LegalPage';

export const metadata: Metadata = {
  title: 'Политика конфиденциальности — FitFood Batumi',
  description: 'Какие данные получает FitFood, зачем и как их удалить.',
};

export default function Page() {
  return <LegalPage id="privacy" />;
}
