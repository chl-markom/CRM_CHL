/**
 * Syarat kata sandi, terpisah dari yang menghitung hash-nya.
 *
 * `lib/password.ts` mengimpor `node:crypto`, jadi ia tidak bisa ikut ke
 * peramban. Padahal form ganti kata sandi perlu menyebut angka minimalnya, dan
 * menuliskan "8" langsung di form berarti dua sumber kebenaran yang suatu saat
 * berselisih — form yang menerima, server yang menolak.
 *
 * Aturannya sengaja hanya panjang. Syarat "wajib ada simbol dan angka"
 * menghasilkan `Password1!` jauh lebih sering daripada kata sandi yang benar
 * benar sulit ditebak.
 */

export const PANJANG_MIN = 8;
export const PANJANG_MAKS = 200;

export function keluhanKataSandi(kataSandi: string): string | null {
  if (kataSandi.length < PANJANG_MIN) return `Kata sandi minimal ${PANJANG_MIN} karakter.`;
  if (kataSandi.length > PANJANG_MAKS) return 'Kata sandi terlalu panjang.';
  return null;
}
