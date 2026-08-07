'use client';

import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { useApp } from '@/lib/app-state';
import { useAkun } from '@/lib/akun';
import Sidebar from './Sidebar';
import Topbar from './Topbar';
import LeadDrawer from './LeadDrawer';
import BookingDialog from './BookingDialog';
import Masuk from './Masuk';
import Icon from './Icon';

export default function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { theme, drawer, leadMode, dialog, toast } = useApp();
  const { akun, modePeragaan, adaAkun, galat } = useAkun();
  const drawerOpen = leadMode === 'drawer' && drawer != null && !pathname.startsWith('/leads/detail');

  /**
   * Gerbang aplikasi.
   *
   * `undefined` berarti keadaan akun masih dimuat — layar ditahan sebentar
   * alih-alih berkedip dari layar masuk ke aplikasi (atau sebaliknya) setiap
   * kali halaman dibuka.
   *
   * Ini gerbang **tampilan**, bukan penjagaan. Yang sungguh menahan data ada di
   * server (`lib/penjaga.ts`); tanpa itu, gerbang di peramban hanya menyulitkan
   * orang yang tidak berniat menembusnya.
   */
  if (akun === undefined) {
    return (
      <div
        data-theme={theme}
        style={{
          minHeight: '100vh',
          display: 'grid',
          placeItems: 'center',
          background: 'var(--color-surface)',
          color: 'color-mix(in srgb, var(--color-text) 45%, transparent)',
          fontFamily: 'var(--font-body)',
          fontSize: 13.5,
        }}
      >
        Memuat…
      </div>
    );
  }

  if (!akun && !modePeragaan) {
    return (
      <div data-theme={theme}>
        <Masuk adaAkun={adaAkun} galat={galat} />
      </div>
    );
  }

  return (
    <div
      data-theme={theme}
      style={{
        display: 'flex',
        height: '100vh',
        overflow: 'hidden',
        background: 'var(--color-bg)',
        color: 'var(--color-text)',
        fontFamily: 'var(--font-body)',
      }}
    >
      <Sidebar />

      <main style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
        <Topbar />
        <div style={{ flex: 1, overflowY: 'auto', padding: 30 }}>{children}</div>
      </main>

      {drawerOpen && <LeadDrawer />}
      {dialog && <BookingDialog />}

      {toast && (
        <div
          role="status"
          style={{
            position: 'fixed',
            left: '50%',
            bottom: 26,
            transform: 'translateX(-50%)',
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            padding: '12px 18px',
            background: 'var(--color-neutral-900)',
            color: 'var(--color-neutral-100)',
            borderRadius: 2,
            boxShadow: 'var(--shadow-lg)',
            fontSize: 13.5,
            animation: 'toastIn .18s ease-out',
            zIndex: 40,
          }}
        >
          <Icon name="ph-check-circle" style={{ fontSize: 18, color: 'var(--color-accent-400)' }} />
          {toast}
        </div>
      )}
    </div>
  );
}
