'use client';

import { useRouter } from 'next/navigation';
import { useApp } from '@/lib/app-state';
import { CLUSTERS, UNIT_TYPES } from '@/lib/data';
import Icon from '@/components/Icon';
import ImageSlot from '@/components/ImageSlot';

const MUTED = 'color-mix(in srgb, var(--color-text) 55%, transparent)';

export default function ClusterScreen() {
  const router = useRouter();
  const { flash } = useApp();

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20 }}>
        <div style={{ fontSize: 13.5, color: 'color-mix(in srgb, var(--color-text) 60%, transparent)' }}>
          3 cluster aktif · 240 unit · 38 tersedia
        </div>
        <button
          type="button"
          onClick={() => flash('Form cluster baru')}
          className="btn btn-primary"
          style={{ marginLeft: 'auto' }}
        >
          <Icon name="ph-plus" />
          Tambah cluster
        </button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 20 }}>
        {CLUSTERS.map((c) => (
          <div key={c.name} className="card elev-sm" style={{ gap: 0, padding: 0, overflow: 'hidden' }}>
            <div style={{ position: 'relative', height: 150 }}>
              <ImageSlot id={c.slotId} placeholder={c.slotHint} />
            </div>
            <div style={{ padding: 15 }}>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
                <span className="card-title">{c.name}</span>
                <span className={`tag ${c.tagClass}`} style={{ marginLeft: 'auto' }}>
                  {c.status}
                </span>
              </div>
              <div style={{ fontSize: 12.5, color: MUTED, marginTop: 2 }}>
                {c.loc} · {c.price}
              </div>

              {/* Sold / booked / available as one stacked rule — terjual magenta,
                  booked process yellow, tersedia cyan. */}
              <div style={{ display: 'flex', gap: 1, marginTop: 14, height: 8, background: 'var(--color-divider)' }}>
                <span style={{ width: c.wSold, background: 'var(--color-accent-2)' }} />
                <span style={{ width: c.wBooked, background: 'var(--color-process-yellow)' }} />
                <span style={{ width: c.wFree, background: 'var(--color-accent)' }} />
              </div>
              <div style={{ display: 'flex', gap: 14, marginTop: 10, fontSize: 12 }}>
                <span>
                  Terjual <b>{c.sold}</b>
                </span>
                <span>
                  Booked <b>{c.booked}</b>
                </span>
                <span>
                  Tersedia <b>{c.free}</b>
                </span>
              </div>

              <div style={{ display: 'flex', gap: 8, marginTop: 15 }}>
                <button
                  type="button"
                  onClick={() => router.push('/inventory/availability')}
                  className="btn btn-secondary"
                  style={{ flex: 1 }}
                >
                  Availability
                </button>
                <button
                  type="button"
                  onClick={() => flash('Brosur ' + c.name + ' diunduh (PDF)')}
                  className="btn btn-secondary btn-icon"
                  title="Unduh brosur"
                >
                  <Icon name="ph-file-pdf" style={{ fontSize: 16 }} />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      <h5 style={{ margin: '34px 0 12px' }}>Tipe unit &amp; daftar harga — Cluster A</h5>
      <table className="table" style={{ maxWidth: 820 }}>
        <thead>
          <tr>
            <th>Tipe</th>
            <th style={{ textAlign: 'right' }}>Luas tanah</th>
            <th style={{ textAlign: 'right' }}>Luas bangunan</th>
            <th style={{ textAlign: 'right' }}>Harga dasar</th>
            <th style={{ textAlign: 'right' }}>Unit</th>
            <th style={{ textAlign: 'right' }}>Tersedia</th>
          </tr>
        </thead>
        <tbody>
          {UNIT_TYPES.map((t) => (
            <tr key={t.name}>
              <td style={{ fontFamily: 'var(--font-heading)', fontWeight: 600 }}>{t.name}</td>
              <td style={{ textAlign: 'right' }}>{t.lt}</td>
              <td style={{ textAlign: 'right' }}>{t.lb}</td>
              <td style={{ textAlign: 'right' }}>{t.price}</td>
              <td style={{ textAlign: 'right' }}>{t.n}</td>
              <td style={{ textAlign: 'right' }}>{t.free}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
