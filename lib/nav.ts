/**
 * The navigation structure is LOCKED by PRD v2.0 §4 — twelve top-level
 * items, no additions or removals without updating the PRD first.
 * Modules outside Fase 1 keep their skeleton in the sidebar (marked F2/F3)
 * and route to the "belum digambar" screen.
 */

export interface NavSub {
  label: string;
  href: string;
}

export interface NavItem {
  id: string;
  label: string;
  icon: string;
  href?: string;
  phase?: 'F2' | 'F3';
  /**
   * Bila `'manager'`, menu ini hilang dari sidebar seorang sales *dan*
   * rutenya ditolak `middleware.ts`. Menyembunyikan tanpa menolak hanya
   * memindahkan menu dari mata ke bilah alamat.
   */
  akses?: 'manager';
  sub?: NavSub[];
}

export const NAV: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: 'ph-gauge', href: '/dashboard' },
  {
    id: 'leads',
    label: 'Leads',
    icon: 'ph-users-three',
    sub: [
      { label: 'All Leads', href: '/leads' },
      { label: 'Pipeline', href: '/leads/pipeline' },
      { label: 'Lead Assignment', href: '/leads/assignment' },
      { label: 'Lead Scoring', href: '/leads/scoring' },
    ],
  },
  {
    id: 'sales',
    label: 'Sales',
    icon: 'ph-phone-call',
    sub: [
      { label: 'Follow Up', href: '/sales/followup' },
      { label: 'Appointment', href: '/sales/appointment' },
      { label: 'Activities', href: '/sales/activities' },
      { label: 'Tasks', href: '/sales/tasks' },
    ],
  },
  {
    id: 'inventory',
    label: 'Inventory',
    icon: 'ph-buildings',
    sub: [
      { label: 'Cluster', href: '/inventory/cluster' },
      { label: 'Unit', href: '/inventory/unit' },
      { label: 'Availability', href: '/inventory/availability' },
    ],
  },
  {
    id: 'transaction',
    label: 'Transaction',
    icon: 'ph-receipt',
    phase: 'F2',
    sub: [
      { label: 'Booking', href: '/transaction/booking' },
      { label: 'SPK', href: '/transaction/spk' },
      { label: 'KPR', href: '/transaction/kpr' },
      { label: 'Akad', href: '/transaction/akad' },
      { label: 'Handover', href: '/transaction/handover' },
    ],
  },
  {
    id: 'customer',
    label: 'Customer',
    icon: 'ph-user-circle',
    phase: 'F2',
    sub: [
      { label: 'Database', href: '/customer/database' },
      { label: 'Documents', href: '/customer/documents' },
      { label: 'Payments', href: '/customer/payments' },
      { label: 'Communication', href: '/customer/communication' },
    ],
  },
  {
    id: 'marketing',
    label: 'Marketing',
    icon: 'ph-megaphone',
    phase: 'F3',
    akses: 'manager',
    sub: [
      { label: 'Campaign', href: '/marketing/campaign' },
      { label: 'Lead Source', href: '/marketing/lead-source' },
      { label: 'Attribution', href: '/marketing/attribution' },
      { label: 'Performance', href: '/marketing/performance' },
    ],
  },
  {
    id: 'analytics',
    label: 'Analytics',
    icon: 'ph-chart-line-up',
    phase: 'F2',
    akses: 'manager',
    sub: [
      { label: 'Funnel', href: '/analytics/funnel' },
      { label: 'Sales Report', href: '/analytics/sales-report' },
      { label: 'Revenue', href: '/analytics/revenue' },
      { label: 'Forecast', href: '/analytics/forecast' },
    ],
  },
  { id: 'automation', label: 'Automation', icon: 'ph-lightning', href: '/automation', phase: 'F3', akses: 'manager' },
  { id: 'notifications', label: 'Notifications', icon: 'ph-bell', href: '/notifications' },
  { id: 'users', label: 'User Management', icon: 'ph-user-gear', href: '/users', akses: 'manager' },
  { id: 'settings', label: 'Settings', icon: 'ph-gear', href: '/settings', akses: 'manager' },
];

