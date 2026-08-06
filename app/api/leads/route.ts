/**
 * Lead — GET /api/leads, POST /api/leads
 *
 * GET selalu berhasil: bila Neon belum tersambung atau tabelnya belum dibuat,
 * respons memakai data placeholder `lib/data.ts` dan menandainya lewat
 * `source: 'placeholder'`. Layar `/leads` memakai penanda itu untuk
 * memberitahu pengguna dari mana angka yang mereka lihat berasal.
 */

import { NextResponse } from 'next/server';
import { guard } from '@/lib/api-guard';
import { hasDatabase } from '@/lib/env';
import { insertLead, listLeads } from '@/lib/db';
import { LEADS } from '@/lib/data';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET() {
  if (!hasDatabase()) {
    return NextResponse.json(
      { ok: true, source: 'placeholder', reason: 'DATABASE_URL belum diisi', leads: LEADS },
      { headers: { 'cache-control': 'no-store' } },
    );
  }

  try {
    const leads = await listLeads();
    return NextResponse.json(
      { ok: true, source: 'neon', leads },
      { headers: { 'cache-control': 'no-store' } },
    );
  } catch (e) {
    // Tabel belum dibuat, atau Neon sedang tidak bisa dihubungi. Layar tetap
    // harus tampil — jatuh kembali ke placeholder dan sebutkan alasannya.
    return NextResponse.json(
      {
        ok: true,
        source: 'placeholder',
        reason: e instanceof Error ? e.message : String(e),
        leads: LEADS,
      },
      { headers: { 'cache-control': 'no-store' } },
    );
  }
}

export async function POST(req: Request) {
  const allowed = guard(req);
  if (!allowed.ok) {
    return NextResponse.json({ ok: false, error: allowed.message }, { status: allowed.status });
  }
  if (!hasDatabase()) {
    return NextResponse.json({ ok: false, error: 'DATABASE_URL belum diisi.' }, { status: 503 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: 'Body bukan JSON yang sah.' }, { status: 400 });
  }

  const input = body as Record<string, unknown>;
  const nama = typeof input.nama === 'string' ? input.nama.trim() : '';
  const hp = typeof input.hp === 'string' ? input.hp.trim() : '';
  if (!nama || !hp) {
    return NextResponse.json({ ok: false, error: 'Nama dan nomor HP wajib diisi.' }, { status: 400 });
  }

  try {
    const lead = await insertLead({
      nama,
      hp,
      sumber: typeof input.sumber === 'string' ? input.sumber : '',
      cluster: typeof input.cluster === 'string' ? input.cluster : '',
      budget: typeof input.budget === 'string' ? input.budget : '',
      skor: typeof input.skor === 'number' ? input.skor : 0,
      status: typeof input.status === 'string' ? input.status : 'Baru',
      sales: typeof input.sales === 'string' ? input.sales : '—',
      masuk: typeof input.masuk === 'string' ? input.masuk : '',
      last: typeof input.last === 'string' ? input.last : '',
      followup:
        typeof input.followup === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input.followup)
          ? input.followup
          : null,
      catatan: typeof input.catatan === 'string' ? input.catatan.slice(0, 2000) : '',
    });

    // `insertLead` mengembalikan null saat nomor HP sudah terpakai — deteksi
    // duplikat yang diminta PRD §5.1.
    if (!lead) {
      return NextResponse.json(
        { ok: false, error: 'Nomor HP sudah terdaftar pada lead lain.' },
        { status: 409 },
      );
    }
    return NextResponse.json({ ok: true, lead }, { status: 201 });
  } catch (e) {
    return NextResponse.json(
      { ok: false, error: e instanceof Error ? e.message : String(e) },
      { status: 500 },
    );
  }
}
