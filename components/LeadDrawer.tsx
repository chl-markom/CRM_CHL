'use client';

import { useRouter } from 'next/navigation';
import { useApp } from '@/lib/app-state';
import { TIMELINE } from '@/lib/data';
import { leadAt, leadProfile } from '@/lib/lead';
import Icon from './Icon';

/** Detail lead, alternatif "Panel samping" — keeps the list in context. */
export default function LeadDrawer() {
  const router = useRouter();
  const { drawer, setDrawer, setDialog, flash } = useApp();
  const lead = leadAt(drawer);
  const close = () => setDrawer(null);

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 20,
        display: 'flex',
        justifyContent: 'flex-end',
        background: 'color-mix(in srgb, var(--color-neutral-900) 34%, transparent)',
      }}
    >
      <div onClick={close} style={{ flex: 1 }} />
      <div
        style={{
          width: 440,
          maxWidth: '92vw',
          height: '100%',
          overflowY: 'auto',
          padding: 24,
          background: 'var(--color-bg)',
          boxShadow: 'var(--shadow-lg)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
          <div>
            <h4 style={{ margin: '0 0 6px' }}>{lead.nama}</h4>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                fontSize: 12.5,
                color: 'color-mix(in srgb, var(--color-text) 60%, transparent)',
              }}
            >
              <span className={`tag ${lead.skorClass}`}>
                {lead.skor} {lead.label}
              </span>
              {lead.status} · {lead.sumber}
            </div>
          </div>
          <button type="button" onClick={close} className="btn btn-secondary btn-icon" style={{ marginLeft: 'auto' }}>
            <Icon name="ph-x" style={{ fontSize: 16 }} />
          </button>
        </div>

        <div style={{ display: 'flex', gap: 8, margin: '18px 0' }}>
          <button type="button" onClick={() => flash('Template WhatsApp dibuka')} className="btn btn-secondary" style={{ flex: 1 }}>
            <Icon name="ph-whatsapp-logo" />
            WhatsApp
          </button>
          <button type="button" onClick={() => flash('Panggilan dimulai · aktivitas dicatat')} className="btn btn-secondary" style={{ flex: 1 }}>
            <Icon name="ph-phone" />
            Telepon
          </button>
        </div>

        <button type="button" onClick={() => setDialog(true)} className="btn btn-primary btn-block" style={{ marginBottom: 20 }}>
          <Icon name="ph-house-line" />
          Konversi ke Booking
        </button>

        <h6 style={{ marginBottom: 8 }}>Profil</h6>
        <table className="table" style={{ marginBottom: 22 }}>
          <tbody>
            {leadProfile(lead).map((p) => (
              <tr key={p.k}>
                <td style={{ width: '42%', color: 'color-mix(in srgb, var(--color-text) 55%, transparent)', fontSize: 12.5 }}>
                  {p.k}
                </td>
                <td style={{ fontSize: 13 }}>{p.v}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <h6 style={{ marginBottom: 10 }}>Timeline</h6>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          {TIMELINE.map((tl) => (
            <div key={tl.text} style={{ display: 'flex', gap: 12, paddingBottom: 16 }}>
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', flex: 'none' }}>
                <Icon name={tl.icon} style={{ fontSize: 17, color: tl.color }} />
                <span style={{ flex: 1, width: 1, background: 'var(--color-divider)', marginTop: 5 }} />
              </div>
              <div>
                <div style={{ fontSize: 13.5 }}>{tl.text}</div>
                <div style={{ fontSize: 11, color: 'color-mix(in srgb, var(--color-text) 50%, transparent)' }}>{tl.meta}</div>
              </div>
            </div>
          ))}
        </div>

        <a
          href={`/leads/detail/${drawer ?? 1}`}
          onClick={(e) => {
            e.preventDefault();
            router.push(`/leads/detail/${drawer ?? 1}`);
          }}
          style={{ fontSize: 13 }}
        >
          Buka halaman penuh lead ini →
        </a>
      </div>
    </div>
  );
}
