/**
 * SLA respons lead — pemindahan otomatis dan pembekuan akun sales.
 *
 * Tiga aturan yang saling menyambung, dan urutannya penting:
 *
 * 1. **Menit ke-5** — lead yang belum direspon pemiliknya dipindahkan ke sales
 *    berikutnya, dan sales yang melewatkannya diberi tahu.
 * 2. **Menit ke-15** — bila sales itu tetap tidak menyentuh lead tersebut,
 *    kelalaiannya naik menjadi *pelanggaran* yang tercatat.
 * 3. **Tiga pelanggaran** — akun sales dibekukan: ia berhenti menerima lead
 *    baru sampai supervisor mencairkannya.
 *
 * Kenapa dua ambang, bukan satu: memindahkan lead pada menit ke-5 adalah
 * tindakan untuk *konsumen* — ia sedang menunggu, dan lima menit sudah lama.
 * Membekukan akun adalah tindakan terhadap *sales*, dan itu tidak pantas
 * dijatuhkan hanya karena satu telepon terlambat lima menit. Jarak sepuluh
 * menit di antaranya adalah kesempatan: sales yang tetap menghubungi
 * konsumennya setelah lead berpindah tidak mendapat pelanggaran.
 *
 * Berkas ini sengaja bebas impor server — dipakai bersama oleh route API dan
 * layar.
 */

/**
 * Ambang bawaan — angka yang diminta hari ini, bukan angka yang dikunci.
 *
 * Lima menit, lima belas menit, tiga kali: itu keputusan bisnis, dan keputusan
 * bisnis berubah. Karena itu ketiganya dibaca dari tabel `settings` setiap kali
 * mesin berjalan dan bisa diubah dari layar Settings tanpa deploy ulang; yang
 * di bawah ini hanya dipakai selama belum pernah diisi.
 */
export const SLA_BAWAAN: SlaKonfig = {
  aktif: true,
  transferMenit: 5,
  bekuMenit: 15,
  bekuStrike: 3,
  maksPutaran: 1,
};

export interface SlaKonfig {
  /** Saklar utama. Dimatikan berarti tidak ada pemindahan dan tidak ada pelanggaran baru. */
  aktif: boolean;
  /** Menit tanpa respons sebelum lead pindah ke sales berikutnya. */
  transferMenit: number;
  /** Menit tanpa respons sebelum kelalaian dicatat sebagai pelanggaran. */
  bekuMenit: number;
  /** Jumlah pelanggaran aktif yang membekukan akun. */
  bekuStrike: number;
  /**
   * Berapa putaran penuh daftar sales boleh dilalui sebelum lead dikembalikan
   * ke kolam. Tanpa batas ini sebuah lead yang tidak diminati siapa pun akan
   * berputar selamanya, dan setiap putaran menambah pelanggaran ke semua orang.
   */
  maksPutaran: number;
}

/** Kunci di tabel `settings` — sama dengan yang tampil di layar Settings. */
export const SLA_KUNCI = {
  aktif: 'sla_aktif',
  transferMenit: 'sla_respons_menit',
  bekuMenit: 'sla_beku_menit',
  bekuStrike: 'sla_beku_strike',
  maksPutaran: 'sla_maks_putaran',
} as const;

/** Rentang yang diterima tiap ambang — dipakai mesin dan layar Settings. */
export const SLA_BATAS = {
  transferMenit: [1, 1440],
  bekuMenit: [1, 1440],
  bekuStrike: [1, 20],
  maksPutaran: [1, 10],
} as const;

const YA = /^(1|ya|on|true|nyala|aktif)$/i;
const TIDAK = /^(0|tidak|off|false|mati|nonaktif)$/i;

/**
 * Ambang dari pengaturan, dijepit ke rentang yang masih masuk akal.
 *
 * Nilai cacat tidak menggagalkan mesin SLA — ia jatuh ke bawaan. Aturan yang
 * berhenti berjalan karena satu kolom teks salah ketik adalah cara paling
 * senyap kehilangan lead.
 */
export function konfigDari(
  pengaturan: Record<string, string | undefined | null> = {},
): SlaKonfig {
  const angka = (kunci: string, bawaan: number, [min, maks]: readonly [number, number]): number => {
    const n = Number(String(pengaturan[kunci] ?? '').trim());
    if (!Number.isFinite(n) || n <= 0) return bawaan;
    return Math.min(maks, Math.max(min, Math.round(n)));
  };
  const saklar = String(pengaturan[SLA_KUNCI.aktif] ?? '').trim();
  const transferMenit = angka(SLA_KUNCI.transferMenit, SLA_BAWAAN.transferMenit, SLA_BATAS.transferMenit);
  return {
    aktif: TIDAK.test(saklar) ? false : YA.test(saklar) ? true : SLA_BAWAAN.aktif,
    transferMenit,
    // Ambang pembekuan tidak boleh lebih cepat daripada ambang pemindahan:
    // kalau lebih cepat, pelanggaran tercatat sebelum sales sempat kehilangan
    // leadnya, dan angka di layar berhenti punya arti.
    bekuMenit: Math.max(transferMenit, angka(SLA_KUNCI.bekuMenit, SLA_BAWAAN.bekuMenit, SLA_BATAS.bekuMenit)),
    bekuStrike: angka(SLA_KUNCI.bekuStrike, SLA_BAWAAN.bekuStrike, SLA_BATAS.bekuStrike),
    maksPutaran: angka(SLA_KUNCI.maksPutaran, SLA_BAWAAN.maksPutaran, SLA_BATAS.maksPutaran),
  };
}

