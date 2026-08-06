import { LEADS, skorLabel, skorTag, type Lead } from './data';

export interface LeadView extends Lead {
  id?: number;
  skorClass: string;
  label: string;
  salesShort: string;
}

/**
 * Lead di balik drawer / halaman detail; indeks 1 (Ibu D) adalah bawaannya.
 *
 * Menerima daftarnya sebagai argumen, bukan membaca `LEADS` langsung: sejak
 * lead diambil dari database, daftar yang berlaku ada di app-state, dan
 * membaca senarai statis di sini akan membuat panel menampilkan data lama.
 */
export function leadAt(i: number | null | undefined, daftar: Lead[] = LEADS): LeadView {
  const sumber = daftar.length > 0 ? daftar : LEADS;
  const active = sumber[i == null || !sumber[i] ? Math.min(1, sumber.length - 1) : i];
  return {
    ...active,
    skorClass: skorTag(active.skor),
    label: skorLabel(active.skor),
    salesShort: active.sales,
  };
}

/**
 * Menyeragamkan nomor HP sebelum disimpan.
 *
 * Deteksi duplikat (PRD §5.1) bersandar pada indeks unik kolom `hp`, dan indeks
 * itu membandingkan teks apa adanya: `0812-3456-7890`, `+62 812 3456 7890`, dan
 * `081234567890` adalah tiga baris berbeda bagi Postgres, padahal satu orang
 * yang sama bagi sales yang meneleponnya. Menyeragamkan di satu tempat sebelum
 * menulis membuat aturan itu berlaku sungguhan.
 *
 * Bentuk bakunya nomor lokal: `08xxxxxxxxxx`. Nomor yang tidak berpola
 * Indonesia dikembalikan apa adanya (hanya dirapikan spasinya) — lebih baik
 * menyimpan yang diketik pengguna daripada menebak salah.
 */
export function normalisasiHp(v: string): string {
  const rapi = v.trim().replace(/\s+/g, ' ');
  const angka = rapi.replace(/\D/g, '');
  if (!angka) return rapi;
  if (angka.startsWith('62')) return `0${angka.slice(2)}`;
  if (angka.startsWith('0')) return angka;
  // Nomor seluler Indonesia selalu diawali 8 setelah kode negara/nol awalnya;
  // "81234567890" yang diketik tanpa nol depan adalah salah ketik yang lazim.
  if (angka.startsWith('8')) return `0${angka}`;
  return angka;
}

/** Nomor yang jelas terlalu pendek untuk bisa dihubungi. */
export function hpTerlaluPendek(hp: string): boolean {
  return hp.replace(/\D/g, '').length < 7;
}

/**
 * Label kolom "Masuk" untuk lead baru — tanggal Jakarta, bukan tanggal server.
 *
 * Vercel menjalankan fungsinya di UTC, jadi lead yang masuk pukul 06.00 WIB
 * akan tercatat tanggal kemarin bila zona waktunya dibiarkan bawaan.
 */
export function labelMasuk(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: 'numeric',
    month: 'short',
  }).format(now);
}

export function leadProfile(lead: Lead): { k: string; v: string }[] {
  return [
    { k: 'Telepon / WA', v: lead.hp },
    { k: 'Email', v: 'lead•••@email.com' },
    { k: 'Sumber', v: lead.sumber },
    { k: 'Cluster diminati', v: lead.cluster },
    { k: 'Budget', v: lead.budget },
    { k: 'Kesiapan KPR', v: 'Sudah cek BI, siap ajukan' },
    { k: 'Status', v: lead.status },
    { k: 'Sales pemilik', v: lead.sales },
  ];
}
