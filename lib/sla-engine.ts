/**
 * Mesin SLA — satu sapuan yang menegakkan tiga aturan di `lib/sla.ts`.
 *
 * Dipanggil dari `/api/sla`: oleh Vercel Cron setiap menit, dan oleh setiap
 * tab aplikasi yang sedang terbuka. Karena itu ia harus **idempoten** —
 * menjalankannya dua kali pada detik yang sama tidak boleh memindahkan lead
 * dua kali atau mencatat pelanggaran ganda. Yang menjaganya: kunci unik
 * (sales, lead, giliran) pada tabel pelanggaran, dan syarat `sales = pemilik
 * lama` pada setiap pemindahan.
 *
 * Server-only: mengimpor `lib/db.ts`.
 */

import {
  bacaPengaturan,
  bersihkanKelalaianTerjawab,
  catatKelalaian,
  cairkanBeku,
  daftarSalesAktif,
  insertActivity,
  kembalikanKeKolam,
  leadsLewatTenggat,
  listKelalaian,
  pindahLead,
  promosikanPelanggaran,
  salesBeku,
  withSchema,
  type Kelalaian,
} from './db';
import { SLA_KUNCI, konfigDari, labelMenit, salesBerikutnya, type SlaKonfig } from './sla';

const OLEH = 'Sistem SLA';

/** Konfigurasi yang sedang berlaku, dibaca ulang setiap sapuan. */
export async function konfigSla(): Promise<SlaKonfig> {
  const pengaturan = await withSchema(() => bacaPengaturan(Object.values(SLA_KUNCI)));
  return konfigDari(pengaturan);
}

export interface Pemindahan {
  leadId: number;
  nama: string;
  dari: string;
  ke: string | null;
  menit: number;
  /** Diisi bila lead tidak jadi dipindahkan — dan kenapa. */
  alasan?: string;
}

export interface HasilSla {
  dijalankan: boolean;
  konfig: SlaKonfig;
  dipindahkan: Pemindahan[];
  dikembalikan: Pemindahan[];
  tertahan: Pemindahan[];
  pelanggaranBaru: Kelalaian[];
  bekuBaru: string[];
  beku: string[];
}

/**
 * Satu sapuan penuh. Urutannya disengaja:
 *
 * 1. Bersihkan kelalaian yang ternyata sudah dijawab — sebelum apa pun
 *    dinaikkan menjadi pelanggaran, supaya sales yang menyusul tidak dihukum.
 * 2. Naikkan yang benar-benar lewat ambang kedua menjadi pelanggaran.
 * 3. Hitung siapa yang beku, baru pindahkan lead — daftar tujuan harus sudah
 *    tahu siapa yang tidak boleh menerima lead lagi.
 */
export async function jalankanSla(): Promise<HasilSla> {
  const konfig = await konfigSla();
  const bekuSebelum = await withSchema(() => salesBeku(konfig.bekuStrike));

  if (!konfig.aktif) {
    return {
      dijalankan: false,
      konfig,
      dipindahkan: [],
      dikembalikan: [],
      tertahan: [],
      pelanggaranBaru: [],
      bekuBaru: [],
      beku: bekuSebelum,
    };
  }

  await withSchema(() => bersihkanKelalaianTerjawab());
  const pelanggaranBaru = await withSchema(() => promosikanPelanggaran(konfig.bekuMenit));

  const beku = await withSchema(() => salesBeku(konfig.bekuStrike));
  const bekuBaru = beku.filter((s) => !bekuSebelum.includes(s));

  // Pembekuan dicatat pada timeline lead yang memicunya: yang membuka lead itu
  // nanti bertanya "kenapa lead ini berpindah-pindah", dan jawabannya ada di
  // sana, bukan di sebuah log terpisah yang tidak pernah dibuka siapa pun.
  for (const nama of bekuBaru) {
    const pemicu = pelanggaranBaru.find((p) => p.sales === nama);
    if (!pemicu?.leadId) continue;
    await catat(
      pemicu.leadId,
      `Akun ${nama} dibekukan — ${konfig.bekuStrike} kali tidak merespon lead lebih dari ${konfig.bekuMenit} menit`,
    );
  }

  const roster = (await withSchema(() => daftarSalesAktif())).filter((n) => !beku.includes(n));
  const telat = await withSchema(() => leadsLewatTenggat(konfig.transferMenit));

  const dipindahkan: Pemindahan[] = [];
  const dikembalikan: Pemindahan[] = [];
  const tertahan: Pemindahan[] = [];

  for (const l of telat) {
    const dasar = { leadId: l.id, nama: l.nama, dari: l.sales, menit: l.menit };

    // Kelalaian dicatat lebih dulu, sebelum lead berpindah: setelah pindah,
    // `assigned_at` sudah menjadi milik pemilik baru dan jejak siapa yang
    // melewatkan batas waktunya tidak bisa disusun ulang dari mana pun.
    await withSchema(() =>
      catatKelalaian({
        sales: l.sales,
        leadId: l.id,
        leadNama: l.nama,
        giliran: l.giliran,
        ditugaskanPada: l.assignedAt,
        menit: l.menit,
      }),
    );

    // Sudah berkeliling penuh tanpa satu pun sales menjawabnya. Diteruskan ke
    // sales berikutnya hanya akan mengulang lingkaran yang sama, jadi lead
    // dikembalikan ke kolam supaya seorang manusia yang memutuskan.
    if (roster.length > 0 && l.giliran >= roster.length * konfig.maksPutaran) {
      const lead = await withSchema(() => kembalikanKeKolam(l.id, l.sales));
      if (lead) {
        await catat(
          l.id,
          `Tidak direspon ${labelMenit(l.menit)} setelah ${l.giliran} kali dipindahkan — dikembalikan ke kolam`,
        );
        dikembalikan.push({ ...dasar, ke: null, alasan: 'sudah satu putaran penuh' });
      }
      continue;
    }

    const tujuan = salesBerikutnya(roster, l.sales);
    if (!tujuan) {
      // Tidak ada tujuan yang sah — semua beku, atau hanya satu sales aktif.
      // Leadnya dibiarkan di tempat dan dilaporkan: memindahkannya kepada
      // orang yang sama, atau kepada akun beku, tidak menolong konsumen.
      tertahan.push({
        ...dasar,
        ke: null,
        alasan:
          roster.length === 0
            ? 'semua sales sedang beku atau nonaktif'
            : 'tidak ada sales lain yang bisa menerima',
      });
      continue;
    }

    const lead = await withSchema(() => pindahLead(l.id, l.sales, tujuan));
    // `null` berarti sapuan lain sudah memindahkannya lebih dulu, atau sales
    // menjawab tepat di sela-sela. Keduanya baik-baik saja.
    if (!lead) continue;

    await catat(
      l.id,
      `Tidak direspon ${labelMenit(l.menit)} — dipindahkan dari ${l.sales} ke ${tujuan}`,
    );
    dipindahkan.push({ ...dasar, ke: tujuan });
  }

  return { dijalankan: true, konfig, dipindahkan, dikembalikan, tertahan, pelanggaranBaru, bekuBaru, beku };
}

