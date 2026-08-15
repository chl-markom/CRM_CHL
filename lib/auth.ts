/**
 * Autentikasi sisi server: siapa yang sedang masuk, dan bolehkah ia di sini.
 *
 * Pembagian tugasnya begini —
 *
 * - `lib/session.ts`  menandatangani dan membaca cookie (tanpa basis data).
 * - `lib/password.ts` mengubah kata sandi jadi hash dan mencocokkannya.
 * - `middleware.ts`   menyaring permintaan lebih awal, hanya dari cookie.
 * - modul ini         memverifikasi ulang terhadap basis data.
 *
 * Lapis terakhir itu yang menentukan. Cookie adalah klaim yang dibuat pada satu
 * titik waktu; baris `users` adalah keadaan sekarang. Seorang sales yang
 * dinonaktifkan pukul sepuluh masih memegang cookie yang sah sampai sore, dan
 * hanya pemeriksaan ke basis data yang menghentikannya.
 *
 * Server-only. Jangan diimpor dari komponen klien maupun dari `middleware.ts`.
 * Batas itu ditegakkan sendiri oleh `next/headers` dan driver Neon di bawahnya
 * — keduanya menolak dimuat di peramban — jadi tidak perlu penanda tambahan.
 */

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { authAktif } from './env';
import { COOKIE_SESI, OPSI_COOKIE, UMUR_SESI, adaKunci, bacaToken, tandatangani, type Sesi } from './session';
import { cocokKataSandi, hashKataSandi, keluhanKataSandi } from './password';
import { akunById, catatMasuk, cariAkun, gantiKataSandi, withSchema, type AkunRow } from './db';
import { inisialDari, type Pengguna } from './pengguna';

export type { Akses, Pengguna } from './pengguna';

/**
 * Pengguna semu untuk mode tanpa basis data.
 *
 * Sengaja ditandai `tamu` dan diberi akses `manager`: tanpa Neon tidak ada apa
 * pun untuk disembunyikan — semua layar menampilkan data contoh yang sama —
 * sementara menyembunyikan separuh menu hanya akan membuat prototipe tampak
 * rusak. Penandanya dipakai antarmuka untuk mengatakan terus terang bahwa
 * belum ada yang benar-benar masuk.
 */
const TAMU: Pengguna = {
  id: 0,
  nama: 'Mode prototipe',
  username: '—',
  akses: 'manager',
  peran: 'Tanpa autentikasi',
  tim: '',
  inisial: 'PR',
  tamu: true,
};

function dariBaris(r: AkunRow): Pengguna {
  return {
    id: r.id,
    nama: r.nama,
    username: r.username ?? '',
    akses: r.akses === 'manager' ? 'manager' : 'sales',
    peran: r.peran,
    tim: r.tim,
    inisial: inisialDari(r.nama),
    tamu: false,
  };
}

/* — sesi — */

async function sesiDariCookie(): Promise<Sesi | null> {
  const jar = await cookies();
  return bacaToken(jar.get(COOKIE_SESI)?.value);
}

/**
 * Pengguna yang sedang masuk, atau `null`.
 *
 * Selalu berakhir dengan satu kueri ke tabel `users`. Itu memang biaya per
 * permintaan, tapi yang dibeli sepadan: penonaktifan akun berlaku seketika, dan
 * hak akses yang berubah tidak menunggu cookie lama kedaluwarsa.
 *
 * Bila autentikasi tidak ditegakkan (tanpa `DATABASE_URL`), yang dikembalikan
 * adalah pengguna tamu — bukan `null`. Pemanggil dengan begitu tidak perlu
 * menuliskan cabang "kalau belum ada database" di tiap layar.
 */
export async function penggunaSaatIni(): Promise<Pengguna | null> {
  if (!authAktif() || !adaKunci()) return TAMU;

  const sesi = await sesiDariCookie();
  if (!sesi) return null;

  try {
    const baris = await withSchema(() => akunById(sesi.uid));
    // Akun terhapus atau dinonaktifkan sejak cookie diterbitkan — cookie-nya
    // masih bertanda tangan sah, tapi tidak lagi mewakili siapa pun.
    if (!baris || !baris.aktif || !baris.password_hash) return null;
    return dariBaris(baris);
  } catch {
    // Neon sedang tidak menjawab. Menganggap pemegang cookie sah "bukan
    // siapa-siapa" akan melempar seluruh tim ke layar login setiap kali
    // database tersendat; cookie itu sendiri sudah terbukti asli lewat tanda
    // tangannya, jadi isinya dipakai sampai basis data bisa ditanya lagi.
    return {
      id: sesi.uid,
      nama: sesi.nama,
      username: sesi.username,
      akses: sesi.akses,
      peran: '',
      tim: '',
      inisial: inisialDari(sesi.nama),
      tamu: false,
    };
  }
}

