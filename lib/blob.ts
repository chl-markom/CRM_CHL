/**
 * Vercel Blob — penyimpanan gambar siteplan & foto cluster.
 *
 * Sama seperti Neon, Blob bersifat opsional: bila `BLOB_READ_WRITE_TOKEN`
 * belum diisi, `ImageSlot` kembali ke perilaku prototipe (pratinjau lokal yang
 * hanya bertahan satu sesi).
 */

import { put, list, type PutBlobResult } from '@vercel/blob';
import { blobToken } from './env';

export class BlobNotConfiguredError extends Error {
  constructor() {
    super('BLOB_READ_WRITE_TOKEN belum diisi — buat Blob store di Vercel → Storage.');
    this.name = 'BlobNotConfiguredError';
  }
}

/** Batas unggah — cukup untuk render siteplan, jauh di bawah batas body Vercel. */
export const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;

export const ALLOWED_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/avif', 'image/svg+xml'];

function token(): string {
  const { value } = blobToken();
  if (!value) throw new BlobNotConfiguredError();
  return value;
}

/**
 * Menyimpan satu gambar. `addRandomSuffix` dibiarkan aktif supaya mengunggah
 * ulang slot yang sama tidak tertahan cache CDN pada URL lama.
 */
export async function putImage(slot: string, file: File): Promise<PutBlobResult> {
  const ext = file.name.includes('.') ? file.name.slice(file.name.lastIndexOf('.')) : '';
  return put(`crm/${slot}${ext}`, file, {
    access: 'public',
    token: token(),
    contentType: file.type,
    addRandomSuffix: true,
  });
}

export interface BlobPing {
  ok: boolean;
  count?: number;
  latencyMs?: number;
  error?: string;
}

/**
 * Uji koneksi sungguhan ke Blob store: satu panggilan `list` berukuran kecil.
 *
 * Diberi batas waktu tegas. SDK Blob mencoba ulang dengan jeda menaik saat
 * gagal — pada token yang salah rantai percobaan itu berjalan lebih dari dua
 * menit, jauh melewati batas waktu fungsi di Vercel. Untuk health check, tahu
 * cepat bahwa layanannya tidak menjawab jauh lebih berguna daripada menunggu
 * percobaan terakhir.
 */
export async function pingBlob(timeoutMs = 8_000): Promise<BlobPing> {
  const started = Date.now();
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), timeoutMs);
  try {
    const { blobs } = await list({
      token: token(),
      limit: 10,
      prefix: 'crm/',
      abortSignal: abort.signal,
    });
    return { ok: true, count: blobs.length, latencyMs: Date.now() - started };
  } catch (e) {
    if (abort.signal.aborted) {
      return { ok: false, error: `Tidak ada balasan dalam ${timeoutMs / 1000} detik — periksa token Blob.` };
    }
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  } finally {
    clearTimeout(timer);
  }
}
