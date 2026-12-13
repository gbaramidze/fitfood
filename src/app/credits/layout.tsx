import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Источники фото — FitFood Batumi', robots: { index: false } };

export default function CreditsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
