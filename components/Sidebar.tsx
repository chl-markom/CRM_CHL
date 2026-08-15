'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { navUntuk } from '@/lib/nav';
import { useApp } from '@/lib/app-state';
import Icon from './Icon';

const ROW: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 10,
  width: '100%',
  textAlign: 'left',
  cursor: 'pointer',
  font: 'inherit',
  fontSize: 14,
  padding: '8px 8px',
  border: 0,
  borderRadius: 2,
  color: 'inherit',
  textDecoration: 'none',
};

export default function Sidebar() {
  const pathname = usePathname();
  const { showPhaseBadges, pengguna } = useApp();
  // Menu yang tidak boleh dibuka tidak digambar sama sekali. Menggambarnya
  // dalam keadaan mati hanya memberi tahu seorang sales apa saja yang ada di
  // aplikasi ini tanpa memberinya jalan ke sana — dan `middleware.ts` toh
  // menolak rutenya, jadi yang tersisa cuma kekecewaan.
  const nav = navUntuk(pengguna?.akses ?? 'manager');
  const [open, setOpen] = useState<Record<string, boolean>>({
    leads: true,
    sales: false,
    inventory: false,
  });

  return (
    <aside
      style={{
        width: 250,
        flex: 'none',
        display: 'flex',
        flexDirection: 'column',
        padding: '20px 15px',
        overflowY: 'auto',
        background: 'var(--color-bg)',
        borderRight: '1px solid var(--color-divider)',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, padding: '0 6px 4px' }}>
        <span style={{ fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: 21, letterSpacing: '-.02em' }}>
          Rumah
        </span>
        <span style={{ fontFamily: 'var(--font-heading)', fontSize: 21, color: 'var(--color-accent)' }}>CRM</span>
      </div>
      <div
        style={{
          padding: '0 6px 20px',
          fontSize: 10.5,
          letterSpacing: '.14em',
          textTransform: 'uppercase',
          color: 'color-mix(in srgb, var(--color-text) 50%, transparent)',
        }}
      >
        Sales &amp; Marketing
      </div>

      <nav style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        {nav.map((item) => {
          const subHrefs = (item.sub ?? []).map((s) => s.href);
          const activeSelf = pathname === item.href;
          const activeSub = subHrefs.includes(pathname);
          const isOpen = !!open[item.id];
          const iconColor = activeSelf || activeSub ? 'var(--color-accent)' : 'currentColor';
          const label = (
            <>
              <Icon name={item.icon} style={{ fontSize: 18, color: iconColor }} />
              <span
                style={{
                  flex: 1,
                  fontFamily: activeSelf || activeSub ? 'var(--font-heading)' : 'var(--font-body)',
                }}
              >
                {item.label}
              </span>
              {item.sub && (
                <Icon
                  name={isOpen ? 'ph-caret-down' : 'ph-caret-right'}
                  style={{ fontSize: 13, opacity: 0.5 }}
                />
              )}
              {item.phase && showPhaseBadges && (
                <span
                  style={{
                    fontSize: 9.5,
                    letterSpacing: '.08em',
                    color: 'color-mix(in srgb, var(--color-text) 40%, transparent)',
                  }}
                >
                  {item.phase}
                </span>
              )}
            </>
          );
          const bg = activeSelf ? 'color-mix(in srgb, var(--color-accent) 14%, transparent)' : 'transparent';

          return (
            <div key={item.id} style={{ display: 'flex', flexDirection: 'column' }}>
              {item.sub ? (
                <button
                  type="button"
                  className="hov-7"
                  style={{ ...ROW, background: bg }}
                  onClick={() => setOpen((o) => ({ ...o, [item.id]: !isOpen }))}
                  aria-expanded={isOpen}
                >
                  {label}
                </button>
              ) : (
                <Link href={item.href!} className="hov-7" style={{ ...ROW, background: bg }}>
                  {label}
                </Link>
              )}

              {item.sub && isOpen && (
                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 1,
                    margin: '2px 0 6px 26px',
                    paddingLeft: 11,
                    borderLeft: '1px solid var(--color-divider)',
                  }}
                >
                  {item.sub.map((s) => {
                    const on = pathname === s.href;
                    return (
                      <Link
                        key={s.href}
                        href={s.href}
                        className="hov-7"
                        style={{
                          textAlign: 'left',
                          cursor: 'pointer',
                          font: 'inherit',
                          fontSize: 13.5,
                          padding: '5px 8px',
                          border: 0,
                          borderRadius: 2,
                          textDecoration: 'none',
                          background: on ? 'color-mix(in srgb, var(--color-accent) 14%, transparent)' : 'transparent',
                          color: on ? 'var(--color-accent-700)' : 'color-mix(in srgb, var(--color-text) 78%, transparent)',
                        }}
                      >
                        {s.label}
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      <div
        style={{
          marginTop: 'auto',
          padding: '18px 6px 0',
          fontSize: 11,
          lineHeight: 1.5,
          color: 'color-mix(in srgb, var(--color-text) 50%, transparent)',
        }}
      >
        Struktur 12 menu dikunci sesuai PRD v2.0. Label “F2/F3” menandai modul di luar Fase 1 — kerangkanya
        digambar, isinya menyusul.
      </div>
    </aside>
  );
}
