/**
 * Penyiapan database — POST /api/setup
 *
 * Membuat tabel bila belum ada, lalu mengisi data placeholder Fase 1 saat
 * tabel `leads` masih kosong. Idempoten: memanggilnya berulang kali tidak
 * menggandakan data. Dipicu dari tombol di layar `/setup`.
 */

import { NextResponse } from 'next/server';
import { guardSesi } from '@/lib/api-guard';
import { DatabaseNotConfiguredError, migrate, seed, pingDatabase } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const allowed = await guardSesi(req, 'manajer');
  if (!allowed.ok) {
    return NextResponse.json({ ok: false, error: allowed.message }, { status: allowed.status });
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
