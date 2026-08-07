/**
 * Penyandian kata sandi dan pembangkitan token sesi.
 *
 * Memakai `scrypt` bawaan Node, bukan pustaka pihak ketiga: ia sudah ada di
 * setiap runtime yang menjalankan aplikasi ini, dirancang khusus untuk kata
 * sandi (mahal dilakukan berulang kali), dan tidak menambah satu pun dependensi
 * yang harus diikuti versinya bertahun-tahun ke depan.
 *
 * Server-only — jangan pernah diimpor dari komponen klien.
 */

import { randomBytes, scrypt as scryptCb, timingSafeEqual, createHash } from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(scryptCb) as (
  sandi: string | Buffer,
  garam: string | Buffer,
  panjang: number,
  opsi?: { N?: number; r?: number; p?: number; maxmem?: number },
) => Promise<Buffer>;

/**
 * Biaya scrypt. `N=2^15` menghabiskan ~50–100 ms per pemeriksaan di runtime
 * serverless — cukup mahal untuk membuat penebakan massal tidak sepadan, cukup
 * murah untuk tidak membuat layar masuk terasa menggantung. `maxmem` dinaikkan
 * karena bawaan Node (32 MB) menolak N sebesar ini.
 */
const N = 1 << 15;
const R = 8;
const P = 1;
const PANJANG = 64;
const MAXMEM = 128 * N * R * 2;

/** Bentuk simpanan: `scrypt$N$r$p$garam$turunan`, semuanya base64url. */
export async function sandiHash(sandi: string): Promise<string> {
  const garam = randomBytes(16);
  const turunan = await scrypt(sandi.normalize('NFKC'), garam, PANJANG, { N, r: R, p: P, maxmem: MAXMEM });
  return ['scrypt', N, R, P, garam.toString('base64url'), turunan.toString('base64url')].join('$');
}

/**
 * Memeriksa kata sandi terhadap bentuk simpanannya.
 *
 * Perbandingannya `timingSafeEqual`, dan bentuk yang cacat dijawab `false`
 * alih-alih melempar galat: baris pengguna yang kolom sandinya kosong — akun
 * yang belum pernah diberi kata sandi — harus gagal masuk seperti biasa, bukan
 * meruntuhkan endpointnya.
 */
export async function sandiCocok(sandi: string, simpanan: string): Promise<boolean> {
  const bagian = (simpanan ?? '').split('$');
  if (bagian.length !== 6 || bagian[0] !== 'scrypt') return false;
  const [, n, r, p, garamB64, turunanB64] = bagian;
  try {
    const garam = Buffer.from(garamB64, 'base64url');
    const harapan = Buffer.from(turunanB64, 'base64url');
    if (garam.length === 0 || harapan.length === 0) return false;
    const dapat = await scrypt(sandi.normalize('NFKC'), garam, harapan.length, {
      N: Number(n),
      r: Number(r),
      p: Number(p),
      maxmem: MAXMEM,
    });
    return dapat.length === harapan.length && timingSafeEqual(dapat, harapan);
  } catch {
    return false;
  }
}

/* — token sesi — */

/**
 * Token sesi acak. Yang dikirim ke peramban adalah token ini; yang **disimpan**
 * di database hanya sidik SHA-256-nya. Bocornya isi tabel sesi karena itu tidak
 * langsung berarti bocornya sesi yang bisa dipakai masuk — sama alasannya kata
 * sandi tidak disimpan apa adanya.
 */
export function tokenBaru(): string {
  return randomBytes(32).toString('base64url');
}

export function sidikToken(token: string): string {
  return createHash('sha256').update(token).digest('base64url');
}

/**
 * Kata sandi awal yang mudah dibacakan lewat telepon: tanpa huruf dan angka
 * yang gampang tertukar (O/0, l/1/I), dan dipenggal bertiga supaya tidak salah
 * ketik saat disalin dari pesan.
 */
export function sandiAwal(): string {
  const abjad = 'abcdefghjkmnpqrstuvwxyz23456789';
  const acak = randomBytes(12);
  const huruf = [...acak].map((b) => abjad[b % abjad.length]);
  return [huruf.slice(0, 4), huruf.slice(4, 8), huruf.slice(8, 12)].map((g) => g.join('')).join('-');
}

/** Syarat minimum kata sandi; pesan galatnya dipakai langsung di layar. */
export function periksaSandi(sandi: string): string | null {
  if (sandi.length < 10) return 'Kata sandi minimal 10 karakter.';
  if (sandi.length > 200) return 'Kata sandi terlalu panjang.';
  if (!/[a-zA-Z]/.test(sandi) || !/[0-9]/.test(sandi)) {
    return 'Kata sandi harus memuat huruf dan angka.';
  }
  return null;
}
