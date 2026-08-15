/**
 * Sesi login: muatan bertanda tangan HMAC di dalam satu cookie.
 *
 * Modul ini sengaja **tidak** menyentuh basis data dan tidak mengimpor apa pun
 * dari `lib/db.ts`. Alasannya praktis: `middleware.ts` ikut memakainya, dan
 * middleware berjalan di runtime Edge yang tidak bisa memuat driver Postgres.
 * Yang dibutuhkan di sana hanya satu hal — apakah cookie ini asli — dan
 * pertanyaan itu bisa dijawab tanpa kueri sama sekali.
 *
 * Tanda tangannya memakai Web Crypto (`crypto.subtle`), bukan `node:crypto`,
 * karena hanya Web Crypto yang tersedia di *kedua* runtime. HMAC-SHA256 yang
 * dihasilkan keduanya identik, jadi cookie yang ditandatangani server action
 * (Node) terverifikasi apa adanya di middleware (Edge).
 *
 * Yang disimpan di dalam cookie hanya identitas dan masa berlaku — bukan hak
 * akses yang bisa berubah tanpa sepengetahuan pemegangnya. Peran ikut dibawa
 * agar middleware bisa menyaring rute tanpa kueri, tapi setiap layar dan
 * endpoint yang benar-benar mengubah data membacanya ulang dari basis data
 * lewat `lib/auth.ts`. Cookie yang diterbitkan sebelum seorang sales dinaikkan
 * jadi manajer — atau diturunkan — karenanya tidak pernah jadi kata terakhir.
 */

import { authSecret, databaseUrl } from './env';
import type { Akses } from './pengguna';

export const COOKIE_SESI = 'crm_sesi';

/** 12 jam. Cukup untuk satu hari kerja penuh, tidak cukup untuk ditinggal sebulan. */
export const UMUR_SESI = 60 * 60 * 12;

export type { Akses } from './pengguna';

export interface Sesi {
  /** Id baris `users` — pengenal yang tidak ikut berubah saat nama diperbaiki. */
  uid: number;
  username: string;
  nama: string;
  akses: Akses;
  /** Kedaluwarsa, milidetik epoch. */
  exp: number;
}

/**
 * Kunci penanda tangan.
 *
 * `AUTH_SECRET` yang diisi sendiri adalah jalur yang benar. Bila kosong,
 * kuncinya diturunkan dari `DATABASE_URL` — bukan karena itu ideal, tapi karena
 * dua alternatifnya lebih buruk: kunci acak per-proses membuat setiap sales
 * terlempar keluar tiap kali Vercel menyalakan instance baru, dan kunci bawaan
 * yang tertulis di repositori sama saja dengan tidak menandatangani apa pun.
 * `DATABASE_URL` berisi kata sandi Postgres, panjang, dan tidak pernah sampai
 * ke peramban — cukup sebagai bahan turunan.
 *
 * Konsekuensinya jujur disebut: mengganti connection string Neon tanpa mengisi
 * `AUTH_SECRET` akan membatalkan semua sesi yang sedang berjalan. Pengguna
 * tinggal login lagi.
 */
function bahanKunci(): string | null {
  const eksplisit = authSecret().value;
  if (eksplisit) return eksplisit;
  const { value } = databaseUrl();
  return value ? `turunan-dari-database-url:${value}` : null;
}

/** Apakah sesi bisa ditandatangani sama sekali. */
export function adaKunci(): boolean {
  return bahanKunci() != null;
}

const enc = new TextEncoder();
let kunciCache: { bahan: string; kunci: Promise<CryptoKey> } | null = null;

function kunciHmac(): Promise<CryptoKey> {
  const bahan = bahanKunci();
  if (!bahan) throw new Error('AUTH_SECRET maupun DATABASE_URL belum terisi.');
  // Impor kunci bukan operasi gratis, dan tiap permintaan memverifikasi
  // setidaknya satu cookie — jadi hasilnya dipakai ulang selama bahannya sama.
  if (kunciCache?.bahan !== bahan) {
    kunciCache = {
      bahan,
      kunci: crypto.subtle.importKey('raw', enc.encode(bahan), { name: 'HMAC', hash: 'SHA-256' }, false, [
        'sign',
        'verify',
      ]),
    };
  }
  return kunciCache.kunci;
}

/* — base64url tanpa Buffer: `middleware.ts` tidak punya Buffer di Edge — */

function b64urlDari(bytes: Uint8Array): string {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/**
 * `ArrayBuffer`-nya dialokasikan sendiri, bukan lewat `new Uint8Array(n)`.
 * Keduanya menghasilkan byte yang sama, tapi hanya yang ini bertipe
 * `Uint8Array<ArrayBuffer>` — bentuk yang diterima `crypto.subtle`, yang menolak
 * kemungkinan `SharedArrayBuffer` di baliknya.
 */
function bytesDariB64url(s: string): Uint8Array<ArrayBuffer> {
  const pad = s.replace(/-/g, '+').replace(/_/g, '/');
  const teks = atob(pad + '='.repeat((4 - (pad.length % 4)) % 4));
  const out = new Uint8Array(new ArrayBuffer(teks.length));
  for (let i = 0; i < teks.length; i++) out[i] = teks.charCodeAt(i);
  return out;
}

/** `<muatan base64url>.<tanda tangan base64url>` */
export async function tandatangani(sesi: Sesi): Promise<string> {
  const muatan = b64urlDari(enc.encode(JSON.stringify(sesi)));
  const tanda = await crypto.subtle.sign('HMAC', await kunciHmac(), enc.encode(muatan));
  return `${muatan}.${b64urlDari(new Uint8Array(tanda))}`;
}

/**
 * Membaca token; `null` bila tanda tangannya tidak cocok, bentuknya rusak, atau
 * masa berlakunya lewat. Ketiganya berarti hal yang sama bagi pemanggil —
 * pemegang token ini bukan siapa-siapa — jadi tidak dibedakan.
 *
 * Verifikasi dilakukan `crypto.subtle.verify`, yang membandingkan dalam waktu
 * tetap. Membandingkan string tanda tangan sendiri dengan `===` akan bocor
 * lewat waktu eksekusi.
 */
export async function bacaToken(token: string | undefined | null): Promise<Sesi | null> {
  if (!token) return null;
  const batas = token.lastIndexOf('.');
  if (batas <= 0) return null;
  const muatan = token.slice(0, batas);
  const tanda = token.slice(batas + 1);

  let sah: boolean;
  try {
    sah = await crypto.subtle.verify('HMAC', await kunciHmac(), bytesDariB64url(tanda), enc.encode(muatan));
  } catch {
    // Tanda tangan bukan base64url yang sah, atau kuncinya tidak ada.
    return null;
  }
  if (!sah) return null;

  try {
    const s = JSON.parse(new TextDecoder().decode(bytesDariB64url(muatan))) as Sesi;
    if (typeof s?.uid !== 'number' || typeof s?.exp !== 'number') return null;
    if (Date.now() > s.exp) return null;
    if (s.akses !== 'manager' && s.akses !== 'sales') return null;
    return s;
  } catch {
    return null;
  }
}

/** Atribut cookie yang sama dipakai saat memasang dan menghapus. */
export const OPSI_COOKIE = {
  httpOnly: true,
  sameSite: 'lax',
  path: '/',
  secure: process.env.NODE_ENV === 'production',
} as const;
