/**
 * Perubahan satu lead — PATCH /api/leads/[id]
 *
 * Dipakai papan Pipeline saat kartu dipindahkan, panel detail saat status atau
 * jadwal diubah, dan layar Follow Up saat hasil dicatat.
 *
 * Setiap perubahan yang berarti ikut ditulis ke tabel `activities`. Itu bukan
 * hiasan: PRD §6 meminta lead diarsipkan alih-alih dihapus, dan arsip tanpa
 * riwayat tidak menjawab pertanyaan "kenapa lead ini berakhir begini".
 */

import { NextResponse } from 'next/server';
import { guardSesi } from '@/lib/api-guard';
import { hasDatabase } from '@/lib/env';
import { insertActivity, listActivities, updateLead, type LeadPatch } from '@/lib/db';
import { LEAD_STAGES } from '@/lib/data';

export const dynamic = 'force-dynamic';

const TANGGAL = /^\d{4}-\d{2}-\d{2}$/;

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const id = Number((await ctx.params).id);
  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ ok: false, error: 'Id lead tidak sah.' }, { status: 400 });
  }
  if (!hasDatabase()) return NextResponse.json({ ok: true, activities: [] });
  try {
    return NextResponse.json({ ok: true, activities: await listActivities({ leadId: id }) });
  } catch {
    // Tabel belum dibuat — riwayat kosong bukan galat dari sudut pandang layar.
    return NextResponse.json({ ok: true, activities: [] });
  }
}

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const allowed = await guardSesi(req);
  if (!allowed.ok) {
    return NextResponse.json({ ok: false, error: allowed.message }, { status: allowed.status });
  }
  if (!hasDatabase()) {
    return NextResponse.json({ ok: false, error: 'DATABASE_URL belum diisi.' }, { status: 503 });
  }

  const id = Number((await ctx.params).id);
  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ ok: false, error: 'Id lead tidak sah.' }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: 'Body bukan JSON yang sah.' }, { status: 400 });
  }
  const b = body as Record<string, unknown>;

  const patch: LeadPatch = {};
  if (typeof b.status === 'string' && (LEAD_STAGES as readonly string[]).includes(b.status)) {
    patch.status = b.status;
  }
  if (typeof b.sales === 'string' && b.sales.trim()) patch.sales = b.sales.trim();
  if (typeof b.skor === 'number' && b.skor >= 0 && b.skor <= 100) patch.skor = Math.round(b.skor);
  if (typeof b.catatan === 'string') patch.catatan = b.catatan.slice(0, 2000);
  if (typeof b.last === 'string') patch.last = b.last.slice(0, 200);
  if (typeof b.arsip === 'boolean') patch.arsip = b.arsip;
  if ('followup' in b) {
    const v = b.followup;
    if (v === null || v === '') patch.followup = null;
    else if (typeof v === 'string' && TANGGAL.test(v)) patch.followup = v;
  }

  if (Object.keys(patch).length === 0) {
    return NextResponse.json(
      { ok: false, error: 'Tidak ada kolom yang bisa diubah dalam permintaan ini.' },
      { status: 400 },
    );
  }

  try {
    const lead = await updateLead(id, patch);
    if (!lead) {
      return NextResponse.json({ ok: false, error: 'Lead tidak ditemukan.' }, { status: 404 });
    }

    // Pencatatan riwayat sengaja best-effort: perubahan lead-nya sendiri sudah
    // tersimpan, dan menggagalkan permintaan hanya karena catatan riwayat gagal
    // akan membuat layar melaporkan kegagalan atas pekerjaan yang berhasil.
    const jejak =
      typeof b.aktivitas === 'string' && b.aktivitas.trim()
        ? b.aktivitas.trim()
        : patch.status
          ? `Tahap berubah menjadi ${patch.status}`
          : patch.sales
            ? `Di-assign ke ${patch.sales}`
            : patch.arsip
              ? 'Lead diarsipkan'
              : null;
    if (jejak) {
      try {
        await insertActivity({
          leadId: id,
          tipe: typeof b.tipeAktivitas === 'string' ? b.tipeAktivitas : 'Sistem',
          ringkasan: jejak,
          oleh: typeof b.oleh === 'string' ? b.oleh : '—',
        });
      } catch {
        /* riwayat gagal ditulis — perubahan utamanya tetap sah */
      }
    }

    return NextResponse.json({ ok: true, lead });
  } catch (e) {
    return NextResponse.json(
      { ok: false, error: e instanceof Error ? e.message : String(e) },
      { status: 500 },
    );
  }
}
