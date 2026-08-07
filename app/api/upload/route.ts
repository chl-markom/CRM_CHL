/**
 * Unggah gambar — POST /api/upload (multipart: `file`, `slot`)
 *
 * Menyimpan berkas ke Vercel Blob, lalu mencatat URL-nya di tabel `assets`
 * bila Neon tersambung — inilah yang membuat siteplan dan foto cluster
 * bertahan setelah halaman dimuat ulang, bukan hanya seumur sesi seperti
 * pada prototipe.
 *
 * Pencatatan ke Neon bersifat *best effort*: unggahan yang berhasil tidak
 * dianggap gagal hanya karena database sedang tidak bisa dihubungi.
 */

import { NextResponse } from 'next/server';
import { checkSameOrigin } from '@/lib/api-guard';
import { hasBlob, hasDatabase } from '@/lib/env';
import { ALLOWED_TYPES, MAX_UPLOAD_BYTES, putImage } from '@/lib/blob';
import { saveAsset, withSchema } from '@/lib/db';
import { wajibBisa } from '@/lib/penjaga';

export const dynamic = 'force-dynamic';

/** Nama slot dipakai sebagai bagian dari path Blob dan kunci primer di Neon. */
const SLOT_PATTERN = /^[a-z0-9][a-z0-9-]{0,63}$/;

export async function POST(req: Request) {
  // Unggahan gambar dipakai siteplan dan foto cluster — kewenangan manager.
  const boleh = await wajibBisa('kelola_siteplan', 'Mengunggah gambar');
  if (!boleh.ok) return boleh.balas!;
  // Sengaja hanya pemeriksaan asal-permintaan, bukan kunci API: endpoint ini
  // dipanggil `ImageSlot` dari peramban, yang tidak bisa membawa `CRM_API_KEY`
  // tanpa membocorkannya ke setiap pengunjung. Penyalahgunaan ditahan oleh
  // batas tipe berkas, batas ukuran, dan pola nama slot di bawah.
  const allowed = checkSameOrigin(req);
  if (!allowed.ok) {
    return NextResponse.json({ ok: false, error: allowed.message }, { status: allowed.status });
  }
  if (!hasBlob()) {
    return NextResponse.json(
      { ok: false, error: 'BLOB_READ_WRITE_TOKEN belum diisi.' },
      { status: 503 },
    );
  }

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ ok: false, error: 'Body bukan multipart form.' }, { status: 400 });
  }

  const slot = String(form.get('slot') ?? '').trim();
  if (!SLOT_PATTERN.test(slot)) {
    return NextResponse.json(
      { ok: false, error: 'Nama slot tidak sah (huruf kecil, angka, dan tanda hubung).' },
      { status: 400 },
    );
  }

  const file = form.get('file');
  if (!(file instanceof File)) {
    return NextResponse.json({ ok: false, error: 'Berkas tidak ditemukan.' }, { status: 400 });
  }
  if (!ALLOWED_TYPES.includes(file.type)) {
    return NextResponse.json(
      { ok: false, error: `Tipe berkas ${file.type || 'tidak dikenal'} tidak didukung.` },
      { status: 415 },
    );
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return NextResponse.json(
      { ok: false, error: `Berkas melebihi ${MAX_UPLOAD_BYTES / 1024 / 1024} MB.` },
      { status: 413 },
    );
  }

  try {
    const blob = await putImage(slot, file);

    // Dibiarkan `undefined` saat database memang belum dipasang: yang perlu
    // diperingatkan adalah pencatatan yang *gagal*, bukan pencatatan yang
    // sejak awal tidak diminta.
    let persisted: boolean | undefined;
    let persistError: string | undefined;
    if (hasDatabase()) {
      persisted = false;
      try {
        // Lewat `withSchema`: pada database yang baru dibuat, tabel `assets`
        // belum ada, dan tanpa ini unggahan pertama akan berhasil di Blob tapi
        // hilang begitu halaman dimuat ulang — kegagalan yang paling
        // membingungkan karena gambarnya sempat terlihat.
        await withSchema(() =>
          saveAsset({
            slot,
            url: blob.url,
            pathname: blob.pathname,
            contentType: file.type,
            size: file.size,
          }),
        );
        persisted = true;
      } catch (e) {
        persistError = e instanceof Error ? e.message : String(e);
      }
    }

    return NextResponse.json({ ok: true, slot, url: blob.url, persisted, persistError }, { status: 201 });
  } catch (e) {
    return NextResponse.json(
      { ok: false, error: e instanceof Error ? e.message : String(e) },
      { status: 500 },
    );
  }
}
