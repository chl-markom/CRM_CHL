/**
 * Penyiapan database — POST /api/setup
 *
 * Membuat tabel bila belum ada, lalu mengisi data placeholder Fase 1 saat
 * tabel `leads` masih kosong. Idempoten: memanggilnya berulang kali tidak
 * menggandakan data. Dipicu dari tombol di layar `/setup`.
 */

import { NextResponse } from 'next/server';
import { guard } from '@/lib/api-guard';
import { wajibBisa } from '@/lib/penjaga';
import { jumlahAkunSiap, withSchema } from '@/lib/db';
import { DatabaseNotConfiguredError, migrate, seed, pingDatabase } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const allowed = guard(req);
  if (!allowed.ok) {
    return NextResponse.json({ ok: false, error: allowed.message }, { status: allowed.status });
  }
  // Selama belum ada satu pun akun, jalur ini harus terbuka — itulah saat
  // seseorang menyiapkan aplikasinya untuk pertama kali dan belum ada siapa pun
  // yang bisa memberi izin. Begitu akun pertama jadi, jendela itu tertutup.
  const perluIzin = await withSchema(() => jumlahAkunSiap()).catch(() => 0);
  if (perluIzin > 0) {
    const boleh = await wajibBisa('input_stok', 'Menyiapkan ulang database');
    if (!boleh.ok) return boleh.balas!;
  }

  try {
    await migrate();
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
