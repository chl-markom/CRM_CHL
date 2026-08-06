'use client';

import { useState } from 'react';
import { useApp } from '@/lib/app-state';
import { useOps } from '@/lib/use-ops';
import { Empty, FAINT, Intro, KpiRow, MUTED, SourceBanner } from '@/components/Screen';
import Icon from '@/components/Icon';

const PEMICU = [
  'Lead baru masuk',
  'Lead tidak disentuh 4 jam',
  'Follow up lewat jatuh tempo',
  'Tahap berubah ke Booking',
  'KPR ditolak',
  'Dokumen wajib lengkap',
];
const TINDAKAN = [
  'Kirim WhatsApp template',
  'Assign ke sales dengan beban paling ringan',
  'Kembalikan ke kolam lead',
  'Buat tugas untuk sales',
  'Beri tahu supervisor',
];

/**
 * Automation — aturan "kalau begini, lakukan begitu".
 *
 * Aturannya tersimpan dan bisa dinyalakan, tetapi **belum ada proses yang
 * menjalankannya**: itu butuh penjadwal yang berjalan di luar permintaan
 * peramban. Disebutkan terang-terangan di layar, karena aturan otomatis yang
 * dikira aktif padahal diam adalah cara termahal kehilangan lead.
 */
export default function AutomationScreen() {
  const { flash } = useApp();
  const { rows, source, reason, loading, simpan } = useOps('automations');
  const [buka, setBuka] = useState(false);
  const [busy, setBusy] = useState(false);
  const [d, setD] = useState({ nama: '', pemicu: PEMICU[0], tindakan: TINDAKAN[0], catatan: '' });

  const readOnly = source !== 'neon';
  const aktif = rows.filter((r) => r.aktif).length;

  const input: React.CSSProperties = {
    width: '100%', padding: '7px 9px', fontSize: 13, font: 'inherit', fontFamily: 'var(--font-body)',
    background: 'var(--color-bg)', color: 'var(--color-text)',
    border: '1px solid var(--color-divider)', borderRadius: 2, boxSizing: 'border-box',
  };

  async function tambah(e: React.FormEvent) {
    e.preventDefault();
    if (readOnly) { flash('Data contoh — sambungkan database untuk menyimpan.'); return; }
    setBusy(true);
    const galat = await simpan('POST', d);
    setBusy(false);
    flash(galat ?? 'Aturan ditambahkan');
    if (!galat) { setBuka(false); setD({ nama: '', pemicu: PEMICU[0], tindakan: TINDAKAN[0], catatan: '' }); }
  }

  return (
    <div style={{ maxWidth: 900 }}>
      <Intro>
        Aturan “kalau begini, lakukan begitu”. Aturannya tersimpan dan bisa dinyalakan, tetapi belum
        ada proses yang menjalankannya — itu butuh penjadwal yang berjalan di luar permintaan
        peramban. Disebutkan di sini karena aturan yang dikira aktif padahal diam adalah cara
        termahal kehilangan lead.
      </Intro>

      <KpiRow
        items={[
          { label: 'Aturan', nilai: String(rows.length), catatan: 'tersimpan' },
          { label: 'Dinyalakan', nilai: String(aktif), catatan: 'menunggu penjadwal', warn: aktif > 0 },
        ]}
      />

      <div style={{ display: 'flex', marginBottom: 14 }}>
        <button type="button" className="btn btn-primary" onClick={() => setBuka((b) => !b)}>
          <Icon name="ph-plus" />
          {buka ? 'Tutup form' : 'Tambah aturan'}
        </button>
      </div>

      {buka && (
        <form onSubmit={tambah} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px 14px', padding: 16, marginBottom: 18, border: '1px solid var(--color-divider)', background: 'var(--color-surface)' }}>
          <label style={{ gridColumn: '1 / -1' }}>
            <span style={{ display: 'block', fontSize: 12.5, color: MUTED, marginBottom: 4 }}>Nama aturan</span>
            <input required value={d.nama} onChange={(e) => setD({ ...d, nama: e.target.value })} style={input} />
          </label>
          <label>
            <span style={{ display: 'block', fontSize: 12.5, color: MUTED, marginBottom: 4 }}>Kalau</span>
            <select value={d.pemicu} onChange={(e) => setD({ ...d, pemicu: e.target.value })} style={input}>
              {PEMICU.map((p) => <option key={p}>{p}</option>)}
            </select>
          </label>
          <label>
            <span style={{ display: 'block', fontSize: 12.5, color: MUTED, marginBottom: 4 }}>Maka</span>
            <select value={d.tindakan} onChange={(e) => setD({ ...d, tindakan: e.target.value })} style={input}>
              {TINDAKAN.map((t) => <option key={t}>{t}</option>)}
            </select>
          </label>
          <div style={{ gridColumn: '1 / -1', display: 'flex', gap: 8 }}>
            <button type="submit" className="btn btn-primary" disabled={busy || readOnly}>
              {busy ? 'Menyimpan…' : 'Simpan aturan'}
            </button>
            {readOnly && <span style={{ fontSize: 12, color: MUTED, alignSelf: 'center' }}>Butuh database tersambung.</span>}
          </div>
        </form>
      )}

      <SourceBanner source={source} reason={reason} />

      {loading ? (
        <p style={{ fontSize: 13.5, color: MUTED }}>Memuat…</p>
      ) : rows.length === 0 ? (
        <Empty ikon="ph-lightning" judul="Belum ada aturan" petunjuk="Tekan “Tambah aturan” untuk menyusun yang pertama." />
      ) : (
        <table className="table">
          <thead><tr><th>Aturan</th><th>Kalau</th><th>Maka</th><th style={{ textAlign: 'center' }}>Status</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={String(r.id)} style={{ opacity: r.aktif ? 1 : 0.6 }}>
                <td style={{ fontFamily: 'var(--font-heading)', fontWeight: 600 }}>{String(r.nama)}</td>
                <td style={{ fontSize: 13 }}>{String(r.pemicu)}</td>
                <td style={{ fontSize: 13 }}>{String(r.tindakan)}</td>
                <td style={{ textAlign: 'center' }}>
                  <button
                    type="button" className={`tag ${r.aktif ? 'tag-accent' : 'tag-neutral'}`}
                    style={{ border: 0, cursor: 'pointer' }}
                    onClick={async () => {
                      if (readOnly) { flash('Data contoh — sambungkan database.'); return; }
                      const g = await simpan('PATCH', { id: r.id, aktif: !r.aktif });
                      flash(g ?? (r.aktif ? 'Aturan dimatikan' : 'Aturan dinyalakan — menunggu penjadwal'));
                    }}
                  >
                    {r.aktif ? 'Nyala' : 'Mati'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <p style={{ fontSize: 12, color: FAINT, marginTop: 16, lineHeight: 1.6 }}>
        Untuk menjalankannya sungguhan dibutuhkan Vercel Cron yang memanggil endpoint terjadwal.
        Belum dibuat — beri tahu bila ingin dikerjakan.
      </p>
    </div>
  );
}
