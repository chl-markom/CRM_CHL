/**
 * Akun saya — mengganti kata sandi sendiri.
 *
 * Satu-satunya layar akun yang ikut dibangun bersama autentikasi, dan alasannya
 * sederhana: kata sandi awal setiap orang dibuat oleh seed dan tertulis di
 * README. Tanpa halaman ini, kata sandi itu jadi kata sandi selamanya.
 *
 * Menambah pengguna dan mereset kata sandi orang lain adalah pekerjaan lain —
 * tempatnya di layar User Management, dan belum dikerjakan.
 */

import { wajibMasuk } from '@/lib/auth';
import { labelPeran } from '@/lib/pengguna';
import { Intro } from '@/components/Screen';
import FormGanti from './form';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'Akun saya · Rumah CRM' };

export default async function AkunScreen() {
  const pengguna = await wajibMasuk('/akun');

  return (
    <div style={{ maxWidth: 640 }}>
      <Intro>
        Akun Anda di aplikasi ini. Kata sandi disimpan sebagai hash scrypt — tidak ada yang bisa membacanya kembali,
        termasuk manajer, jadi yang hilang hanya bisa diganti dan tidak bisa dilihat.
      </Intro>

      <dl
        style={{
          display: 'grid',
          gridTemplateColumns: 'auto 1fr',
          gap: '6px 18px',
          margin: '0 0 28px',
          fontSize: 13.5,
        }}
      >
        <dt style={{ color: 'color-mix(in srgb, var(--color-text) 55%, transparent)' }}>Nama</dt>
        <dd style={{ margin: 0 }}>{pengguna.nama}</dd>
        <dt style={{ color: 'color-mix(in srgb, var(--color-text) 55%, transparent)' }}>Username</dt>
        <dd style={{ margin: 0 }}>{pengguna.tamu ? '—' : pengguna.username}</dd>
        <dt style={{ color: 'color-mix(in srgb, var(--color-text) 55%, transparent)' }}>Jabatan</dt>
        <dd style={{ margin: 0 }}>{labelPeran(pengguna)}</dd>
        <dt style={{ color: 'color-mix(in srgb, var(--color-text) 55%, transparent)' }}>Hak akses</dt>
        <dd style={{ margin: 0 }}>
          {pengguna.akses === 'manager' ? 'Manajer — semua menu terbuka' : 'Sales — menu manajemen disembunyikan'}
        </dd>
      </dl>

      {pengguna.tamu ? (
        <p style={{ fontSize: 13.5, lineHeight: 1.6, opacity: 0.85, maxWidth: 520 }}>
          Aplikasi sedang berjalan tanpa autentikasi karena <code>DATABASE_URL</code> belum diisi, jadi tidak ada
          kata sandi untuk diganti. Sambungkan Neon lalu jalankan penyiapan database di layar Status layanan.
        </p>
      ) : (
        <FormGanti />
      )}
    </div>
  );
}
