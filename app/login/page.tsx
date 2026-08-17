/**
 * Layar masuk.
 *
 * Berdiri di luar kerangka aplikasi — tanpa sidebar, tanpa topbar. `AppShell`
 * mengenali rute ini dan menyerahkan halamannya apa adanya; siapa pun yang
 * belum masuk tidak punya urusan dengan menu yang belum boleh ia buka.
 *
 * Yang ditampilkan di sini sengaja termasuk keadaan pemasangan, bukan hanya
 * dua kotak isian. Layar login yang menolak semua kata sandi karena tabelnya
 * belum berisi akun terlihat persis sama dengan layar login yang menolak karena
 * kata sandinya salah — dan yang pertama tidak akan pernah selesai dengan cara
 * mencoba lagi.
 */

import Link from 'next/link';
import { redirect } from 'next/navigation';
import { penggunaSaatIni } from '@/lib/auth';
import { authAktif } from '@/lib/env';
import { adaKunci } from '@/lib/session';
import { jumlahAkunSiap, withSchema } from '@/lib/db';
import Icon from '@/components/Icon';
import FormMasuk from './form';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'Masuk · Rumah CRM' };

/** Keadaan pemasangan yang perlu diberitahukan sebelum ada yang mencoba masuk. */
async function halangan(): Promise<{ judul: string; isi: string; tautan?: string; labelTautan?: string } | null> {
  // Praktis tidak terjangkau: dengan login mati, `penggunaSaatIni()` selalu
  // mengembalikan pengguna tamu dan halaman ini sudah dialihkan sebelum sampai
  // sini. Tetap ditulis supaya layar ini tidak pernah kehabisan penjelasan.
  if (!authAktif()) {
    return {
      judul: 'Login sedang mati',
      isi:
        'AUTH_AKTIF belum diisi, jadi aplikasi terbuka tanpa login. Tidak ada yang perlu dimasukkan di ' +
        'halaman ini — buka saja alamat mana pun.',
      tautan: '/dashboard',
      labelTautan: 'Buka aplikasi',
    };
  }
  if (!adaKunci()) {
    return {
      judul: 'AUTH_SECRET belum terisi',
      isi: 'Tanpa kunci penanda tangan, cookie sesi tidak bisa diterbitkan. Isi AUTH_SECRET di variabel lingkungan.',
    };
  }
  try {
    if ((await withSchema(() => jumlahAkunSiap())) === 0) {
      return {
        judul: 'Belum ada akun yang bisa dipakai masuk',
        isi:
          'AUTH_AKTIF sudah menyala tapi tabel pengguna belum berisi satu pun username dan kata sandi — ' +
          'tak seorang pun bisa masuk, termasuk yang memasang aplikasi ini. Jalan keluarnya: kosongkan dulu ' +
          'AUTH_AKTIF dan deploy ulang, buka Status layanan, tekan “Buat akun login”, catat kata sandinya, ' +
          'baru nyalakan lagi.',
      };
    }
  } catch {
    // Neon tidak menjawab. Formnya tetap ditampilkan: kalau koneksinya pulih
    // sebentar lagi, pengguna tidak perlu memuat ulang halaman ini.
    return null;
  }
  return null;
}

export default async function LoginScreen({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; keluar?: string }>;
}) {
  // Sudah masuk — tidak ada gunanya menampilkan form lagi. Middleware biasanya
  // sudah mencegatnya; pemeriksaan ini yang menutup celah saat middleware
  // dilewati (misalnya rute ini dibuka dari dalam aplikasi sendiri).
  if (await penggunaSaatIni()) redirect('/dashboard');

  const { next = '', keluar } = await searchParams;
  const halang = await halangan();

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'grid',
        placeItems: 'center',
        padding: 24,
        background: 'var(--color-bg)',
        color: 'var(--color-text)',
      }}
    >
      <div style={{ width: '100%', maxWidth: 380 }}>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginBottom: 4 }}>
          <span style={{ fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: 26, letterSpacing: '-.02em' }}>
            Rumah
          </span>
          <span style={{ fontFamily: 'var(--font-heading)', fontSize: 26, color: 'var(--color-accent)' }}>CRM</span>
        </div>
        <p
          style={{
            margin: '0 0 26px',
            fontSize: 10.5,
            letterSpacing: '.14em',
            textTransform: 'uppercase',
            color: 'color-mix(in srgb, var(--color-text) 50%, transparent)',
          }}
        >
          Sales &amp; Marketing
        </p>

        {keluar && (
          <p
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              margin: '0 0 18px',
              padding: '10px 12px',
              fontSize: 13,
              border: '1px solid var(--color-divider)',
              borderRadius: 2,
            }}
          >
            <Icon name="ph-check-circle" style={{ fontSize: 17, color: 'var(--color-accent)' }} />
            Anda sudah keluar.
          </p>
        )}

        {halang ? (
          <div
            style={{
              padding: '16px 18px',
              border: '1px solid var(--color-divider)',
              borderRadius: 2,
              background: 'var(--color-surface)',
            }}
          >
            <h1 style={{ margin: '0 0 8px', fontFamily: 'var(--font-heading)', fontSize: 16, fontWeight: 600 }}>
              {halang.judul}
            </h1>
            <p style={{ margin: 0, fontSize: 13.5, lineHeight: 1.55, opacity: 0.85 }}>{halang.isi}</p>
            {halang.tautan && (
              <Link href={halang.tautan} className="btn btn-secondary" style={{ marginTop: 14 }}>
                <Icon name="ph-arrow-right" style={{ fontSize: 16 }} />
                {halang.labelTautan ?? 'Buka Status layanan'}
              </Link>
            )}
          </div>
        ) : (
          <FormMasuk next={next} />
        )}
      </div>
    </div>
  );
}
