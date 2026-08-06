/**
 * Aset gambar tersimpan — GET /api/assets
 *
 * Memetakan nama slot ke URL Blob-nya, supaya `ImageSlot` bisa menampilkan
 * kembali siteplan dan foto cluster yang pernah diunggah. Selalu berhasil:
 * tanpa database, petanya kosong dan slot kembali ke keadaan placeholder.
 */

import { NextResponse } from 'next/server';
import { hasDatabase } from '@/lib/env';
import { listAssets, withSchema } from '@/lib/db';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET() {
  const headers = { 'cache-control': 'no-store' };
  if (!hasDatabase()) return NextResponse.json({ ok: true, assets: {} }, { headers });

  try {
    const rows = await withSchema(() => listAssets());
    const assets = Object.fromEntries(rows.map((r) => [r.slot, r.url]));
    return NextResponse.json({ ok: true, assets }, { headers });
  } catch {
    // Tabel belum dibuat — bukan galat dari sudut pandang layar.
    return NextResponse.json({ ok: true, assets: {} }, { headers });
  }
}
