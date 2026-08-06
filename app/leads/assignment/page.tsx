'use client';

import { useApp } from '@/lib/app-state';
import { ASSIGN_LOG, POOL, SALES_LOAD, skorTag } from '@/lib/data';
import Icon from '@/components/Icon';

const MUTED = 'color-mix(in srgb, var(--color-text) 55%, transparent)';

/** Supervisor screen: the unassigned pool on the left, sales workload right. */
export default function AssignmentScreen() {
  const { flash } = useApp();

  const pool = POOL.map((p, i) => ({
    ...p,
    skorClass: skorTag(Number(p.skor)),
    check: i < 2 ? 'ph-check-square' : 'ph-square',
    ageColor: p.old ? 'var(--color-accent-2-700)' : MUTED,
  }));

  const salesLoad = SALES_LOAD.map((x) => ({
    ...x,
    barColor: parseInt(x.bar) > 90 ? 'var(--color-accent-2)' : 'var(--color-accent)',
  }));

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 40, alignItems: 'start' }}>
      <section>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, marginBottom: 4 }}>
          <h4 style={{ margin: 0 }}>Kolam lead belum ter-assign</h4>
          <span style={{ fontSize: 12.5, color: MUTED }}>14 lead</span>
        </div>
        <p style={{ fontSize: 12.5, color: MUTED }}>
          Lead yang tidak disentuh dalam 4 jam otomatis kembali ke kolam ini.
        </p>

        <div style={{ display: 'flex', gap: 8, margin: '14px 0' }}>
          <button
            type="button"
            onClick={() => flash('14 lead dibagi round-robin ke 5 sales')}
            className="btn btn-primary"
          >
            <Icon name="ph-shuffle" />
            Bagi otomatis (round-robin)
          </button>
          <button
            type="button"
            onClick={() => flash('Aturan: lead Cluster A → Tim A; lead Instagram → Sales D')}
            className="btn btn-secondary"
          >
            Atur aturan
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column' }}>
          {pool.map((p) => (
            <div
              key={p.nama}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                padding: '11px 4px',
                borderBottom: '1px solid color-mix(in srgb, var(--color-text) 8%, transparent)',
              }}
            >
              <Icon name={p.check} style={{ fontSize: 16, opacity: 0.55 }} />
              <span>
                <span style={{ display: 'block', fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: 14 }}>
                  {p.nama}
                </span>
                <span style={{ display: 'block', fontSize: 11.5, color: MUTED }}>{p.meta}</span>
              </span>
              <span className={`tag ${p.skorClass}`} style={{ marginLeft: 'auto' }}>
                {p.skor}
              </span>
              <span style={{ fontSize: 12, color: p.ageColor, width: 74, textAlign: 'right' }}>{p.age}</span>
            </div>
          ))}
        </div>
      </section>

      <section>
        <h4 style={{ margin: '0 0 4px' }}>Beban kerja sales</h4>
        <p style={{ fontSize: 12.5, color: MUTED }}>
          Tarik lead ke sales, atau pilih beberapa lead lalu tekan Assign.
        </p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 14 }}>
          {salesLoad.map((s) => (
            <div
              key={s.name}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 14,
                padding: '13px 15px',
                background: 'var(--color-surface)',
                borderRadius: 2,
              }}
            >
              <span
                style={{
                  width: 32,
                  height: 32,
                  flex: 'none',
                  display: 'grid',
                  placeItems: 'center',
                  borderRadius: '50%',
                  fontSize: 12,
                  fontFamily: 'var(--font-heading)',
                  fontWeight: 600,
                  background: 'var(--color-accent-200)',
                  color: 'var(--color-accent-800)',
                }}
              >
                {s.initial}
              </span>
              <span style={{ flex: 1 }}>
                <span style={{ display: 'block', fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: 14 }}>
                  {s.name}
                </span>
                <span style={{ display: 'block', fontSize: 11.5, color: MUTED }}>{s.meta}</span>
                <span
                  style={{
                    display: 'block',
                    height: 4,
                    marginTop: 7,
                    background: 'color-mix(in srgb, var(--color-text) 10%, transparent)',
                  }}
                >
                  <span style={{ display: 'block', height: 4, width: s.bar, background: s.barColor }} />
                </span>
              </span>
              <span style={{ textAlign: 'right', width: 78 }}>
                <span style={{ display: 'block', fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: 17 }}>
                  {s.load}
                </span>
                <span style={{ display: 'block', fontSize: 11, color: MUTED }}>kapasitas {s.cap}</span>
              </span>
              <button
                type="button"
                onClick={() => flash('2 lead di-assign ke ' + s.name + ' · riwayat tersimpan')}
                className="btn btn-secondary"
              >
                Assign
              </button>
            </div>
          ))}
        </div>

        <h5 style={{ margin: '26px 0 10px' }}>Riwayat assignment</h5>
        <div
          style={{
            fontSize: 13,
            color: 'color-mix(in srgb, var(--color-text) 65%, transparent)',
            display: 'flex',
            flexDirection: 'column',
            gap: 7,
          }}
        >
          {ASSIGN_LOG.map((a) => (
            <div key={a}>{a}</div>
          ))}
        </div>
      </section>
    </div>
  );
}
