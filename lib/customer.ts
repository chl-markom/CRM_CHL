/**
 * Model data customer untuk penjualan properti.
 *
 * Customer di sini adalah lead yang sudah membeli — perjalanannya dimulai saat
 * booking dan berakhir di serah terima kunci. Itu sebabnya bentuk datanya beda
 * dari `Lead`: lead dinilai dari seberapa mungkin ia membeli, customer dicatat
 * dari sejauh mana transaksinya berjalan dan dokumen apa yang masih kurang.
 *
 * Pemilihan kolomnya mengikuti dua pekerjaan nyata yang harus didukung:
 *
 * 1. **Sales menindaklanjuti.** Butuh tahu siapa yang harus dihubungi hari ini
 *    dan kenapa — karena itu ada `followupBerikutnya` dan `catatan`, bukan
 *    sekadar daftar nama.
 * 2. **Admin mencatat.** Butuh tahu berkas apa yang belum masuk dan uang sudah
 *    terbayar berapa — karena itu ada `dokumen` dan `terbayar`.
 *
 * Kolom yang tidak melayani salah satu dari keduanya sengaja tidak dipasang.
 */

/* — tahap transaksi — */

/**
 * Tahap perjalanan customer, berurutan. Berbeda dari tahap pipeline lead:
 * pipeline berhenti di "Closing (Akad)", perjalanan customer justru dimulai
 * dari booking dan baru selesai saat kunci diserahkan.
 */
export const TAHAP = [
  'Booking',
  'SPK',
  'Pengajuan KPR',
  'Akad',
  'Serah terima',
  'Batal',
] as const;

export type Tahap = (typeof TAHAP)[number];

/** Tahap yang dianggap masih berjalan — dipakai KPI dan penyaringan. */
export const TAHAP_AKTIF: Tahap[] = ['Booking', 'SPK', 'Pengajuan KPR', 'Akad'];

export function tahapInk(t: string): string {
  if (t === 'Serah terima') return 'var(--color-accent-2)';
  if (t === 'Akad') return 'var(--color-accent-800)';
  if (t === 'Batal') return 'color-mix(in srgb, var(--color-text) 30%, transparent)';
  if (t === 'Pengajuan KPR') return 'var(--color-process-yellow)';
  return 'var(--color-accent)';
}

/* — pembayaran — */

export const METODE_BAYAR = ['KPR', 'Cash keras', 'Cash bertahap'] as const;
export type MetodeBayar = (typeof METODE_BAYAR)[number];

/**
 * Status pengajuan KPR. Ini kolom yang paling sering ditanyakan supervisor,
 * karena KPR ditolak adalah penyebab batal nomor satu di penjualan rumah.
 */
export const STATUS_KPR = [
  'Belum diajukan',
  'Berkas dilengkapi',
  'Proses bank',
  'Disetujui',
  'Ditolak',
] as const;
export type StatusKpr = (typeof STATUS_KPR)[number];

/* — dokumen — */

/**
 * Berkas wajib untuk akad. Daftarnya sengaja dikunci di kode, bukan lepas di
 * database: admin butuh senarai yang sama untuk setiap customer supaya bisa
 * melihat sekilas mana yang kurang.
 */
export const DOKUMEN = [
  { key: 'ktp', label: 'KTP', wajib: true },
  { key: 'kk', label: 'Kartu Keluarga', wajib: true },
  { key: 'npwp', label: 'NPWP', wajib: true },
  { key: 'slip_gaji', label: 'Slip gaji / SKU', wajib: true },
  { key: 'buku_nikah', label: 'Buku nikah', wajib: false },
  { key: 'rekening_koran', label: 'Rekening koran 3 bulan', wajib: true },
] as const;

export type DokumenKey = (typeof DOKUMEN)[number]['key'];

export const STATUS_DOKUMEN = ['Belum', 'Diterima', 'Terverifikasi', 'Ditolak'] as const;
export type StatusDokumen = (typeof STATUS_DOKUMEN)[number];

