/**
 * Pemeriksaan kesehatan layanan — GET /api/health
 *
 * Menguji koneksi *sungguhan* ke Neon dan Vercel Blob (bukan sekadar mengecek
 * variabel lingkungan terisi), lalu melaporkan hasilnya. Ini rujukan tunggal
 * untuk pertanyaan "apakah setup di Vercel sudah jalan?"; layar `/setup`
 * menampilkan data yang sama dalam bentuk yang bisa dibaca manusia.
 *
 * Tidak ada rahasia yang pernah ikut dalam respons — hanya nama variabel,
 * nama host, dan pesan galat dari layanan.
 */

import { NextResponse } from 'next/server';
import { envSummary, OPENAI_KEY_NAMES } from '@/lib/env';
import { pingDatabase, type DbPing } from '@/lib/db';
import { pingBlob, type BlobPing } from '@/lib/blob';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET() {
  const env = envSummary();

  const unconfigured = { ok: false, error: 'belum dikonfigurasi' };
  const [database, blob] = await Promise.all([
    env.database.configured ? pingDatabase() : Promise.resolve<DbPing>(unconfigured),
    env.blob.configured ? pingBlob() : Promise.resolve<BlobPing>(unconfigured),
  ]);

  const services = {
    database: { ...env.database, ...database, migrated: Boolean(database.ok && database.tables?.includes('leads')) },
    blob: { ...env.blob, ...blob },
    apiKey: {
      ...env.apiKey,
      ok: env.apiKey.configured,
      error: env.apiKey.configured ? undefined : 'CRM_API_KEY belum diisi — endpoint tulis tidak terlindungi kunci.',
    },
    // Sengaja tidak di-ping: memanggil OpenAI untuk mengecek kunci berarti
    // membayar token setiap kali halaman status dibuka. Kunci yang salah
    // ketahuan saat tombol analisis ditekan, dengan pesan galat aslinya.
    openai: {
      ...env.openai,
      ok: env.openai.configured,
      // Nama yang diterima ikut dikirim: kegagalan tersering di sini adalah
      // variabel yang ada tapi namanya beda setipis satu garis bawah, dan
      // menyebutkan nama yang dicari membuat layar status bisa mendiagnosisnya.
      accepts: OPENAI_KEY_NAMES,
      error: env.openai.configured
        ? undefined
        : `Tidak ada yang terbaca dari: ${OPENAI_KEY_NAMES.join(' atau ')}.`,
    },
  };

  // Kunci API hanya peringatan, bukan penentu sehat/tidak: aplikasi tetap
  // berfungsi tanpanya, dan pemeriksaan asal-permintaan masih berlaku.
  const ok = services.database.ok && services.blob.ok;

  return NextResponse.json(
    { ok, checkedAt: new Date().toISOString(), services },
    { status: ok ? 200 : 503, headers: { 'cache-control': 'no-store' } },
  );
}