/** Topbar breadcrumb + title, per route. */
export const TITLES: Record<string, [string, string]> = {
  '/': ['Catatan', 'Asumsi & konteks desain'],
  '/dashboard': ['Dashboard', 'Ringkasan hari ini'],
  '/leads': ['Leads', 'All Leads'],
  '/leads/pipeline': ['Leads', 'Pipeline'],
  '/leads/assignment': ['Leads', 'Lead Assignment'],
  '/sales/followup': ['Sales', 'Follow Up'],
  '/inventory/cluster': ['Inventory', 'Cluster'],
  '/inventory/unit': ['Inventory', 'Unit'],
  '/inventory/availability': ['Inventory', 'Availability'],
  '/mobile': ['Sales di lapangan', 'Tampilan HP'],
  '/states': ['Pola umum', 'Empty · Loading · Error'],
  // Modulnya tetap bertanda F2 di sidebar — Documents, Payments, dan
  // Communication belum digambar. Layar Database dikerjakan lebih dulu karena
  // ia yang menyimpan datanya.
  '/leads/scoring': ['Leads', 'Lead Scoring'],
  '/sales/appointment': ['Sales', 'Appointment'],
  '/sales/activities': ['Sales', 'Activities'],
  '/sales/tasks': ['Sales', 'Tasks'],
  '/transaction/booking': ['Transaction', 'Booking'],
  '/transaction/spk': ['Transaction', 'SPK'],
  '/transaction/kpr': ['Transaction', 'KPR'],
  '/transaction/akad': ['Transaction', 'Akad'],
  '/transaction/handover': ['Transaction', 'Handover'],
  '/customer/database': ['Customer', 'Database'],
  '/customer/documents': ['Customer', 'Documents'],
  '/customer/payments': ['Customer', 'Payments'],
  '/customer/communication': ['Customer', 'Communication'],
  '/marketing/campaign': ['Marketing', 'Campaign'],
  '/marketing/lead-source': ['Marketing', 'Lead Source'],
  '/marketing/attribution': ['Marketing', 'Attribution'],
  '/marketing/performance': ['Marketing', 'Performance'],
  '/analytics/funnel': ['Analytics', 'Funnel'],
  '/analytics/sales-report': ['Analytics', 'Sales Report'],
  '/analytics/revenue': ['Analytics', 'Revenue'],
  '/analytics/forecast': ['Analytics', 'Forecast'],
  '/automation': ['Automation', 'Aturan otomatis'],
  '/notifications': ['Notifications', 'Yang perlu ditindaklanjuti'],
  '/users': ['User Management', 'Pengguna & peran'],
  '/settings': ['Settings', 'Pengaturan aplikasi'],
  // Layar operasional, di luar dua belas menu yang dikunci PRD §4 — sengaja
  // tidak dipasang di sidebar, dicapai lewat URL atau tautan di layar catatan.
  '/setup': ['Operasional', 'Status layanan'],
};

export const LEAD_DETAIL_TITLE: [string, string] = ['Leads', 'Detail Lead'];
export const SOON_TITLE: [string, string] = ['Fase berikutnya', 'Belum digambar'];

export function titleFor(pathname: string): [string, string] {
  if (TITLES[pathname]) return TITLES[pathname];
  if (pathname.startsWith('/leads/detail')) return LEAD_DETAIL_TITLE;
  return SOON_TITLE;
}

/* — hak akses per rute — */

/**
 * Awalan rute yang hanya boleh dibuka manajer, dikumpulkan dari `NAV` supaya
 * daftar menu tetap jadi satu-satunya tempat aturannya ditulis. Menandai sebuah
 * menu `akses: 'manager'` sudah cukup — sidebar, middleware, dan halamannya
 * membaca daftar yang sama ini.
 */
export const RUTE_MANAJER: string[] = [
  ...NAV.flatMap((item) =>
    item.akses !== 'manager' ? [] : item.sub ? item.sub.map((s) => s.href) : item.href ? [item.href] : [],
  ),
  // Di luar dua belas menu: layar operasional yang memperlihatkan variabel
  // lingkungan dan tombol penyiapan database.
  '/setup',
];

/** Apakah `pathname` termasuk rute yang dibatasi. Cocok persis atau sebagai awalan segmen. */
export function rutePerluManajer(pathname: string): boolean {
  return RUTE_MANAJER.some((r) => pathname === r || pathname.startsWith(`${r}/`));
}

/** Menu yang pantas ditampilkan untuk sebuah hak akses. */
export function navUntuk(akses: 'manager' | 'sales'): NavItem[] {
  return akses === 'manager' ? NAV : NAV.filter((item) => item.akses !== 'manager');
}
