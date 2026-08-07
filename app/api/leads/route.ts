/**
 * Lead — GET /api/leads, POST /api/leads
 *
 * GET selalu berhasil: bila Neon belum tersambung respons memakai data
 * placeholder `lib/data.ts` dan menandainya lewat `source: 'placeholder'`.
 * Layar `/leads` memakai penanda itu untuk memberitahu pengguna dari mana angka
 * yang mereka lihat berasal — dan `code` di sebelahnya untuk membedakan
 * "database belum diisi" dari "database ada tapi kueri gagal", dua keadaan yang
 * jalan keluarnya sama sekali berbeda.
 *
 * Tabel yang belum dibuat bukan lagi salah satu keadaan itu: `withSchema`
 * memigrasikan lalu mengulang kuerinya sekali.
 */

import { NextResponse } from 'next/server';
import { guard } from '@/lib/api-guard';
import { jejak, wajibBisa } from '@/lib/penjaga';
import { hasDatabase } from '@/lib/env';
import { insertLead, listLeads, withSchema } from '@/lib/db';
import { LEADS, LEAD_STAGES } from '@/lib/data';
import { hpTerlaluPendek, labelMasuk, normalisasiHp } from '@/lib/lead';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

const headers = { 'cache-control': 'no-store' };

export async function GET() {
  if (!hasDatabase()) {
    return NextResponse.json(
      {
        ok: true,
        source: 'placeholder',
        code: 'no-database',
        reason: 'DATABASE_URL belum diisi',
        leads: LEADS,
      },
      { headers },
    );
  }

  try {
    const leads = await withSchema(() => listLeads());
    return NextResponse.json({ ok: true, source: 'neon', leads }, { headers });
  } catch (e) {
    // Neon sedang tidak bisa dihubungi, atau kredensialnya ditolak. Layar tetap
    // harus tampil — jatuh kembali ke placeholder dan sebutkan alasannya.
    return NextResponse.json(
      {
        ok: true,
        source: 'placeholder',
        code: 'query-failed',
        reason: e instanceof Error ? e.message : String(e),
        leads: LEADS,
      },
      { headers },
    );
  }
}

/* — penambahan — */

const teks = (v: unknown, batas: number): string =>
  typeof v === 'string' ? v.trim().slice(0, batas) : '';

/** Skor di luar 0–100 dijepit, bukan ditolak: angkanya tetap punya arti. */
const skorAman = (v: unknown): number => {
  const n = typeof v === 'number' ? v : Number(String(v ?? '').replace(/[^\d.-]/g, ''));
  return Number.isFinite(n) ? Math.max(0, Math.min(100, Math.round(n))) : 0;
};

/** Menerima `YYYY-MM-DD` yang benar-benar ada di kalender; sisanya null. */
const tanggal = (v: unknown): string | null => {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return null;
  const d = new Date(`${v}T00:00:00Z`);
  return Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== v ? null : v;
};

export async function POST(req: Request) {
  const allowed = guard(req);
  if (!allowed.ok) {
    return NextResponse.json({ ok: false, error: allowed.message }, { status: allowed.status });
  }
  const boleh = await wajibBisa('input_konsumen', 'Menambah lead');
  if (!boleh.ok) return boleh.balas!;
  if (!hasDatabase()) {
    return NextResponse.json(
      {
        ok: false,
        code: 'no-database',
        error: 'DATABASE_URL belum diisi — sambungkan Neon di Vercel → Storage, lalu deploy ulang.',
      },
      { status: 503 },
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: 'Body bukan JSON yang sah.' }, { status: 400 });
  }

  const input = body as Record<string, unknown>;
  const nama = teks(input.nama, 120);
  const hp = normalisasiHp(teks(input.hp, 40));
  if (!nama || !hp) {
    return NextResponse.json(
      { ok: false, code: 'wajib-kosong', error: 'Nama dan nomor HP wajib diisi.' },
      { status: 400 },
    );
  }
  if (hpTerlaluPendek(hp)) {
    return NextResponse.json(
      { ok: false, code: 'hp-pendek', error: 'Nomor HP terlalu pendek — periksa lagi angkanya.' },
      { status: 400 },
    );
  }

  const status = teks(input.status, 40);

  try {
    const lead = await withSchema(() =>
      insertLead({
        nama,
        hp,
        sumber: teks(input.sumber, 60),
        cluster: teks(input.cluster, 60),
        budget: teks(input.budget, 60),
        skor: skorAman(input.skor),
        status: (LEAD_STAGES as readonly string[]).includes(status) ? status : 'Baru',
        sales: teks(input.sales, 60) || '—',
        // Tanggal masuk ditetapkan server, bukan diterima dari peramban: jam
        // peramban bisa salah, dan kolom ini yang dibaca sales saat memilah
        // lead mana yang paling lama tak tersentuh.
        masuk: labelMasuk(),
        last: teks(input.last, 200) || 'Belum dihubungi',
        followup: tanggal(input.followup),
        catatan: teks(input.catatan, 2000),
      }),
    );

    // `insertLead` mengembalikan null saat nomor HP sudah terpakai — deteksi
    // duplikat yang diminta PRD §5.1.
    if (!lead) {
      return NextResponse.json(
        {
          ok: false,
          code: 'hp-ganda',
          error: `Nomor ${hp} sudah terdaftar pada lead lain — cari namanya di daftar untuk melanjutkan.`,
        },
        { status: 409 },
      );
    }
    await jejak(boleh.akun, 'lead-ditambah', lead.nama, { hp, sumber: lead.sumber });
    return NextResponse.json({ ok: true, lead }, { status: 201 });
  } catch (e) {
    return NextResponse.json(
      {
        ok: false,
        code: 'gagal-simpan',
        error: e instanceof Error ? e.message : String(e),
      },
      { status: 500 },
    );
  }
}
