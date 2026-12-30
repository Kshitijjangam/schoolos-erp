import type { Metadata } from 'next';
import './globals.css';
import { AppProviders } from '@/lib/auth-context';

export const metadata: Metadata = {
  title: 'SchoolOS — Institutional School & Junior College ERP',
  description:
    "Unified School & Junior College Management ERP for Parents' Association English School & Junior College, Satara, Maharashtra.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="font-sans min-h-screen bg-background text-foreground">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
