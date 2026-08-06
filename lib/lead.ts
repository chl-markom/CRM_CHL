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
