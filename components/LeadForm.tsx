'use client';

import { useEffect, useState } from 'react';
import { CLUSTERS, LEAD_STAGES, SALES_NAMES, type Lead } from '@/lib/data';
import Icon from './Icon';

/**
 * Form tambah lead.
 *
 * Deteksi duplikat nomor HP (PRD §5.1) tidak dikerjakan di sini — indeks unik
 * di database yang menegakkannya, dan pesan `409` dari server ditampilkan apa
 * adanya. Memeriksa di sisi peramban hanya akan menduakan aturan yang sama di
 * dua tempat, dan yang di peramban selalu yang lebih dulu usang.
 */

const MUTED = 'color-mix(in srgb, var(--color-text) 55%, transparent)';

const SUMBER = [
  'Meta Ads',
  'Google Ads',
  'Instagram',
  'TikTok',
  'Referral',
  'Walk-in',
  'Pameran Kota',
  'Lainnya',
];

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

function Field({ label, children, span }: { label: string; children: React.ReactNode; span?: boolean }) {
  return (
    <label style={{ display: 'block', gridColumn: span ? '1 / -1' : undefined }}>
      <span style={{ display: 'block', fontSize: 12.5, color: MUTED, marginBottom: 4 }}>{label}</span>
      {children}
    </label>
  );
}

export default function LeadForm({
  onClose,
  onCreated,
  disabled,
}: {
  onClose: () => void;
  onCreated: (l: Lead & { id: number }) => void;
  disabled: boolean;
}) {
  const [d, setD] = useState({
    nama: '',
    hp: '',
    sumber: SUMBER[0],
    cluster: CLUSTERS[0]?.name ?? '',
    budget: '',
    skor: '50',
    status: 'Baru',
    sales: '',
    followup: '',
    catatan: '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onClose]);

  const set = (k: keyof typeof d, v: string) => setD((p) => ({ ...p, [k]: v }));

  async function simpan(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch('/api/leads', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          ...d,
          skor: Number(d.skor) || 0,
          sales: d.sales || '—',
          masuk: 'Baru ditambahkan',
          last: 'Belum dihubungi',
        }),
      });
      const data = (await res.json().catch(() => null)) as
        | { ok?: boolean; lead?: Lead & { id: number }; error?: string }
        | null;
      if (!res.ok || !data?.ok || !data.lead) {
        setError(data?.error ?? `Gagal menyimpan (${res.status})`);
        return;
      }
      onCreated(data.lead);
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
          width: 560,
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
            padding: '16px 20px',
            borderBottom: '1px solid var(--color-divider)',
          }}
        >
          <h3 style={{ margin: 0, fontSize: 19 }}>Tambah lead</h3>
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
          style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px 14px', padding: '18px 20px' }}
        >
          <Field label="Nama">
            <input required value={d.nama} onChange={(e) => set('nama', e.target.value)} style={input} />
          </Field>
          <Field label="Telepon / WA">
            <input
              required
              placeholder="08xxxxxxxxxx"
              value={d.hp}
              onChange={(e) => set('hp', e.target.value)}
              style={input}
            />
          </Field>
          <Field label="Sumber">
            <select value={d.sumber} onChange={(e) => set('sumber', e.target.value)} style={input}>
              {SUMBER.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </Field>
          <Field label="Cluster diminati">
            <select value={d.cluster} onChange={(e) => set('cluster', e.target.value)} style={input}>
              {CLUSTERS.map((c) => (
                <option key={c.name}>{c.name}</option>
              ))}
            </select>
          </Field>
          <Field label="Budget">
            <input
              placeholder="Rp 700–850 jt"
              value={d.budget}
              onChange={(e) => set('budget', e.target.value)}
              style={input}
            />
          </Field>
          <Field label="Skor (0–100)">
            <input
              type="number"
              min={0}
              max={100}
              value={d.skor}
              onChange={(e) => set('skor', e.target.value)}
              style={input}
            />
          </Field>
          <Field label="Tahap">
            <select value={d.status} onChange={(e) => set('status', e.target.value)} style={input}>
              {LEAD_STAGES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </Field>
          <Field label="Sales">
            <select value={d.sales} onChange={(e) => set('sales', e.target.value)} style={input}>
              <option value="">Belum di-assign</option>
              {SALES_NAMES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </Field>
          <Field label="Follow up berikutnya">
            <input
              type="date"
              value={d.followup}
              onChange={(e) => set('followup', e.target.value)}
              style={input}
            />
          </Field>
          <Field label="Catatan" span>
            <textarea
              rows={2}
              value={d.catatan}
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
            <span style={{ fontSize: 12, color: MUTED }}>Butuh database tersambung.</span>
          )}
          <span style={{ marginLeft: 'auto', display: 'flex', gap: 8 }}>
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Batal
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving || disabled}>
              {saving ? 'Menyimpan…' : 'Simpan lead'}
            </button>
          </span>
        </footer>
      </form>
    </div>
  );
}
