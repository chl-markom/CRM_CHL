import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Source_Serif_4 } from 'next/font/google';
import '@phosphor-icons/web/duotone';
import './broadsheet.css';
import './globals.css';
import { AppStateProvider } from '@/lib/app-state';
import AppShell from '@/components/AppShell';
import { penggunaSaatIni } from '@/lib/auth';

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

/**
 * Setiap halaman dirender per-permintaan, bukan sekali saat build.
 *
 * Isi sidebar bergantung pada hak akses yang membukanya, dan nama di topbar
 * pada siapa yang masuk — keduanya tidak bisa dibekukan jadi satu HTML yang
 * dibagi ke semua orang. Tanpa baris ini, halaman yang tidak menyentuh
 * `cookies()` akan ikut terprerender pada waktu build, lengkap dengan menu
 * manajer di dalamnya, lalu disajikan apa adanya kepada seorang sales. Data
 * sungguhannya tetap aman — `middleware.ts` dan penjaga endpoint yang
 * menjaganya — tapi menu yang salah sudah cukup jadi cacat tersendiri.
 */
export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Rumah CRM · Sales & Marketing',
  description: 'Prototipe Fase 1 — CRM Sales & Marketing pengembang perumahan',
};

/**
 * Pengguna dibaca sekali di sini, bukan di tiap layar.
 *
 * Nama dan hak akses yang sama dipakai sidebar (menu mana yang digambar),
 * topbar (siapa yang tertera), dan tiap layar yang perlu tahu. Membacanya di
 * satu tempat berarti tidak ada dua bagian layar yang bisa memperlihatkan
 * pengguna yang berbeda pada saat yang sama.
 *
 * Ini bukan penjaga akses. Yang menolak permintaan adalah `middleware.ts` dan
 * pemeriksaan di masing-masing endpoint — lihat `lib/auth.ts`.
 */
export default async function RootLayout({ children }: { children: ReactNode }) {
  const pengguna = await penggunaSaatIni();

  return (
    <html lang="id" className={sourceSerif.variable}>
      <body>
        <AppStateProvider pengguna={pengguna}>
          <AppShell pengguna={pengguna}>{children}</AppShell>
        </AppStateProvider>
      </body>
    </html>
  );
}
