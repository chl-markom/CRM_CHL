/**
 * Penjaga endpoint yang mengubah data.
 *
 * Dua lapis, keduanya sengaja longgar supaya deployment yang belum mengisi
 * `CRM_API_KEY` tetap jalan:
 *
 * 1. **Kunci API** — bila `CRM_API_KEY` terisi, permintaan wajib membawa header
 *    `x-api-key` yang cocok. Bila belum terisi, permintaan diteruskan tetapi
 *    layar `/setup` menandainya sebagai peringatan.
 * 2. **Asal permintaan** — permintaan lintas-asal ditolak, sehingga endpoint
 *    unggah tidak bisa dipanggil dari situs lain memakai sesi peramban pengguna.
 */

import { appApiKey } from './env';

export interface GuardResult {
  ok: boolean;
  status?: number;
  message?: string;
}

/** Timing-safe-ish comparison; panjang string kunci bukan rahasia yang berarti di sini. */
function equals(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export function checkApiKey(req: Request): GuardResult {
  const { value } = appApiKey();
  if (!value) return { ok: true };
  const provided =
    req.headers.get('x-api-key') ?? req.headers.get('authorization')?.replace(/^Bearer\s+/i, '') ?? '';
  if (!provided || !equals(provided, value)) {
    return { ok: false, status: 401, message: 'Kunci API tidak cocok (header x-api-key).' };
  }
  return { ok: true };
}

export function checkSameOrigin(req: Request): GuardResult {
  const origin = req.headers.get('origin');
  if (!origin) return { ok: true }; // panggilan server-ke-server / curl
  const host = req.headers.get('host');
  try {
    if (new URL(origin).host === host) return { ok: true };
  } catch {
    /* header origin cacat — tolak di bawah */
  }
  return { ok: false, status: 403, message: 'Permintaan lintas-asal ditolak.' };
}

/** Kedua pemeriksaan sekaligus; mengembalikan kegagalan pertama. */
export function guard(req: Request): GuardResult {
  const origin = checkSameOrigin(req);
  if (!origin.ok) return origin;
  return checkApiKey(req);
}
