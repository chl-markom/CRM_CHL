/**
 * Penjaga endpoint yang mengubah data.
 *
 * Tiga lapis, dan urutannya penting:
 *
 * 1. **Asal permintaan** — permintaan lintas-asal ditolak, sehingga endpoint
 *    tulis tidak bisa dipanggil dari situs lain memakai sesi peramban pengguna.
 * 2. **Sesi** — permintaan dari halaman aplikasi wajib membawa cookie sesi yang
 *    sah selama autentikasi aktif, dan sebagian endpoint mensyaratkan hak akses
 *    manajer.
 * 3. **Kunci API** — permintaan dari *luar* aplikasi (skrip, curl, integrasi
 *    lain — semuanya tanpa header `Origin`) wajib membawa `x-api-key` yang
 *    cocok bila `CRM_API_KEY` terisi.
 *
 * Lapis kedua adalah yang baru, dan ia yang mengubah sifat berkas ini. Dulu
 * catatan di sini berbunyi: "Kontrol akses per-pengguna adalah pekerjaan
 * autentikasi, yang belum ada di Fase 1." Sekarang sudah ada, jadi endpoint
 * tulis tidak lagi cuma dilindungi oleh asal permintaan — ia tahu siapa yang
 * memanggilnya.
 *
 * Yang **tidak** berubah: kunci API tetap tidak diwajibkan untuk halaman
 * aplikasi sendiri. Peramban tidak punya tempat aman untuk menyimpan kunci itu
 * — apa pun yang dikirim ke peramban bisa dibaca siapa saja yang membuka
 * DevTools — jadi mewajibkannya di sana tidak menambah keamanan, hanya
 * mematikan setiap tombol simpan begitu `CRM_API_KEY` diisi.
 *
 * Batas dua jalur itu jujur disebut: pemanggil tanpa `Origin` yang membawa
 * kunci API yang benar dianggap tepercaya penuh — ia mewakili sistem, bukan
 * seseorang. Siapa pun yang memegang `CRM_API_KEY` memegang akses setingkat
 * manajer, dan kunci itu harus diperlakukan begitu.
 */

import { appApiKey, authAktif } from './env';
import { penggunaSaatIni } from './auth';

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
 * Kedua pemeriksaan asal + kunci, seperti sebelumnya. Dipertahankan untuk
 * pemanggil yang benar-benar tidak butuh identitas.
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

/**
 * Versi yang ikut memeriksa siapa pemanggilnya.
 *
 * Inilah yang seharusnya dipakai endpoint yang mengubah data. `guard()` yang
 * sinkron di atas hanya tahu permintaan datang dari mana, bukan dari siapa.
 *
 * @param perlu `'manajer'` menolak sales; `'siapa saja'` cukup asal sudah masuk.
 */
export async function guardSesi(
  req: Request,
  perlu: 'siapa saja' | 'manajer' = 'siapa saja',
): Promise<GuardResult> {
  const origin = checkSameOrigin(req);
  if (!origin.ok) return origin;

  // Tanpa `Origin`: pemanggil dari luar aplikasi. Kunci API yang cocok adalah
  // kredensialnya, dan ia berlaku setara manajer.
  if (!req.headers.get('origin')) return checkApiKey(req);

  // Mode prototipe — tidak ada akun untuk diperiksa.
  if (!authAktif()) return { ok: true };

  const pengguna = await penggunaSaatIni();
  if (!pengguna) {
    return { ok: false, status: 401, message: 'Sesi berakhir — masuk lagi untuk melanjutkan.' };
  }
  if (perlu === 'manajer' && pengguna.akses !== 'manager') {
    return { ok: false, status: 403, message: 'Tindakan ini hanya untuk manajer.' };
  }
  return { ok: true };
}
