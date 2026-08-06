'use client';

import { useApp } from '@/lib/app-state';
import { useInventory } from '@/lib/use-inventory';
import { ringkasCluster } from '@/lib/inventory';
import { rupiah } from '@/lib/customer';
import { toCsv, unduhCsv } from '@/lib/csv';
import Icon from '@/components/Icon';
import ImageSlot from '@/components/ImageSlot';

const MUTED = 'color-mix(in srgb, var(--color-text) 55%, transparent)';
const FAINT = 'color-mix(in srgb, var(--color-text) 40%, transparent)';

/**
 * Cluster — kelompok terbesar dalam inventaris.
 *
 * Angka terjual/booked/tersedia dihitung dari kavling, bukan dibaca dari kolom
 * di baris cluster. Menyimpannya di dua tempat berarti menunggu keduanya
 * berbeda, dan yang salah biasanya yang ditampilkan.
 */
export default function ClusterScreen() {
  const { flash } = useApp();
  const { clusters, units, source, reason, loading } = useInventory();

  function eksporCluster() {
    const isi = toCsv(
      ['Cluster', 'Lokasi', 'Luas', 'Status', 'Harga min', 'Harga maks', 'Total kavling', 'Tersedia', 'Booked', 'Terjual', 'Nilai terjual'],
      clusters.map((c) => {
        const r = ringkasCluster(units.filter((u) => u.cluster === c.nama));
        return [c.nama, c.lokasi, c.luas, c.status, c.hargaMin, c.hargaMax, r.total, r.tersedia, r.booked, r.terjual, r.nilaiTerjual];
      }),
    );
    unduhCsv(`clusters-${new Date().toISOString().slice(0, 10)}.csv`, isi);
    flash(`${clusters.length} cluster diekspor ke CSV`);
  }

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 18 }}>
        <div style={{ fontSize: 13.5, color: MUTED }}>
          Ketersediaan tiap cluster dihitung langsung dari kavlingnya.
        </div>
        <button type="button" onClick={eksporCluster} className="btn btn-secondary" style={{ marginLeft: 'auto' }}>
          <Icon name="ph-download-simple" />
          Ekspor
        </button>
        <span style={{ fontSize: 12.5, color: MUTED }}>
          {source === 'neon' ? `${units.length} kavling · dari Neon` : 'data contoh'}
        </span>
      </div>

      {source === 'placeholder' && reason && (
        <p
          style={{
            fontSize: 12.5,
            color: MUTED,
            margin: '0 0 16px',
            padding: '9px 12px',
            border: '1px solid var(--color-divider)',
            background: 'color-mix(in srgb, var(--color-process-yellow) 12%, transparent)',
          }}
        >
          Data contoh — {reason}.{' '}
          <a href="/setup" style={{ color: 'inherit' }}>
            Buka status layanan
          </a>
        </p>
      )}

      {loading ? (
        <p style={{ fontSize: 13.5, color: MUTED }}>Memuat cluster…</p>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: 20 }}>
          {clusters.map((c) => {
            const r = ringkasCluster(units.filter((u) => u.cluster === c.nama));
            const pct = (n: number) => (r.total ? `${Math.round((n / r.total) * 100)}%` : '0%');
            return (
              <article
                key={c.id}
                style={{ border: '1px solid var(--color-divider)', background: 'var(--color-surface)' }}
              >
                <div style={{ height: 150, borderBottom: '1px solid var(--color-divider)' }}>
                  <ImageSlot id={c.slotGambar} placeholder={`Foto / render ${c.nama}`} />
                </div>

                <div style={{ padding: '14px 16px 16px' }}>
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}>
                    <h4 style={{ margin: 0, fontSize: 18 }}>{c.nama}</h4>
                    <span className={`tag ${c.status === 'Aktif' ? 'tag-accent' : 'tag-accent-2'}`}>{c.status}</span>
                  </div>
                  <p style={{ fontSize: 12.5, color: MUTED, margin: '5px 0 0' }}>
                    {c.lokasi} · {c.luas}
                  </p>
                  <p style={{ fontSize: 13, margin: '8px 0 0' }}>
                    {rupiah(c.hargaMin)} – {rupiah(c.hargaMax)}
                  </p>

                  {/* Bilah proporsi: terjual, booked, tersedia. */}
                  <div style={{ display: 'flex', height: 7, marginTop: 14, background: 'var(--color-neutral-200)' }}>
                    <span style={{ width: pct(r.terjual), background: 'var(--color-accent-2)' }} />
                    <span style={{ width: pct(r.booked), background: 'var(--color-process-yellow)' }} />
                    <span style={{ width: pct(r.tersedia), background: 'var(--color-accent)' }} />
                  </div>

                  <dl
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(4, 1fr)',
                      gap: 4,
                      margin: '12px 0 0',
                      fontSize: 12.5,
                    }}
                  >
                    {(
                      [
                        ['Terjual', r.terjual],
                        ['Booked', r.booked],
                        ['Tersedia', r.tersedia],
                        ['Total', r.total],
                      ] as const
                    ).map(([k, v]) => (
                      <div key={k}>
                        <dt style={{ color: FAINT, fontSize: 11 }}>{k}</dt>
                        <dd style={{ margin: 0, fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: 15 }}>
                          {v}
                        </dd>
                      </div>
                    ))}
                  </dl>

                  <p style={{ fontSize: 12.5, color: MUTED, margin: '10px 0 0' }}>
                    Nilai terjual {rupiah(r.nilaiTerjual)}
                  </p>

                  <a
                    href="/inventory/availability"
                    className="btn btn-secondary"
                    style={{ marginTop: 12, fontSize: 12.5, textDecoration: 'none' }}
                  >
                    <Icon name="ph-squares-four" />
                    Lihat kavling
                  </a>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
