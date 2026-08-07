/**
 * Data operasional — GET/POST/PATCH /api/ops?tabel=…
 *
 * Satu endpoint untuk lima tabel kecil (tasks, users, settings, campaigns,
 * automations). Semuanya berbentuk sama — daftar baris sederhana tanpa relasi
 * rumit — dan lima berkas route yang isinya identik hanya menggandakan tempat
 * yang harus diperbaiki saat validasinya berubah.
 */

import { NextResponse } from 'next/server';
import { guard } from '@/lib/api-guard';
import { hasDatabase } from '@/lib/env';
import { sqlClient, withSchema } from '@/lib/db';
import type { Kemampuan } from '@/lib/auth';
import { jejak, wajibBisa, wajibMasuk } from '@/lib/penjaga';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

/**
 * Kolom yang boleh ditulis per tabel — daftar putih, bukan apa pun dari body —
 * beserta kemampuan yang dituntut untuk menulisnya.
 *
 * `users` **tidak lagi di sini**. Endpoint ini dulu menerima perubahan kolom
 * `peran` dari siapa pun yang bisa memanggilnya; selama belum ada autentikasi
 * itu tidak berarti apa-apa, tetapi begitu peran menentukan kewenangan, sebuah
 * endpoint yang membiarkan siapa saja menuliskan `peran = 'ceo'` adalah seluruh
 * hierarkinya sekaligus. Pengelolaan akun pindah ke `/api/akun`, yang tahu
 * siapa pemanggilnya.
 */
const TABEL: Record<string, { kolom: string[]; urut: string; tulis: Kemampuan; apa: string }> = {
  tasks: {
    kolom: ['jenis', 'judul', 'catatan', 'jatuh_tempo', 'waktu', 'lokasi', 'pemilik', 'prioritas', 'selesai'],
    urut: 'selesai ASC, jatuh_tempo ASC NULLS LAST, id DESC',
    tulis: 'input_konsumen',
    apa: 'Mengubah tugas',
  },
  settings: {
    kolom: ['kunci', 'nilai'],
    urut: 'kunci ASC',
    // Pengaturan memuat ambang SLA — yang menentukan kapan lead berpindah dan
    // kapan akun dibekukan. Itu kewenangan manager ke atas.
    tulis: 'ubah_sla',
    apa: 'Mengubah pengaturan aplikasi',
  },
  campaigns: {
    kolom: ['nama', 'kanal', 'mulai', 'selesai', 'anggaran', 'status', 'catatan'],
    urut: 'id DESC',
    tulis: 'lihat_semua_cluster',
    apa: 'Mengubah campaign',
  },
  automations: {
    kolom: ['nama', 'pemicu', 'tindakan', 'aktif', 'catatan'],
    urut: 'id DESC',
    tulis: 'ubah_sla',
    apa: 'Mengubah aturan otomatis',
  },
};

const namaTabel = (req: Request) => new URL(req.url).searchParams.get('tabel') ?? '';

/** Tanggal kosong harus jadi NULL — string kosong ditolak kolom DATE. */
function bersih(kolom: string, v: unknown): unknown {
  if (v === '' && (kolom.includes('tempo') || kolom === 'mulai' || kolom === 'selesai')) return null;
  return v;
}

export async function GET(req: Request) {
  const t = namaTabel(req);
  const def = TABEL[t];
  const headers = { 'cache-control': 'no-store' };
  if (!def) return NextResponse.json({ ok: false, error: 'Tabel tidak dikenal.' }, { status: 400 });
  // Membacanya pun menuntut sesi: daftar tugas dan pengaturan aplikasi bukan
  // data publik, dan dulu keduanya bisa diambil siapa saja yang tahu URL-nya.
  const masuk = await wajibMasuk();
  if (!masuk.ok) return masuk.balas!;
  if (!hasDatabase()) {
    return NextResponse.json(
      { ok: true, source: 'placeholder', reason: 'DATABASE_URL belum diisi', rows: [] },
      { headers },
    );
  }
  try {
    const rows = await withSchema(
      async () =>
        (await sqlClient().query(`SELECT * FROM ${t} ORDER BY ${def.urut} LIMIT 500`)) as unknown[],
    );
    return NextResponse.json({ ok: true, source: 'neon', rows }, { headers });
  } catch (e) {
    return NextResponse.json(
      { ok: true, source: 'placeholder', reason: e instanceof Error ? e.message : String(e), rows: [] },
      { headers },
    );
  }
}

