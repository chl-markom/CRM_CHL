import { LEADS, skorLabel, skorTag, type Lead } from './data';

export interface LeadView extends Lead {
  skorClass: string;
  label: string;
  salesShort: string;
}

/** The lead behind the drawer / detail page; index 1 (Ibu D) is the default. */
export function leadAt(i: number | null | undefined): LeadView {
  const active = LEADS[i == null || !LEADS[i] ? 1 : i];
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
