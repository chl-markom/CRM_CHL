/**
 * Penjaga endpoint yang mengubah data.
 *
 * Dua lapis, dan urutannya penting:
 *
 * 1. **Asal permintaan** — permintaan lintas-asal ditolak, sehingga endpoint
 *    tulis tidak bisa dipanggil dari situs lain memakai sesi peramban pengguna.
 * 2. **Kunci API** — bila `CRM_API_KEY` terisi, permintaan dari *luar* aplikasi
 *    (skrip, curl, integrasi lain — semuanya tanpa header `Origin`) wajib
 *    membawa `x-api-key` yang cocok.
 *
 * Permintaan yang datang dari halaman aplikasi sendiri sengaja dikecualikan
 * dari lapis kedua. Peramban tidak punya cara aman untuk memegang kunci itu —
 * apa pun yang dikirim ke peramban bisa dibaca siapa saja yang membuka
 * DevTools — jadi mewajibkannya di sana tidak menambah keamanan, hanya
 * mematikan setiap tombol simpan begitu `CRM_API_KEY` diisi. Itulah yang
 * sebelumnya terjadi: form "Tambah lead" membalas 401 tanpa jalan keluar.
 *
 * Batasnya jujur disebut di sini: `Origin` bisa dipalsukan klien non-peramban,
 * jadi kunci API melindungi dari pemakaian tak sengaja dan pemindaian otomatis,
 * bukan dari penyerang yang sengaja menyusun permintaannya sendiri. Kontrol
 * akses per-pengguna adalah pekerjaan autentikasi, yang belum ada di Fase 1.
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

/**
 * Kedua pemeriksaan sekaligus; mengembalikan kegagalan pertama.
 *
 * Permintaan dengan `Origin` yang cocok berarti datang dari halaman aplikasi
 * ini — lolos tanpa kunci. Yang tanpa `Origin` sama sekali (curl, cron, skrip)
 * tetap harus membawa `x-api-key` bila `CRM_API_KEY` diisi.
 */
export function guard(req: Request): GuardResult {
  const origin = checkSameOrigin(req);
  if (!origin.ok) return origin;
  if (req.headers.get('origin')) return { ok: true };
  return checkApiKey(req);
}