export async function POST(req: Request) {
  const allowed = guard(req);
  if (!allowed.ok) return NextResponse.json({ ok: false, error: allowed.message }, { status: allowed.status });

  const t = namaTabel(req);
  const def = TABEL[t];
  if (!def) return NextResponse.json({ ok: false, error: 'Tabel tidak dikenal.' }, { status: 400 });
  const boleh = await wajibBisa(def.tulis, def.apa);
  if (!boleh.ok) return boleh.balas!;
  if (!hasDatabase()) return NextResponse.json({ ok: false, error: 'DATABASE_URL belum diisi.' }, { status: 503 });

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ ok: false, error: 'Body bukan JSON yang sah.' }, { status: 400 });
  }

  const kolom = def.kolom.filter((k) => k in body);
  if (kolom.length === 0) {
    return NextResponse.json({ ok: false, error: 'Tidak ada kolom yang dikenali.' }, { status: 400 });
  }

  try {
    // `settings` memakai kunci sebagai identitas: menyimpan pengaturan yang
    // sama dua kali harus menimpa, bukan menggandakan.
    const konflik = t === 'settings' ? ' ON CONFLICT (kunci) DO UPDATE SET nilai = EXCLUDED.nilai, updated_at = NOW()' : '';
    const rows = await withSchema(
      async () =>
        (await sqlClient().query(
          `INSERT INTO ${t} (${kolom.join(', ')})
           VALUES (${kolom.map((_, i) => `$${i + 1}`).join(', ')})${konflik}
           RETURNING *`,
          kolom.map((k) => bersih(k, body[k])),
        )) as unknown[],
    );
    if (t === 'settings' || t === 'automations') {
      await jejak(boleh.akun, `${t}-disimpan`, String(body.kunci ?? body.nama ?? ''), body);
    }
    return NextResponse.json({ ok: true, row: rows[0] }, { status: 201 });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    // Pelanggaran keunikan (mis. email pengguna) adalah salah pengguna, bukan
    // salah server — 409 supaya layar bisa menjelaskannya dengan benar.
    const status = /duplicate key|unique/i.test(msg) ? 409 : 500;
    return NextResponse.json({ ok: false, error: msg }, { status });
  }
}

export async function PATCH(req: Request) {
  const allowed = guard(req);
  if (!allowed.ok) return NextResponse.json({ ok: false, error: allowed.message }, { status: allowed.status });

  const t = namaTabel(req);
  const def = TABEL[t];
  if (!def) return NextResponse.json({ ok: false, error: 'Tabel tidak dikenal.' }, { status: 400 });
  const boleh = await wajibBisa(def.tulis, def.apa);
  if (!boleh.ok) return boleh.balas!;
  if (!hasDatabase()) return NextResponse.json({ ok: false, error: 'DATABASE_URL belum diisi.' }, { status: 503 });

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ ok: false, error: 'Body bukan JSON yang sah.' }, { status: 400 });
  }

  const id = Number(body.id);
  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ ok: false, error: 'id tidak sah.' }, { status: 400 });
  }
  const kolom = def.kolom.filter((k) => k in body);
  if (kolom.length === 0) {
    return NextResponse.json({ ok: false, error: 'Tidak ada kolom yang dikenali.' }, { status: 400 });
  }

  try {
    const rows = await withSchema(
      async () =>
        (await sqlClient().query(
          `UPDATE ${t} SET ${kolom.map((k, i) => `${k} = $${i + 1}`).join(', ')}
            WHERE id = $${kolom.length + 1} RETURNING *`,
          [...kolom.map((k) => bersih(k, body[k])), id],
        )) as unknown[],
    );
    if (!rows[0]) return NextResponse.json({ ok: false, error: 'Baris tidak ditemukan.' }, { status: 404 });
    if (t === 'settings' || t === 'automations') {
      await jejak(boleh.akun, `${t}-diubah`, String(id), body);
    }
    return NextResponse.json({ ok: true, row: rows[0] });
  } catch (e) {
    return NextResponse.json({ ok: false, error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}
