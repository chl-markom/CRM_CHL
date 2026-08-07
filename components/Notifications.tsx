'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useApp } from '@/lib/app-state';
import { hariKeFollowup, labelFollowup } from '@/lib/customer';
import { useSlaNotifikasi } from '@/lib/use-sla';
import Icon from './Icon';

/**
 * Notifikasi diturunkan dari data, bukan disimpan sebagai tabel sendiri.
 *
 * Semua yang perlu diberitahukan sudah bisa dibaca dari lead: jadwal yang
 * lewat, lead yang belum punya pemilik, lead baru yang belum disentuh. Tabel
 * notifikasi terpisah hanya akan menyimpan salinan yang bisa basi — dan
 * notifikasi basi lebih buruk daripada tidak ada notifikasi.
 */

const MUTED = 'color-mix(in srgb, var(--color-text) 55%, transparent)';

interface Item {
  ikon: string;
  warna: string;
  judul: string;
  detail: string;
  href: string;
}

export default function Notifications() {
  const router = useRouter();
  const { leads } = useApp();
  const sla = useSlaNotifikasi();
  const [buka, setBuka] = useState(false);
  const kotak = useRef<HTMLDivElement>(null);

  // Menutup saat menekan di luar atau menekan Esc — panel yang menempel
  // menutupi layar di baliknya.
  useEffect(() => {
    if (!buka) return;
    const klik = (e: MouseEvent) => {
      if (kotak.current && !kotak.current.contains(e.target as Node)) setBuka(false);
    };
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setBuka(false);
    document.addEventListener('mousedown', klik);
    window.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', klik);
      window.removeEventListener('keydown', esc);
    };
  }, [buka]);

  const items = useMemo<Item[]>(() => {
    // SLA respons lebih dulu, dan sengaja: sisanya diukur dalam hitungan hari,
    // yang ini dalam hitungan menit — konsumen di ujung sana sedang menunggu
    // sementara daftar ini dibaca.
    const out: Item[] = sla.slice(0, 6).map((n) => ({
      ikon: n.ikon,
      warna: n.warna,
      judul: n.judul,
      detail: n.detail,
      href: n.href,
    }));

    const terlambat = leads.filter((l) => {
      const d = hariKeFollowup(l.followup ?? null);
      return d != null && d < 0;
    });
    for (const l of terlambat.slice(0, 5)) {
      out.push({
        ikon: 'ph-clock-countdown',
        warna: 'var(--color-accent-2)',
        judul: `Follow up ${l.nama} terlambat`,
        detail: `${labelFollowup(l.followup ?? null)} · ${l.status} · ${l.sales}`,
        href: '/sales/followup',
      });
    }

    const belumAssign = leads.filter((l) => !l.sales || l.sales === '—');
    if (belumAssign.length > 0) {
      out.push({
        ikon: 'ph-user-plus',
        warna: 'var(--color-process-yellow)',
        judul: `${belumAssign.length} lead belum di-assign`,
        detail: belumAssign.slice(0, 3).map((l) => l.nama).join(', '),
        href: '/leads/assignment',
      });
    }

    const baru = leads.filter((l) => l.status === 'Baru' && (!l.last || /belum/i.test(l.last)));
    if (baru.length > 0) {
      out.push({
        ikon: 'ph-fire',
        warna: 'var(--color-accent)',
        judul: `${baru.length} lead baru belum dihubungi`,
        detail: baru.slice(0, 3).map((l) => l.nama).join(', '),
        href: '/leads',
      });
    }

    return out;
  }, [leads, sla]);

  /** Titik merah, bukan kuning, bila ada yang diukur dalam menit. */
  const mendesak = sla.some((n) => n.kelompok === 'Perlu tindakan');

  return (
    <div style={{ position: 'relative' }} ref={kotak}>
      <button
        type="button"
        onClick={() => setBuka((b) => !b)}
        className="btn btn-secondary btn-icon"
        title="Notifikasi"
        aria-expanded={buka}
        style={{ position: 'relative' }}
      >
        <Icon name="ph-bell" style={{ fontSize: 17 }} />
        {items.length > 0 && (
          <span
            style={{
              position: 'absolute',
              top: 5,
              right: 6,
              width: mendesak ? 9 : 7,
              height: mendesak ? 9 : 7,
              borderRadius: '50%',
              background: mendesak ? 'var(--color-accent-2)' : 'var(--color-process-yellow)',
            }}
          />
        )}
      </button>

      {buka && (
        <div
          role="menu"
          style={{
            position: 'absolute',
            top: 'calc(100% + 6px)',
            right: 0,
            zIndex: 40,
            width: 320,
            maxHeight: 380,
            overflowY: 'auto',
            background: 'var(--color-surface)',
            border: '1px solid var(--color-divider)',
            boxShadow: 'var(--shadow-lg)',
          }}
        >
          <div
            style={{
              padding: '10px 14px',
              borderBottom: '1px solid var(--color-divider)',
              fontSize: 11,
              letterSpacing: '.1em',
              textTransform: 'uppercase',
              color: MUTED,
            }}
          >
            Notifikasi
          </div>

          {items.length === 0 ? (
            <p style={{ padding: '18px 14px', margin: 0, fontSize: 13, color: MUTED }}>
              Tidak ada yang perlu ditindaklanjuti sekarang.
            </p>
          ) : (
            items.map((n, i) => (
              <button
                key={i}
                type="button"
                className="hov-5"
                onClick={() => {
                  setBuka(false);
                  router.push(n.href);
                }}
                style={{
                  display: 'flex',
                  gap: 10,
                  width: '100%',
                  textAlign: 'left',
                  padding: '11px 14px',
                  border: 0,
                  borderBottom: '1px solid var(--color-divider)',
                  background: 'transparent',
                  cursor: 'pointer',
                }}
              >
                <Icon name={n.ikon} style={{ fontSize: 17, color: n.warna, flexShrink: 0, marginTop: 1 }} />
                <span style={{ minWidth: 0 }}>
                  <span style={{ display: 'block', fontSize: 13.5 }}>{n.judul}</span>
                  <span
                    style={{
                      display: 'block',
                      fontSize: 11.5,
                      color: MUTED,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {n.detail}
                  </span>
                </span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}
