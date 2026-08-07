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
import { guard } from '@/lib/api-guard';
import { wajibBisa, wajibMasuk } from '@/lib/penjaga';
import { hasDatabase } from '@/lib/env';
import { insertActivity, listActivities, tandaiDirespon, updateLead, type LeadPatch } from '@/lib/db';
import { tolakanBeku } from '@/lib/sla-engine';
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
  const allowed = guard(req);
  if (!allowed.ok) {
    return NextResponse.json({ ok: false, error: allowed.message }, { status: allowed.status });
  }
  // Memindahkan lead ke sales lain adalah wewenang supervisor ke atas;
  // mengubah tahap dan catatannya adalah pekerjaan sales atas leadnya sendiri.
  const bodyAwal = (await req.clone().json().catch(() => ({}))) as Record<string, unknown>;
  const gantiSales = typeof bodyAwal.sales === 'string' && bodyAwal.sales.trim().length > 0;
  const boleh = gantiSales
    ? await wajibBisa('assign_lead', 'Memindahkan lead ke sales lain')
    : await wajibMasuk();
  if (!boleh.ok) return boleh.balas!;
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

  // "Sudah saya hubungi" tanpa mengubah apa pun yang lain — menghentikan jam
  // SLA adalah tindakan tersendiri, dan sales harus punya cara melakukannya
  // tanpa mengarang perubahan tahap lebih dulu.
  const direspon = b.direspon === true;
  if (direspon && patch.last === undefined) patch.last = 'Direspon sales';

  if (Object.keys(patch).length === 0) {
    return NextResponse.json(
      { ok: false, error: 'Tidak ada kolom yang bisa diubah dalam permintaan ini.' },
      { status: 400 },
    );
  }

  // Akun beku berhenti menerima lead — termasuk lewat assign manual.
  if (patch.sales) {
    const tolakan = await tolakanBeku(patch.sales).catch(() => null);
    if (tolakan) {
      return NextResponse.json({ ok: false, code: 'sales-beku', error: tolakan }, { status: 409 });
    }
  }

  try {
    if (direspon) await tandaiDirespon(id);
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
        : direspon
          ? 'Lead ditandai sudah direspon'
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
          // Respons dicatat sebagai 'Catatan', bukan 'Sistem': mesin SLA
          // membaca kolom ini untuk memutuskan siapa yang benar-benar
          // menghubungi konsumen, dan baris bertanda 'Sistem' adalah tulisan
          // mesin itu sendiri — ia tidak boleh membebaskan siapa pun.
          tipe: direspon ? 'Catatan' : typeof b.tipeAktivitas === 'string' ? b.tipeAktivitas : 'Sistem',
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
