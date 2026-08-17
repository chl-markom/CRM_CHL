/**
 * Penyiapan database — POST /api/setup
 *
 * Membuat tabel bila belum ada, lalu mengisi data placeholder Fase 1 saat
 * tabel `leads` masih kosong. Idempoten: memanggilnya berulang kali tidak
 * menggandakan data. Dipicu dari tombol di layar `/setup`.
 *
 * `?akun=1` menjalankan langkah yang berbeda: memberi setiap pengguna username
 * dan kata sandi awal. Sengaja dipisahkan dari penyiapan biasa. Akibat kedua
 * tombol itu tidak sebanding — mengisi tabel bisa dibatalkan dengan menghapus
 * baris, sedangkan kata sandi yang dibuat di sini adalah satu-satunya jalan
 * masuk begitu `AUTH_AKTIF` dinyalakan. Menyelipkannya ke dalam satu tombol
 * berarti orang menyiapkan database dan tanpa sadar ikut menentukan siapa saja
 * yang nanti bisa login.
 */

import { NextResponse } from 'next/server';
import { guardSesi } from '@/lib/api-guard';
import { authDefaultPassword } from '@/lib/env';
import { DatabaseNotConfiguredError, migrate, seed, seedAkun, pingDatabase } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const allowed = await guardSesi(req, 'manajer');
  if (!allowed.ok) {
    return NextResponse.json({ ok: false, error: allowed.message }, { status: allowed.status });
  }

  const buatAkun = new URL(req.url).searchParams.get('akun') === '1';

  try {
    await migrate();

    if (buatAkun) {
      const akun = await seedAkun(authDefaultPassword());
      return NextResponse.json({ ok: true, akun });
    }

    const seeded = await seed();
    const state = await pingDatabase();
    return NextResponse.json({
      ok: true,
      migrated: true,
      seeded,
      tables: state.tables ?? [],
      leadCount: state.leadCount ?? 0,
      customerCount: state.customerCount ?? 0,
    });
  } catch (e) {
    const configError = e instanceof DatabaseNotConfiguredError;
    return NextResponse.json(
      { ok: false, error: e instanceof Error ? e.message : String(e) },
      { status: configError ? 503 : 500 },
    );
  }
}
