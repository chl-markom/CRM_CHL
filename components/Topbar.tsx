'use client';

import { usePathname } from 'next/navigation';
import { titleFor } from '@/lib/nav';
import { useApp } from '@/lib/app-state';
import Icon from './Icon';
import Notifications from './Notifications';
import MenuAkun from './MenuAkun';

export default function Topbar() {
  const pathname = usePathname();
  const { theme, toggleTheme } = useApp();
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

      <MenuAkun />

    </header>
  );
}
