/**
 * Autentikasi — GET/POST /api/auth
 *
 * | Panggilan | Untuk |
 * | --- | --- |
 * | `GET /api/auth` | Siapa yang sedang masuk, dan apakah aplikasi sudah punya akun sama sekali. |
 * | `POST` `{aksi:'masuk'}` | Masuk dengan email dan kata sandi. |
 * | `POST` `{aksi:'keluar'}` | Mengakhiri sesi. |
 * | `POST` `{aksi:'ganti-sandi'}` | Mengganti kata sandi sendiri. |
 * | `POST` `{aksi:'akun-pertama'}` | Membuat akun CEO pertama — hanya bila belum ada akun berkata sandi. |
 *
 * **Kenapa satu berkas.** Kelimanya berbagi satu hal yang tidak boleh berbeda
 * di antara mereka: cara sesi dibuat dan dibaca. Memecahnya menjadi lima route
 * hanya menggandakan tempat yang harus diperiksa saat aturan sesinya berubah.
 */

import { NextResponse } from 'next/server';
import { guard } from '@/lib/api-guard';
import { hasDatabase } from '@/lib/env';
import {
  akunUntukMasuk,
  buatAkun,
  buatSesi,
  gantiSandi,
  jumlahAkunSiap,
  tandaiMasuk,
  withSchema,
} from '@/lib/db';
import { periksaSandi, sandiCocok, sandiHash } from '@/lib/sandi';
import { akhiriSesi, ipPemanggil, pasanganToken, peramban, sesiSekarang, tulisCookieSesi, HARI_SESI } from '@/lib/sesi';
import { jejak, modePeragaan } from '@/lib/penjaga';
import { kemampuanPeran } from '@/lib/auth';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

const headers = { 'cache-control': 'no-store' };

export async function GET() {
  if (!hasDatabase()) {
    return NextResponse.json(
      {
        ok: true,
        modePeragaan: true,
        akun: null,
        adaAkun: false,
        alasan: 'DATABASE_URL belum diisi — akun disimpan di database.',
      },
      { headers },
    );
  }

  try {
    const [sesi, siap] = await Promise.all([
      sesiSekarang(),
      withSchema(() => jumlahAkunSiap()),
    ]);
    return NextResponse.json(
      {
        ok: true,
        modePeragaan: false,
        adaAkun: siap > 0,
        akun: sesi ? { ...sesi.akun, kemampuan: kemampuanPeran(sesi.akun.peran) } : null,
      },
      { headers },
    );
  } catch (e) {
    // Database tidak menjawab. Dijawab "belum masuk", bukan "sudah masuk":
    // menganggap seseorang berwenang justru saat penjaganya tidak bisa
    // dihubungi adalah kesalahan yang tidak boleh dibuat sekali pun.
    //
    // `adaAkun` dijawab `null` — "tidak bisa dipastikan" — bukan `false`.
    // Menjawab `false` akan membuat layar masuk menawarkan pembuatan akun
    // pertama pada deployment yang sebenarnya sudah punya akun, hanya
    // databasenya sedang tidak menjawab.
    return NextResponse.json(
      {
        ok: true,
        modePeragaan: false,
        adaAkun: null,
        akun: null,
        galat: e instanceof Error ? e.message : String(e),
      },
      { headers },
    );
  }
}

export async function POST(req: Request) {
  const izin = guard(req);
  if (!izin.ok) {
    return NextResponse.json({ ok: false, error: izin.message }, { status: izin.status });
  }
  if (modePeragaan()) {
    return NextResponse.json(
      {
        ok: false,
        code: 'mode-peragaan',
        error: 'Belum ada database — akun tidak bisa disimpan. Sambungkan Neon di /setup.',
      },
      { status: 503 },
    );
  }

  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const aksi = typeof b.aksi === 'string' ? b.aksi : '';
  const teks = (v: unknown, batas = 200) => (typeof v === 'string' ? v.trim().slice(0, batas) : '');

  switch (aksi) {
    case 'masuk':
      return masuk(teks(b.email), typeof b.sandi === 'string' ? b.sandi : '');
    case 'keluar':
      return keluar();
    case 'ganti-sandi':
      return gantiSandiSendiri(
        typeof b.sandiLama === 'string' ? b.sandiLama : '',
        typeof b.sandiBaru === 'string' ? b.sandiBaru : '',
      );
    case 'akun-pertama':
      return akunPertama(teks(b.nama, 120), teks(b.email), typeof b.sandi === 'string' ? b.sandi : '');
    default:
      return NextResponse.json({ ok: false, error: 'Aksi tidak dikenali.' }, { status: 400 });
  }
}