/** Seperti di atas, tapi mengalihkan ke `/login` alih-alih mengembalikan `null`. */
export async function wajibMasuk(kembaliKe?: string): Promise<Pengguna> {
  const pengguna = await penggunaSaatIni();
  if (pengguna) return pengguna;
  redirect(kembaliKe ? `/login?next=${encodeURIComponent(kembaliKe)}` : '/login');
}

/** Mengalihkan ke dashboard bila yang membuka bukan manajer. */
export async function wajibManajer(): Promise<Pengguna> {
  const pengguna = await wajibMasuk();
  if (pengguna.akses !== 'manager') redirect('/dashboard?akses=ditolak');
  return pengguna;
}

/* — masuk & keluar — */

export type HasilMasuk = { ok: true; pengguna: Pengguna } | { ok: false; pesan: string };

/**
 * Pesan gagal yang sama untuk username tidak dikenal maupun kata sandi salah.
 * Membedakannya akan mengubah layar login jadi alat untuk mendaftar siapa saja
 * yang punya akun di sini.
 */
const GAGAL = 'Username atau kata sandi salah.';

export async function masuk(username: string, kataSandi: string): Promise<HasilMasuk> {
  if (!authAktif()) return { ok: false, pesan: 'Database belum tersambung — login belum bisa dipakai.' };
  if (!adaKunci()) return { ok: false, pesan: 'AUTH_SECRET belum terisi — sesi tidak bisa ditandatangani.' };

  const u = username.trim();
  if (!u || !kataSandi) return { ok: false, pesan: 'Username dan kata sandi wajib diisi.' };

  let baris: AkunRow | null;
  try {
    baris = await withSchema(() => cariAkun(u));
  } catch (e) {
    return { ok: false, pesan: `Database tidak bisa dihubungi: ${e instanceof Error ? e.message : String(e)}` };
  }

  // Hash yang selalu gagal tetap dihitung saat akunnya tidak ada, supaya
  // permintaan untuk username asing tidak balik lebih cepat daripada untuk
  // username yang benar. Selisih waktu itu cukup untuk memetakan siapa saja
  // yang terdaftar.
  const cocok = await cocokKataSandi(kataSandi, baris?.password_hash ?? null);
  if (!baris || !cocok) return { ok: false, pesan: GAGAL };
  if (!baris.aktif) return { ok: false, pesan: 'Akun ini dinonaktifkan. Hubungi manajer.' };

  const pengguna = dariBaris(baris);
  await pasangSesi(pengguna);
  // Kegagalan mencatat waktu masuk tidak boleh menggagalkan login itu sendiri.
  try {
    await catatMasuk(pengguna.id);
  } catch {
    /* catatan waktu masuk bukan bagian dari otorisasi */
  }
  return { ok: true, pengguna };
}

async function pasangSesi(p: Pengguna): Promise<void> {
  const token = await tandatangani({
    uid: p.id,
    username: p.username,
    nama: p.nama,
    akses: p.akses,
    exp: Date.now() + UMUR_SESI * 1000,
  });
  const jar = await cookies();
  jar.set(COOKIE_SESI, token, { ...OPSI_COOKIE, maxAge: UMUR_SESI });
}

export async function keluar(): Promise<void> {
  const jar = await cookies();
  // Ditimpa dengan nilai kosong dan umur nol, bukan sekadar `delete`: sebagian
  // proxy meneruskan penghapusan cookie dengan cara yang berbeda-beda,
  // sedangkan cookie kedaluwarsa dibuang seragam oleh semua peramban.
  jar.set(COOKIE_SESI, '', { ...OPSI_COOKIE, maxAge: 0 });
}

/* — ganti kata sandi sendiri — */

export type HasilGanti = { ok: true } | { ok: false; pesan: string };

/**
 * Mengganti kata sandi sendiri. Dimasukkan bersama autentikasi dan bukan
 * ditunda ke pekerjaan "kelola pengguna" karena tanpanya kata sandi bawaan dari
 * seed — yang tertulis terbuka di README ini — akan jadi kata sandi selamanya.
 */
export async function gantiKataSandiSendiri(lama: string, baru: string, ulangi: string): Promise<HasilGanti> {
  const pengguna = await penggunaSaatIni();
  if (!pengguna || pengguna.tamu) return { ok: false, pesan: 'Belum masuk.' };
  if (baru !== ulangi) return { ok: false, pesan: 'Kata sandi baru dan ulangannya tidak sama.' };

  const keluhan = keluhanKataSandi(baru);
  if (keluhan) return { ok: false, pesan: keluhan };

  const baris = await withSchema(() => akunById(pengguna.id));
  if (!baris) return { ok: false, pesan: 'Akun tidak ditemukan.' };
  if (!(await cocokKataSandi(lama, baris.password_hash))) {
    return { ok: false, pesan: 'Kata sandi lama salah.' };
  }
  if (await cocokKataSandi(baru, baris.password_hash)) {
    return { ok: false, pesan: 'Kata sandi baru sama dengan yang lama.' };
  }

  const hash = await hashKataSandi(baru);
  await withSchema(() => gantiKataSandi(pengguna.id, hash));
  return { ok: true };
}
