'use client';

import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { useApp } from '@/lib/app-state';
import type { Pengguna } from '@/lib/pengguna';
import Sidebar from './Sidebar';
import Topbar from './Topbar';
import LeadDrawer from './LeadDrawer';
import BookingDialog from './BookingDialog';
import Icon from './Icon';

/**
 * Kerangka aplikasi: sidebar, topbar, dan isinya.
 *
 * Dua keadaan tidak mendapat kerangka itu — layar login, dan permintaan mana
 * pun yang belum punya sesi. Keduanya digambar polos. Bukan sekadar soal
 * tampilan: sidebar berisi nama menu yang belum tentu boleh dibuka orangnya,
 * dan topbar menampilkan nama pengguna yang saat itu belum ada.
 */
export default function AppShell({
  pengguna = null,
  children,
}: {
  pengguna?: Pengguna | null;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const { theme, drawer, leadMode, dialog, toast } = useApp();
  const drawerOpen = leadMode === 'drawer' && drawer != null && !pathname.startsWith('/leads/detail');

  if (pengguna == null || pathname === '/login') {
    return (
      <div
        data-theme={theme}
        style={{
          minHeight: '100vh',
          background: 'var(--color-bg)',
          color: 'var(--color-text)',
          fontFamily: 'var(--font-body)',
        }}
      >
        {children}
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
