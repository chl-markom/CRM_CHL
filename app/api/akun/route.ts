/**
 * Pengelolaan akun — GET/POST/PATCH /api/akun
 *
 * Menggantikan `?tabel=users` pada `/api/ops`, yang dulu menerima perubahan
 * kolom `peran` dari siapa pun yang bisa memanggilnya. Selama belum ada
 * autentikasi hal itu tidak berarti apa-apa; begitu peran menentukan
 * kewenangan, endpoint yang membiarkan siapa saja menuliskan `peran = 'ceo'`
 * adalah seluruh hierarkinya sekaligus.
 *
 * Aturan yang ditegakkan di sini:
 *
 * - Akun hanya bisa dikelola oleh tingkat **di atas** peran sasarannya
 *   (`bisaKelolaAkun`). Manager mengelola sales dan supervisor tetapi tidak
 *   sesama manager; admin mengelola semuanya kecuali sesama admin.
 * - Menaikkan peran seseorang menuntut wewenang atas peran **lama dan barunya**.
 *   Tanpa syarat ganda itu, manager bisa menaikkan seorang sales menjadi CEO
 *   dan memakai akun itu.
 * - Tidak seorang pun bisa menonaktifkan atau menurunkan perannya sendiri —
 *   satu klik keliru di sana mengunci orang dari aplikasinya sendiri.
 */

import { NextResponse } from 'next/server';
import { guard } from '@/lib/api-guard';
import {
  buatAkun,
  gantiSandi,
  hapusSesiAkun,
  akunById,
  listAkun,
  ubahAkun,
  withSchema,
  type AkunPatch,
} from '@/lib/db';
import { peranSah, peranYangBisaDibuat, type Peran } from '@/lib/auth';
import { jejak, modePeragaan, wajibBisaKelolaAkun, wajibMasuk } from '@/lib/penjaga';
import { sandiAwal, sandiHash } from '@/lib/sandi';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

const teks = (v: unknown, batas = 200) => (typeof v === 'string' ? v.trim().slice(0, batas) : '');

export async function GET() {
  const masuk = await wajibMasuk();
  if (!masuk.ok) return masuk.balas!;
  if (modePeragaan()) {
    return NextResponse.json({ ok: true, modePeragaan: true, akun: [], bisaBuat: [] });
  }

  try {
    const daftar = await withSchema(() => listAkun());
    return NextResponse.json(
      {
        ok: true,
        akun: daftar,
        // Daftar peran yang boleh dibuat ikut dikirim supaya layar tidak perlu
        // menyusun ulang aturannya sendiri — dan tidak bisa keliru menyusunnya.
        bisaBuat: masuk.akun ? peranYangBisaDibuat(masuk.akun.peran) : [],
        saya: masuk.akun?.id ?? null,
      },
      { headers: { 'cache-control': 'no-store' } },
    );
  } catch (e) {
    return NextResponse.json(
      { ok: false, error: e instanceof Error ? e.message : String(e) },
      { status: 500 },
    );
  }
}

export async function POST(req: Request) {
  const izin = guard(req);
  if (!izin.ok) return NextResponse.json({ ok: false, error: izin.message }, { status: izin.status });

  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const nama = teks(b.nama, 120);
  const email = teks(b.email).toLowerCase();
  const peran = teks(b.peran, 20);

  if (!peranSah(peran)) {
    return NextResponse.json({ ok: false, error: 'Peran tidak dikenali.' }, { status: 400 });
  }
  const boleh = await wajibBisaKelolaAkun(peran);
  if (!boleh.ok) return boleh.balas!;

  if (!nama || !email) {
    return NextResponse.json({ ok: false, error: 'Nama dan email wajib diisi.' }, { status: 400 });
  }
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    return NextResponse.json({ ok: false, error: 'Alamat email tidak sah.' }, { status: 400 });
  }

  try {
    // Kata sandi awal dibangkitkan server dan dikembalikan **sekali** di
    // balasan ini. Tidak disimpan di mana pun dalam bentuk terbaca, dan wajib
    // diganti saat pertama masuk — kata sandi yang ditentukan pembuatnya
    // cenderung dipakai ulang untuk semua orang yang ia buat.
    const awal = sandiAwal();
    const akun = await withSchema(() =>
      buatAkun({
        nama,
        email,
        peran,
        tim: teks(b.tim, 60),
        cluster: teks(b.cluster, 60),
        sandiHash: '',
        harusGantiSandi: true,
      }),
    );
    if (!akun) {
      return NextResponse.json(
        { ok: false, code: 'email-ganda', error: `Email ${email} sudah dipakai akun lain.` },
        { status: 409 },
      );
    }
    await gantiSandi(akun.id, await sandiHash(awal), true);
    await jejak(boleh.akun, 'akun-dibuat', email, { peran });

    return NextResponse.json({ ok: true, akun, sandiAwal: awal }, { status: 201 });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    const status = /duplicate key|unique/i.test(msg) ? 409 : 500;
    return NextResponse.json({ ok: false, error: msg }, { status });
  }
}

