/**
 * Catatan aktivitas — POST /api/activities
 *
 * Dipakai tombol "Catat hasil" dan "Catat aktivitas": sales menuliskan apa yang
 * terjadi, dan barisnya muncul di timeline lead atau customer.
 */

import { NextResponse } from 'next/server';
import { guard } from '@/lib/api-guard';
import { hasDatabase } from '@/lib/env';
import { insertActivity, listActivities, tandaiDirespon, updateLead, withSchema } from '@/lib/db';

export const dynamic = 'force-dynamic';

const TIPE = ['WhatsApp', 'Telepon', 'Survey', 'Catatan', 'Sistem'] as const;
const TANGGAL = /^\d{4}-\d{2}-\d{2}$/;

export async function GET(req: Request) {
  const url = new URL(req.url);
  const leadId = Number(url.searchParams.get('leadId'));
  const customerId = Number(url.searchParams.get('customerId'));
  if (!hasDatabase()) return NextResponse.json({ ok: true, activities: [] });

  try {
    const activities = await listActivities(
      Number.isInteger(leadId) && leadId > 0 ? { leadId } : { customerId },
    );
    return NextResponse.json({ ok: true, activities }, { headers: { 'cache-control': 'no-store' } });
  } catch {
    return NextResponse.json({ ok: true, activities: [] });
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
  const b = body as Record<string, unknown>;

  const ringkasan = typeof b.ringkasan === 'string' ? b.ringkasan.trim() : '';
  if (!ringkasan) {
    return NextResponse.json({ ok: false, error: 'Ringkasan wajib diisi.' }, { status: 400 });
  }

  const leadId = Number.isInteger(b.leadId) ? (b.leadId as number) : null;
  const customerId = Number.isInteger(b.customerId) ? (b.customerId as number) : null;
  if (!leadId && !customerId) {
    return NextResponse.json(
      { ok: false, error: 'Aktivitas harus menempel pada lead atau customer.' },
      { status: 400 },
    );
  }

  try {
    const activity = await withSchema(() =>
      insertActivity({
        leadId,
        customerId,
        tipe: (TIPE as readonly string[]).includes(String(b.tipe)) ? String(b.tipe) : 'Catatan',
        ringkasan: ringkasan.slice(0, 500),
        oleh: typeof b.oleh === 'string' ? b.oleh : '—',
      }),
    );

    // Mencatat hasil dan menjadwalkan follow up berikutnya adalah satu gerakan
    // di layar Follow Up, jadi keduanya diselesaikan dalam satu permintaan —
    // kalau dipisah, sales bisa mencatat hasil lalu lupa menjadwalkan.
    let lead = null;
    if (leadId) {
      // Aktivitas apa pun selain 'Sistem' adalah manusia yang menyentuh lead
      // ini — itulah "respons" yang diukur SLA (`lib/sla.ts`). Menandainya di
      // sini, bukan di layar, membuat setiap jalan menuju konsumen ikut
      // menghentikan jamnya: tombol WhatsApp, tombol telepon, catat hasil.
      if (activity.tipe !== 'Sistem') await tandaiDirespon(leadId);

      const patch: Record<string, unknown> = { last: `${activity.tipe} · ${ringkasan}`.slice(0, 200) };
      if (typeof b.followup === 'string' && TANGGAL.test(b.followup)) patch.followup = b.followup;
      else if (b.followup === null) patch.followup = null;
      lead = await updateLead(leadId, patch);
    }

    return NextResponse.json({ ok: true, activity, lead }, { status: 201 });
  } catch (e) {
    return NextResponse.json(
      { ok: false, error: e instanceof Error ? e.message : String(e) },
      { status: 500 },
    );
  }
}
