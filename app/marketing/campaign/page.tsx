'use client';

import { useState } from 'react';
import { useApp } from '@/lib/app-state';
import { useOps } from '@/lib/use-ops';
import { rupiah, tanggalPendek } from '@/lib/customer';
import { Empty, FAINT, Intro, KpiRow, MUTED, SourceBanner } from '@/components/Screen';
import Icon from '@/components/Icon';

const KANAL = ['Meta Ads', 'Google Ads', 'Instagram', 'TikTok', 'Pameran Kota', 'Referral', 'Lainnya'];
const STATUS = ['Berjalan', 'Dijeda', 'Selesai'];

/**
 * Campaign — kampanye pemasaran beserta anggarannya.
 *
 * Lead dicocokkan lewat kolom `sumber`, jadi nama kanal di sini harus sama
 * persis dengan yang dipilih saat lead ditambahkan. Kalau berbeda, biaya per
 * lead tidak akan terhitung — itu disebutkan di layar, bukan dibiarkan jadi
 * angka nol yang membingungkan.
 */
export default function CampaignScreen() {
  const { flash, leads } = useApp();
  const { rows, source, reason, loading, simpan } = useOps('campaigns');
  const [buka, setBuka] = useState(false);
  const [busy, setBusy] = useState(false);
  const [d, setD] = useState({ nama: '', kanal: KANAL[0], mulai: '', selesai: '', anggaran: '', status: 'Berjalan', catatan: '' });

  const readOnly = source !== 'neon';
  const totalAnggaran = rows.reduce((a, r) => a + Number(r.anggaran ?? 0), 0);
  const berjalan = rows.filter((r) => r.status === 'Berjalan').length;

  const input: React.CSSProperties = {
    width: '100%', padding: '7px 9px', fontSize: 13, font: 'inherit', fontFamily: 'var(--font-body)',
    background: 'var(--color-bg)', color: 'var(--color-text)',
    border: '1px solid var(--color-divider)', borderRadius: 2, boxSizing: 'border-box',
  };

  async function tambah(e: React.FormEvent) {
    e.preventDefault();
    if (readOnly) { flash('Data contoh — sambungkan database untuk menyimpan.'); return; }
    setBusy(true);
    const galat = await simpan('POST', { ...d, anggaran: Number(d.anggaran.replace(/[^\d]/g, '')) || 0 });
    setBusy(false);
    flash(galat ?? `Kampanye ${d.nama} ditambahkan`);
    if (!galat) { setBuka(false); setD({ nama: '', kanal: KANAL[0], mulai: '', selesai: '', anggaran: '', status: 'Berjalan', catatan: '' }); }
  }

  return (
    <div style={{ maxWidth: 940 }}>
      <Intro>
        Kampanye pemasaran dan anggarannya. Lead dicocokkan lewat kolom sumber, jadi nama kanal di
        sini harus sama persis dengan yang dipilih saat lead ditambahkan — kalau berbeda, biaya per
        lead tidak terhitung.
      </Intro>

      <KpiRow
        items={[
          { label: 'Kampanye', nilai: String(rows.length), catatan: `${berjalan} berjalan` },
          { label: 'Total anggaran', nilai: rupiah(totalAnggaran), catatan: 'seluruh kampanye' },
          { label: 'Lead masuk', nilai: String(leads.length), catatan: 'dari semua sumber' },
        ]}
      />

      <div style={{ display: 'flex', marginBottom: 14 }}>
        <button type="button" className="btn btn-primary" onClick={() => setBuka((b) => !b)}>
          <Icon name="ph-plus" />
          {buka ? 'Tutup form' : 'Tambah kampanye'}
        </button>
      </div>

      {buka && (
        <form onSubmit={tambah} style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px 14px', padding: 16, marginBottom: 18, border: '1px solid var(--color-divider)', background: 'var(--color-surface)' }}>
          <label style={{ gridColumn: '1 / -1' }}>
            <span style={{ display: 'block', fontSize: 12.5, color: MUTED, marginBottom: 4 }}>Nama kampanye</span>
            <input required value={d.nama} onChange={(e) => setD({ ...d, nama: e.target.value })} style={input} />
          </label>
          <label>
            <span style={{ display: 'block', fontSize: 12.5, color: MUTED, marginBottom: 4 }}>Kanal</span>
            <select value={d.kanal} onChange={(e) => setD({ ...d, kanal: e.target.value })} style={input}>
              {KANAL.map((k) => <option key={k}>{k}</option>)}
            </select>
          </label>
          <label>
            <span style={{ display: 'block', fontSize: 12.5, color: MUTED, marginBottom: 4 }}>Mulai</span>
            <input type="date" value={d.mulai} onChange={(e) => setD({ ...d, mulai: e.target.value })} style={input} />
          </label>
          <label>
            <span style={{ display: 'block', fontSize: 12.5, color: MUTED, marginBottom: 4 }}>Selesai</span>
            <input type="date" value={d.selesai} onChange={(e) => setD({ ...d, selesai: e.target.value })} style={input} />
          </label>
          <label>
            <span style={{ display: 'block', fontSize: 12.5, color: MUTED, marginBottom: 4 }}>Anggaran</span>
            <input inputMode="numeric" placeholder="15000000" value={d.anggaran} onChange={(e) => setD({ ...d, anggaran: e.target.value })} style={input} />
          </label>
          <label>
            <span style={{ display: 'block', fontSize: 12.5, color: MUTED, marginBottom: 4 }}>Status</span>
            <select value={d.status} onChange={(e) => setD({ ...d, status: e.target.value })} style={input}>
              {STATUS.map((s) => <option key={s}>{s}</option>)}
            </select>
          </label>
          <div style={{ gridColumn: '1 / -1', display: 'flex', gap: 8 }}>
            <button type="submit" className="btn btn-primary" disabled={busy || readOnly}>
              {busy ? 'Menyimpan…' : 'Simpan kampanye'}
            </button>
            {readOnly && <span style={{ fontSize: 12, color: MUTED, alignSelf: 'center' }}>Butuh database tersambung.</span>}
          </div>
        </form>
      )}

      <SourceBanner source={source} reason={reason} />

      {loading ? (
        <p style={{ fontSize: 13.5, color: MUTED }}>Memuat…</p>
      ) : rows.length === 0 ? (
        <Empty ikon="ph-megaphone" judul="Belum ada kampanye" petunjuk="Tekan “Tambah kampanye” untuk mencatat yang pertama." />
      ) : (
        <table className="table">
          <thead>
            <tr>
              <th>Kampanye</th><th>Kanal</th><th>Periode</th>
              <th style={{ textAlign: 'right' }}>Anggaran</th>
              <th style={{ textAlign: 'center' }}>Lead</th>
              <th style={{ textAlign: 'right' }}>Biaya / lead</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const n = leads.filter((l) => l.sumber === r.kanal).length;
              const anggaran = Number(r.anggaran ?? 0);
              return (
                <tr key={String(r.id)}>
                  <td style={{ fontFamily: 'var(--font-heading)', fontWeight: 600 }}>{String(r.nama)}</td>
                  <td style={{ fontSize: 13 }}>{String(r.kanal)}</td>
                  <td style={{ fontSize: 12.5, color: MUTED }}>
                    {tanggalPendek((r.mulai as string | null)?.slice(0, 10) ?? null)} –{' '}
                    {tanggalPendek((r.selesai as string | null)?.slice(0, 10) ?? null)}
                  </td>
                  <td style={{ textAlign: 'right', fontSize: 13 }}>{rupiah(anggaran)}</td>
                  <td style={{ textAlign: 'center', fontSize: 13 }}>{n}</td>
                  <td style={{ textAlign: 'right', fontSize: 13, color: n ? undefined : FAINT }}>
                    {n ? rupiah(Math.round(anggaran / n)) : 'belum ada lead'}
                  </td>
                  <td>
                    <span className={`tag ${r.status === 'Berjalan' ? 'tag-accent' : 'tag-neutral'}`}>{String(r.status)}</span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </div>
  );
}
