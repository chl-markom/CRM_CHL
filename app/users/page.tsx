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
 * Sejak autentikasi ada, layar ini punya dua kolom yang bunyinya mirip tapi
 * artinya berbeda, dan bedanya penting:
 *
 * - **Peran** adalah jabatan yang tercetak — "Sales Executive", "Admin".
 *   Dibaca manusia, tidak menentukan apa pun.
 * - **Hak akses** (kolom `akses`) adalah yang ditegakkan server: manajer
 *   membuka semua menu, sales tidak melihat Settings, User Management,
 *   Analytics, Marketing, dan Automation.
 *
 * Keduanya ditetapkan sekali saat kredensial pertama dibuat (`seedAkun`),
 * setelah itu berdiri sendiri. Mengubah hak akses seseorang, menambah
 * pengguna beserta kata sandinya, dan mereset kata sandi orang lain belum
 * bisa dilakukan dari layar ini — untuk sekarang lewat SQL di Neon. Yang
 * sudah bisa: setiap orang mengganti kata sandinya sendiri di `/akun`.
 */
export default function UsersScreen() {
  const { flash } = useApp();
  const { rows, source, reason, loading, simpan } = useOps('users');
  const [buka, setBuka] = useState(false);
  const [busy, setBusy] = useState(false);
  const [d, setD] = useState({ nama: '', email: '', peran: PERAN[0], tim: '', telepon: '' });

  const readOnly = source !== 'neon';
  const aktif = rows.filter((r) => r.aktif).length;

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
        Pengguna aplikasi dan jabatannya. Yang menentukan apa yang boleh dibuka bukan jabatan di
        kolom ini, melainkan hak akses (manajer atau sales) yang tersimpan terpisah dan ditegakkan
        di server. Menambah pengguna di sini belum membuatkan kredensialnya — akun baru mendapat
        username dan kata sandi lewat tombol “Siapkan database” di layar Status layanan.
      </Intro>

      <KpiRow
        items={[
          { label: 'Pengguna', nilai: String(rows.length), catatan: 'terdaftar' },
          { label: 'Aktif', nilai: String(aktif), catatan: 'bisa masuk' },
          { label: 'Nonaktif', nilai: String(rows.length - aktif), catatan: 'akses dicabut' },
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
            <tr><th>Nama</th><th>Email</th><th>Peran</th><th>Tim</th><th>Telepon</th><th style={{ textAlign: 'center' }}>Status</th></tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={String(r.id)} style={{ opacity: r.aktif ? 1 : 0.55 }}>
                <td style={{ fontFamily: 'var(--font-heading)', fontWeight: 600 }}>{String(r.nama)}</td>
                <td style={{ fontSize: 13 }}>{String(r.email)}</td>
                <td style={{ fontSize: 13 }}>{String(r.peran)}</td>
                <td style={{ fontSize: 13, color: FAINT }}>{String(r.tim || '—')}</td>
                <td style={{ fontSize: 13, color: FAINT }}>{String(r.telepon || '—')}</td>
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
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