/** Riwayat ditulis best-effort: gagal mencatat tidak boleh membatalkan pemindahan. */
async function catat(leadId: number, ringkasan: string): Promise<void> {
  try {
    await withSchema(() => insertActivity({ leadId, tipe: 'Sistem', ringkasan, oleh: OLEH }));
  } catch {
    /* pemindahannya sendiri sudah tersimpan */
  }
}

/* — keadaan untuk layar — */

export interface SalesSla {
  nama: string;
  /** Pelanggaran yang belum dimaafkan. */
  pelanggaran: number;
  /** Kelalaian yang belum jatuh tempo menjadi pelanggaran. */
  tertunda: number;
  beku: boolean;
  bekuSejak: string | null;
  /** Berapa pelanggaran lagi sebelum akunnya beku. */
  sisa: number;
  terakhir: { leadNama: string; menit: number; pada: string }[];
}

export interface KeadaanSla {
  konfig: SlaKonfig;
  sales: SalesSla[];
  beku: string[];
}

/**
 * Ringkasan per sales, dihitung dari baris pelanggaran — tidak ada tabel
 * keadaan yang bisa menyimpang darinya.
 */
export async function keadaanSla(): Promise<KeadaanSla> {
  const konfig = await konfigSla();
  const [roster, kelalaian] = await Promise.all([
    withSchema(() => daftarSalesAktif()),
    withSchema(() => listKelalaian()),
  ]);

  // Sales yang sudah tidak ada di daftar aktif tetap ditampilkan bila masih
  // punya pelanggaran: menyembunyikannya membuat akun beku hilang dari layar
  // tanpa pernah dicairkan.
  const nama = [...new Set([...roster, ...kelalaian.map((k) => k.sales)])].sort();

  const sales = nama.map((n) => {
    const miliknya = kelalaian.filter((k) => k.sales === n);
    const pelanggaran = miliknya.filter((k) => k.pelanggaran);
    const urut = [...pelanggaran].sort((a, b) =>
      (a.pelanggaranPada ?? '').localeCompare(b.pelanggaranPada ?? ''),
    );
    const beku = pelanggaran.length >= konfig.bekuStrike;
    return {
      nama: n,
      pelanggaran: pelanggaran.length,
      tertunda: miliknya.length - pelanggaran.length,
      beku,
      // Sejak pelanggaran ke-N, bukan sejak yang terakhir: itulah menit akun
      // ini berhenti menerima lead.
      bekuSejak: beku ? (urut[konfig.bekuStrike - 1]?.pelanggaranPada ?? null) : null,
      sisa: Math.max(0, konfig.bekuStrike - pelanggaran.length),
      terakhir: urut
        .slice(-3)
        .reverse()
        .map((k) => ({ leadNama: k.leadNama, menit: k.menit, pada: k.pelanggaranPada ?? k.createdAt })),
    };
  });

  return { konfig, sales, beku: sales.filter((s) => s.beku).map((s) => s.nama) };
}

/** Mencairkan pembekuan sebuah akun; mengembalikan jumlah pelanggaran yang dimaafkan. */
export async function cairkan(sales: string, oleh: string): Promise<number> {
  return withSchema(() => cairkanBeku(sales, oleh));
}

/**
 * Alasan penolakan bila sebuah lead hendak diberikan kepada akun yang beku —
 * `null` bila boleh.
 *
 * Diperiksa di sisi server, bukan hanya dengan menonaktifkan tombol: layar
 * bisa memegang daftar beku yang sudah usang beberapa detik, dan pembekuan
 * yang bisa dilewati dengan satu permintaan yang kebetulan telat bukan
 * pembekuan.
 */
export async function tolakanBeku(sales: string): Promise<string | null> {
  if (!sales || sales === '—') return null;
  const konfig = await konfigSla();
  const beku = await withSchema(() => salesBeku(konfig.bekuStrike));
  if (!beku.includes(sales)) return null;
  return (
    `Akun ${sales} sedang dibekukan karena ${konfig.bekuStrike} kali tidak merespon lead ` +
    'lebih dari ' + konfig.bekuMenit + ' menit. Cairkan dulu di User Management, atau pilih sales lain.'
  );
}
