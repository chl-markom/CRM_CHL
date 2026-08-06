'use client';

import { useMemo, useState } from 'react';
import { useApp } from '@/lib/app-state';
import { CLUSTERS, UNIT_TYPES } from '@/lib/data';
import { METODE_BAYAR, rupiah } from '@/lib/customer';
import { leadAt } from '@/lib/lead';
import Icon from './Icon';

/**
 * Konversi lead menjadi customer.
 *
 * Inilah jembatan yang selama ini kosong: papan Pipeline berhenti di Booking,
 * dan Database Customer dimulai dari sana, tetapi tidak ada yang menyeberang.
 * Dialog ini membuat baris customer dari lead, menautkan keduanya lewat
 * `lead_id`, dan memindahkan lead ke tahap Booking.
 *
 * Batas diskon tetap ditegakkan (PRD §6): diskon melewati wewenang sales tidak
 * membatalkan booking, tetapi ditandai menunggu approval supervisor.
 */

const MUTED = 'color-mix(in srgb, var(--color-text) 55%, transparent)';
const BATAS_DISKON_SALES = 5;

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

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label style={{ display: 'block' }}>
      <span style={{ display: 'block', fontSize: 12.5, color: MUTED, marginBottom: 4 }}>{label}</span>
      {children}
    </label>
  );
}

const angka = (s: string) => Number(s.replace(/[^\d]/g, '')) || 0;

