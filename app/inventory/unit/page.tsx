'use client';

import { useMemo, useState } from 'react';
import { useApp } from '@/lib/app-state';
import { useInventory } from '@/lib/use-inventory';
import { rupiah } from '@/lib/customer';
import { toCsv, unduhCsv } from '@/lib/csv';
import Icon from '@/components/Icon';

const MUTED = 'color-mix(in srgb, var(--color-text) 55%, transparent)';
const FAINT = 'color-mix(in srgb, var(--color-text) 40%, transparent)';

/**
 * Unit — daftar tipe rumah beserta harga acuannya.
 *
 * Mengubah harga tipe hanya menurun ke kavling yang **belum** dibeli. Menulis
 * ulang harga unit yang sudah booked atau terjual berarti mengubah nilai
 * transaksi yang sudah disepakati, dan itu bukan wewenang layar inventaris.
 */
export default function UnitScreen() {
  const { flash } = useApp();
  const { tipe, units, source, reason, loading, simpan } = useInventory();
  const [ubah, setUbah] = useState<string | null>(null);
  const [hargaBaru, setHargaBaru] = useState('');
  const [busy, setBusy] = useState(false);

  const readOnly = source !== 'neon';

  const ringkas = useMemo(() => {
    const peta = new Map<string, { total: number; tersedia: number; terjual: number }>();
    for (const u of units) {
      const r = peta.get(u.tipe) ?? { total: 0, tersedia: 0, terjual: 0 };
      r.total++;
      if (u.status === 'Tersedia') r.tersedia++;
      if (u.status === 'Terjual') r.terjual++;
      peta.set(u.tipe, r);
    }
    return peta;
  }, [units]);

  async function simpanHarga(nama: string) {
    const harga = Number(hargaBaru.replace(/[^\d]/g, ''));
    if (!harga) {
      flash('Isi dulu harga barunya.');
      return;
    }
    if (readOnly) {
      flash('Data contoh — sambungkan database untuk mengubah harga.');
      return;
    }
    setBusy(true);
    const galat = await simpan({ tipe: nama, harga });
    setBusy(false);
    if (galat) {
      flash(galat);
      return;
    }
    flash(`Harga tipe ${nama} diubah — kavling yang sudah dibeli tidak ikut berubah`);
    setUbah(null);
    setHargaBaru('');
  }

  function eksporUnit() {
    const isi = toCsv(
      ['Kavling', 'Cluster', 'Tipe', 'Harga', 'Status'],
      units.map((u) => [u.kode, u.cluster, u.tipe, u.harga, u.status]),
    );
    unduhCsv(`units-${new Date().toISOString().slice(0, 10)}.csv`, isi);
    flash(`${units.length} kavling diekspor ke CSV`);
  }

  return (
    <div style={{ maxWidth: 900 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 18 }}>
        <div style={{ fontSize: 13.5, color: MUTED }}>
          Harga acuan per tipe. Perubahan hanya menurun ke kavling yang belum dibeli.
        </div>
        <button type="button" onClick={eksporUnit} className="btn btn-secondary" style={{ marginLeft: 'auto' }}>
          <Icon name="ph-download-simple" />
          Ekspor kavling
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
        <p style={{ fontSize: 13.5, color: MUTED }}>Memuat tipe unit…</p>
      ) : (
        <table className="table">
          <thead>
            <tr>
              <th>Tipe</th>
              <th style={{ textAlign: 'right' }}>Luas tanah</th>
              <th style={{ textAlign: 'right' }}>Luas bangunan</th>
              <th style={{ textAlign: 'right' }}>Harga acuan</th>
              <th style={{ textAlign: 'center' }}>Kavling</th>
              <th style={{ textAlign: 'center' }}>Tersedia</th>
              <th style={{ width: 210 }} />
            </tr>
          </thead>
          <tbody>
            {tipe.map((t) => {
              const r = ringkas.get(t.nama) ?? { total: 0, tersedia: 0, terjual: 0 };
              const sedangUbah = ubah === t.nama;
              return (
                <tr key={t.id}>
                  <td style={{ fontFamily: 'var(--font-heading)', fontWeight: 600 }}>{t.nama}</td>
                  <td style={{ textAlign: 'right', fontSize: 13 }}>{t.luasTanah} m²</td>
                  <td style={{ textAlign: 'right', fontSize: 13 }}>{t.luasBangunan} m²</td>
                  <td style={{ textAlign: 'right', fontSize: 13 }}>{rupiah(t.harga)}</td>
                  <td style={{ textAlign: 'center', fontSize: 13 }}>
                    {r.total}
                    <div style={{ fontSize: 11, color: FAINT }}>{r.terjual} terjual</div>
                  </td>
                  <td style={{ textAlign: 'center' }}>
                    <span className={`tag ${r.tersedia > 0 ? 'tag-accent' : 'tag-neutral'}`}>{r.tersedia}</span>
                  </td>
                  <td>
                    {sedangUbah ? (
                      <span style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                        <input
                          className="input"
                          inputMode="numeric"
                          autoFocus
                          placeholder={String(t.harga)}
                          value={hargaBaru}
                          onChange={(e) => setHargaBaru(e.target.value)}
                          style={{ fontSize: 12.5, minHeight: 'auto', padding: '4px 6px' }}
                        />
                        <button
                          type="button"
                          className="btn btn-primary"
                          style={{ fontSize: 12 }}
                          disabled={busy}
                          onClick={() => void simpanHarga(t.nama)}
                        >
                          Simpan
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost"
                          style={{ fontSize: 12 }}
                          onClick={() => setUbah(null)}
                        >
                          Batal
                        </button>
                      </span>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-secondary"
                        style={{ fontSize: 12.5 }}
                        onClick={() => {
                          setUbah(t.nama);
                          setHargaBaru(String(t.harga));
                        }}
                      >
                        <Icon name="ph-pencil-simple" />
                        Ubah harga
                      </button>
                    )}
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