export type DokumenMap = Partial<Record<DokumenKey, StatusDokumen>>;

/** Berapa berkas wajib yang sudah terverifikasi, dari total berkas wajib. */
export function kelengkapan(dokumen: DokumenMap): { siap: number; total: number; lengkap: boolean } {
  const wajib = DOKUMEN.filter((d) => d.wajib);
  const siap = wajib.filter((d) => dokumen[d.key] === 'Terverifikasi').length;
  return { siap, total: wajib.length, lengkap: siap === wajib.length };
}

export function dokumenInk(s: StatusDokumen | undefined): string {
  if (s === 'Terverifikasi') return 'var(--color-accent)';
  if (s === 'Diterima') return 'var(--color-process-yellow)';
  if (s === 'Ditolak') return 'var(--color-accent-2)';
  return 'color-mix(in srgb, var(--color-text) 35%, transparent)';
}

/* — bentuk baris — */

export interface Customer {
  id: number;

  /* identitas — dipakai admin saat menyiapkan SPK dan akad */
  nama: string;
  nik: string;
  npwp: string;
  alamat: string;

  /* kontak — kolom pertama yang dibuka sales sebelum menelepon */
  hp: string;
  email: string;
  kontakDarurat: string;

  /* kemampuan bayar — penentu lolos-tidaknya KPR */
  pekerjaan: string;
  perusahaan: string;
  penghasilanBulanan: number;

  /* unit yang dibeli */
  cluster: string;
  unit: string;
  tipeUnit: string;
  harga: number;

  /* pembayaran */
  metodeBayar: string;
  bankKpr: string;
  statusKpr: string;
  dp: number;
  terbayar: number;

  /* perjalanan transaksi */
  tahap: string;
  tanggalBooking: string | null;
  tanggalAkad: string | null;

  /* tindak lanjut & administrasi */
  sales: string;
  followupBerikutnya: string | null;
  catatan: string;
  dokumen: DokumenMap;
  leadId: number | null;
}

/* — turunan — */

/** "Rp 1,25 M" / "Rp 812 jt" — mengikuti gaya angka di layar-layar lain. */
export function rupiah(n: number | null | undefined): string {
  if (n == null || Number.isNaN(n)) return '—';
  if (n >= 1_000_000_000) {
    const m = n / 1_000_000_000;
    return `Rp ${m.toFixed(m < 10 ? 2 : 1).replace('.', ',').replace(/,?0+$/, '')} M`;
  }
  if (n >= 1_000_000) return `Rp ${Math.round(n / 1_000_000)} jt`;
  if (n >= 1_000) return `Rp ${Math.round(n / 1_000)} rb`;
  return `Rp ${n}`;
}

export function persenTerbayar(c: Customer): number {
  if (!c.harga) return 0;
  return Math.min(100, Math.round((c.terbayar / c.harga) * 100));
}

/**
 * Selisih hari sampai jadwal follow up. Negatif berarti terlambat.
 * `null` bila belum dijadwalkan — itu keadaan yang berbeda dari "hari ini",
 * dan layar membedakan keduanya.
 */
export function hariKeFollowup(iso: string | null, sekarang = new Date()): number | null {
  if (!iso) return null;
  const target = new Date(`${iso}T00:00:00`);
  const hariIni = new Date(
    sekarang.getFullYear(),
    sekarang.getMonth(),
    sekarang.getDate(),
  );
  return Math.round((target.getTime() - hariIni.getTime()) / 86_400_000);
}

export function labelFollowup(iso: string | null, sekarang = new Date()): string {
  const d = hariKeFollowup(iso, sekarang);
  if (d == null) return 'Belum dijadwalkan';
  if (d < -1) return `Terlambat ${Math.abs(d)} hari`;
  if (d === -1) return 'Terlambat 1 hari';
  if (d === 0) return 'Hari ini';
  if (d === 1) return 'Besok';
  return `${d} hari lagi`;
}

export function tanggalPendek(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
}