export async function PATCH(req: Request) {
  const izin = guard(req);
  if (!izin.ok) return NextResponse.json({ ok: false, error: izin.message }, { status: izin.status });

  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const id = Number(b.id);
  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ ok: false, error: 'id tidak sah.' }, { status: 400 });
  }

  const masuk = await wajibMasuk();
  if (!masuk.ok) return masuk.balas!;

  try {
    const sasaran = await withSchema(() => akunById(id));
    if (!sasaran) {
      return NextResponse.json({ ok: false, error: 'Akun tidak ditemukan.' }, { status: 404 });
    }

    // Wewenang atas peran **yang sekarang**.
    const atasLama = await wajibBisaKelolaAkun(sasaran.peran);
    if (!atasLama.ok) return atasLama.balas!;

    const patch: AkunPatch = {};
    if (typeof b.nama === 'string' && b.nama.trim()) patch.nama = teks(b.nama, 120);
    if (typeof b.tim === 'string') patch.tim = teks(b.tim, 60);
    if (typeof b.cluster === 'string') patch.cluster = teks(b.cluster, 60);
    if (typeof b.aktif === 'boolean') patch.aktif = b.aktif;

    if (typeof b.peran === 'string') {
      if (!peranSah(b.peran)) {
        return NextResponse.json({ ok: false, error: 'Peran tidak dikenali.' }, { status: 400 });
      }
      // …dan wewenang atas peran **yang dituju**. Tanpa syarat kedua ini,
      // seorang manager bisa menaikkan sales menjadi CEO lalu memakai akunnya.
      const atasBaru = await wajibBisaKelolaAkun(b.peran as Peran);
      if (!atasBaru.ok) return atasBaru.balas!;
      patch.peran = b.peran;
    }

    const sendiri = masuk.akun?.id === id;
    if (sendiri && (patch.aktif === false || (patch.peran && patch.peran !== sasaran.peran))) {
      return NextResponse.json(
        {
          ok: false,
          code: 'diri-sendiri',
          error: 'Peran dan status akun Anda sendiri tidak bisa diubah dari sini.',
        },
        { status: 400 },
      );
    }

    if (Object.keys(patch).length === 0 && b.resetSandi !== true) {
      return NextResponse.json({ ok: false, error: 'Tidak ada yang diubah.' }, { status: 400 });
    }

    const akun = Object.keys(patch).length > 0 ? await ubahAkun(id, patch) : sasaran;

    // Menonaktifkan akun harus memutus sesinya seketika. Menunggu sesinya
    // kedaluwarsa sendiri berarti orang yang aksesnya dicabut hari ini masih
    // bisa bekerja dua minggu ke depan.
    if (patch.aktif === false) await hapusSesiAkun(id);

    let awal: string | undefined;
    if (b.resetSandi === true) {
      awal = sandiAwal();
      await gantiSandi(id, await sandiHash(awal), true);
      await jejak(masuk.akun, 'sandi-direset', sasaran.email);
    }

    if (Object.keys(patch).length > 0) {
      await jejak(masuk.akun, 'akun-diubah', sasaran.email, patch as Record<string, unknown>);
    }

    return NextResponse.json({ ok: true, akun, sandiAwal: awal });
  } catch (e) {
    return NextResponse.json(
      { ok: false, error: e instanceof Error ? e.message : String(e) },
      { status: 500 },
    );
  }
}
