/**
 * Model data inventaris: cluster, tipe unit, dan kavling.
 *
 * Satuan yang dijual adalah **unit** (kavling). Cluster dan tipe hanyalah cara
 * mengelompokkannya. Itu sebabnya jumlah tersedia/booked/terjual tidak disimpan
 * sebagai kolom di cluster: angka itu dihitung dari unit, dan menyimpannya dua
 * kali berarti menunggu keduanya berbeda.
 */

export const STATUS_UNIT = ['Tersedia', 'Booked', 'Terjual', 'Hold', 'Tidak dijual'] as const;
export type StatusUnit = (typeof STATUS_UNIT)[number];

/** Cluster yang berhenti dijual tidak dihapus — riwayat transaksinya menempel padanya. */
export const STATUS_CLUSTER = ['Aktif', 'Soft launch', 'Segera', 'Tutup'] as const;

export interface Cluster {
  id: number;
  nama: string;
  lokasi: string;
  luas: string;
  hargaMin: number;
  hargaMax: number;
  status: string;
  slotGambar: string;
  urutan: number;
}

export interface TipeUnit {
  id: number;
  nama: string;
  luasTanah: number;
  luasBangunan: number;
  harga: number;
  urutan: number;
}

export interface Unit {
  id: number;
  kode: string;
  cluster: string;
  tipe: string;
  harga: number;
  status: string;
  customerId: number | null;
  urutan: number;
}

/** Ringkasan satu cluster, dihitung dari unitnya. */
export interface RingkasCluster {
  total: number;
  tersedia: number;
  booked: number;
  terjual: number;
  lain: number;
  nilaiTerjual: number;
}

export function ringkasCluster(units: Unit[]): RingkasCluster {
  const r: RingkasCluster = { total: 0, tersedia: 0, booked: 0, terjual: 0, lain: 0, nilaiTerjual: 0 };
  for (const u of units) {
    r.total++;
    if (u.status === 'Tersedia') r.tersedia++;
    else if (u.status === 'Booked') r.booked++;
    else if (u.status === 'Terjual') {
      r.terjual++;
      r.nilaiTerjual += u.harga;
    } else r.lain++;
  }
  return r;
}

/** Warna isi + tinta status, dipetakan ke ramp Broadsheet. */
export function statusUnitInk(st: string): [string, string] {
  if (st === 'Tersedia') return ['var(--color-accent-100)', 'var(--color-accent-800)'];
  if (st === 'Booked')
    return ['color-mix(in srgb, var(--color-process-yellow) 26%, transparent)', 'var(--color-neutral-900)'];
  if (st === 'Terjual') return ['var(--color-accent-2-100)', 'var(--color-accent-2-800)'];
  if (st === 'Hold') return ['var(--color-neutral-200)', 'var(--color-neutral-800)'];
  return ['transparent', 'color-mix(in srgb, var(--color-text) 55%, transparent)'];
}

/** Tinta pekat untuk mewarnai kavling di siteplan. */
export function statusUnitSolid(st: string): string {
  return st === 'Tersedia'
    ? 'var(--color-accent)'
    : st === 'Booked'
      ? 'var(--color-process-yellow)'
      : st === 'Terjual'
        ? 'var(--color-accent-2)'
        : st === 'Hold'
          ? 'var(--color-neutral-400)'
          : 'transparent';
}
