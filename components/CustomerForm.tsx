'use client';

import { useEffect, useState } from 'react';
import { METODE_BAYAR, TAHAP, type Customer } from '@/lib/customer';
import { CLUSTERS, UNIT_TYPES } from '@/lib/data';
import Icon from './Icon';

/**
 * Form tambah customer.
 *
 * Hanya kolom yang benar-benar sudah diketahui saat booking. Sisanya —
 * NPWP, penghasilan, dokumen — dilengkapi belakangan lewat panel detail,
 * karena memaksa admin mengisi semuanya di muka hanya akan melahirkan
 * baris-baris berisi tanda hubung.
 */

const MUTED = 'color-mix(in srgb, var(--color-text) 55%, transparent)';

const input: React.CSSProperties = {
  width: '100%',
  padding: '7px 9px',
  fontSize: 13,
  font: 'inherit',
  fontFamily: 'var(--font-body)',
  background: 'var(--color-bg)',
  color: 'var(--color-text)',
  border: '1px solid var(--color-divider)',
  borderRadius: 2,
  boxSizing: 'border-box',
};

function Field({
  label,
  hint,
  children,
  span,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
  span?: boolean;
}) {
  return (
    <label style={{ display: 'block', gridColumn: span ? '1 / -1' : undefined }}>
      <span style={{ display: 'block', fontSize: 12.5, color: MUTED, marginBottom: 4 }}>
        {label}
        {hint && <span style={{ fontSize: 11.5, opacity: 0.75 }}> · {hint}</span>}
      </span>
      {children}
    </label>
  );
}

export interface DraftCustomer {
  nama: string;
  hp: string;
  nik: string;
  email: string;
  cluster: string;
  unit: string;
  tipeUnit: string;
  harga: string;
  metodeBayar: string;
  bankKpr: string;
  dp: string;
  tahap: string;
  tanggalBooking: string;
  sales: string;
  followupBerikutnya: string;
  catatan: string;
}

const KOSONG: DraftCustomer = {
  nama: '',
  hp: '',
  nik: '',
  email: '',
  cluster: CLUSTERS[0]?.name ?? '',
  unit: '',
  tipeUnit: UNIT_TYPES[0]?.name ?? '',
  harga: '',
  metodeBayar: 'KPR',
  bankKpr: '',
  dp: '',
  tahap: 'Booking',
  tanggalBooking: '',
  sales: '',
  followupBerikutnya: '',
  catatan: '',
};

/** Menerima "812000000" maupun "812.000.000" — admin mengetik keduanya. */
const angka = (s: string): number => Number(s.replace(/[^\d]/g, '')) || 0;