/* — masuk — */

async function masuk(email: string, sandi: string) {
  if (!email || !sandi) {
    return NextResponse.json(
      { ok: false, code: 'kosong', error: 'Email dan kata sandi wajib diisi.' },
      { status: 400 },
    );
  }

  try {
    const akun = await withSchema(() => akunUntukMasuk(email));
    // Satu pesan untuk email yang tidak ada dan kata sandi yang salah, dan
    // kata sandi tetap diperiksa walau akunnya tidak ditemukan: pesan yang
    // berbeda — atau balasan yang lebih cepat — memberi tahu penebak mana
    // alamat yang benar-benar terdaftar.
    const cocok = akun
      ? await sandiCocok(sandi, akun.sandiHash)
      : await sandiCocok(sandi, 'scrypt$32768$8$1$AAAAAAAAAAAAAAAAAAAAAA$AAAA');

    if (!akun || !cocok || !akun.sandiHash) {
      await jejak(undefined, 'masuk-gagal', email, { sebab: akun ? 'sandi-salah' : 'email-asing' });
      return NextResponse.json(
        { ok: false, code: 'salah', error: 'Email atau kata sandi tidak cocok.' },
        { status: 401 },
      );
    }
    if (!akun.aktif) {
      await jejak(undefined, 'masuk-ditolak', email, { sebab: 'akun-nonaktif' });
      return NextResponse.json(
        {
          ok: false,
          code: 'nonaktif',
          error: 'Akun ini sedang tidak aktif. Hubungi atasan langsung Anda.',
        },
        { status: 403 },
      );
    }

    const { token, hash } = pasanganToken();
    await buatSesi({
      userId: akun.id,
      tokenHash: hash,
      hariBerlaku: HARI_SESI,
      ip: await ipPemanggil(),
      peramban: await peramban(),
    });
    await tulisCookieSesi(token);
    await tandaiMasuk(akun.id);
    await jejak(akun, 'masuk', akun.email);

    const { sandiHash: _, ...tanpaSandi } = akun;
    return NextResponse.json({
      ok: true,
      akun: { ...tanpaSandi, kemampuan: kemampuanPeran(akun.peran) },
    });
  } catch (e) {
    return NextResponse.json(
      { ok: false, error: e instanceof Error ? e.message : String(e) },
      { status: 500 },
    );
  }
}

/* — keluar — */

async function keluar() {
  const sesi = await sesiSekarang();
  await akhiriSesi();
  if (sesi) await jejak(sesi.akun, 'keluar', sesi.akun.email);
  return NextResponse.json({ ok: true });
}

/* — ganti kata sandi sendiri — */