export default function BookingDialog() {
  const { setDialog, flash, drawer, leads, leadsSource, reloadLeads } = useApp();
  const lead = leadAt(drawer, leads);

  const [unit, setUnit] = useState('');
  const [cluster, setCluster] = useState(lead.cluster || CLUSTERS[0]?.name || '');
  const [tipe, setTipe] = useState(UNIT_TYPES[0]?.name ?? '');
  const [harga, setHarga] = useState('');
  const [diskonPersen, setDiskonPersen] = useState('0');
  const [dp, setDp] = useState('');
  const [metode, setMetode] = useState<string>('KPR');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const hitung = useMemo(() => {
    const h = angka(harga);
    const d = Math.max(0, Math.min(100, Number(diskonPersen) || 0));
    const potongan = Math.round((h * d) / 100);
    return { harga: h, diskon: d, potongan, akhir: h - potongan, lewatBatas: d > BATAS_DISKON_SALES };
  }, [harga, diskonPersen]);

  const readOnly = leadsSource !== 'neon' || lead.id == null;

  async function konversi() {
    if (!hitung.harga) {
      setError('Harga unit wajib diisi.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/customers', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          nama: lead.nama,
          hp: lead.hp,
          cluster,
          unit,
          tipeUnit: tipe,
          harga: hitung.akhir,
          metodeBayar: metode,
          dp: angka(dp),
          tahap: 'Booking',
          tanggalBooking: new Date().toISOString().slice(0, 10),
          sales: lead.sales,
          leadId: lead.id,
          catatan: hitung.lewatBatas
            ? `Diskon ${hitung.diskon}% (${rupiah(hitung.potongan)}) melewati batas ${BATAS_DISKON_SALES}% — menunggu approval supervisor.`
            : hitung.diskon > 0
              ? `Diskon ${hitung.diskon}% (${rupiah(hitung.potongan)}) disetujui dalam batas sales.`
              : '',
        }),
      });
      const d = (await res.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
      if (!res.ok || !d?.ok) {
        setError(d?.error ?? `Gagal (${res.status})`);
        return;
      }

      // Lead ikut pindah ke tahap Booking supaya papan Pipeline dan Database
      // Customer tidak saling bertentangan.
      await fetch(`/api/leads/${lead.id}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          status: 'Booking',
          aktivitas: `Dikonversi ke customer · ${cluster} ${unit || '(unit belum dipilih)'} · ${rupiah(hitung.akhir)}`,
        }),
      }).catch(() => {
        /* customer-nya sudah dibuat; kegagalan di sini tidak membatalkan itu */
      });

      setDialog(false);
      flash(
        hitung.lewatBatas
          ? `${lead.nama} jadi customer · diskon menunggu approval supervisor`
          : `${lead.nama} jadi customer · tercatat di Database Customer`,
      );
      await reloadLeads();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="dialog-backdrop" style={{ zIndex: 30 }} role="dialog" aria-modal="true">
      <div className="dialog" style={{ maxWidth: 560 }}>
        <div className="dialog-title">Konversi {lead.nama} ke Booking</div>

        <div className="dialog-body">
          <p style={{ marginTop: 0, marginBottom: 14, fontSize: 13, color: MUTED }}>
            Lead ini akan dicatat sebagai customer dan muncul di Database Customer. Tahap lead
            berpindah ke Booking, dan keduanya tetap tertaut.
          </p>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px 14px' }}>
            <Field label="Cluster">
              <select value={cluster} onChange={(e) => setCluster(e.target.value)} style={input}>
                {CLUSTERS.map((c) => (
                  <option key={c.name}>{c.name}</option>
                ))}
              </select>
            </Field>
            <Field label="Unit">
              <input placeholder="A-07" value={unit} onChange={(e) => setUnit(e.target.value)} style={input} />
            </Field>
            <Field label="Tipe">
              <select value={tipe} onChange={(e) => setTipe(e.target.value)} style={input}>
                {UNIT_TYPES.map((t) => (
                  <option key={t.name}>{t.name}</option>
                ))}
              </select>
            </Field>
            <Field label="Harga unit">
              <input
                inputMode="numeric"
                placeholder="812000000"
                value={harga}
                onChange={(e) => setHarga(e.target.value)}
                style={input}
              />
            </Field>
            <Field label="Diskon (%)">
              <input
                type="number"
                min={0}
                max={100}
                step="0.5"
                value={diskonPersen}
                onChange={(e) => setDiskonPersen(e.target.value)}
                style={input}
              />
            </Field>
            <Field label="DP">
              <input inputMode="numeric" value={dp} onChange={(e) => setDp(e.target.value)} style={input} />
            </Field>
            <Field label="Metode bayar">
              <select value={metode} onChange={(e) => setMetode(e.target.value)} style={input}>
                {METODE_BAYAR.map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
            </Field>
          </div>

          {hitung.harga > 0 && (
            <table className="table" style={{ fontSize: 13, marginTop: 16 }}>
              <tbody>
                <tr>
                  <td style={{ color: MUTED }}>Harga jual</td>
                  <td style={{ textAlign: 'right' }}>{rupiah(hitung.harga)}</td>
                </tr>
                {hitung.diskon > 0 && (
                  <tr>
                    <td style={{ color: MUTED }}>Diskon {hitung.diskon}%</td>
                    <td style={{ textAlign: 'right' }}>− {rupiah(hitung.potongan)}</td>
                  </tr>
                )}
                <tr>
                  <td style={{ color: MUTED }}>Nilai transaksi</td>
                  <td style={{ textAlign: 'right', fontFamily: 'var(--font-heading)', fontWeight: 600 }}>
                    {rupiah(hitung.akhir)}
                  </td>
                </tr>
              </tbody>
            </table>
          )}

          {hitung.lewatBatas && (
            <p
              style={{
                display: 'flex',
                gap: 8,
                fontSize: 13,
                marginTop: 14,
                padding: '10px 12px',
                background: 'color-mix(in srgb, var(--color-process-yellow) 16%, transparent)',
              }}
            >
              <Icon name="ph-warning-circle" style={{ fontSize: 17, flexShrink: 0 }} />
              <span>
                Diskon {hitung.diskon}% melewati batas Sales Executive ({BATAS_DISKON_SALES}%). Booking
                tetap tersimpan, ditandai <b>menunggu approval</b> supervisor pada catatan customer.
              </span>
            </p>
          )}

          {error && (
            <p style={{ fontSize: 13, marginTop: 12, color: 'var(--color-accent-2-700)' }}>{error}</p>
          )}
          {readOnly && !error && (
            <p style={{ fontSize: 12.5, marginTop: 12, color: MUTED }}>
              Data contoh — sambungkan database untuk menyimpan konversi.
            </p>
          )}
        </div>

        <div className="dialog-actions">
          <button type="button" onClick={() => setDialog(false)} className="btn btn-secondary">
            Batal
          </button>
          <button
            type="button"
            onClick={() => void konversi()}
            className="btn btn-primary"
            disabled={busy || readOnly}
          >
            {busy ? 'Menyimpan…' : hitung.lewatBatas ? 'Simpan & ajukan approval' : 'Simpan booking'}
          </button>
        </div>
      </div>
    </div>
  );
}
