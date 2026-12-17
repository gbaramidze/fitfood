import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Photo credits — Fitness Food Batumi', robots: { index: false, follow: true } };

export default function CreditsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