async function gantiSandiSendiri(sandiLama: string, sandiBaru: string) {
  const sesi = await sesiSekarang();
  if (!sesi) {
    return NextResponse.json(
      { ok: false, code: 'belum-masuk', error: 'Sesi Anda sudah berakhir.' },
      { status: 401 },
    );
  }

  const salah = periksaSandi(sandiBaru);
  if (salah) return NextResponse.json({ ok: false, error: salah }, { status: 400 });

  try {
    const akun = await withSchema(() => akunUntukMasuk(sesi.akun.email));
    if (!akun || !(await sandiCocok(sandiLama, akun.sandiHash))) {
      return NextResponse.json(
        { ok: false, code: 'salah', error: 'Kata sandi lama tidak cocok.' },
        { status: 401 },
      );
    }

    await gantiSandi(akun.id, await sandiHash(sandiBaru), false);
    await jejak(sesi.akun, 'ganti-sandi', akun.email);

    // Mengganti kata sandi menghapus seluruh sesi, termasuk yang sedang dipakai —
    // itulah gunanya. Sesi baru langsung dibuatkan supaya orang yang baru saja
    // mengganti sandinya tidak terlempar keluar dari layarnya sendiri.
    const { token, hash } = pasanganToken();
    await buatSesi({
      userId: akun.id,
      tokenHash: hash,
      hariBerlaku: HARI_SESI,
      ip: await ipPemanggil(),
      peramban: await peramban(),
    });
    await tulisCookieSesi(token);

    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json(
      { ok: false, error: e instanceof Error ? e.message : String(e) },
      { status: 500 },
    );
  }
}

/* — akun pertama — */

/**
 * Jalan keluar dari masalah ayam-dan-telur: akun hanya bisa dibuat oleh akun
 * lain, sementara akun pertama belum punya siapa pun di atasnya.
 *
 * Karena itu jalur ini **hanya terbuka selama belum ada satu pun akun berkata
 * sandi**, dan tertutup sendiri begitu yang pertama jadi. Peran yang dibuat
 * selalu CEO — bukan pilihan pemanggil — supaya jendela sempit ini tidak bisa
 * dipakai membuat akun apa pun selain yang memang dibutuhkan untuk memulai.
 */
async function akunPertama(nama: string, email: string, sandi: string) {
  if (!nama || !email) {
    return NextResponse.json(
      { ok: false, error: 'Nama dan email wajib diisi.' },
      { status: 400 },
    );
  }
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    return NextResponse.json({ ok: false, error: 'Alamat email tidak sah.' }, { status: 400 });
  }
  const salah = periksaSandi(sandi);
  if (salah) return NextResponse.json({ ok: false, error: salah }, { status: 400 });

  try {
    const siap = await withSchema(() => jumlahAkunSiap());
    if (siap > 0) {
      return NextResponse.json(
        {
          ok: false,
          code: 'sudah-ada',
          error: 'Aplikasi ini sudah punya akun. Masuk, lalu buat pengguna dari User Management.',
        },
        { status: 409 },
      );
    }

    const hash = await sandiHash(sandi);
    let akun = await buatAkun({ nama, email, peran: 'ceo', sandiHash: hash, harusGantiSandi: false });

    // Emailnya mungkin sudah ada sebagai baris tanpa kata sandi — hasil "Siapkan
    // database" yang membuat daftar pengguna contoh. Barisnya diisi, bukan
    // ditolak: menolak di sini berarti orang harus menghapus baris dari database
    // sebelum bisa memakai aplikasinya.
    if (!akun) {
      const ada = await akunUntukMasuk(email);
      if (!ada) {
        return NextResponse.json(
          { ok: false, error: 'Akun tidak bisa dibuat — email itu sudah dipakai.' },
          { status: 409 },
        );
      }
      await gantiSandi(ada.id, hash, false);
      const { ubahAkun } = await import('@/lib/db');
      akun = await ubahAkun(ada.id, { nama, peran: 'ceo', aktif: true });
    }
    if (!akun) {
      return NextResponse.json({ ok: false, error: 'Akun gagal dibuat.' }, { status: 500 });
    }

    const { token, hash: sidik } = pasanganToken();
    await buatSesi({
      userId: akun.id,
      tokenHash: sidik,
      hariBerlaku: HARI_SESI,
      ip: await ipPemanggil(),
      peramban: await peramban(),
    });
    await tulisCookieSesi(token);
    await jejak(akun, 'akun-pertama-dibuat', akun.email, { peran: 'ceo' });

    return NextResponse.json(
      { ok: true, akun: { ...akun, kemampuan: kemampuanPeran(akun.peran) } },
      { status: 201 },
    );
  } catch (e) {
    return NextResponse.json(
      { ok: false, error: e instanceof Error ? e.message : String(e) },
      { status: 500 },
    );
  }
}
