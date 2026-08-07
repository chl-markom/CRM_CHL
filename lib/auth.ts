/**
 * Peran, kemampuan, dan cakupan data.
 *
 * Empat tingkat berurut — sales, supervisor, manager, CEO — ditambah **admin**
 * yang berdiri di samping tangga, bukan di puncaknya. Kewenangan admin setingkat
 * CEO, tetapi ia bukan bagian dari hierarki penjualan: tidak memegang lead,
 * tidak punya tim, dan tidak ikut dihitung dalam laporan pencapaian. Kalau ikut,
 * angka penjualan tim akan bergeser setiap kali seseorang memperbaiki data lewat
 * akun teknis.
 *
 * **Hak menumpuk ke atas dan itu dihitung, bukan ditulis ulang per peran.**
 * Daftar yang disalin empat kali pasti berbeda isi setelah beberapa bulan, dan
 * yang dibaca orang biasanya yang salah.
 *
 * Berkas ini sengaja bebas impor server — dipakai bersama oleh route API dan
 * layar.
 */

export const PERAN = ['sales', 'supervisor', 'manager', 'ceo', 'admin'] as const;
export type Peran = (typeof PERAN)[number];

/** Urutan tangga. Admin tidak ada di sini — ia bukan tingkat kelima. */
export const TANGGA = ['sales', 'supervisor', 'manager', 'ceo'] as const;
export type PeranTangga = (typeof TANGGA)[number];

export const LABEL_PERAN: Record<Peran, string> = {
  sales: 'Sales',
  supervisor: 'Supervisor',
  manager: 'Manager',
  ceo: 'CEO',
  admin: 'Admin',
};

export const KETERANGAN_PERAN: Record<Peran, string> = {
  sales: 'Mengurus konsumennya sendiri.',
  supervisor: 'Membagi pekerjaan satu tim dan menegakkan SLA respons.',
  manager: 'Memegang seluruh cluster, stok, harga, dan aturan SLA.',
  ceo: 'Seluruh fitur, tanpa kecuali.',
  admin: 'Akun teknis untuk menangani masalah. Setiap tindakannya tercatat.',
};

/* — kemampuan — */

export const KEMAMPUAN = [
  'input_konsumen',
  'ekspor_csv',
  'lihat_laporan',
  'lihat_lead_sendiri',
  'lihat_lead_tim',
  'lihat_semua_cluster',
  'assign_lead',
  'freeze_sales',
  'assign_supervisor',
  'input_stok',
  'kelola_siteplan',
  'kelola_harga',
  'ubah_sla',
  'kelola_akun_bawahan',
  'kelola_akun_manager',
  'kelola_akun_puncak',
  'lihat_audit',
] as const;
export type Kemampuan = (typeof KEMAMPUAN)[number];

export const LABEL_KEMAMPUAN: Record<Kemampuan, string> = {
  input_konsumen: 'Input data konsumen',
  ekspor_csv: 'Ekspor data ke CSV',
  lihat_laporan: 'Lihat laporan & analitik',
  lihat_lead_sendiri: 'Lihat lead sendiri',
  lihat_lead_tim: 'Lihat lead satu tim',
  lihat_semua_cluster: 'Lihat seluruh cluster',
  assign_lead: 'Assign lead ke sales',
  freeze_sales: 'Freeze & cairkan akun sales',
  assign_supervisor: 'Assign supervisor ke cluster',
  input_stok: 'Input stok unit',
  kelola_siteplan: 'Unggah & petakan siteplan',
  kelola_harga: 'Atur harga & cara bayar',
  ubah_sla: 'Ubah ambang SLA',
  kelola_akun_bawahan: 'Kelola akun sales & supervisor',
  kelola_akun_manager: 'Kelola akun manager',
  kelola_akun_puncak: 'Kelola akun CEO & admin',
  lihat_audit: 'Lihat jejak audit',
};

/**
 * Yang **ditambahkan** tiap tingkat, bukan yang dimilikinya secara keseluruhan.
 * Keseluruhannya dihitung `bangunHak()` di bawah.
 */
const TAMBAHAN: Record<PeranTangga, Kemampuan[]> = {
  sales: ['input_konsumen', 'ekspor_csv', 'lihat_laporan', 'lihat_lead_sendiri'],
  supervisor: ['lihat_lead_tim', 'assign_lead', 'freeze_sales'],
  manager: [
    'lihat_semua_cluster',
    'assign_supervisor',
    'input_stok',
    'kelola_siteplan',
    'kelola_harga',
    'ubah_sla',
    'kelola_akun_bawahan',
  ],
  ceo: ['kelola_akun_manager', 'kelola_akun_puncak', 'lihat_audit'],
};

