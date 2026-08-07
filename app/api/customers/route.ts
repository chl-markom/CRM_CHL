/**
 * Customer — GET /api/customers, POST /api/customers
 *
 * Sama seperti `/api/leads`: GET selalu berhasil dan jatuh kembali ke data
 * placeholder bila Neon belum tersambung, sehingga layar Database Customer
 * tidak pernah kosong hanya karena database sedang tidak bisa dihubungi.
 */

import { NextResponse } from 'next/server';
import { guard } from '@/lib/api-guard';
import { jejak, wajibBisa } from '@/lib/penjaga';
import { hasDatabase } from '@/lib/env';
import { insertCustomer, listCustomers, withSchema } from '@/lib/db';
import { CUSTOMERS } from '@/lib/data';
import { METODE_BAYAR, STATUS_KPR, TAHAP, type Customer } from '@/lib/customer';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

/** Placeholder diberi id semu supaya layar punya kunci baris yang stabil. */
const placeholder = (): Customer[] => CUSTOMERS.map((c, i) => ({ ...c, id: -(i + 1) }));

export async function GET() {
  const headers = { 'cache-control': 'no-store' };

  if (!hasDatabase()) {
    return NextResponse.json(
      {
        ok: true,
        source: 'placeholder',
        writable: false,
        reason: 'DATABASE_URL belum diisi',
        customers: placeholder(),
      },
      { headers },
    );
  }

  try {
    const customers = await withSchema(() => listCustomers());
    // Tabel belum di-seed — data contoh lebih berguna daripada layar kosong,
    // dan penandanya memberi tahu pengguna kenapa.
    //
    // `writable` dipisah dari `source` justru untuk keadaan ini: dulu tabel
    // kosong ikut ditandai "data contoh", layar mengunci dirinya sendiri, dan
    // customer pertama tidak pernah bisa ditambahkan — kunci yang syarat
    // lepasnya adalah hal yang dikuncinya.
    if (customers.length === 0) {
      return NextResponse.json(
        {
          ok: true,
          source: 'placeholder',
          writable: true,
          reason: 'tabel customer masih kosong — yang tampil contoh, penambahan tetap tersimpan',
          customers: placeholder(),
        },
        { headers },
      );
    }
    return NextResponse.json({ ok: true, source: 'neon', writable: true, customers }, { headers });
  } catch (e) {
    return NextResponse.json(
      {
        ok: true,
        source: 'placeholder',
        writable: false,
        reason: e instanceof Error ? e.message : String(e),
        customers: placeholder(),
      },
      { headers },
    );
  }
}

/* — penambahan — */

const str = (v: unknown, fallback = ''): string => (typeof v === 'string' ? v.trim() : fallback);
const int = (v: unknown): number => {
  const n = typeof v === 'number' ? v : Number(String(v ?? '').replace(/[^\d]/g, ''));
  return Number.isFinite(n) && n >= 0 ? Math.round(n) : 0;
};
/** Menerima `YYYY-MM-DD` saja — sisanya dianggap tidak diisi. */
const tanggal = (v: unknown): string | null =>
  typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null;
const pilih = <T extends string>(v: unknown, daftar: readonly T[], fallback: T): T =>
  daftar.includes(v as T) ? (v as T) : fallback;

export async function POST(req: Request) {
  const allowed = guard(req);
  if (!allowed.ok) {
    return NextResponse.json({ ok: false, error: allowed.message }, { status: allowed.status });
  }
  const boleh = await wajibBisa('input_konsumen', 'Menambah customer');
  if (!boleh.ok) return boleh.balas!;
  if (!hasDatabase()) {
    return NextResponse.json({ ok: false, error: 'DATABASE_URL belum diisi.' }, { status: 503 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: 'Body bukan JSON yang sah.' }, { status: 400 });
  }
  const b = body as Record<string, unknown>;

  const nama = str(b.nama);
  const hp = str(b.hp);
  if (!nama || !hp) {
    return NextResponse.json(
      { ok: false, error: 'Nama dan nomor HP wajib diisi.' },
      { status: 400 },
    );
  }

  try {
    const customer = await withSchema(() =>
      insertCustomer({
        nama,
        hp,
        nik: str(b.nik),
        npwp: str(b.npwp),
        alamat: str(b.alamat),
        email: str(b.email),
        kontakDarurat: str(b.kontakDarurat),
        pekerjaan: str(b.pekerjaan),
        perusahaan: str(b.perusahaan),
        penghasilanBulanan: int(b.penghasilanBulanan),
        cluster: str(b.cluster),
        unit: str(b.unit),
        tipeUnit: str(b.tipeUnit),
        harga: int(b.harga),
        metodeBayar: pilih(b.metodeBayar, METODE_BAYAR, 'KPR'),
        bankKpr: str(b.bankKpr),
        statusKpr: pilih(b.statusKpr, STATUS_KPR, 'Belum diajukan'),
        dp: int(b.dp),
        terbayar: int(b.terbayar),
        tahap: pilih(b.tahap, TAHAP, 'Booking'),
        tanggalBooking: tanggal(b.tanggalBooking),
        tanggalAkad: tanggal(b.tanggalAkad),
        sales: str(b.sales, '—') || '—',
        followupBerikutnya: tanggal(b.followupBerikutnya),
        catatan: str(b.catatan),
        dokumen: {},
      }),
    );

    // `insertCustomer` mengembalikan null saat NIK sudah terpakai.
    if (!customer) {
      return NextResponse.json(
        { ok: false, error: 'NIK ini sudah terdaftar pada customer lain.' },
        { status: 409 },
      );
    }
    return NextResponse.json({ ok: true, customer }, { status: 201 });
  } catch (e) {
    return NextResponse.json(
      { ok: false, error: e instanceof Error ? e.message : String(e) },
      { status: 500 },
    );
  }
}