/** Satu kalimat yang menyebutkan aturan yang sedang berlaku, untuk ditampilkan. */
export function kalimatKonfig(k: SlaKonfig): string {
  if (!k.aktif) return 'Mesin SLA sedang dimatikan lewat pengaturan.';
  return (
    `Lead pindah ke sales berikutnya setelah ${k.transferMenit} menit tanpa respons; ` +
    `lewat ${k.bekuMenit} menit tercatat sebagai pelanggaran, dan ${k.bekuStrike} pelanggaran ` +
    'membekukan akun sales.'
  );
}

/* — hitungan waktu — */

/** Menit sejak sebuah timestamp ISO; `null` bila kosong atau tidak terbaca. */
export function menitSejak(iso: string | null | undefined, sekarang: number = Date.now()): number | null {
  if (!iso) return null;
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return null;
  return Math.max(0, Math.floor((sekarang - t) / 60_000));
}

/** Tahap lead yang sudah selesai — jamnya tidak berjalan lagi di sini. */
export const TAHAP_SELESAI = ['Closing (Akad)', 'Lost'] as const;

/** Bentuk minimum yang dibutuhkan perhitungan SLA — bukan seluruh baris lead. */
export interface LeadSla {
  sales?: string;
  status?: string;
  assignedAt?: string | null;
  respondedAt?: string | null;
}

/** Lead yang jam responsnya sedang berjalan: sudah punya pemilik, belum dijawab. */
export function sedangDihitung(l: LeadSla): boolean {
  if (!l.sales || l.sales === '—') return false;
  if (l.respondedAt) return false;
  if (!l.assignedAt) return false;
  return !(TAHAP_SELESAI as readonly string[]).includes(l.status ?? '');
}

export type FaseSla = 'diam' | 'aman' | 'telat' | 'pelanggaran';

export interface StatusSla {
  fase: FaseSla;
  /** Menit sejak lead menjadi milik sales yang sekarang. */
  menit: number;
  /** Menit tersisa sebelum lead dipindahkan; negatif berarti sudah lewat. */
  sisaTransfer: number;
  /** Menit tersisa sebelum kelalaian menjadi pelanggaran. */
  sisaPelanggaran: number;
}

export function statusSla(l: LeadSla, k: SlaKonfig, sekarang: number = Date.now()): StatusSla {
  if (!sedangDihitung(l)) {
    return { fase: 'diam', menit: 0, sisaTransfer: k.transferMenit, sisaPelanggaran: k.bekuMenit };
  }
  const menit = menitSejak(l.assignedAt, sekarang) ?? 0;
  return {
    fase: menit >= k.bekuMenit ? 'pelanggaran' : menit >= k.transferMenit ? 'telat' : 'aman',
    menit,
    sisaTransfer: k.transferMenit - menit,
    sisaPelanggaran: k.bekuMenit - menit,
  };
}

/* — giliran sales — */

/**
 * Sales berikutnya dalam daftar, dihitung melingkar dari pemilik sekarang.
 *
 * "Sales selanjutnya", bukan "sales paling ringan": lead yang sudah menunggu
 * lima menit tidak boleh menunggu lagi sementara sistem menimbang beban.
 * Sales yang dibekukan dan yang nonaktif tidak ikut daftar — memberi lead
 * kepada akun yang sedang dibekukan berarti membekukannya untuk apa-apa.
 */
export function salesBerikutnya(daftar: string[], sekarang: string): string | null {
  const kandidat = daftar.filter((n) => n && n !== sekarang);
  if (kandidat.length === 0) return null;
  const posisi = daftar.indexOf(sekarang);
  if (posisi < 0) return kandidat[0];
  for (let i = 1; i <= daftar.length; i++) {
    const nama = daftar[(posisi + i) % daftar.length];
    if (nama && nama !== sekarang) return nama;
  }
  return kandidat[0];
}

/* — label — */

export function labelMenit(menit: number): string {
  if (menit < 1) return 'kurang dari 1 menit';
  if (menit < 60) return `${menit} menit`;
  const jam = Math.floor(menit / 60);
  const sisa = menit % 60;
  if (jam < 24) return sisa ? `${jam} jam ${sisa} menit` : `${jam} jam`;
  return `${Math.floor(jam / 24)} hari ${jam % 24} jam`;
}

/** Warna Broadsheet per fase — dipakai lonceng, notifikasi, dan panel SLA. */
export function warnaFase(fase: FaseSla): string {
  return fase === 'pelanggaran'
    ? 'var(--color-accent-2)'
    : fase === 'telat'
      ? 'var(--color-process-yellow)'
      : 'var(--color-accent)';
}
