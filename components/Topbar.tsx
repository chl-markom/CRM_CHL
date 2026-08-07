'use client';

import { usePathname } from 'next/navigation';
import { titleFor } from '@/lib/nav';
import { useApp, useUser } from '@/lib/app-state';
import { useAkun } from '@/lib/akun';
import Icon from './Icon';
import Notifications from './Notifications';

export default function Topbar() {
  const pathname = usePathname();
  const { theme, toggleTheme, toggleRole } = useApp();
  const { akun, modePeragaan, keluar } = useAkun();
  const user = useUser();
  const [crumb, title] = titleFor(pathname);

  return (
    <header
      style={{
        flex: 'none',
        display: 'flex',
        alignItems: 'center',
        gap: 15,
        padding: '14px 30px',
        borderBottom: '1px solid var(--color-divider)',
      }}
    >
      <div style={{ minWidth: 0 }}>
        <div
          style={{
            fontSize: 10.5,
            letterSpacing: '.14em',
            textTransform: 'uppercase',
            color: 'color-mix(in srgb, var(--color-text) 50%, transparent)',
          }}
        >
          {crumb}
        </div>
        <div style={{ fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: 19, lineHeight: 1.2 }}>
          {title}
        </div>
      </div>

      <label
        style={{
          marginLeft: 'auto',
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          width: 290,
          padding: '6px 10px',
          background: 'var(--color-surface)',
          border: '1px solid var(--color-divider)',
          borderRadius: 2,
        }}
      >
        <Icon name="ph-magnifying-glass" style={{ fontSize: 16, opacity: 0.6 }} />
        <input
          className="input"
          placeholder="Cari lead, customer, unit, no. transaksi…"
          style={{ border: 0, background: 'transparent', minHeight: 'auto', padding: 0, fontSize: 13.5 }}
        />
      </label>

      <button
        type="button"
        onClick={toggleTheme}
        className="btn btn-secondary btn-icon"
        title="Mode terang / gelap"
      >
        <Icon name={theme === 'dark' ? 'ph-sun' : 'ph-moon-stars'} style={{ fontSize: 17 }} />
      </button>

      <Notifications />

      <button
        type="button"
        // Dengan akun sungguhan perannya sudah ditentukan akunnya; tombol tukar
        // peran hanya tersisa di mode peragaan, tempat memang tidak ada yang masuk.
        onClick={modePeragaan ? toggleRole : undefined}
        className="hov-7"
        title={modePeragaan ? 'Tukar peran Sales ↔ Supervisor' : `Masuk sebagai ${user.name}`}
        style={{
          cursor: modePeragaan ? 'pointer' : 'default',
          display: 'flex',
          alignItems: 'center',
          gap: 9,
          font: 'inherit',
          padding: '4px 4px 4px 12px',
          border: '1px solid var(--color-divider)',
          borderRadius: 2,
          background: 'transparent',
          color: 'inherit',
        }}
      >
        <span style={{ textAlign: 'right', lineHeight: 1.25 }}>
          <span style={{ display: 'block', fontSize: 12.5, fontFamily: 'var(--font-heading)', fontWeight: 600 }}>
            {user.name}
          </span>
          <span style={{ display: 'block', fontSize: 10.5, color: 'color-mix(in srgb, var(--color-text) 55%, transparent)' }}>
            {user.role}
          </span>
        </span>
        <span
          style={{
            width: 30,
            height: 30,
            display: 'grid',
            placeItems: 'center',
            borderRadius: '50%',
            fontSize: 12,
            fontFamily: 'var(--font-heading)',
            fontWeight: 600,
            background: 'var(--color-accent)',
            color: 'var(--color-bg)',
          }}
        >
          {user.initial}
        </span>
      </button>

      {akun && (
        <button
          type="button"
          onClick={() => void keluar()}
          className="btn btn-secondary btn-icon"
          title={`Keluar dari akun ${akun.email}`}
          aria-label="Keluar"
        >
          <Icon name="ph-sign-out" style={{ fontSize: 17 }} />
        </button>
      )}
    </header>
  );
}
