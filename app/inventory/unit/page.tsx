'use client';

import { useApp } from '@/lib/app-state';
import { KAV_STATUS, kavCode, statusInk } from '@/lib/data';
import Icon from '@/components/Icon';

/** Master data unit — price changes are recorded in the audit trail (PRD §6). */
export default function UnitScreen() {
  const { flash } = useApp();

  const units = KAV_STATUS.slice(0, 9).map((st, i) => {
    const [bg, fg] = statusInk(st);
    return {
      code: kavCode(i),
      blok: 'A / ' + String(i + 1).padStart(2, '0'),
      cluster: 'Cluster A',
      tipe: '45/90',
      luas: '90 / 45',
      posisi: i % 7 === 0 ? 'Hook' : 'Standar',
      base: 'Rp 790 jt',
      sell: 'Rp 812 jt',
      status: st,
      bg,
      fg,
    };
  });

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 16 }}>
        <button type="button" onClick={() => flash('Form unit baru')} className="btn btn-primary">
          <Icon name="ph-plus" />
          Tambah unit
        </button>
        <button type="button" onClick={() => flash('Impor massal unit via Excel')} className="btn btn-secondary">
          <Icon name="ph-upload-simple" />
          Impor massal
        </button>
        <button
          type="button"
          onClick={() => flash('Ubah harga massal per tipe — tercatat di audit trail')}
          className="btn btn-secondary"
        >
          <Icon name="ph-tag" />
          Ubah harga massal
        </button>
        <span style={{ marginLeft: 'auto', fontSize: 12.5, color: 'color-mix(in srgb, var(--color-text) 55%, transparent)' }}>
          Master data · perubahan harga tercatat di audit trail
        </span>
      </div>

      <table className="table">
        <thead>
          <tr>
            <th>Kode</th>
            <th>Blok / No.</th>
            <th>Cluster</th>
            <th>Tipe</th>
            <th style={{ textAlign: 'right' }}>LT / LB</th>
            <th>Posisi</th>
            <th style={{ textAlign: 'right' }}>Harga dasar</th>
            <th style={{ textAlign: 'right' }}>Harga jual</th>
            <th>Status</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {units.map((u) => (
            <tr key={u.code}>
              <td style={{ fontFamily: 'var(--font-heading)', fontWeight: 600 }}>{u.code}</td>
              <td>{u.blok}</td>
              <td>{u.cluster}</td>
              <td>{u.tipe}</td>
              <td style={{ textAlign: 'right' }}>{u.luas}</td>
              <td>{u.posisi}</td>
              <td style={{ textAlign: 'right' }}>{u.base}</td>
              <td style={{ textAlign: 'right' }}>{u.sell}</td>
              <td>
                <span className="tag" style={{ background: u.bg, color: u.fg }}>
                  {u.status}
                </span>
              </td>
              <td style={{ textAlign: 'right' }}>
                <button
                  type="button"
                  onClick={() => flash('Perubahan harga akan tercatat di audit trail')}
                  className="btn btn-ghost"
                  style={{ fontSize: 12.5 }}
                >
                  Ubah
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
