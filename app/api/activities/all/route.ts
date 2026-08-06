/**
 * Seluruh aktivitas — GET /api/activities/all
 *
 * Dipakai layar Sales → Activities dan Customer → Communication, yang butuh
 * jejak lintas-lead alih-alih riwayat satu lead.
 */

import { NextResponse } from 'next/server';
import { hasDatabase } from '@/lib/env';
import { sqlClient } from '@/lib/db';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(req: Request) {
  const headers = { 'cache-control': 'no-store' };
  if (!hasDatabase()) {
    return NextResponse.json(
      { ok: true, source: 'placeholder', reason: 'DATABASE_URL belum diisi', activities: [] },
      { headers },
    );
  }

  const batas = Math.min(Number(new URL(req.url).searchParams.get('limit')) || 200, 500);

  try {
    const sql = sqlClient();
    // Nama lead/customer ikut diambil supaya layar tidak perlu memuat kedua
    // tabel itu hanya untuk menampilkan siapa yang dihubungi.
    const rows = (await sql.query(
      `SELECT a.id, a.lead_id, a.customer_id, a.tipe, a.ringkasan, a.oleh, a.created_at,
              l.nama AS lead_nama, c.nama AS customer_nama
         FROM activities a
         LEFT JOIN leads l     ON l.id = a.lead_id
         LEFT JOIN customers c ON c.id = a.customer_id
        ORDER BY a.created_at DESC, a.id DESC
        LIMIT $1`,
      [batas],
    )) as Record<string, unknown>[];

    const activities = rows.map((r) => ({
      id: r.id as number,
      leadId: (r.lead_id as number | null) ?? null,
      customerId: (r.customer_id as number | null) ?? null,
      tipe: r.tipe as string,
      ringkasan: r.ringkasan as string,
      oleh: r.oleh as string,
      createdAt:
        typeof r.created_at === 'string' ? r.created_at : (r.created_at as Date).toISOString(),
      subjek: (r.lead_nama as string) ?? (r.customer_nama as string) ?? '—',
    }));
    return NextResponse.json({ ok: true, source: 'neon', activities }, { headers });
  } catch (e) {
    return NextResponse.json(
      {
        ok: true,
        source: 'placeholder',
        reason: e instanceof Error ? e.message : String(e),
        activities: [],
      },
      { headers },
    );
  }
}
