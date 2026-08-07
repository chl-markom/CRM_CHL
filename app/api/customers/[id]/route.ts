/**
 * Pembaruan customer — PATCH /api/customers/[id]
 *
 * Sengaja hanya menerima kolom yang benar-benar diubah dari layar saat
 * menindaklanjuti: tahap, status KPR, jadwal follow up, catatan, jumlah
 * terbayar, dan centang dokumen. Identitas dan harga tidak bisa diubah lewat
 * jalur ini — mengoreksi NIK atau nilai transaksi adalah pekerjaan lain yang
 * pantas punya jejak auditnya sendiri.
 */

import { NextResponse } from 'next/server';
import { guard } from '@/lib/api-guard';
import { wajibBisa } from '@/lib/penjaga';
import { hasDatabase } from '@/lib/env';
import { updateCustomer, type CustomerPatch } from '@/lib/db';
import {
  DOKUMEN,
  STATUS_DOKUMEN,
  STATUS_KPR,
  TAHAP,
  type DokumenKey,
  type DokumenMap,
  type StatusDokumen,
} from '@/lib/customer';

export const dynamic = 'force-dynamic';

const DOK_KEYS = DOKUMEN.map((d) => d.key) as readonly DokumenKey[];

/** Hanya kunci dokumen yang dikenal dan status yang sah yang lolos. */
function bersihkanDokumen(v: unknown): DokumenMap | undefined {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return undefined;
  const masuk = v as Record<string, unknown>;
  const keluar: DokumenMap = {};
  for (const key of DOK_KEYS) {
    const nilai = masuk[key];
    if (typeof nilai === 'string' && (STATUS_DOKUMEN as readonly string[]).includes(nilai)) {
      keluar[key] = nilai as StatusDokumen;
    }
  }
  return keluar;
}

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const allowed = guard(req);
  if (!allowed.ok) {
    return NextResponse.json({ ok: false, error: allowed.message }, { status: allowed.status });
  }
  const boleh = await wajibBisa('input_konsumen', 'Mengubah customer');
  if (!boleh.ok) return boleh.balas!;
  if (!hasDatabase()) {
    return NextResponse.json({ ok: false, error: 'DATABASE_URL belum diisi.' }, { status: 503 });
  }

  const id = Number((await ctx.params).id);
  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ ok: false, error: 'Id customer tidak sah.' }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: 'Body bukan JSON yang sah.' }, { status: 400 });
  }
  const b = body as Record<string, unknown>;

  const patch: CustomerPatch = {};
  if (typeof b.tahap === 'string' && (TAHAP as readonly string[]).includes(b.tahap)) {
    patch.tahap = b.tahap;
  }
  if (typeof b.statusKpr === 'string' && (STATUS_KPR as readonly string[]).includes(b.statusKpr)) {
    patch.statusKpr = b.statusKpr;
  }
  if ('followupBerikutnya' in b) {
    const v = b.followupBerikutnya;
    // Null atau string kosong berarti "hapus jadwal" — itu keadaan yang sah,
    // beda dari tidak menyebut kolomnya sama sekali.
    if (v === null || v === '') patch.followupBerikutnya = null;
    else if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)) patch.followupBerikutnya = v;
  }
  if (typeof b.catatan === 'string') patch.catatan = b.catatan.slice(0, 2000);
  if (typeof b.terbayar === 'number' && Number.isFinite(b.terbayar) && b.terbayar >= 0) {
    patch.terbayar = Math.round(b.terbayar);
  }
  const dokumen = bersihkanDokumen(b.dokumen);
  if (dokumen) patch.dokumen = dokumen;

  if (Object.keys(patch).length === 0) {
    return NextResponse.json(
      { ok: false, error: 'Tidak ada kolom yang bisa diubah dalam permintaan ini.' },
      { status: 400 },
    );
  }

  try {
    const customer = await updateCustomer(id, patch);
    if (!customer) {
      return NextResponse.json({ ok: false, error: 'Customer tidak ditemukan.' }, { status: 404 });
    }
    return NextResponse.json({ ok: true, customer });
  } catch (e) {
    return NextResponse.json(
      { ok: false, error: e instanceof Error ? e.message : String(e) },
      { status: 500 },
    );
  }
}
