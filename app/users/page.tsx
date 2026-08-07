'use client';

import { useState } from 'react';
import { useApp } from '@/lib/app-state';
import { useOps } from '@/lib/use-ops';
import { Empty, FAINT, Intro, KpiRow, MUTED, SourceBanner } from '@/components/Screen';
import Icon from '@/components/Icon';

const PERAN = ['Sales Executive', 'Sales Supervisor', 'Admin', 'Manajemen'];

/**
 * User Management — daftar pengguna dan perannya.
 *
 * Peran di sini baru **catatan**, belum penegakan: aplikasi ini belum punya
 * autentikasi, jadi tidak ada yang bisa ditolak berdasarkan peran. Menampilkan
 * seolah-olah sudah menegakkan hak akses akan menyesatkan.
 */
export default function UsersScreen() {
  const { flash, sla, reloadSla } = useApp();
  const { rows, source, reason, loading, simpan } = useOps('users');
  const [buka, setBuka] = useState(false);
  const [busy, setBusy] = useState(false);
  const [cair, setCair] = useState<string | null>(null);
  const [d, setD] = useState({ nama: '', email: '', peran: PERAN[0], tim: '', telepon: '' });

  const readOnly = source !== 'neon';
  const aktif = rows.filter((r) => r.aktif).length;

  /**
   * Pembekuan dibaca dari mesin SLA, bukan dari kolom di tabel pengguna.
   *
   * Nonaktif dan beku sengaja dua hal berbeda: yang pertama keputusan
   * supervisor, yang kedua akibat dari aturan yang berjalan sendiri.
   * Meleburkannya ke satu kolom akan membuat mencairkan pembekuan tidak bisa
   * dibedakan dari mengembalikan akses yang pernah dicabut dengan sengaja.
   */
  const catatanSla = (nama: unknown) => sla.sales.find((s) => s.nama === String(nama));

  async function cairkan(nama: string) {
    if (readOnly) {
      flash('Data contoh — sambungkan database.');
      return;
    }
    setCair(nama);
    try {
      const r = await fetch('/api/sla', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ aksi: 'cairkan', sales: nama, oleh: 'Supervisor' }),
      });
      const dd = (await r.json().catch(() => null)) as { ok?: boolean; jumlah?: number; error?: string } | null;
      if (!r.ok || !dd?.ok) {
        flash(dd?.error ?? `Gagal mencairkan (${r.status})`);
        return;
      }
      flash(`${nama} bisa menerima lead lagi · ${dd.jumlah} pelanggaran dimaafkan`);
      await reloadSla();
    } catch (e) {
      flash(e instanceof Error ? e.message : String(e));
    } finally {
      setCair(null);
    }
  }

  const input: React.CSSProperties = {
    width: '100%', padding: '7px 9px', fontSize: 13, font: 'inherit', fontFamily: 'var(--font-body)',
    background: 'var(--color-bg)', color: 'var(--color-text)',
    border: '1px solid var(--color-divider)', borderRadius: 2, boxSizing: 'border-box',
  };

  async function tambah(e: React.FormEvent) {
    e.preventDefault();
    if (readOnly) {
      flash('Data contoh — sambungkan database untuk menyimpan.');
      return;
    }
    setBusy(true);
    const galat = await simpan('POST', d);
    setBusy(false);
    flash(galat ?? `${d.nama} ditambahkan`);
    if (!galat) {
      setBuka(false);
      setD({ nama: '', email: '', peran: PERAN[0], tim: '', telepon: '' });
    }
  }

  return (
    <div style={{ maxWidth: 900 }}>
      <Intro>
        Pengguna aplikasi dan perannya. Perlu diketahui: peran di sini masih catatan, belum
        penegakan — aplikasi ini belum punya autentikasi, jadi tidak ada yang benar-benar ditolak
        berdasarkan perannya.
      </Intro>

      <KpiRow
        items={[
          { label: 'Pengguna', nilai: String(rows.length), catatan: 'terdaftar' },
          { label: 'Aktif', nilai: String(aktif), catatan: 'bisa masuk' },
          { label: 'Nonaktif', nilai: String(rows.length - aktif), catatan: 'akses dicabut' },
          {
            label: 'Dibekukan',
            nilai: String(sla.beku.length),
            catatan: `${sla.konfig.bekuStrike}× tak merespon`,
            warn: sla.beku.length > 0,
          },
        ]}
      />

      <div style={{ display: 'flex', marginBottom: 14 }}>
        <button type="button" className="btn btn-primary" onClick={() => setBuka((b) => !b)}>
          <Icon name="ph-user-plus" />
          {buka ? 'Tutup form' : 'Tambah pengguna'}
        </button>
      </div>

      {buka && (
        <form onSubmit={tambah} style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px 14px', padding: 16, marginBottom: 18, border: '1px solid var(--color-divider)', background: 'var(--color-surface)' }}>
          {([['nama', 'Nama'], ['email', 'Email'], ['telepon', 'Telepon'], ['tim', 'Tim']] as const).map(([k, label]) => (
            <label key={k}>
              <span style={{ display: 'block', fontSize: 12.5, color: MUTED, marginBottom: 4 }}>{label}</span>
              <input
                required={k === 'nama' || k === 'email'}
                type={k === 'email' ? 'email' : 'text'}
                value={d[k]} onChange={(e) => setD({ ...d, [k]: e.target.value })} style={input}
              />
            </label>
          ))}
          <label>
            <span style={{ display: 'block', fontSize: 12.5, color: MUTED, marginBottom: 4 }}>Peran</span>
            <select value={d.peran} onChange={(e) => setD({ ...d, peran: e.target.value })} style={input}>
              {PERAN.map((p) => <option key={p}>{p}</option>)}
            </select>
          </label>
          <div style={{ gridColumn: '1 / -1', display: 'flex', gap: 8 }}>
            <button type="submit" className="btn btn-primary" disabled={busy || readOnly}>
              {busy ? 'Menyimpan…' : 'Simpan pengguna'}
            </button>
            {readOnly && <span style={{ fontSize: 12, color: MUTED, alignSelf: 'center' }}>Butuh database tersambung.</span>}
          </div>
        </form>
      )}

      <SourceBanner source={source} reason={reason} />

      {loading ? (
        <p style={{ fontSize: 13.5, color: MUTED }}>Memuat…</p>
      ) : rows.length === 0 ? (
        <Empty ikon="ph-user-gear" judul="Belum ada pengguna" petunjuk="Jalankan “Siapkan database” di /setup, atau tambahkan manual." />
      ) : (
        <table className="table">
          <thead>
            <tr><th>Nama</th><th>Email</th><th>Peran</th><th>Tim</th><th>Respons SLA</th><th style={{ textAlign: 'center' }}>Status</th></tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const s = catatanSla(r.nama);
              return (
              <tr key={String(r.id)} style={{ opacity: r.aktif ? 1 : 0.55 }}>
                <td style={{ fontFamily: 'var(--font-heading)', fontWeight: 600 }}>{String(r.nama)}</td>
                <td style={{ fontSize: 13 }}>{String(r.email)}</td>
                <td style={{ fontSize: 13 }}>{String(r.peran)}</td>
                <td style={{ fontSize: 13, color: FAINT }}>{String(r.tim || '—')}</td>
                <td style={{ fontSize: 12.5 }}>
                  {s?.beku ? (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <span className="tag tag-accent-2">
                        <Icon name="ph-snowflake" style={{ fontSize: 12, marginRight: 4 }} />
                        Beku
                      </span>
                      <span style={{ color: MUTED }}>{s.pelanggaran} pelanggaran</span>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        style={{ fontSize: 12 }}
                        disabled={cair === String(r.nama) || readOnly}
                        onClick={() => void cairkan(String(r.nama))}
                      >
                        {cair === String(r.nama) ? 'Mencairkan…' : 'Cairkan'}
                      </button>
                    </span>
                  ) : s && s.pelanggaran > 0 ? (
                    <span style={{ color: 'var(--color-process-yellow)' }}>
                      {s.pelanggaran} pelanggaran · {s.sisa} lagi beku
                    </span>
                  ) : s && s.tertunda > 0 ? (
                    <span style={{ color: MUTED }}>{s.tertunda} lead lewat batas, belum jatuh tempo</span>
                  ) : (
                    <span style={{ color: FAINT }}>—</span>
                  )}
                </td>
                <td style={{ textAlign: 'center' }}>
                  <button
                    type="button"
                    className={`tag ${r.aktif ? 'tag-accent' : 'tag-neutral'}`}
                    style={{ border: 0, cursor: 'pointer' }}
                    onClick={async () => {
                      if (readOnly) { flash('Data contoh — sambungkan database.'); return; }
                      const g = await simpan('PATCH', { id: r.id, aktif: !r.aktif });
                      flash(g ?? (r.aktif ? 'Akses dinonaktifkan' : 'Akses diaktifkan'));
                    }}
                  >
                    {r.aktif ? 'Aktif' : 'Nonaktif'}
                  </button>
                </td>
              </tr>
              );
            })}
          </tbody>
        </table>
      )}

      <p style={{ fontSize: 12, color: FAINT, marginTop: 16, lineHeight: 1.6 }}>
        <Icon name="ph-snowflake" style={{ fontSize: 14, verticalAlign: '-2px' }} /> <b>Beku</b>{' '}
        berbeda dari <b>Nonaktif</b>. Nonaktif adalah keputusan supervisor; beku adalah akibat dari
        aturan yang berjalan sendiri — {sla.konfig.bekuStrike} kali tidak merespon lead lebih dari{' '}
        {sla.konfig.bekuMenit} menit. Akun beku berhenti menerima lead, baik dari pembagian manual
        maupun dari pemindahan otomatis, sampai dicairkan di sini. Mencairkan berarti memaafkan
        pelanggarannya, bukan menghapusnya: riwayatnya tetap tersimpan.
      </p>
    </div>
  );
}
