'use client';

import Link from 'next/link';
import { use } from 'react';
import { useApp } from '@/lib/app-state';
import { LEAD_DOCS } from '@/lib/data';
import { leadAt, leadProfile } from '@/lib/lead';
import Icon from '@/components/Icon';
import { ContactButtons, LeadTimeline } from '@/components/LeadContact';

const MUTED = 'color-mix(in srgb, var(--color-text) 60%, transparent)';

/** Detail lead, alternatif "Halaman penuh". */
export default function LeadDetailScreen({ params }: { params: Promise<{ index: string }> }) {
  const { index } = use(params);
  const { setDialog, leads } = useApp();
  const lead = leadAt(Number(index), leads);

  return (
    <div style={{ maxWidth: 1060 }}>
      <Link href="/leads" className="btn btn-ghost" style={{ marginBottom: 14 }}>
        <Icon name="ph-arrow-left" />
        Kembali ke All Leads
      </Link>

      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 20, flexWrap: 'wrap', marginBottom: 6 }}>
        <div>
          <h2 style={{ fontSize: 32, margin: 0 }}>{lead.nama}</h2>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 8, fontSize: 13.5, color: MUTED }}>
            <span className={`tag ${lead.skorClass}`}>
              {lead.skor} {lead.label}
            </span>
            <span>{lead.status}</span>
            <span>·</span>
            <span>{lead.sumber}</span>
            <span>·</span>
            <span>Sales {lead.salesShort}</span>
          </div>
        </div>
        <div style={{ marginLeft: 'auto', display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <ContactButtons lead={lead} />
          <button type="button" onClick={() => setDialog(true)} className="btn btn-primary">
            <Icon name="ph-house-line" />
            Konversi ke Booking
          </button>
        </div>
      </div>

      <div className="hr" />

      <div style={{ display: 'grid', gridTemplateColumns: '1.1fr 1fr', gap: 44 }}>
        <section>
          <h5 style={{ marginBottom: 12 }}>Riwayat aktivitas</h5>
          <LeadTimeline lead={lead} />
        </section>

        <section>
          <h5 style={{ marginBottom: 12 }}>Profil</h5>
          <table className="table">
            <tbody>
              {leadProfile(lead).map((p) => (
                <tr key={p.k}>
                  <td style={{ width: '40%', color: 'color-mix(in srgb, var(--color-text) 55%, transparent)', fontSize: 13 }}>
                    {p.k}
                  </td>
                  <td style={{ fontSize: 13.5 }}>{p.v}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <h5 style={{ margin: '26px 0 12px' }}>Dokumen</h5>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {LEAD_DOCS.map((d) => (
              <div
                key={d.name}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  padding: '9px 12px',
                  background: 'var(--color-surface)',
                  borderRadius: 2,
                  fontSize: 13,
                }}
              >
                <Icon name={d.icon} style={{ fontSize: 17, color: d.color }} />
                {d.name}
                <span style={{ marginLeft: 'auto', fontSize: 11.5, color: 'color-mix(in srgb, var(--color-text) 55%, transparent)' }}>
                  {d.status}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
