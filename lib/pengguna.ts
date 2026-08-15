/**
 * Bentuk "pengguna yang sedang masuk", tanpa apa pun yang server-only.
 *
 * Berdiri sendiri karena dua sisi membutuhkannya: `lib/auth.ts` menyusunnya
 * dari basis data, dan `lib/app-state.tsx` — komponen klien — menerimanya lewat
 * prop untuk digambar di Topbar. Kalau tipenya ikut tinggal di `lib/auth.ts`,
 * sisi klien akan menarik `next/headers` dan driver Neon ke dalam bundelnya
 * hanya demi sebuah `interface`.
 *
 * Tidak ada kata sandi maupun hash di sini, dan itu bukan kebetulan: apa pun
 * yang masuk ke tipe ini akan sampai ke peramban.
 */

export type Akses = 'manager' | 'sales';

export interface Pengguna {
  /** Id baris `users`; `0` untuk pengguna tamu di mode prototipe. */
  id: number;
  nama: string;
  username: string;
  akses: Akses;
  /** Jabatan yang tercetak — "Sales Executive", "Admin". Bukan hak akses. */
  peran: string;
  tim: string;
  /** Inisial untuk avatar di Topbar. */
  inisial: string;
  /** Benar bila tidak ada autentikasi yang ditegakkan (tanpa `DATABASE_URL`). */
  tamu: boolean;
}

/** "Rina Kartika" → RK · "Supervisor" → SU · "" → ?? */
export function inisialDari(nama: string): string {
  const kata = nama.trim().split(/\s+/).filter(Boolean);
  if (kata.length === 0) return '??';
  if (kata.length === 1) return kata[0].slice(0, 2).toUpperCase();
  return (kata[0][0] + kata[kata.length - 1][0]).toUpperCase();
}

/** Baris kedua di kartu pengguna: jabatan dan tim, tanpa pemisah menggantung. */
export function labelPeran(p: Pengguna): string {
  return [p.peran, p.tim].filter(Boolean).join(' · ') || (p.akses === 'manager' ? 'Manajer' : 'Sales');
}
