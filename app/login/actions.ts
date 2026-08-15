'use server';

/**
 * Server action untuk layar login.
 *
 * Kata sandi tidak pernah menyeberang sebagai query string atau body JSON yang
 * ditulis sendiri — server action mengirimnya lewat POST yang dibangkitkan
 * Next, dan pemeriksaannya terjadi di proses ini, bukan di peramban.
 */

import { redirect } from 'next/navigation';
import { keluar, masuk } from '@/lib/auth';

export interface StatusForm {
  pesan: string;
}

/**
 * Tujuan setelah masuk, dibersihkan.
 *
 * `next` datang dari bilah alamat, jadi ia masukan dari luar. Hanya jalur
 * relatif yang diterima: `//evil.example` dan `https://evil.example` sama-sama
 * ditolak, karena keduanya akan mengubah tombol "Masuk" jadi pengalih ke situs
 * orang lain — persis bahan untuk halaman login palsu.
 */
function tujuanAman(next: unknown): string {
  const s = typeof next === 'string' ? next : '';
  if (!s.startsWith('/') || s.startsWith('//')) return '/dashboard';
  if (s === '/login' || s.startsWith('/login/')) return '/dashboard';
  return s;
}

export async function aksiMasuk(_sebelumnya: StatusForm, form: FormData): Promise<StatusForm> {
  const username = String(form.get('username') ?? '');
  const kataSandi = String(form.get('kataSandi') ?? '');

  const hasil = await masuk(username, kataSandi);
  if (!hasil.ok) return { pesan: hasil.pesan };

  // `redirect` bekerja dengan melempar — harus di luar blok try mana pun, dan
  // apa pun setelahnya tidak akan berjalan.
  redirect(tujuanAman(form.get('next')));
}

export async function aksiKeluar(): Promise<void> {
  await keluar();
  // Penandanya dibawa supaya layar login bisa memastikan keluarnya berhasil.
  // Tanpa itu, "keluar" dan "sesi kedaluwarsa sendiri" mendarat di layar yang
  // persis sama, dan yang pertama jadi terasa seperti tombol yang tidak bekerja.
  redirect('/login?keluar=1');
}
