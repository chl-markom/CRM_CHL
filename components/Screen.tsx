'use client';

import { useCallback, useEffect, useState } from 'react';
import type { Customer } from '@/lib/customer';
import type { Activity } from '@/lib/db';
import Icon from './Icon';

/**
 * Potongan yang dipakai berulang oleh layar-layar turunan.
 *
 * Sebagian besar menu di sidebar bukan data baru — mereka sudut pandang lain
 * atas lead, customer, dan aktivitas yang sudah tersimpan. Menyatukan bagian
 * yang sama di sini menjaga semuanya berperilaku serupa: judul yang sama,
 * keadaan kosong yang sama, dan spanduk data-contoh yang sama.
 */

export const MUTED = 'color-mix(in srgb, var(--color-text) 55%, transparent)';
export const FAINT = 'color-mix(in srgb, var(--color-text) 40%, transparent)';

export interface KpiItem {
  label: string;
  nilai: string;
  catatan?: string;
  warn?: boolean;
}

export function KpiRow({ items }: { items: KpiItem[] }) {
  return (
    <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 18 }}>
      {items.map((k) => (
        <div
          key={k.label}
          style={{
            flex: '1 1 150px',
            padding: '12px 14px',
            border: '1px solid var(--color-divider)',
            borderTop: `2px solid ${k.warn ? 'var(--color-accent-2)' : 'var(--color-accent)'}`,
            background: 'var(--color-surface)',
          }}
        >
          <div style={{ fontSize: 10.5, letterSpacing: '.12em', textTransform: 'uppercase', color: FAINT }}>
            {k.label}
          </div>
          <div style={{ fontSize: 26, fontFamily: 'var(--font-heading)', margin: '4px 0 2px' }}>{k.nilai}</div>
          {k.catatan && <div style={{ fontSize: 12, color: MUTED }}>{k.catatan}</div>}
        </div>
      ))}
    </div>
  );
}

export function SourceBanner({ source, reason }: { source: string | null; reason: string | null }) {
  if (source !== 'placeholder' || !reason) return null;
  return (
    <p
      style={{
        fontSize: 12.5,
        color: MUTED,
        margin: '0 0 16px',
        padding: '9px 12px',
        border: '1px solid var(--color-divider)',
        background: 'color-mix(in srgb, var(--color-process-yellow) 12%, transparent)',
      }}
    >
      Data contoh — {reason}.{' '}
      <a href="/setup" style={{ color: 'inherit' }}>
        Buka status layanan
      </a>
    </p>
  );
}

export function Empty({ ikon, judul, petunjuk }: { ikon: string; judul: string; petunjuk: string }) {
  return (
    <div style={{ padding: '44px 4px', textAlign: 'center' }}>
      <Icon name={ikon} style={{ fontSize: 34, color: FAINT }} />
      <p style={{ fontSize: 14, margin: '10px 0 4px' }}>{judul}</p>
      <p style={{ fontSize: 13, color: MUTED, margin: 0 }}>{petunjuk}</p>
    </div>
  );
}

/** Judul + kalimat penjelas di puncak layar turunan. */
export function Intro({ children }: { children: React.ReactNode }) {
  return (
    <p style={{ fontSize: 13.5, color: MUTED, margin: '0 0 18px', maxWidth: 720, lineHeight: 1.6 }}>
      {children}
    </p>
  );
}

/**
 * Bilah proporsi sederhana — dipakai funnel, laporan sales, dan sumber lead.
 * Lebarnya relatif terhadap nilai terbesar, bukan terhadap total, supaya
 * perbandingan antar-baris tetap terbaca saat satu baris mendominasi.
 */
export function Bar({ nilai, maks, warna }: { nilai: number; maks: number; warna?: string }) {
  const w = maks > 0 ? Math.max(2, Math.round((nilai / maks) * 100)) : 0;
  return (
    <div style={{ height: 7, background: 'var(--color-neutral-200)', minWidth: 60 }}>
      <div style={{ width: `${w}%`, height: '100%', background: warna ?? 'var(--color-accent)' }} />
    </div>
  );
}

/* — pengambilan data bersama — */

export interface Muatan<T> {
  data: T[];
  source: 'neon' | 'placeholder' | null;
  reason: string | null;
  loading: boolean;
  reload: () => Promise<void>;
}

function useKoleksi<T>(url: string, kunci: string): Muatan<T> {
  const [data, setData] = useState<T[]>([]);
  const [source, setSource] = useState<'neon' | 'placeholder' | null>(null);
  const [reason, setReason] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    try {
      const r = await fetch(url, { cache: 'no-store' });
      const d = (await r.json()) as Record<string, unknown>;
      setData((d[kunci] as T[]) ?? []);
      setSource((d.source as 'neon' | 'placeholder') ?? null);
      setReason((d.reason as string) ?? null);
    } catch (e) {
      setReason(e instanceof Error ? e.message : String(e));
      setSource('placeholder');
    } finally {
      setLoading(false);
    }
  }, [url, kunci]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { data, source, reason, loading, reload };
}

export const useCustomers = (): Muatan<Customer> => useKoleksi<Customer>('/api/customers', 'customers');
export const useActivities = (): Muatan<Activity> => useKoleksi<Activity>('/api/activities/all', 'activities');
