/**
 * SLA respons lead — GET/POST /api/sla
 *
 * | Panggilan | Untuk |
 * | --- | --- |
 * | `GET /api/sla` | Keadaan sekarang: ambang yang berlaku, pelanggaran per sales, siapa yang beku. |
 * | `GET /api/sla?jalankan=1` | Menjalankan sapuan. Jalur untuk Vercel Cron, yang hanya bisa mengirim GET. |
 * | `POST /api/sla` `{aksi:'jalankan'}` | Sapuan dari tab aplikasi yang sedang terbuka. |
 * | `POST /api/sla` `{aksi:'cairkan', sales}` | Supervisor mencairkan akun yang beku. |
 *
 * **Kenapa dua pemicu.** Aplikasi ini tidak punya penjadwal sendiri. Vercel Cron
 * menjawab kebutuhan itu di produksi, tetapi paket Hobby hanya menjalankannya
 * sekali sehari — dan aturan lima menit yang diperiksa sehari sekali sama saja
 * dengan tidak ada aturan. Karena itu tab yang terbuka ikut memicunya. Keduanya
 * memanggil mesin yang sama, dan mesin itu idempoten: dua pemicu yang bertemu
 * pada detik yang sama tidak memindahkan lead dua kali.
 *
 * Batas yang jujur: bila tidak ada satu pun tab terbuka dan cron tidak jalan,
 * tidak ada yang bergerak. Sapuan berikutnya tetap menemukan seluruh lead yang
 * tertunda — hanya terlambat, tidak hilang.
 */

import { NextResponse } from 'next/server';
import { guard } from '@/lib/api-guard';
import { hasDatabase } from '@/lib/env';
import { cairkan, jalankanSla, keadaanSla } from '@/lib/sla-engine';
import { SLA_BAWAAN } from '@/lib/sla';
import { jejak, wajibBisa, wajibMasuk } from '@/lib/penjaga';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

const headers = { 'cache-control': 'no-store' };

/** Jawaban saat Neon belum tersambung — layar tetap tergambar, tanpa mengarang angka. */
const tanpaDatabase = (alasan: string) =>
  NextResponse.json(
    {
      ok: true,
      source: 'placeholder',
      reason: alasan,
      konfig: SLA_BAWAAN,
      sales: [],
      beku: [],
    },
    { headers },
  );

export async function GET(req: Request) {
  const url = new URL(req.url);
  const jalankan = url.searchParams.get('jalankan') === '1';

  // Pemeriksaan izin mendahului pemeriksaan database, dan itu disengaja:
  // penjaga yang hanya menyala saat Neon tersambung akan diam persis pada
  // deployment yang paling mudah disalahgunakan, dan jawabannya ikut berubah
  // begitu database dipasang — perilaku yang tidak bisa diuji sebelum produksi.
  if (jalankan) {
    // GET yang mengubah data hanya ada karena Vercel Cron tidak bisa mengirim
    // POST. Jalur ini karena itu ditutup untuk peramban: permintaan dengan
    // header `Origin` ditolak, sehingga tautan yang tidak sengaja dibuka —
    // atau ditanam di halaman lain — tidak bisa menggerakkan lead siapa pun.
    if (req.headers.get('origin')) {
      return NextResponse.json(
        { ok: false, error: 'Pakai POST /api/sla dari aplikasi; ?jalankan=1 hanya untuk penjadwal.' },
        { status: 405 },
      );
    }
    const izin = guard(req);
    if (!izin.ok) {
      return NextResponse.json({ ok: false, error: izin.message }, { status: izin.status });
    }
    if (!hasDatabase()) {
      return NextResponse.json(
        { ok: false, error: 'DATABASE_URL belum diisi — mesin SLA butuh data sungguhan.' },
        { status: 503 },
      );
    }
    return sapu();
  }

  if (!hasDatabase()) return tanpaDatabase('DATABASE_URL belum diisi');

  const masuk = await wajibMasuk();
  if (!masuk.ok) return masuk.balas!;

  try {
    const keadaan = await keadaanSla();
    return NextResponse.json({ ok: true, source: 'neon', ...keadaan }, { headers });
  } catch (e) {
    return tanpaDatabase(e instanceof Error ? e.message : String(e));
  }
}

export async function POST(req: Request) {
  const izin = guard(req);
  if (!izin.ok) {
    return NextResponse.json({ ok: false, error: izin.message }, { status: izin.status });
  }
  if (!hasDatabase()) {
    return NextResponse.json(
      { ok: false, error: 'DATABASE_URL belum diisi — mesin SLA butuh data sungguhan.' },
      { status: 503 },
    );
  }

  // Body kosong berarti "jalankan": pemanggil paling sering adalah pengatur
  // waktu di aplikasi, dan mewajibkannya mengirim body hanya menambah ritual.
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const aksi = typeof b.aksi === 'string' ? b.aksi : 'jalankan';

  if (aksi === 'cairkan') {
    // Mencairkan pembekuan adalah wewenang supervisor ke atas — pembekuan yang
    // bisa dicairkan sendiri oleh yang dibekukan bukan pembekuan.
    const boleh = await wajibBisa('freeze_sales', 'Mencairkan pembekuan akun');
    if (!boleh.ok) return boleh.balas!;
    const sales = typeof b.sales === 'string' ? b.sales.trim() : '';
    if (!sales) {
      return NextResponse.json({ ok: false, error: 'Nama sales wajib diisi.' }, { status: 400 });
    }
    try {
      const jumlah = await cairkan(sales, boleh.akun?.nama ?? (typeof b.oleh === 'string' ? b.oleh : 'Supervisor'));
      await jejak(boleh.akun, 'pembekuan-dicairkan', sales, { jumlah });
      return NextResponse.json({ ok: true, sales, jumlah });
    } catch (e) {
      return NextResponse.json(
        { ok: false, error: e instanceof Error ? e.message : String(e) },
        { status: 500 },
      );
    }
  }

  if (aksi !== 'jalankan') {
    return NextResponse.json({ ok: false, error: 'Aksi tidak dikenali.' }, { status: 400 });
  }
  // Sapuan itu sendiri tidak mengubah apa pun atas kehendak pemanggilnya — ia
  // hanya menjalankan aturan yang sudah ditetapkan — tetapi tetap menuntut sesi:
  // tanpa itu, siapa pun di internet bisa memaksa mesinnya berjalan sesering
  // yang ia mau.
  const masuk = await wajibMasuk();
  if (!masuk.ok) return masuk.balas!;
  return sapu();
}

async function sapu() {
  try {
    const hasil = await jalankanSla();
    return NextResponse.json({ ok: true, ...hasil }, { headers });
  } catch (e) {
    return NextResponse.json(
      { ok: false, error: e instanceof Error ? e.message : String(e) },
      { status: 500 },
    );
  }
}
