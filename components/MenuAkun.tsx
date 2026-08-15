'use client';

import { useEffect, useRef, useState } from 'react';
import { useApp, useUser } from '@/lib/app-state';
import { aksiKeluar } from '@/app/login/actions';
import Icon from './Icon';

const MUTED = 'color-mix(in srgb, var(--color-text) 55%, transparent)';

/**
 * Kartu pengguna di ujung kanan topbar, sekarang dengan menu di baliknya.
 *
 * Sebelum ada autentikasi, tombol ini menukar peran Sales ↔ Supervisor — dua
 * orang khayalan yang bertukar tempat untuk memperlihatkan dua versi dashboard.
 * Saklar itu tidak dihapus, tapi dipindahkan ke dalam menu dan hanya muncul di
 * mode prototipe. Dengan pengguna sungguhan, peran bukan lagi pilihan tampilan:
 * menukarnya di peramban tidak akan membuka satu pun menu yang ditolak server,
 * jadi yang tersisa hanya antarmuka yang berbohong.
 */
export default function MenuAkun() {
  const { pengguna, bisaTukarPeran, toggleRole, role } = useApp();
  const user = useUser();
  const [buka, setBuka] = useState(false);
  const [keluarBusy, setKeluarBusy] = useState(false);
  const kotak = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!buka) return;
    const klik = (e: MouseEvent) => {
      if (kotak.current && !kotak.current.contains(e.target as Node)) setBuka(false);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setBuka(false);
    };
    document.addEventListener('mousedown', klik);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', klik);
      document.removeEventListener('keydown', esc);
    };
  }, [buka]);

  const baris: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    width: '100%',
    padding: '9px 14px',
    border: 0,
    background: 'transparent',
    color: 'inherit',
    font: 'inherit',
    fontSize: 13.5,
    textAlign: 'left',
    cursor: 'pointer',
  };

  return (
    <div style={{ position: 'relative' }} ref={kotak}>
      <button
        type="button"
        onClick={() => setBuka((b) => !b)}
        className="hov-7"
        title="Akun"
        aria-expanded={buka}
        aria-haspopup="menu"
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 9,
          cursor: 'pointer',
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
          <span style={{ display: 'block', fontSize: 10.5, color: MUTED }}>{user.role}</span>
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

      {buka && (
        <div
          role="menu"
          style={{
            position: 'absolute',
            top: 'calc(100% + 6px)',
            right: 0,
            zIndex: 40,
            width: 268,
            background: 'var(--color-surface)',
            border: '1px solid var(--color-divider)',
            boxShadow: 'var(--shadow-lg)',
          }}
        >
          <div style={{ padding: '11px 14px', borderBottom: '1px solid var(--color-divider)' }}>
            <div style={{ fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: 13.5 }}>{user.name}</div>
            <div style={{ fontSize: 11.5, color: MUTED, marginTop: 2 }}>
              {pengguna && !pengguna.tamu ? `@${pengguna.username}` : 'Belum ada autentikasi'}
            </div>
          </div>

          {pengguna && !pengguna.tamu ? (
            <>
              <a href="/akun" style={{ ...baris, textDecoration: 'none' }} role="menuitem">
                <Icon name="ph-key" style={{ fontSize: 17, color: MUTED }} />
                Ganti kata sandi
              </a>

              {/* Server action, bukan `fetch` — cookie sesi hanya bisa dihapus
                  dari server, dan `<form>` biasa tetap bekerja tanpa JavaScript. */}
              <form action={aksiKeluar} onSubmit={() => setKeluarBusy(true)}>
                <button
                  type="submit"
                  role="menuitem"
                  disabled={keluarBusy}
                  style={{ ...baris, borderTop: '1px solid var(--color-divider)' }}
                >
                  <Icon name="ph-sign-out" style={{ fontSize: 17, color: 'var(--color-accent-2)' }} />
                  {keluarBusy ? 'Keluar…' : 'Keluar'}
                </button>
              </form>
            </>
          ) : (
            <>
              <p style={{ margin: 0, padding: '11px 14px', fontSize: 12.5, lineHeight: 1.5, color: MUTED }}>
                Aplikasi berjalan tanpa login karena <code>DATABASE_URL</code> belum diisi. Sambungkan Neon untuk
                menyalakan akun dan hak akses.
              </p>
              {bisaTukarPeran && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    toggleRole();
                    setBuka(false);
                  }}
                  style={{ ...baris, borderTop: '1px solid var(--color-divider)' }}
                >
                  <Icon name="ph-arrows-left-right" style={{ fontSize: 17, color: MUTED }} />
                  Lihat sebagai {role === 'supervisor' ? 'Sales' : 'Supervisor'}
                </button>
              )}
              <a
                href="/setup"
                role="menuitem"
                style={{ ...baris, textDecoration: 'none', borderTop: '1px solid var(--color-divider)' }}
              >
                <Icon name="ph-wrench" style={{ fontSize: 17, color: MUTED }} />
                Status layanan
              </a>
            </>
          )}
        </div>
      )}
    </div>
  );
}
