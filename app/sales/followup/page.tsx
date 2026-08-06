'use client';

import { useApp } from '@/lib/app-state';
import { FU_GROUPS } from '@/lib/data';
import Icon from '@/components/Icon';

const MUTED = 'color-mix(in srgb, var(--color-text) 55%, transparent)';

/** The sales rep's daily working screen (PRD §5.3). */
export default function FollowUpScreen() {
  const { flash } = useApp();

  return (
    <div style={{ maxWidth: 1000 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 22 }}>
        <div style={{ fontSize: 13.5, color: 'color-mix(in srgb, var(--color-text) 60%, transparent)' }}>
          Layar kerja harian. Satu klik untuk mencatat hasil sekaligus menjadwalkan follow up berikutnya.
        </div>
        <button
          type="button"
          onClick={() => flash('Jadwal follow up baru dibuat')}
          className="btn btn-primary"
          style={{ marginLeft: 'auto' }}
        >
          <Icon name="ph-plus" />
          Jadwalkan follow up
        </button>
      </div>

      {FU_GROUPS.map((g) => (
        <section key={g.name} style={{ marginBottom: 32 }}>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, paddingBottom: 9, borderBottom: `2px solid ${g.color}` }}>
            <h5 style={{ margin: 0, color: g.color }}>{g.name}</h5>
            <span style={{ fontSize: 12.5, color: MUTED }}>{g.count}</span>
          </div>

          {g.items.map((i) => {
            const late = g.name === 'Terlambat';
            return (
              <div
                key={i.nama}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 16,
                  padding: '14px 4px',
                  borderBottom: '1px solid color-mix(in srgb, var(--color-text) 8%, transparent)',
                }}
              >
                <Icon
                  name={i.icon}
                  style={{ fontSize: 19, flex: 'none', color: late ? 'var(--color-accent-2)' : 'var(--color-accent)' }}
                />
                <span style={{ width: 170, flex: 'none' }}>
                  <span style={{ display: 'block', fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: 14.5 }}>
                    {i.nama}
                  </span>
                  <span style={{ display: 'block', fontSize: 11.5, color: MUTED }}>
                    {i.cluster} · {i.skor}
                  </span>
                </span>
                <span style={{ flex: 1, fontSize: 13, color: 'color-mix(in srgb, var(--color-text) 70%, transparent)' }}>
                  “{i.note}”
                </span>
                <span style={{ width: 96, flex: 'none', fontSize: 12, color: late ? 'var(--color-accent-2-700)' : MUTED }}>
                  {i.due}
                </span>
                <span style={{ display: 'flex', gap: 6, flex: 'none' }}>
                  <button
                    type="button"
                    onClick={() => flash('Template WhatsApp dibuka — variabel nama, cluster, harga terisi otomatis')}
                    className="btn btn-secondary btn-icon"
                    title="Kirim WhatsApp dari template"
                  >
                    <Icon name="ph-whatsapp-logo" style={{ fontSize: 16 }} />
                  </button>
                  <button
                    type="button"
                    onClick={() => flash('Panggilan dimulai · aktivitas dicatat otomatis')}
                    className="btn btn-secondary btn-icon"
                    title="Telepon"
                  >
                    <Icon name="ph-phone" style={{ fontSize: 16 }} />
                  </button>
                  <button
                    type="button"
                    onClick={() => flash('Hasil dicatat · follow up berikutnya dijadwalkan 2 hari lagi')}
                    className="btn btn-primary"
                    style={{ fontSize: 13 }}
                  >
                    Catat hasil
                  </button>
                </span>
              </div>
            );
          })}
        </section>
      ))}
    </div>
  );
}
