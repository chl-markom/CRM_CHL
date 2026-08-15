/**
 * Kata sandi: scrypt dari `node:crypto`, tanpa dependency tambahan.
 *
 * scrypt dipilih karena mahal secara *memori*, bukan cuma secara waktu. Itu
 * yang membedakannya dari SHA-256 polos: kartu grafis bisa menghitung miliaran
 * SHA per detik, tapi tidak bisa menyediakan 16 MB memori untuk masing-masing.
 * Bila berkas basis data suatu saat bocor, biaya itulah yang berdiri antara
 * daftar hash dan daftar kata sandi.
 *
 * Modul ini server-only dan sengaja terpisah dari `lib/session.ts` — yang itu
 * ikut dimuat middleware di runtime Edge, tempat `node:crypto` tidak ada.
 */

import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

// Syaratnya tinggal di modul tanpa `node:crypto` supaya form di peramban bisa
// menyebut angka yang sama dengan yang ditegakkan server.
export { PANJANG_MIN, PANJANG_MAKS, keluhanKataSandi } from './password-batas';

const scryptAsync = promisify(scrypt) as (
  password: string,
  salt: string,
  keylen: number,
  options: { N: number; r: number; p: number; maxmem: number },
) => Promise<Buffer>;

/**
 * Parameter ikut ditulis di dalam hash, bukan dipatok di kode.
 *
 * Suatu saat N akan perlu dinaikkan. Kalau parameternya hanya ada di sini,
 * menaikkannya membuat setiap kata sandi lama gagal diverifikasi — tak seorang
 * pun bisa login, dan tidak ada jalan kembali karena kata sandi aslinya memang
 * tidak tersimpan. Dengan parameter menempel pada tiap baris, hash lama tetap
 * terverifikasi memakai angkanya sendiri sementara yang baru memakai yang baru.
 */
const N = 16384; // 2^14 — ~16 MB memori per hitungan
const R = 8;
const P = 1;
const PANJANG = 32;
// `maxmem` bawaan Node (32 MB) terlalu dekat dengan 128·N·r; diberi ruang.
const MAXMEM = 64 * 1024 * 1024;

/** `scrypt$N$r$p$salt$hash`, semuanya heksadesimal kecuali penanda. */
export async function hashKataSandi(kataSandi: string): Promise<string> {
  const salt = randomBytes(16).toString('hex');
  const kunci = await scryptAsync(kataSandi, salt, PANJANG, { N, r: R, p: P, maxmem: MAXMEM });
  return `scrypt$${N}$${R}$${P}$${salt}$${kunci.toString('hex')}`;
}

/**
 * Membandingkan kata sandi dengan hash tersimpan.
 *
 * Selalu mengembalikan boolean — bentuk hash yang tidak dikenali, kolom yang
 * kosong, dan kata sandi yang salah semuanya berarti "tidak boleh masuk", dan
 * melemparkan galat untuk salah satunya hanya akan memberi tahu penebak bahwa
 * ia sedang menebak akun yang berbeda.
 */
export async function cocokKataSandi(kataSandi: string, tersimpan: string | null | undefined): Promise<boolean> {
  if (!tersimpan) return false;
  const bagian = String(tersimpan).split('$');
  if (bagian.length !== 6 || bagian[0] !== 'scrypt') return false;

  const n = Number(bagian[1]);
  const r = Number(bagian[2]);
  const p = Number(bagian[3]);
  const salt = bagian[4];
  const harapan = Buffer.from(bagian[5], 'hex');
  if (!Number.isInteger(n) || !Number.isInteger(r) || !Number.isInteger(p) || harapan.length === 0) return false;
  // Parameter dari basis data ikut menentukan berapa memori yang dialokasikan,
  // jadi angka yang tak masuk akal ditolak sebelum sempat dipakai.
  if (n > 1 << 20 || r > 32 || p > 16) return false;

  try {
    const uji = await scryptAsync(kataSandi, salt, harapan.length, { N: n, r, p, maxmem: MAXMEM });
    return timingSafeEqual(uji, harapan);
  } catch {
    return false;
  }
}
