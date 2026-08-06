/**
 * Placeholder data for the Fase 1 prototype.
 *
 * Every value here is carried over from the Claude Design mockup
 * (`project/CRM Sales Marketing.dc.html`). It is deliberately neutral —
 * Cluster A/B/C, Sales A–E, Bapak K / Ibu D — as agreed in the design chat.
 */

export type Role = 'sales' | 'supervisor';

export type UnitStatus =
  | 'Tersedia'
  | 'Booked'
  | 'Terjual'
  | 'Hold'
  | 'Tidak dijual';

/* — lead scoring — */

export function skorTag(n: number): string {
  return n >= 75 ? 'tag-accent-2' : n >= 50 ? 'tag-accent' : 'tag-neutral';
}

export function skorLabel(n: number): string {
  return n >= 75 ? 'Hot' : n >= 50 ? 'Hangat' : 'Dingin';
}

/** Status fill + ink, mapped onto the Broadsheet ramps (see the notes screen). */
export function statusInk(st: string): [string, string] {
  if (st === 'Tersedia') return ['var(--color-accent-100)', 'var(--color-accent-800)'];
  if (st === 'Booked')
    return [
      'color-mix(in srgb, var(--color-process-yellow) 26%, transparent)',
      'var(--color-neutral-900)',
    ];
  if (st === 'Terjual') return ['var(--color-accent-2-100)', 'var(--color-accent-2-800)'];
  if (st === 'Hold') return ['var(--color-neutral-200)', 'var(--color-neutral-800)'];
  return ['transparent', 'color-mix(in srgb, var(--color-text) 55%, transparent)'];
}

