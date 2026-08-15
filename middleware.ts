/**
 * Penjaga terdepan: menghentikan permintaan tanpa sesi sebelum satu pun layar
 * atau kueri dijalankan.
 *
 * Yang diperiksa di sini hanya *tanda tangan cookie* — asli atau tidak, sudah
 * lewat masa berlaku atau belum. Tidak ada kueri ke Neon, karena middleware
 * berjalan di runtime Edge yang tidak memuat driver Postgres, dan karena
 * pemeriksaan yang harus terjadi pada setiap permintaan sebaiknya tidak
 * bergantung pada satu round-trip ke basis data.
 *
 * Karena itu lapis ini bukan satu-satunya. Ia menjawab "apakah cookie ini kami
 * yang terbitkan"; `lib/auth.ts` yang menjawab "apakah orangnya masih berhak",
 * dengan membaca tabel `users` di setiap layar dan endpoint. Cookie sah milik
 * akun yang baru saja dinonaktifkan akan lolos di sini dan berhenti di sana.
 *
 * Tanpa `DATABASE_URL` tidak ada yang ditegakkan sama sekali: tidak ada tabel
 * akun untuk diperiksa, dan aplikasi ini memang berjanji tetap bisa dibuka
 * dengan data contoh. Lihat `authAktif()` di `lib/env.ts`.
 */

import { NextResponse, type NextRequest } from 'next/server';
import { COOKIE_SESI, adaKunci, bacaToken } from '@/lib/session';
import { appApiKey, authAktif } from '@/lib/env';
import { rutePerluManajer } from '@/lib/nav';

/**
 * Rute yang boleh dibuka tanpa sesi.
 *
 * `/api/health` termasuk karena ia dipakai pemantauan dari luar, yang tidak
 * punya cookie dan memang tidak perlu melihat data apa pun — jawabannya cuma
 * hidup atau mati.
 */
const TERBUKA = ['/login', '/api/health'];

function terbuka(pathname: string): boolean {
  return TERBUKA.some((r) => pathname === r || pathname.startsWith(`${r}/`));
}

/**
 * Pemanggil dari luar aplikasi yang membawa `CRM_API_KEY` yang benar.
 *
 * Diperiksa di sini, bukan diserahkan seluruhnya ke masing-masing route,
 * karena middleware ini menolak `/api/*` tanpa sesi — dan tanpa jalan keluar
 * ini, mengaktifkan login akan mematikan setiap skrip, cron, dan integrasi yang
 * selama ini memakai kunci API. Kuncinya tetap setara akses manajer; siapa pun
 * yang memegangnya harus memperlakukannya begitu.
 *
 * Perbandingannya tidak konstan-waktu, dan itu memang batasnya: middleware Edge
 * tidak punya `timingSafeEqual`, sedangkan selisih waktu di jaringan publik
 * tenggelam oleh derau. Pemeriksaan yang menentukan tetap ada di route lewat
 * `checkApiKey`.
 */
function kunciApiCocok(req: NextRequest): boolean {
  const { value } = appApiKey();
  if (!value) return false;
  const dibawa =
    req.headers.get('x-api-key') ?? req.headers.get('authorization')?.replace(/^Bearer\s+/i, '') ?? '';
  return dibawa === value;
}

export async function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;

  // Mode prototipe: tanpa database (atau tanpa kunci penanda tangan) tidak ada
  // akun yang bisa diperiksa, jadi tidak ada yang bisa ditolak dengan jujur.
  if (!authAktif() || !adaKunci()) return NextResponse.next();

  // Integrasi dari luar: kunci API yang cocok menggantikan sesi sepenuhnya,
  // termasuk untuk rute yang dibatasi manajer.
  if (pathname.startsWith('/api/') && kunciApiCocok(req)) return NextResponse.next();

  const sesi = await bacaToken(req.cookies.get(COOKIE_SESI)?.value);

  if (!sesi) {
    if (terbuka(pathname)) return NextResponse.next();

    // Permintaan dari `fetch()` di layar yang sesinya sudah lewat: dialihkan ke
    // HTML halaman login, respons itu akan gagal di-`JSON.parse` dan muncul
    // sebagai galat yang membingungkan. Endpoint menjawab dengan 401 apa adanya
    // supaya layar bisa menyikapinya.
    if (pathname.startsWith('/api/')) {
      return NextResponse.json(
        { ok: false, code: 'belum-masuk', error: 'Sesi berakhir — masuk lagi untuk melanjutkan.' },
        { status: 401, headers: { 'cache-control': 'no-store' } },
      );
    }

    const ke = req.nextUrl.clone();
    ke.pathname = '/login';
    ke.search = '';
    // Tujuan semula dibawa serta supaya setelah masuk pengguna mendarat di
    // tempat yang tadi ia tuju, bukan di dashboard.
    if (pathname !== '/') ke.searchParams.set('next', `${pathname}${search}`);
    return NextResponse.redirect(ke);
  }

  // Sudah masuk tapi membuka `/login` — tidak ada yang perlu dikerjakan di sana.
  if (pathname === '/login') {
    const ke = req.nextUrl.clone();
    ke.pathname = '/dashboard';
    ke.search = '';
    return NextResponse.redirect(ke);
  }

  if (sesi.akses !== 'manager' && rutePerluManajer(pathname)) {
    if (pathname.startsWith('/api/')) {
      return NextResponse.json(
        { ok: false, code: 'akses-ditolak', error: 'Halaman ini hanya untuk manajer.' },
        { status: 403, headers: { 'cache-control': 'no-store' } },
      );
    }
    const ke = req.nextUrl.clone();
    ke.pathname = '/dashboard';
    ke.search = '?akses=ditolak';
    return NextResponse.redirect(ke);
  }

  return NextResponse.next();
}

export const config = {
  /**
   * Semua rute kecuali berkas statis dan berkas khusus Next.
   *
   * `_next/image` sengaja ikut dikecualikan: ia hanya mengubah ukuran gambar
   * yang URL-nya sudah publik, dan memasangnya di balik login membuat gambar
   * gagal dimuat di halaman login itu sendiri.
   */
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|gif|svg|webp|ico|txt|xml)$).*)'],
};
