import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Source_Serif_4 } from 'next/font/google';
import '@phosphor-icons/web/duotone';
import './broadsheet.css';
import './globals.css';
import { AppStateProvider } from '@/lib/app-state';
import AppShell from '@/components/AppShell';

/**
 * Broadsheet sets everything — headings, body and UI chrome — in Source
 * Serif 4, with the true italic loaded at the body weight rather than a
 * synthesized oblique.
 */
const sourceSerif = Source_Serif_4({
  subsets: ['latin'],
  weight: ['400', '600'],
  style: ['normal', 'italic'],
  display: 'swap',
  variable: '--font-source-serif',
});

export const metadata: Metadata = {
  title: 'Rumah CRM · Sales & Marketing',
  description: 'Prototipe Fase 1 — CRM Sales & Marketing pengembang perumahan',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id" className={sourceSerif.variable}>
      <body>
        <AppStateProvider>
          <AppShell>{children}</AppShell>
        </AppStateProvider>
      </body>
    </html>
  );
}
