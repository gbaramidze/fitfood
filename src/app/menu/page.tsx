import type { Metadata } from 'next';
import { MenuPage } from '@/components/order/MenuPage';

export const metadata: Metadata = {
  title: 'Меню FitFood Batumi — блюда рационов с КБЖУ',
  description: 'Все блюда рационов FitFood: фото, калории, белки, жиры, углеводы и состав. Любое блюдо можно поставить в рацион или заменить.',
};

export default function Page() {
  return <MenuPage />;
}
