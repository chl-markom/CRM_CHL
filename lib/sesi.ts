/**
 * Sesi pengguna: cookie di peramban, barisnya di database.
 *
 * Yang dikirim ke peramban hanya token acak; keputusan siapa pemiliknya selalu
 * diambil di server dengan menengok tabel `sessions`. Tidak ada peran, id, atau
 * hak akses yang dititipkan ke peramban — apa pun yang dititipkan ke sana bisa
 * diubah oleh siapa saja yang membuka DevTools.
 *
 * Server-only.
 */

import { cookies, headers } from 'next/headers';
import { hapusSesi, sesiDariToken, type SesiAktif } from './db';
import { sidikToken, tokenBaru } from './sandi';

export const COOKIE_SESI = 'crm_sesi';

/** Umur sesi. Dipilih cukup panjang supaya sales tidak diminta masuk ulang di tengah hari kerja. */
export const HARI_SESI = 14;

/**
 * Cookie sesi: `HttpOnly` supaya tidak terbaca JavaScript mana pun, `SameSite=Lax`
 * supaya tidak ikut terkirim pada permintaan lintas-situs, dan `Secure` di
 * produksi. `Secure` sengaja dilepas saat pengembangan lokal — `http://localhost`
 * tidak akan menyimpan cookie bertanda `Secure`, dan layar masuk yang gagal hanya
 * di komputer sendiri adalah cara termahal kehilangan sore hari.
 */
function opsiCookie(maxAge: number) {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge,
  };
}

export async function tulisCookieSesi(token: string): Promise<void> {
  (await cookies()).set(COOKIE_SESI, token, opsiCookie(HARI_SESI * 24 * 60 * 60));
}

export async function hapusCookieSesi(): Promise<void> {
  (await cookies()).set(COOKIE_SESI, '', opsiCookie(0));
}

export async function tokenDariCookie(): Promise<string | null> {
  return (await cookies()).get(COOKIE_SESI)?.value || null;
}

/** Membuat token baru sekaligus sidiknya. Tokennya untuk peramban, sidiknya untuk database. */
export function pasanganToken(): { token: string; hash: string } {
  const token = tokenBaru();
  return { token, hash: sidikToken(token) };
}

/**
 * Sesi yang sedang berjalan, atau `null`.
 *
 * Token yang tidak lagi dikenali — sesi kedaluwarsa, akun dinonaktifkan, atau
 * baris sesinya dihapus — sekalian dibersihkan cookienya, supaya peramban
 * berhenti mengirimkan token mati pada setiap permintaan berikutnya.
 */
export async function sesiSekarang(): Promise<SesiAktif | null> {
  const token = await tokenDariCookie();
  if (!token) return null;
  try {
    const sesi = await sesiDariToken(sidikToken(token));
    return sesi;
  } catch {
    // Database sedang tidak menjawab. Dianggap belum masuk — menganggapnya
    // sudah masuk saat penjaganya sendiri tidak bisa dihubungi adalah kesalahan
    // yang tidak boleh dibuat sekali pun.
    return null;
  }
}

/** Mengakhiri sesi yang sedang berjalan, di database dan di peramban. */
export async function akhiriSesi(): Promise<void> {
  const token = await tokenDariCookie();
  if (token) {
    try {
      await hapusSesi(sidikToken(token));
    } catch {
      /* barisnya mungkin sudah hilang — cookienya tetap harus dibuang */
    }
  }
  await hapusCookieSesi();
}

/** Alamat IP pemanggil, sejauh yang bisa dipercaya dari header proksi Vercel. */
export async function ipPemanggil(): Promise<string> {
  const h = await headers();
  const maju = h.get('x-forwarded-for') ?? '';
  return (maju.split(',')[0] || h.get('x-real-ip') || '').trim().slice(0, 60);
}

export async function peramban(): Promise<string> {
  return ((await headers()).get('user-agent') ?? '').slice(0, 300);
}
