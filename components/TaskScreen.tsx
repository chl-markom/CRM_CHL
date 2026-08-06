'use client';

import { useMemo, useState } from 'react';
import { useApp } from '@/lib/app-state';
import { useOps } from '@/lib/use-ops';
import { labelFollowup, tanggalPendek } from '@/lib/customer';
import { SALES_NAMES } from '@/lib/data';
import { Empty, FAINT, Intro, KpiRow, MUTED, SourceBanner } from './Screen';
import Icon from './Icon';

/**
 * Tugas dan janji temu memakai tabel yang sama, dibedakan `jenis`.
 *
 * Keduanya punya kolom identik — judul, jatuh tempo, pemilik, selesai — dan
 * memisahkannya jadi dua tabel berarti dua tempat yang harus diubah bersamaan
 * setiap kali. Yang berbeda hanya kolom yang ditampilkan.
 */
export default function TaskScreen({ jenis, penjelasan }: { jenis: 'Tugas' | 'Janji temu'; penjelasan: string }) {
  const { flash } = useApp();
  const { rows, source, reason, loading, simpan } = useOps('tasks');
  const [buka, setBuka] = useState(false);
  const [busy, setBusy] = useState(false);
  const [d, setD] = useState({ judul: '', jatuh_tempo: '', waktu: '', lokasi: '', pemilik: '', prioritas: 'Normal', catatan: '' });

  const readOnly = source !== 'neon';
  const janji = jenis === 'Janji temu';

  const baris = useMemo(() => rows.filter((r) => (r.jenis as string) === jenis), [rows, jenis]);
  const belum = baris.filter((r) => !r.selesai);
  const telat = belum.filter((r) => {
    const t = r.jatuh_tempo as string | null;
    return t && new Date(String(t).slice(0, 10)) < new Date(new Date().toISOString().slice(0, 10));
  });

  async function tambah(e: React.FormEvent) {
    e.preventDefault();
    if (!d.judul.trim()) {
      flash('Judul wajib diisi.');
      return;
    }
    if (readOnly) {
      flash('Data contoh — sambungkan database untuk menyimpan.');
      return;
    }
    setBusy(true);
    const galat = await simpan('POST', { ...d, jenis, pemilik: d.pemilik || '—' });
    setBusy(false);
    flash(galat ?? `${jenis} ditambahkan`);
    if (!galat) {
      setBuka(false);
      setD({ judul: '', jatuh_tempo: '', waktu: '', lokasi: '', pemilik: '', prioritas: 'Normal', catatan: '' });
    }
  }

  async function toggleSelesai(r: Record<string, unknown>) {
    if (readOnly) {
      flash('Data contoh — sambungkan database untuk menyimpan.');
      return;
    }
    const galat = await simpan('PATCH', { id: r.id, selesai: !r.selesai });
    if (galat) flash(galat);
  }

  const input: React.CSSProperties = {
    width: '100%', padding: '7px 9px', fontSize: 13, font: 'inherit', fontFamily: 'var(--font-body)',
    background: 'var(--color-bg)', color: 'var(--color-text)',
    border: '1px solid var(--color-divider)', borderRadius: 2, boxSizing: 'border-box',
  };

  return (
    <div style={{ maxWidth: 900 }}>
      <Intro>{penjelasan}</Intro>

      <KpiRow
        items={[
          { label: 'Belum selesai', nilai: String(belum.length), catatan: `dari ${baris.length} tercatat` },
          { label: 'Lewat jatuh tempo', nilai: String(telat.length), catatan: 'perlu dikejar', warn: telat.length > 0 },
          { label: 'Selesai', nilai: String(baris.length - belum.length), catatan: 'sudah dituntaskan' },
        ]}
      />

      <div style={{ display: 'flex', marginBottom: 14 }}>
        <button type="button" className="btn btn-primary" onClick={() => setBuka((b) => !b)}>
          <Icon name="ph-plus" />
          {buka ? 'Tutup form' : `Tambah ${jenis.toLowerCase()}`}
        </button>
      </div>

      {buka && (
        <form
          onSubmit={tambah}
          style={{
            display: 'grid', gridTemplateColumns: janji ? 'repeat(3, 1fr)' : 'repeat(2, 1fr)',
            gap: '12px 14px', padding: 16, marginBottom: 18,
            border: '1px solid var(--color-divider)', background: 'var(--color-surface)',
          }}
        >
          <label style={{ gridColumn: '1 / -1' }}>
            <span style={{ display: 'block', fontSize: 12.5, color: MUTED, marginBottom: 4 }}>Judul</span>
            <input required value={d.judul} onChange={(e) => setD({ ...d, judul: e.target.value })} style={input} />
          </label>
          <label>
            <span style={{ display: 'block', fontSize: 12.5, color: MUTED, marginBottom: 4 }}>Tanggal</span>
            <input type="date" value={d.jatuh_tempo} onChange={(e) => setD({ ...d, jatuh_tempo: e.target.value })} style={input} />
          </label>
          {janji && (
            <>
              <label>
                <span style={{ display: 'block', fontSize: 12.5, color: MUTED, marginBottom: 4 }}>Jam</span>
                <input type="time" value={d.waktu} onChange={(e) => setD({ ...d, waktu: e.target.value })} style={input} />
              </label>
              <label>
                <span style={{ display: 'block', fontSize: 12.5, color: MUTED, marginBottom: 4 }}>Lokasi</span>
                <input placeholder="Kantor pemasaran" value={d.lokasi} onChange={(e) => setD({ ...d, lokasi: e.target.value })} style={input} />
              </label>
            </>
          )}
          <label>
            <span style={{ display: 'block', fontSize: 12.5, color: MUTED, marginBottom: 4 }}>Pemilik</span>
            <select value={d.pemilik} onChange={(e) => setD({ ...d, pemilik: e.target.value })} style={input}>
              <option value="">Belum ditentukan</option>
              {SALES_NAMES.map((s) => <option key={s}>{s}</option>)}
            </select>
          </label>
          {!janji && (
            <label>
              <span style={{ display: 'block', fontSize: 12.5, color: MUTED, marginBottom: 4 }}>Prioritas</span>
              <select value={d.prioritas} onChange={(e) => setD({ ...d, prioritas: e.target.value })} style={input}>
                {['Tinggi', 'Normal', 'Rendah'].map((p) => <option key={p}>{p}</option>)}
              </select>
            </label>
          )}
          <label style={{ gridColumn: '1 / -1' }}>
            <span style={{ display: 'block', fontSize: 12.5, color: MUTED, marginBottom: 4 }}>Catatan</span>
            <textarea rows={2} value={d.catatan} onChange={(e) => setD({ ...d, catatan: e.target.value })} style={{ ...input, resize: 'vertical' }} />
          </label>
          <div style={{ gridColumn: '1 / -1', display: 'flex', gap: 8 }}>
            <button type="submit" className="btn btn-primary" disabled={busy || readOnly}>
              {busy ? 'Menyimpan…' : 'Simpan'}
            </button>
            {readOnly && <span style={{ fontSize: 12, color: MUTED, alignSelf: 'center' }}>Butuh database tersambung.</span>}
          </div>
        </form>
      )}

      <SourceBanner source={source} reason={reason} />

      {loading ? (
        <p style={{ fontSize: 13.5, color: MUTED }}>Memuat…</p>
      ) : baris.length === 0 ? (
        <Empty
          ikon={janji ? 'ph-calendar-check' : 'ph-check-square'}
          judul={`Belum ada ${jenis.toLowerCase()}`}
          petunjuk={`Tekan “Tambah ${jenis.toLowerCase()}” untuk membuat yang pertama.`}
        />
      ) : (
        <table className="table">
          <thead>
            <tr>
              <th style={{ width: 30 }} />
              <th>Judul</th>
              <th>Tanggal</th>
              {janji && <th>Jam & lokasi</th>}
              {!janji && <th>Prioritas</th>}
              <th>Pemilik</th>
            </tr>
          </thead>
          <tbody>
            {baris.map((r) => (
              <tr key={String(r.id)} style={{ opacity: r.selesai ? 0.55 : 1 }}>
                <td>
                  <button
                    type="button" onClick={() => void toggleSelesai(r)}
                    aria-label={r.selesai ? 'Tandai belum selesai' : 'Tandai selesai'}
                    style={{ border: 0, background: 'transparent', cursor: 'pointer', padding: 0 }}
                  >
                    <Icon
                      name={r.selesai ? 'ph-check-square' : 'ph-square'}
                      style={{ fontSize: 16, color: r.selesai ? 'var(--color-accent)' : MUTED }}
                    />
                  </button>
                </td>
                <td>
                  <div style={{ fontSize: 13.5, textDecoration: r.selesai ? 'line-through' : 'none' }}>
                    {String(r.judul)}
                  </div>
                  {Boolean(r.catatan) && <div style={{ fontSize: 11.5, color: FAINT }}>{String(r.catatan)}</div>}
                </td>
                <td style={{ fontSize: 12.5 }}>
                  {tanggalPendek((r.jatuh_tempo as string | null)?.slice(0, 10) ?? null)}
                  <div style={{ fontSize: 11.5, color: FAINT }}>
                    {labelFollowup((r.jatuh_tempo as string | null)?.slice(0, 10) ?? null)}
                  </div>
                </td>
                {janji && (
                  <td style={{ fontSize: 13 }}>
                    {String(r.waktu || '—')}
                    <div style={{ fontSize: 11.5, color: FAINT }}>{String(r.lokasi || '—')}</div>
                  </td>
                )}
                {!janji && (
                  <td>
                    <span className={`tag ${r.prioritas === 'Tinggi' ? 'tag-accent-2' : 'tag-neutral'}`}>
                      {String(r.prioritas)}
                    </span>
                  </td>
                )}
                <td style={{ fontSize: 13 }}>{String(r.pemilik)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