/** The solid ink a kavling is painted with on the siteplan. */
export function statusSolid(st: string): string {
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

/* — leads — */

export interface Lead {
  nama: string;
  hp: string;
  sumber: string;
  cluster: string;
  budget: string;
  skor: number;
  status: string;
  sales: string;
  masuk: string;
  last: string;
}

const L = (
  nama: string,
  hp: string,
  sumber: string,
  cluster: string,
  budget: string,
  skor: number,
  status: string,
  sales: string,
  masuk: string,
  last: string,
): Lead => ({ nama, hp, sumber, cluster, budget, skor, status, sales, masuk, last });

export const LEADS: Lead[] = [
  L('Bapak K', '0812 •••• 1121', 'Meta Ads', 'Cluster A', 'Rp 700–850 jt', 68, 'Baru', 'Sales A', 'Hari ini 08:40', 'Belum dihubungi'),
  L('Ibu D', '0813 •••• 4402', 'Pameran Kota', 'Cluster A', 'Rp 812 jt', 91, 'Negosiasi', 'Sales A', '2 Agu', 'WhatsApp · 3 jam lalu'),
  L('Bapak Q', '0857 •••• 7781', 'Referral', 'Cluster C', 'Rp 1,3 M', 88, 'Survey', 'Sales B', '28 Jul', 'Survey lokasi · kemarin'),
  L('Ibu N', '0821 •••• 3390', 'Google Ads', 'Cluster B', 'Rp 620 jt', 48, 'Dihubungi', 'Sales C', '25 Jul', 'Telepon tak diangkat · 6 hari'),
  L('Bapak M', '0878 •••• 5512', 'Walk-in', 'Cluster A', 'Rp 800 jt', 72, 'Dihubungi', 'Sales A', '24 Jul', 'Kirim brosur · 2 hari'),
  L('Ibu P', '0811 •••• 9087', 'Instagram', 'Cluster B', 'Rp 700 jt', 63, 'Prospek', 'Sales D', '22 Jul', 'Minta simulasi KPR · 1 hari'),
  L('Bapak R', '0819 •••• 2245', 'Meta Ads', 'Cluster B', 'Rp 640 jt', 77, 'Negosiasi', 'Sales B', '18 Jul', 'Nego harga · 9 hari'),
  L('Ibu L', '0838 •••• 6613', 'TikTok', 'Cluster C', 'Rp 1,1 M', 54, 'Baru', '—', 'Hari ini 07:12', 'Belum di-assign'),
];

export const LEAD_FILTERS = ['Status', 'Sumber', 'Sales', 'Rentang tanggal', 'Skor', 'Cluster'];

export const LEAD_DOCS = [
  { name: 'KTP', status: 'Terverifikasi', icon: 'ph-identification-card', color: 'var(--color-accent)' },
  { name: 'Slip gaji', status: 'Menunggu verifikasi', icon: 'ph-file-text', color: 'var(--color-process-yellow)' },
  { name: 'NPWP', status: 'Belum diunggah', icon: 'ph-file-dashed', color: 'color-mix(in srgb, var(--color-text) 40%, transparent)' },
];

export const TIMELINE = [
  { icon: 'ph-fire', color: 'var(--color-accent-2)', text: 'Skor naik 78 → 91 setelah survey lokasi', meta: '6 Agu 09:20 · otomatis' },
  { icon: 'ph-whatsapp-logo', color: 'var(--color-accent)', text: 'WhatsApp terkirim: simulasi KPR tipe 45/90', meta: '6 Agu 08:55 · Sales A' },
  { icon: 'ph-map-pin', color: 'var(--color-accent)', text: 'Survey lokasi Cluster A selesai — hasil: berminat Unit A-07', meta: '5 Agu 15:00 · Sales A' },
  { icon: 'ph-swap', color: 'color-mix(in srgb, var(--color-text) 45%, transparent)', text: 'Tahap berubah Prospek → Negosiasi', meta: '5 Agu 15:40 · Sales A' },
  { icon: 'ph-user-plus', color: 'color-mix(in srgb, var(--color-text) 45%, transparent)', text: 'Lead masuk dari Pameran Kota, di-assign ke Sales A', meta: '2 Agu 11:10 · round-robin' },
];

/* — pipeline — */

export interface PipeCard {
  id: number;
  nama: string;
  cluster: string;
  budget: string;
  skor: number;
  flag: string;
}

export type PipeColumns = Record<string, PipeCard[]>;

const mk = (
  id: number,
  nama: string,
  cluster: string,
  budget: string,
  skor: number,
  flag: string,
): PipeCard => ({ id, nama, cluster, budget, skor, flag });

export const INITIAL_COLUMNS: PipeColumns = {
  Baru: [mk(1, 'Bapak K', 'Cluster A', 'Rp 700–850 jt', 68, ''), mk(2, 'Ibu L', 'Cluster C', 'Rp 1,1 M', 54, '')],
  Dihubungi: [mk(3, 'Bapak M', 'Cluster A', 'Rp 800 jt', 72, ''), mk(4, 'Ibu N', 'Cluster B', 'Rp 620 jt', 48, 'Stagnan 6 hari')],
  Prospek: [mk(5, 'Bapak D', 'Cluster A', 'Rp 900 jt', 81, ''), mk(6, 'Ibu P', 'Cluster B', 'Rp 700 jt', 63, '')],
  'Survey / Presentasi': [mk(7, 'Bapak Q', 'Cluster C', 'Rp 1,3 M', 88, '')],
  Negosiasi: [mk(8, 'Ibu D', 'Cluster A', 'Rp 812 jt', 91, ''), mk(9, 'Bapak R', 'Cluster B', 'Rp 640 jt', 77, 'Stagnan 9 hari')],
  Booking: [mk(10, 'Bapak S', 'Cluster A', 'Rp 812 jt', 95, '')],
  'Closing (Akad)': [mk(11, 'Ibu T', 'Cluster C', 'Rp 1,25 M', 97, '')],
  Lost: [mk(12, 'Bapak U', 'Cluster B', 'Rp 600 jt', 30, 'KPR ditolak')],
};

export const STAGE_ACCENT: Record<string, string> = {
  Baru: 'var(--color-accent-300)',
  Dihubungi: 'var(--color-accent-400)',
  Prospek: 'var(--color-accent-500)',
  'Survey / Presentasi': 'var(--color-accent-600)',
  Negosiasi: 'var(--color-accent-700)',
  Booking: 'var(--color-process-yellow)',
  'Closing (Akad)': 'var(--color-accent-800)',
  Lost: 'var(--color-accent-2)',
};

export const STAGE_VALUE: Record<string, string> = {
  Baru: 'Rp 1,6 M',
  Dihubungi: 'Rp 1,4 M',
  Prospek: 'Rp 1,6 M',
  'Survey / Presentasi': 'Rp 1,3 M',
  Negosiasi: 'Rp 1,45 M',
  Booking: 'Rp 812 jt',
  'Closing (Akad)': 'Rp 1,25 M',
  Lost: 'Rp 600 jt',
};

/* — dashboard — */

export interface Kpi {
  label: string;
  value: string;
  delta: string;
  bar: string;
  warn?: boolean;
}

export const KPIS_SALES: Kpi[] = [
  { label: 'Lead baru hari ini', value: '6', delta: '+2', bar: '55%' },
  { label: 'Follow up jatuh tempo', value: '9', delta: '3 terlambat', bar: '75%', warn: true },
  { label: 'Booking bulan ini', value: '2', delta: 'dari 4 target', bar: '50%' },
  { label: 'Nilai pipeline aktif', value: '4,1 M', delta: '12 lead', bar: '62%' },
  { label: 'Unit tersedia', value: '38', delta: '3 cluster', bar: '40%' },
  { label: 'Pencapaian target', value: '62%', delta: '9 hari lagi', bar: '62%' },
];

export const KPIS_SUP: Kpi[] = [
  { label: 'Lead baru tim hari ini', value: '34', delta: '+9', bar: '70%' },
  { label: 'Lead belum di-follow up', value: '11', delta: '> 24 jam', bar: '85%', warn: true },
  { label: 'Booking tim bulan ini', value: '17', delta: 'dari 24 target', bar: '71%' },
  { label: 'Nilai pipeline tim', value: '38,6 M', delta: '126 lead', bar: '66%' },
  { label: 'Menunggu approval', value: '4', delta: 'diskon & perpanjangan', bar: '30%', warn: true },
  { label: 'Pencapaian target tim', value: '71%', delta: '9 hari lagi', bar: '71%' },
];

export const FUNNEL_SALES: [string, number, string][] = [
  ['Lead', 48, '100%'],
  ['Prospek', 26, '54%'],
  ['Survey / Presentasi', 12, '46%'],
  ['Booking', 5, '42%'],
  ['Akad', 2, '40%'],
];

export const FUNNEL_SUP: [string, number, string][] = [
  ['Lead', 312, '100%'],
  ['Prospek', 164, '53%'],
  ['Survey / Presentasi', 71, '43%'],
  ['Booking', 29, '41%'],
  ['Akad', 17, '59%'],
];

export const ACTIVITY = [
  { icon: 'ph-plus-circle', text: 'Sales A menambah lead Bapak K dari Pameran Kota', time: '6 mnt' },
  { icon: 'ph-swap', text: 'Sales C memindahkan Ibu D ke tahap Negosiasi', time: '22 mnt' },
  { icon: 'ph-house-line', text: 'Sales B membuat booking Unit A-07 · Cluster A', time: '1 jam' },
  { icon: 'ph-phone-outgoing', text: 'Sales A mencatat hasil follow up: minta dihubungi lagi', time: '2 jam' },
  { icon: 'ph-user-switch', text: 'Supervisor memindahkan 5 lead Instagram ke Sales D', time: '3 jam' },
];

export const LEADERBOARD = (
  [
    ['1', 'Sales B', '6', 'Rp 4,8 M', '118%', 'tag-accent'],
    ['2', 'Sales A', '4', 'Rp 3,1 M', '96%', 'tag-accent'],
    ['3', 'Sales D', '3', 'Rp 2,4 M', '74%', 'tag-neutral'],
    ['4', 'Sales C', '2', 'Rp 1,7 M', '52%', 'tag-neutral'],
    ['5', 'Sales E', '2', 'Rp 1,5 M', '48%', 'tag-accent-2'],
  ] as const
).map((r) => ({ rank: r[0], name: r[1], booking: r[2], value: r[3], pct: r[4], tagClass: r[5] }));

/* — follow up — */

export const FU_GROUPS = [
  {
    name: 'Terlambat',
    color: 'var(--color-accent-2-700)',
    count: '3 lead',
    items: [
      { nama: 'Ibu N', cluster: 'Cluster B', skor: '48 Dingin', note: 'Minta ditelepon setelah gajian', due: '3 hari lalu', icon: 'ph-phone-x' },
      { nama: 'Bapak R', cluster: 'Cluster B', skor: '77 Hot', note: 'Nego harga, tunggu approval diskon', due: '2 hari lalu', icon: 'ph-currency-circle-dollar' },
      { nama: 'Bapak V', cluster: 'Cluster A', skor: '55 Hangat', note: 'Belum sempat dihubungi sejak pameran', due: '1 hari lalu', icon: 'ph-whatsapp-logo' },
    ],
  },
  {
    name: 'Hari ini',
    color: 'var(--color-accent-700)',
    count: '4 lead',
    items: [
      { nama: 'Ibu D', cluster: 'Cluster A', skor: '91 Hot', note: 'Kirim simulasi KPR bank rekanan', due: '10:00', icon: 'ph-calculator' },
      { nama: 'Bapak K', cluster: 'Cluster A', skor: '68 Hangat', note: 'Lead baru dari Meta Ads — respons < 15 menit', due: 'Sekarang', icon: 'ph-fire' },
      { nama: 'Bapak Q', cluster: 'Cluster C', skor: '88 Hot', note: 'Konfirmasi hasil survey lokasi', due: '14:30', icon: 'ph-map-pin' },
      { nama: 'Ibu P', cluster: 'Cluster B', skor: '63 Hangat', note: 'Kirim brosur tipe 36/72', due: '16:00', icon: 'ph-file-pdf' },
    ],
  },
  {
    name: 'Mendatang',
    color: 'color-mix(in srgb, var(--color-text) 45%, transparent)',
    count: '6 lead',
    items: [
      { nama: 'Bapak M', cluster: 'Cluster A', skor: '72 Hangat', note: 'Tunggu keputusan pasangan', due: '8 Agu', icon: 'ph-clock' },
      { nama: 'Ibu L', cluster: 'Cluster C', skor: '54 Hangat', note: 'Baru bertanya, belum di-assign', due: '9 Agu', icon: 'ph-user-plus' },
    ],
  },
];

/* — inventory — */

export const CLUSTERS = [
  { name: 'Cluster A', loc: 'Sektor 1 · 4,2 ha', price: 'Rp 780 jt – 1,1 M', status: 'Aktif', tagClass: 'tag-accent', sold: '52', booked: '9', free: '19', wSold: '65%', wBooked: '11%', wFree: '24%', slotId: 'cluster-a', slotHint: 'Foto / render Cluster A' },
  { name: 'Cluster B', loc: 'Sektor 2 · 2,8 ha', price: 'Rp 600 jt – 720 jt', status: 'Soft launch', tagClass: 'tag-accent-2', sold: '18', booked: '6', free: '36', wSold: '30%', wBooked: '10%', wFree: '60%', slotId: 'cluster-b', slotHint: 'Foto / render Cluster B' },
  { name: 'Cluster C', loc: 'Sektor 4 · 5,1 ha', price: 'Rp 1,05 M – 1,4 M', status: 'Aktif', tagClass: 'tag-accent', sold: '71', booked: '4', free: '25', wSold: '71%', wBooked: '4%', wFree: '25%', slotId: 'cluster-c', slotHint: 'Foto / render Cluster C' },
];

export const UNIT_TYPES = [
  { name: '36/72', lt: '72 m²', lb: '36 m²', price: 'Rp 620 jt', n: '64', free: '12' },
  { name: '45/90', lt: '90 m²', lb: '45 m²', price: 'Rp 790 jt', n: '88', free: '19' },
  { name: '60/120', lt: '120 m²', lb: '60 m²', price: 'Rp 1,05 M', n: '62', free: '5' },
  { name: '75/150', lt: '150 m²', lb: '75 m²', price: 'Rp 1,38 M', n: '26', free: '2' },
];

/** Status of the 40 kavling on the Cluster A siteplan, in grid order. */
export const KAV_STATUS: UnitStatus[] = [
  'Tersedia', 'Tersedia', 'Booked', 'Terjual', 'Tersedia', 'Hold', 'Tersedia', 'Terjual',
  'Tersedia', 'Booked', 'Tersedia', 'Tersedia', 'Terjual', 'Tersedia', 'Tidak dijual', 'Tersedia',
  'Booked', 'Tersedia', 'Terjual', 'Tersedia', 'Tersedia', 'Hold', 'Tersedia', 'Booked',
  'Tersedia', 'Terjual', 'Tersedia', 'Tersedia', 'Tersedia', 'Tidak dijual', 'Booked', 'Tersedia',
  'Terjual', 'Tersedia', 'Tersedia', 'Tersedia', 'Hold', 'Booked', 'Tersedia', 'Terjual',
];

export const kavCode = (i: number) => 'A-' + String(i + 1).padStart(2, '0');

/* — lead assignment — */

export const POOL = [
  { nama: 'Ibu L', meta: 'TikTok · Cluster C · Rp 1,1 M', skor: '54', age: '2 jam', old: false },
  { nama: 'Bapak W', meta: 'Meta Ads · Cluster A · Rp 800 jt', skor: '71', age: '3 jam', old: false },
  { nama: 'Ibu X', meta: 'Walk-in · Cluster B · Rp 650 jt', skor: '44', age: '5 jam', old: true },
  { nama: 'Bapak Y', meta: 'Referral · Cluster C · Rp 1,25 M', skor: '86', age: '6 jam', old: true },
  { nama: 'Ibu Z', meta: 'Google Ads · Cluster A · Rp 780 jt', skor: '62', age: '9 jam', old: true },
  { nama: 'Bapak AA', meta: 'Instagram · Cluster B · Rp 700 jt', skor: '58', age: '11 jam', old: true },
];

export const SALES_LOAD = [
  { name: 'Sales A', initial: 'SA', meta: 'Cluster A · SLA respons 12 mnt', load: '18', cap: '25', bar: '72%' },
  { name: 'Sales B', initial: 'SB', meta: 'Cluster C · SLA respons 9 mnt', load: '24', cap: '25', bar: '96%' },
  { name: 'Sales C', initial: 'SC', meta: 'Cluster B · SLA respons 31 mnt', load: '11', cap: '25', bar: '44%' },
  { name: 'Sales D', initial: 'SD', meta: 'Cluster B · SLA respons 17 mnt', load: '15', cap: '25', bar: '60%' },
  { name: 'Sales E', initial: 'SE', meta: 'Cluster A · SLA respons 22 mnt', load: '8', cap: '25', bar: '32%' },
];

export const ASSIGN_LOG = [
  'Supervisor → Sales D · 5 lead Instagram · 6 Agu 08:12 · aturan otomatis',
  'Sistem → kolam · 3 lead tidak disentuh 4 jam · 5 Agu 19:40',
  'Supervisor → Sales B · Bapak Q · 4 Agu 10:05 · permintaan sales',
];

/* — misc — */

export const TODAY = 'Kamis, 6 Agustus 2026';

export const AVAIL_FILTERS = ['Cluster A', 'Semua tipe', 'Semua harga', 'Semua status'];