export default function CustomerForm({
  onClose,
  onCreated,
  disabled,
}: {
  onClose: () => void;
  onCreated: (c: Customer) => void;
  /** Tanpa database tidak ada tempat menyimpan — form tetap tampil tapi terkunci. */
  disabled: boolean;
}) {
  const [draft, setDraft] = useState<DraftCustomer>(KOSONG);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onClose]);

  const set = <K extends keyof DraftCustomer>(k: K, v: DraftCustomer[K]) =>
    setDraft((d) => ({ ...d, [k]: v }));

  async function simpan(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch('/api/customers', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          ...draft,
          harga: angka(draft.harga),
          dp: angka(draft.dp),
          sales: draft.sales || '—',
        }),
      });
      const data = (await res.json().catch(() => null)) as
        | { ok?: boolean; customer?: Customer; error?: string }
        | null;
      if (!res.ok || !data?.ok || !data.customer) {
        setError(data?.error ?? `Gagal menyimpan (${res.status})`);
        return;
      }
      onCreated(data.customer);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 30,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
        background: 'color-mix(in srgb, var(--color-neutral-900) 42%, transparent)',
      }}
    >
      <div onClick={onClose} style={{ position: 'absolute', inset: 0 }} />

      <form
        onSubmit={simpan}
        style={{
          position: 'relative',
          width: 640,
          maxWidth: '100%',
          maxHeight: '100%',
          overflowY: 'auto',
          background: 'var(--color-surface)',
          border: '1px solid var(--color-divider)',
          boxShadow: 'var(--shadow-lg)',
        }}
      >
        <header
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            padding: '16px 20px',
            borderBottom: '1px solid var(--color-divider)',
          }}
        >
          <h3 style={{ margin: 0, fontSize: 19 }}>Tambah customer</h3>
          <button
            type="button"
            onClick={onClose}
            className="btn btn-ghost btn-icon"
            style={{ marginLeft: 'auto' }}
            aria-label="Tutup"
          >
            <Icon name="ph-x" />
          </button>
        </header>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: '12px 14px',
            padding: '18px 20px',
          }}
        >
          <Field label="Nama lengkap" hint="sesuai KTP">
            <input
              required
              value={draft.nama}
              onChange={(e) => set('nama', e.target.value)}
              style={input}
            />
          </Field>
          <Field label="Telepon / WA">
            <input
              required
              value={draft.hp}
              onChange={(e) => set('hp', e.target.value)}
              style={input}
            />
          </Field>
          <Field label="NIK" hint="boleh menyusul">
            <input value={draft.nik} onChange={(e) => set('nik', e.target.value)} style={input} />
          </Field>
          <Field label="Email">
            <input
              type="email"
              value={draft.email}
              onChange={(e) => set('email', e.target.value)}
              style={input}
            />
          </Field>

          <Field label="Cluster">
            <select value={draft.cluster} onChange={(e) => set('cluster', e.target.value)} style={input}>
              {CLUSTERS.map((c) => (
                <option key={c.name}>{c.name}</option>
              ))}
            </select>
          </Field>
          <Field label="Unit" hint="mis. A-07">
            <input value={draft.unit} onChange={(e) => set('unit', e.target.value)} style={input} />
          </Field>
          <Field label="Tipe">
            <select value={draft.tipeUnit} onChange={(e) => set('tipeUnit', e.target.value)} style={input}>
              {UNIT_TYPES.map((t) => (
                <option key={t.name}>{t.name}</option>
              ))}
            </select>
          </Field>
          <Field label="Harga unit" hint="rupiah penuh">
            <input
              inputMode="numeric"
              placeholder="812000000"
              value={draft.harga}
              onChange={(e) => set('harga', e.target.value)}
              style={input}
            />
          </Field>

          <Field label="Metode bayar">
            <select
              value={draft.metodeBayar}
              onChange={(e) => set('metodeBayar', e.target.value)}
              style={input}
            >
              {METODE_BAYAR.map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
          </Field>
          <Field label="Bank KPR">
            <input
              value={draft.bankKpr}
              onChange={(e) => set('bankKpr', e.target.value)}
              style={input}
              disabled={draft.metodeBayar !== 'KPR'}
            />
          </Field>
          <Field label="DP" hint="rupiah penuh">
            <input
              inputMode="numeric"
              value={draft.dp}
              onChange={(e) => set('dp', e.target.value)}
              style={input}
            />
          </Field>
          <Field label="Tahap">
            <select value={draft.tahap} onChange={(e) => set('tahap', e.target.value)} style={input}>
              {TAHAP.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </Field>

          <Field label="Tanggal booking">
            <input
              type="date"
              value={draft.tanggalBooking}
              onChange={(e) => set('tanggalBooking', e.target.value)}
              style={input}
            />
          </Field>
          <Field label="Follow up berikutnya">
            <input
              type="date"
              value={draft.followupBerikutnya}
              onChange={(e) => set('followupBerikutnya', e.target.value)}
              style={input}
            />
          </Field>
          <Field label="Sales penanggung jawab">
            <input
              placeholder="Sales A"
              value={draft.sales}
              onChange={(e) => set('sales', e.target.value)}
              style={input}
            />
          </Field>
          <Field label="Catatan" span>
            <textarea
              rows={2}
              value={draft.catatan}
              onChange={(e) => set('catatan', e.target.value)}
              style={{ ...input, resize: 'vertical', lineHeight: 1.5 }}
            />
          </Field>
        </div>

        <footer
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            padding: '12px 20px',
            borderTop: '1px solid var(--color-divider)',
          }}
        >
          {error && <span style={{ fontSize: 12.5, color: 'var(--color-accent-2-700)' }}>{error}</span>}
          {disabled && !error && (
            <span style={{ fontSize: 12, color: MUTED }}>
              Butuh database tersambung untuk menyimpan.
            </span>
          )}
          <span style={{ marginLeft: 'auto', display: 'flex', gap: 8 }}>
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Batal
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving || disabled}>
              {saving ? 'Menyimpan…' : 'Simpan customer'}
            </button>
          </span>
        </footer>
      </form>
    </div>
  );
}
