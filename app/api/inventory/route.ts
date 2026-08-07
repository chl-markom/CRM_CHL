/**
 * Inventaris — GET /api/inventory, PATCH /api/inventory
 *
 * Cluster, tipe unit, dan kavling dikirim sekaligus: ketiga layar Inventory
 * membutuhkan gabungan yang sama, dan memisahkannya jadi tiga endpoint hanya
 * memaksa layar menunggu tiga kali.
 */

import { NextResponse } from 'next/server';
import { guard } from '@/lib/api-guard';
import { jejak, wajibBisa, wajibMasuk } from '@/lib/penjaga';
import { hasDatabase } from '@/lib/env';
import {
  bulkUpdateHargaTipe,
  listClusters,
  listUnitTypes,
  listUnits,
  updateUnit,
  withSchema,
} from '@/lib/db';
import { CLUSTERS, KAV_STATUS, UNIT_TYPES } from '@/lib/data';
import { STATUS_UNIT, type Cluster, type TipeUnit, type Unit } from '@/lib/inventory';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

/** Bentuk placeholder yang sama dengan bentuk database, supaya layar tidak bercabang. */
function placeholder(): { clusters: Cluster[]; tipe: TipeUnit[]; units: Unit[] } {
  const clusters = CLUSTERS.map((c, i) => ({
    id: -(i + 1),
    nama: c.name,
    lokasi: c.loc.split(' · ')[0],
    luas: c.loc.split(' · ')[1] ?? '',
    hargaMin: c.hargaMin,
    hargaMax: c.hargaMax,
    status: c.status,
    slotGambar: c.slotId,
    urutan: i,
  }));
  const tipe = UNIT_TYPES.map((t, i) => ({
    id: -(i + 1),
    nama: t.name,
    luasTanah: parseInt(t.lt),
    luasBangunan: parseInt(t.lb),
    harga: t.hargaAngka,
    urutan: i,
  }));
  const units: Unit[] = [];
  let n = 0;
  for (const c of CLUSTERS) {
    const huruf = c.name.replace('Cluster ', '');
    for (let i = 0; i < c.jumlahUnit; i++) {
      const t = UNIT_TYPES[i % UNIT_TYPES.length];
      units.push({
        id: -++n,
        kode: `${huruf}-${String(i + 1).padStart(2, '0')}`,
        cluster: c.name,
        tipe: t.name,
        harga: t.hargaAngka,
        status:
          huruf === 'A' && i < KAV_STATUS.length
            ? KAV_STATUS[i]
            : (['Tersedia', 'Tersedia', 'Booked', 'Terjual', 'Tersedia', 'Hold'] as const)[i % 6],
        customerId: null,
        urutan: i,
      });
    }
  }
  return { clusters, tipe, units };
}

export async function GET() {
  const headers = { 'cache-control': 'no-store' };

  if (!hasDatabase()) {
    return NextResponse.json(
      { ok: true, source: 'placeholder', reason: 'DATABASE_URL belum diisi', ...placeholder() },
      { headers },
    );
  }
  try {
    const [clusters, tipe, units] = await withSchema(() =>
      Promise.all([listClusters(), listUnitTypes(), listUnits()]),
    );
    if (units.length === 0) {
      return NextResponse.json(
        {
          ok: true,
          source: 'placeholder',
          reason: 'Tabel inventaris masih kosong — jalankan “Siapkan database” di /setup',
          ...placeholder(),
        },
        { headers },
      );
    }
    return NextResponse.json({ ok: true, source: 'neon', clusters, tipe, units }, { headers });
  } catch (e) {
    return NextResponse.json(
      {
        ok: true,
        source: 'placeholder',
        reason: e instanceof Error ? e.message : String(e),
        ...placeholder(),
      },
      { headers },
    );
  }
}

export async function PATCH(req: Request) {
  const allowed = guard(req);
  if (!allowed.ok) {
    return NextResponse.json({ ok: false, error: allowed.message }, { status: allowed.status });
  }
  const boleh = await wajibBisa('input_stok', 'Mengubah stok unit');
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

  try {
    // Ubah harga massal per tipe.
    if (typeof b.tipe === 'string' && typeof b.harga === 'number' && b.harga >= 0) {
      const tipe = b.tipe;
      const harga = Math.round(b.harga);
      const jumlah = await withSchema(() => bulkUpdateHargaTipe(tipe, harga));
      return NextResponse.json({ ok: true, jumlah });
    }

    // Ubah satu unit.
    const id = Number(b.unitId);
    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json({ ok: false, error: 'unitId tidak sah.' }, { status: 400 });
    }
    const patch: { status?: string; harga?: number } = {};
    if (typeof b.status === 'string' && (STATUS_UNIT as readonly string[]).includes(b.status)) {
      patch.status = b.status;
    }
    if (typeof b.hargaUnit === 'number' && b.hargaUnit >= 0) patch.harga = Math.round(b.hargaUnit);
    if (Object.keys(patch).length === 0) {
      return NextResponse.json({ ok: false, error: 'Tidak ada kolom yang bisa diubah.' }, { status: 400 });
    }

    const unit = await withSchema(() => updateUnit(id, patch));
    if (!unit) return NextResponse.json({ ok: false, error: 'Unit tidak ditemukan.' }, { status: 404 });
    return NextResponse.json({ ok: true, unit });
  } catch (e) {
    return NextResponse.json(
      { ok: false, error: e instanceof Error ? e.message : String(e) },
      { status: 500 },
    );
  }
}
