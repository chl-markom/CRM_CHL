'use client';

import { useMemo, useState } from 'react';
import { useApp } from '@/lib/app-state';
import { useInventory } from '@/lib/use-inventory';
import { STATUS_UNIT, ringkasCluster, statusUnitInk, statusUnitSolid } from '@/lib/inventory';
import { rupiah } from '@/lib/customer';
import Icon from '@/components/Icon';
import ImageSlot from '@/components/ImageSlot';

const MUTED = 'color-mix(in srgb, var(--color-text) 55%, transparent)';
const FAINT = 'color-mix(in srgb, var(--color-text) 40%, transparent)';

/**
 * Availability — kavling per cluster, dalam siteplan atau tabel.
 *
 * Statusnya bisa diubah langsung dari sini: itulah gerakan yang paling sering
 * dilakukan admin inventaris, dan memaksanya lewat layar lain hanya menambah
 * langkah tanpa menambah ketelitian.
 */
export default function AvailabilityScreen() {
  const { availTab, setAvailTab, flash } = useApp();
  const { clusters, units, source, reason, loading, simpan } = useInventory();

  const [cluster, setCluster] = useState<string>('');
  const [fStatus, setFStatus] = useState('Semua');
  const [fTipe, setFTipe] = useState('Semua');
  const [pilih, setPilih] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);

  const readOnly = source !== 'neon';
  const clusterAktif = cluster || clusters[0]?.nama || '';

  const unitCluster = useMemo(
    () => units.filter((u) => u.cluster === clusterAktif),
    [units, clusterAktif],
  );

  const terlihat = useMemo(
    () =>
      unitCluster.filter(
        (u) =>
          (fStatus === 'Semua' || u.status === fStatus) && (fTipe === 'Semua' || u.tipe === fTipe),
      ),
    [unitCluster, fStatus, fTipe],
  );

  const ringkas = ringkasCluster(unitCluster);
  const tipeTersedia = [...new Set(unitCluster.map((u) => u.tipe))].sort();
  const unitDipilih = units.find((u) => u.id === pilih) ?? null;

  async function ubahStatus(unitId: number, status: string) {
    if (readOnly) {
      flash('Data contoh — sambungkan database untuk mengubah status unit.');
      return;
    }
    setBusy(true);
    const galat = await simpan({ unitId, status });
    setBusy(false);
    flash(galat ?? `Status unit diubah menjadi ${status}`);
    if (!galat) setPilih(null);
  }

  return (
    <div>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 16 }}>
        {(
          [
            ['Total kavling', String(ringkas.total), 'di cluster ini'],
            ['Tersedia', String(ringkas.tersedia), 'siap dijual'],
            ['Booked', String(ringkas.booked), 'menunggu akad'],
            ['Terjual', String(ringkas.terjual), rupiah(ringkas.nilaiTerjual)],
          ] as const
        ).map(([label, nilai, catatan]) => (
          <div
            key={label}
            style={{
              flex: '1 1 140px',
              padding: '12px 14px',
              border: '1px solid var(--color-divider)',
              borderTop: '2px solid var(--color-accent)',
              background: 'var(--color-surface)',
            }}
          >
            <div style={{ fontSize: 10.5, letterSpacing: '.12em', textTransform: 'uppercase', color: FAINT }}>
              {label}
            </div>
            <div style={{ fontSize: 26, fontFamily: 'var(--font-heading)', margin: '4px 0 2px' }}>{nilai}</div>
            <div style={{ fontSize: 12, color: MUTED }}>{catatan}</div>
          </div>
        ))}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
        <select
          value={clusterAktif}
          onChange={(e) => {
            setCluster(e.target.value);
            setPilih(null);
          }}
          className="input"
          style={{ width: 'auto', fontSize: 13 }}
          aria-label="Cluster"
        >
          {clusters.map((c) => (
            <option key={c.id}>{c.nama}</option>
          ))}
        </select>

        <select
          value={fTipe}
          onChange={(e) => setFTipe(e.target.value)}
          className="input"
          style={{ width: 'auto', fontSize: 13 }}
          aria-label="Tipe"
        >
          <option>Semua</option>
          {tipeTersedia.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>

        <select
          value={fStatus}
          onChange={(e) => setFStatus(e.target.value)}
          className="input"
          style={{ width: 'auto', fontSize: 13 }}
          aria-label="Status"
        >
          <option>Semua</option>
          {STATUS_UNIT.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>

        <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ fontSize: 11, letterSpacing: '.1em', textTransform: 'uppercase', color: FAINT }}>
            Tampilan
          </span>
          <div className="seg">
            <label className="seg-opt">
              <input type="radio" name="availtab" checked={availTab === 'grid'} onChange={() => setAvailTab('grid')} />
              Siteplan
            </label>
            <label className="seg-opt">
              <input type="radio" name="availtab" checked={availTab === 'table'} onChange={() => setAvailTab('table')} />
              Tabel
            </label>
          </div>
        </div>
      </div>

      {source === 'placeholder' && reason && (
        <p
          style={{
            fontSize: 12.5,
            color: MUTED,
            margin: '0 0 14px',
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

      {/* Legenda: siteplan tidak bisa dibaca tanpa kunci warnanya. */}
      <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', marginBottom: 14, fontSize: 12.5 }}>
        {STATUS_UNIT.map((s) => (
          <span key={s} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span
              style={{
                width: 11,
                height: 11,
                background: statusUnitSolid(s),
                border: s === 'Tidak dijual' ? '1px dashed var(--color-divider)' : 'none',
              }}
            />
            {s}
            <span style={{ color: FAINT }}>
              {unitCluster.filter((u) => u.status === s).length}
            </span>
          </span>
        ))}
      </div>

      {loading ? (
        <p style={{ fontSize: 13.5, color: MUTED, padding: '24px 4px' }}>Memuat inventaris…</p>
      ) : availTab === 'grid' ? (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 300px', gap: 24, alignItems: 'start' }}>
          <div>
            <div style={{ position: 'relative', border: '1px solid var(--color-divider)', padding: 14 }}>
              <div style={{ position: 'absolute', inset: 14, opacity: 0.35, pointerEvents: 'none' }}>
                <ImageSlot id={`siteplan-${clusterAktif.replace(/\s+/g, '-').toLowerCase()}`} placeholder={`Letakkan gambar siteplan ${clusterAktif}`} />
              </div>
              <div
                style={{
                  position: 'relative',
                  display: 'grid',
                  gridTemplateColumns: 'repeat(8, 1fr)',
                  gap: 6,
                }}
              >
                {terlihat.map((u) => {
                  const [isi, tinta] = statusUnitInk(u.status);
                  return (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => setPilih(u.id)}
                      title={`${u.kode} · ${u.tipe} · ${u.status}`}
                      style={{
                        aspectRatio: '1',
                        display: 'grid',
                        placeItems: 'center',
                        fontSize: 11,
                        fontFamily: 'var(--font-heading)',
                        cursor: 'pointer',
                        background: isi,
                        color: tinta,
                        border:
                          pilih === u.id
                            ? '2px solid var(--color-accent-800)'
                            : `1px solid ${statusUnitSolid(u.status) === 'transparent' ? 'var(--color-divider)' : statusUnitSolid(u.status)}`,
                        borderRadius: 2,
                      }}
                    >
                      {u.kode.split('-')[1]}
                    </button>
                  );
                })}
              </div>
              {terlihat.length === 0 && (
                <p style={{ position: 'relative', fontSize: 13, color: MUTED, textAlign: 'center', padding: 20 }}>
                  Tidak ada kavling yang cocok dengan saringan ini.
                </p>
              )}
            </div>
            <p style={{ fontSize: 12, color: FAINT, marginTop: 8 }}>
              Menampilkan {terlihat.length} dari {unitCluster.length} kavling. Klik kavling untuk mengubah statusnya.
            </p>
          </div>

          <aside style={{ border: '1px solid var(--color-divider)', background: 'var(--color-surface)', padding: 16 }}>
            {unitDipilih ? (
              <>
                <h4 style={{ margin: '0 0 4px', fontSize: 19 }}>{unitDipilih.kode}</h4>
                <p style={{ fontSize: 12.5, color: MUTED, margin: '0 0 14px' }}>
                  {unitDipilih.cluster} · Tipe {unitDipilih.tipe}
                </p>
                <dl style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '5px 12px', margin: '0 0 16px', fontSize: 13 }}>
                  <dt style={{ color: MUTED }}>Harga</dt>
                  <dd style={{ margin: 0 }}>{rupiah(unitDipilih.harga)}</dd>
                  <dt style={{ color: MUTED }}>Status</dt>
                  <dd style={{ margin: 0 }}>{unitDipilih.status}</dd>
                </dl>

                <label style={{ display: 'block', fontSize: 12.5, color: MUTED, marginBottom: 5 }}>
                  Ubah status
                </label>
                <select
                  value={unitDipilih.status}
                  disabled={busy}
                  onChange={(e) => void ubahStatus(unitDipilih.id, e.target.value)}
                  className="input"
                  style={{ fontSize: 13 }}
                >
                  {STATUS_UNIT.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>

                <button
                  type="button"
                  className="btn btn-ghost"
                  style={{ marginTop: 10, fontSize: 12.5 }}
                  onClick={() => setPilih(null)}
                >
                  Tutup
                </button>
              </>
            ) : (
              <p style={{ fontSize: 13, color: MUTED, margin: 0 }}>
                Pilih satu kavling di siteplan untuk melihat detail dan mengubah statusnya.
              </p>
            )}
          </aside>
        </div>
      ) : (
        <table className="table">
          <thead>
            <tr>
              <th>Kavling</th>
              <th>Cluster</th>
              <th>Tipe</th>
              <th style={{ textAlign: 'right' }}>Harga</th>
              <th>Status</th>
              <th style={{ width: 170 }}>Ubah</th>
            </tr>
          </thead>
          <tbody>
            {terlihat.map((u) => {
              const [isi, tinta] = statusUnitInk(u.status);
              return (
                <tr key={u.id}>
                  <td style={{ fontFamily: 'var(--font-heading)', fontWeight: 600 }}>{u.kode}</td>
                  <td style={{ fontSize: 13 }}>{u.cluster}</td>
                  <td style={{ fontSize: 13 }}>{u.tipe}</td>
                  <td style={{ textAlign: 'right', fontSize: 13 }}>{rupiah(u.harga)}</td>
                  <td>
                    <span className="tag" style={{ background: isi, color: tinta }}>
                      {u.status}
                    </span>
                  </td>
                  <td>
                    <select
                      value={u.status}
                      disabled={busy}
                      onChange={(e) => void ubahStatus(u.id, e.target.value)}
                      className="input"
                      style={{ fontSize: 12.5, minHeight: 'auto', padding: '4px 6px' }}
                      aria-label={`Status ${u.kode}`}
                    >
                      {STATUS_UNIT.map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </div>
  );
}