function bangunHak(): Record<Peran, Set<Kemampuan>> {
  const hak = {} as Record<Peran, Set<Kemampuan>>;
  const menumpuk = new Set<Kemampuan>();
  for (const peran of TANGGA) {
    for (const k of TAMBAHAN[peran]) menumpuk.add(k);
    hak[peran] = new Set(menumpuk);
  }
  // Admin memperoleh seluruh kemampuan — kewenangannya setingkat CEO — tetapi
  // hak itu tidak diwarisi dari siapa pun dan tidak mewariskan ke siapa pun.
  hak.admin = new Set(KEMAMPUAN);
  return hak;
}

const HAK = bangunHak();

export function peranSah(v: unknown): v is Peran {
  return typeof v === 'string' && (PERAN as readonly string[]).includes(v);
}

/**
 * Peran dari nilai yang tersimpan. Nilai yang tidak dikenali jatuh ke **peran
 * terendah**, bukan ditolak dan bukan pula dinaikkan: baris lama yang perannya
 * bertuliskan sesuatu yang tidak lagi dipakai tidak boleh diam-diam memperoleh
 * kewenangan yang tidak pernah diberikan kepadanya.
 */
export function peranDari(v: unknown): Peran {
  return peranSah(v) ? v : 'sales';
}

export function bisa(peran: Peran, kemampuan: Kemampuan): boolean {
  return HAK[peran].has(kemampuan);
}

export function kemampuanPeran(peran: Peran): Kemampuan[] {
  return KEMAMPUAN.filter((k) => HAK[peran].has(k));
}

/* — cakupan data — */

export type CakupanLead = 'sendiri' | 'tim' | 'semua';

/**
 * Kemampuan menjawab “boleh melakukan apa”; cakupan menjawab “atas data siapa”.
 * Yang kedua lebih sering terlewat, dan akibatnya lebih besar: empat peran
 * sama-sama boleh mengekspor CSV, tetapi isi berkasnya harus berbeda.
 */
export function cakupanLead(peran: Peran): CakupanLead {
  if (bisa(peran, 'lihat_semua_cluster')) return 'semua';
  if (bisa(peran, 'lihat_lead_tim')) return 'tim';
  return 'sendiri';
}

/** Hanya sales yang ikut pembagian lead dan dihitung pencapaiannya. */
export function menerimaLead(peran: Peran): boolean {
  return peran === 'sales';
}

/* — siapa boleh mengelola siapa — */

/**
 * Mengelola akun dibatasi pada tingkat **di bawahnya**, dan ini satu-satunya
 * tempat aturan menumpuk sengaja dipatahkan. Tanpa pengecualian itu seorang
 * manager bisa menonaktifkan manager lain — dan itu bukan hierarki, melainkan
 * lingkaran. Aturan yang sama menjaga admin tidak bisa memperbanyak dirinya
 * sendiri.
 */
export function bisaKelolaAkun(pelaku: Peran, sasaran: Peran): boolean {
  if (sasaran === 'sales' || sasaran === 'supervisor') return bisa(pelaku, 'kelola_akun_bawahan');
  if (sasaran === 'manager') return bisa(pelaku, 'kelola_akun_manager');
  // CEO dan admin: hanya CEO, dan admin atas semuanya kecuali sesama admin.
  if (sasaran === 'admin') return pelaku === 'ceo';
  return bisa(pelaku, 'kelola_akun_puncak');
}

/** Peran yang boleh dibuat seseorang — dipakai daftar pilihan di layar akun. */
export function peranYangBisaDibuat(pelaku: Peran): Peran[] {
  return PERAN.filter((p) => bisaKelolaAkun(pelaku, p));
}

/* — bentuk pengguna yang dikirim ke layar — */

export interface Akun {
  id: number;
  nama: string;
  email: string;
  peran: Peran;
  tim: string;
  cluster: string;
  aktif: boolean;
  harusGantiSandi: boolean;
  terakhirMasuk: string | null;
}

/** Inisial untuk avatar; dua huruf pertama dari kata-kata namanya. */
export function inisial(nama: string): string {
  const kata = nama.trim().split(/\s+/).filter(Boolean);
  if (kata.length === 0) return '??';
  if (kata.length === 1) return kata[0].slice(0, 2).toUpperCase();
  return (kata[0][0] + kata[kata.length - 1][0]).toUpperCase();
}
