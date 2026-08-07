/**
 * Aksi massal atas lead terpilih — POST /api/leads/bulk
 *
 * Satu pernyataan `UPDATE ... WHERE id = ANY(...)`, bukan perulangan permintaan
 * per baris: bilah aksi massal di layar All Leads harus terasa seketika, dan
 * dua puluh permintaan berurutan membuatnya tersendat.
 */

import { NextResponse } from 'next/server';
import { guard } from '@/lib/api-guard';
import { jejak, wajibBisa } from '@/lib/penjaga';
import { hasDatabase } from '@/lib/env';
import { bulkUpdateLeads, insertActivity, type LeadPatch } from '@/lib/db';
import { tolakanBeku } from '@/lib/sla-engine';
import { LEAD_STAGES } from '@/lib/data';

export const dynamic = 'force-dynamic';

/** Batas sekali kirim — melindungi dari permintaan yang keliru atau disengaja. */
const MAX_IDS = 500;

export async function POST(req: Request) {
  const allowed = guard(req);
  if (!allowed.ok) {
    return NextResponse.json({ ok: false, error: allowed.message }, { status: allowed.status });
  }
  const boleh = await wajibBisa('assign_lead', 'Aksi massal atas lead');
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
  const b = body as Record<string, unknown>;

  const ids = Array.isArray(b.ids)
    ? b.ids.filter((v): v is number => Number.isInteger(v) && (v as number) > 0)
    : [];
  if (ids.length === 0) {
    return NextResponse.json({ ok: false, error: 'Tidak ada lead yang dipilih.' }, { status: 400 });
  }
  if (ids.length > MAX_IDS) {
    return NextResponse.json(
      { ok: false, error: `Maksimum ${MAX_IDS} lead sekali kirim.` },
      { status: 413 },
    );
  }

  const patch: LeadPatch = {};
  let jejakAksi: string | null = null;

  if (typeof b.status === 'string' && (LEAD_STAGES as readonly string[]).includes(b.status)) {
    patch.status = b.status;
    jejakAksi = `Tahap diubah massal menjadi ${b.status}`;
  }
  if (typeof b.sales === 'string' && b.sales.trim()) {
    patch.sales = b.sales.trim();
    jejakAksi = `Di-assign massal ke ${patch.sales}`;
  }
  if (b.arsip === true) {
    patch.arsip = true;
    jejakAksi = 'Diarsipkan massal — tidak dihapus permanen';
  }

  if (Object.keys(patch).length === 0) {
    return NextResponse.json(
      { ok: false, error: 'Aksi tidak dikenali. Kirim status, sales, atau arsip.' },
      { status: 400 },
    );
  }

  // Akun beku berhenti menerima lead. Ditolak seluruhnya, bukan sebagian:
  // "12 dari 20 lead di-assign" adalah keadaan yang tidak bisa diperbaiki
  // pengguna tanpa memeriksa satu per satu mana yang lolos.
  if (patch.sales) {
    const tolakan = await tolakanBeku(patch.sales).catch(() => null);
    if (tolakan) {
      return NextResponse.json({ ok: false, code: 'sales-beku', error: tolakan }, { status: 409 });
    }
  }

  try {
    const jumlah = await bulkUpdateLeads(ids, patch);

    if (jejakAksi) {
      // Riwayat per lead, bukan satu baris untuk seluruh aksi: yang membuka
      // lead nanti bertanya "apa yang terjadi pada lead ini", bukan "aksi
      // massal apa yang pernah dijalankan".
      await Promise.allSettled(
        ids.map((id) =>
          insertActivity({
            leadId: id,
            tipe: 'Sistem',
            ringkasan: jejakAksi,
            oleh: typeof b.oleh === 'string' ? b.oleh : '—',
          }),
        ),
      );
    }

    await jejak(boleh.akun, 'lead-massal', jejakAksi ?? '', { ids: ids.length, patch });
    return NextResponse.json({ ok: true, jumlah });
  } catch (e) {
    return NextResponse.json(
      { ok: false, error: e instanceof Error ? e.message : String(e) },
      { status: 500 },
    );
  }
}
