/**
 * Penjaga endpoint berdasarkan peran.
 *
 * Menggantikan pertanyaan lama "permintaan ini datang dari mana" dengan yang
 * sebenarnya penting: **siapa yang mengirimnya, dan boleh apa dia**.
 * `lib/api-guard.ts` tetap dipakai sebagai lapis pertama — asal-permintaan dan
 * kunci API untuk pemanggil non-peramban — tetapi ia tidak pernah tahu siapa
 * penggunanya, dan karena itu tidak bisa membedakan sales dari CEO.
 *
 * Aturan yang dipegang seluruh berkas ini: **keputusan diambil di server**.
 * Menyembunyikan tombol di peramban bukan pembatasan akses; ia hanya membuat
 * layar lebih rapi bagi orang yang memang tidak berhak menekannya.
 *
 * Server-only.
 */

import { NextResponse } from 'next/server';
import { bisa, bisaKelolaAkun, type Akun, type Kemampuan, type Peran } from './auth';
import { hasDatabase } from './env';
import { catatAudit } from './db';
import { ipPemanggil, sesiSekarang } from './sesi';

/**
 * Tanpa database tidak ada tempat menyimpan akun, jadi tidak ada yang bisa
 * masuk. Aplikasi tetap boleh dipakai dalam keadaan itu — seluruh layar jatuh
 * ke data contoh seperti sejak Fase 1 — dan penjagaan peran ikut istirahat
 * karena tidak ada data sungguhan yang bisa dirugikan.
 *
 * Begitu `DATABASE_URL` terisi, keadaan itu berakhir: sejak saat itu setiap
 * endpoint yang mengubah data menuntut sesi yang sah.
 */
export const modePeragaan = (): boolean => !hasDatabase();

export interface HasilPenjaga {
  ok: boolean;
  akun?: Akun;
  balas?: NextResponse;
}

const tolak = (status: number, error: string, code: string) =>
  NextResponse.json({ ok: false, code, error }, { status });

/**
 * Menuntut sesi yang sah. Dalam mode peragaan mengembalikan `ok` tanpa akun —
 * pemanggil harus siap dengan `akun` yang kosong, dan itu disengaja supaya
 * setiap tempat memutuskan sendiri apa artinya "tidak ada pengguna".
 */
export async function wajibMasuk(): Promise<HasilPenjaga> {
  if (modePeragaan()) return { ok: true };
  const sesi = await sesiSekarang();
  if (!sesi) {
    return {
      ok: false,
      balas: tolak(401, 'Sesi Anda sudah berakhir. Masuk kembali untuk melanjutkan.', 'belum-masuk'),
    };
  }
  return { ok: true, akun: sesi.akun };
}

/**
 * Menuntut sesi yang sah **dan** satu kemampuan tertentu.
 *
 * Penolakannya menyebutkan peran yang sedang dipakai. "Halaman ini untuk
 * manager ke atas, Anda masuk sebagai supervisor" jauh lebih menolong daripada
 * 403 telanjang — orang yang tidak tahu ia sedang masuk sebagai siapa akan
 * mengira aplikasinya rusak, lalu menelepon orang yang salah.
 */
export async function wajibBisa(kemampuan: Kemampuan, apa: string): Promise<HasilPenjaga> {
  const masuk = await wajibMasuk();
  if (!masuk.ok || !masuk.akun) return masuk;
  if (!bisa(masuk.akun.peran, kemampuan)) {
    return {
      ok: false,
      akun: masuk.akun,
      balas: tolak(
        403,
        `${apa} tidak termasuk kewenangan peran Anda (${masuk.akun.peran}).`,
        'tidak-berwenang',
      ),
    };
  }
  return masuk;
}

/** Penjaga khusus pengelolaan akun: yang menentukan adalah peran sasarannya. */
export async function wajibBisaKelolaAkun(sasaran: Peran): Promise<HasilPenjaga> {
  const masuk = await wajibMasuk();
  if (!masuk.ok || !masuk.akun) return masuk;
  if (!bisaKelolaAkun(masuk.akun.peran, sasaran)) {
    return {
      ok: false,
      akun: masuk.akun,
      balas: tolak(
        403,
        `Akun berperan ${sasaran} tidak bisa dikelola dari peran Anda (${masuk.akun.peran}).`,
        'tidak-berwenang',
      ),
    };
  }
  return masuk;
}

/**
 * Menulis jejak audit. Sengaja *best effort*: pekerjaan utamanya sudah
 * tersimpan, dan menggagalkan permintaan yang berhasil hanya karena barisnya
 * gagal ditulis akan membuat layar melaporkan kegagalan atas pekerjaan yang
 * sebenarnya selesai. Kegagalannya sendiri tidak disembunyikan — ia muncul di
 * log server.
 */
export async function jejak(
  akun: Akun | undefined,
  aksi: string,
  sasaran = '',
  rincian: Record<string, unknown> = {},
): Promise<void> {
  try {
    await catatAudit({
      userId: akun?.id ?? null,
      oleh: akun?.nama ?? 'Tanpa sesi',
      peran: akun?.peran ?? '—',
      aksi,
      sasaran,
      rincian,
      ip: await ipPemanggil(),
    });
  } catch (e) {
    console.error('[audit] gagal mencatat', aksi, e);
  }
}
