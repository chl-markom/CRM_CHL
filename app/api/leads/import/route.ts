/**
 * Impor lead massal — POST /api/leads/import
 *
 * Menerima baris yang sudah dipetakan di sisi peramban dan menyimpannya dalam
 * satu permintaan. Nomor HP ganda dilewati, bukan menggagalkan seluruh berkas:
 * berkas dari lapangan hampir selalu memuat beberapa lead yang sudah pernah
 * masuk, dan menolak semuanya karena itu berarti menyuruh admin membersihkan
 * berkasnya sendiri.
 */

import { NextResponse } from 'next/server';
import { guard } from '@/lib/api-guard';
import { jejak, wajibBisa } from '@/lib/penjaga';
import { hasDatabase } from '@/lib/env';
import { ensureSchema, insertLead } from '@/lib/db';
import { normalisasiHp } from '@/lib/lead';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const MAX_BARIS = 1000;

const teks = (v: unknown, batas = 200): string =>
  typeof v === 'string' ? v.trim().slice(0, batas) : '';

export async function POST(req: Request) {
  const allowed = guard(req);
  if (!allowed.ok) {
    return NextResponse.json({ ok: false, error: allowed.message }, { status: allowed.status });
  }
  const boleh = await wajibBisa('input_konsumen', 'Mengimpor lead');
  if (!boleh.ok) return boleh.balas!;
  if (!hasDatabase()) {
    return NextResponse.json({ ok: false, error: 'DATABASE_URL belum diisi.' }, { status: 503 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: 'Body bukan JSON yang sah.' }, { status: 400 });
  }

  const rows = (body as { rows?: unknown }).rows;
  if (!Array.isArray(rows) || rows.length === 0) {
    return NextResponse.json({ ok: false, error: 'Tidak ada baris untuk diimpor.' }, { status: 400 });
  }
  if (rows.length > MAX_BARIS) {
    return NextResponse.json(
      { ok: false, error: `Maksimum ${MAX_BARIS} baris per impor.` },
      { status: 413 },
    );
  }

  // Sekali di muka, bukan per baris: seribu baris tidak boleh berarti seribu
  // kali memeriksa apakah tabelnya sudah ada.
  try {
    await ensureSchema();
  } catch (e) {
    return NextResponse.json(
      { ok: false, error: e instanceof Error ? e.message : String(e) },
      { status: 500 },
    );
  }

  let masuk = 0;
  const dilewati: string[] = [];
  const gagal: string[] = [];

  for (const raw of rows as Record<string, unknown>[]) {
    const nama = teks(raw.nama, 120);
    // Nomor diseragamkan seperti di form tambah lead, supaya berkas yang
    // menulis +62 dan berkas yang menulis 08 tidak menghasilkan dua lead untuk
    // orang yang sama.
    const hp = normalisasiHp(teks(raw.hp, 40));
    if (!nama || !hp) {
      gagal.push(`${nama || '(tanpa nama)'} — nama atau nomor HP kosong`);
      continue;
    }
    try {
      const lead = await insertLead({
        nama,
        hp,
        sumber: teks(raw.sumber, 60),
        cluster: teks(raw.cluster, 60),
        budget: teks(raw.budget, 60),
        skor: Number.isFinite(Number(raw.skor)) ? Math.max(0, Math.min(100, Number(raw.skor))) : 0,
        status: teks(raw.status, 40) || 'Baru',
        sales: teks(raw.sales, 60) || '—',
        masuk: teks(raw.masuk, 60) || 'Impor',
        last: teks(raw.last, 200) || 'Baru diimpor',
      });
      // `insertLead` mengembalikan null saat nomor HP-nya sudah ada.
      if (lead) masuk++;
      else dilewati.push(`${nama} — nomor HP sudah terdaftar`);
    } catch (e) {
      gagal.push(`${nama} — ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  return NextResponse.json({
    ok: true,
    masuk,
    dilewati: dilewati.length,
    gagal: gagal.length,
    // Beberapa contoh saja: admin butuh tahu *jenis* masalahnya, bukan seluruh
    // daftar, dan respons yang memuat ribuan baris tidak membantu siapa pun.
    contohDilewati: dilewati.slice(0, 5),
    contohGagal: gagal.slice(0, 5),
  });
}
