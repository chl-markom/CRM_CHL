'use client';

import { useApp } from '@/lib/app-state';
import { AVAIL_FILTERS, KAV_STATUS, kavCode, statusInk, statusSolid } from '@/lib/data';
import Icon from '@/components/Icon';
import ImageSlot from '@/components/ImageSlot';

const MUTED = 'color-mix(in srgb, var(--color-text) 55%, transparent)';

/**
 * The screen sales open most often, usually on a phone standing next to the
 * customer (PRD §5.4) — siteplan first, unit detail beside it.
 */
export default function AvailabilityScreen() {
  const { availTab, setAvailTab, kav, setKav, setDialog, flash } = useApp();

  const count = (st: string) => KAV_STATUS.filter((x) => x === st).length;
  const legend = [
    { label: 'Tersedia', color: 'var(--color-accent)', border: 'var(--color-accent)', n: count('Tersedia') },
    { label: 'Booked', color: 'var(--color-process-yellow)', border: 'var(--color-process-yellow)', n: count('Booked') },
    { label: 'Terjual', color: 'var(--color-accent-2)', border: 'var(--color-accent-2)', n: count('Terjual') },
    { label: 'Hold', color: 'var(--color-neutral-400)', border: 'var(--color-neutral-400)', n: count('Hold') },
    { label: 'Tidak dijual', color: 'transparent', border: 'color-mix(in srgb, var(--color-text) 45%, transparent)', n: count('Tidak dijual') },
  ];

  const kst = kav == null ? null : KAV_STATUS[kav];
  const [kbg, kfg] = kst ? statusInk(kst) : ['', ''];
  const detail =
    kav == null || !kst
      ? null
      : {
          code: 'Unit ' + kavCode(kav),
          status: kst,
          bg: kbg,
          fg: kfg,
          canBook: kst === 'Tersedia',
          taken: kst === 'Booked' || kst === 'Terjual',
          owner: kst === 'Booked' ? 'Sales B' : 'Sales A',
          ownerMeta: kst === 'Booked' ? 'booking berlaku sampai 9 Agu' : 'akad selesai 14 Jul',
          rows: [
            { k: 'Blok / nomor', v: 'A / ' + String(kav + 1).padStart(2, '0') },
            { k: 'Luas tanah / bangunan', v: '90 m² / 45 m²' },
            { k: 'Posisi', v: kav % 7 === 0 ? 'Hook' : 'Standar' },
            { k: 'Harga jual', v: 'Rp 812.000.000' },
            { k: 'Skema', v: 'KPR · cash bertahap' },
          ],
        };

  const availRows = KAV_STATUS.slice(0, 8).map((st, i) => {
    const [bg, fg] = statusInk(st);
    return {
      code: kavCode(i),
      tipe: '45/90',
      luas: '90 / 45 m²',
      posisi: i % 7 === 0 ? 'Hook' : 'Standar',
      sell: 'Rp 812 jt',
      status: st,
      bg,
      fg,
      action: st === 'Tersedia' ? 'Booking' : 'Lihat proses',
      onClick: () =>
        st === 'Tersedia' ? setDialog(true) : flash('Unit ' + st.toLowerCase() + ' — dipegang Sales B'),
    };
  });

  return (
    <div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', marginBottom: 18 }}>
        {AVAIL_FILTERS.map((label, i) => (
          <button
            key={label}
            type="button"
            onClick={() => flash('Filter ' + label)}
            className="hov-6"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              cursor: 'pointer',
              font: 'inherit',
              fontSize: 13,
              whiteSpace: 'nowrap',
              padding: '7px 11px',
              border: '1px solid var(--color-divider)',
              borderRadius: 2,
              background: i === 0 ? 'color-mix(in srgb, var(--color-accent) 12%, transparent)' : 'transparent',
              color: 'inherit',
            }}
          >
            {label}
            <Icon name="ph-caret-down" style={{ fontSize: 11, opacity: 0.55 }} />
          </button>
        ))}
        <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 10 }}>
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

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, marginBottom: 16, fontSize: 12.5 }}>
        {legend.map((g) => (
          <span key={g.label} style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
            <span style={{ width: 14, height: 14, borderRadius: 1, background: g.color, border: `1px solid ${g.border}` }} />
            {g.label} <span style={{ color: 'color-mix(in srgb, var(--color-text) 50%, transparent)' }}>{g.n}</span>
          </span>
        ))}
      </div>

      {availTab === 'grid' ? (
        <div style={{ display: 'flex', gap: 24, alignItems: 'flex-start', flexWrap: 'wrap' }}>
          <div
            style={{
              position: 'relative',
              flex: 1,
              minWidth: 520,
              aspectRatio: '16 / 10',
              background: 'var(--color-surface)',
              border: '1px solid var(--color-divider)',
            }}
          >
            {/* Placeholder siteplan under a newsprint dot screen; the status
                overlay sits on top of whatever drawing is dropped in. */}
            <div style={{ position: 'absolute', inset: 0, opacity: 0.5 }} className="halftone">
              <ImageSlot id="siteplan-a" placeholder="Letakkan gambar siteplan Cluster A di sini" />
            </div>
            <div
              style={{
                position: 'absolute',
                inset: 0,
                display: 'grid',
                gridTemplateColumns: 'repeat(8, 1fr)',
                gridAutoRows: '1fr',
                gap: 6,
                padding: 26,
              }}
            >
              {KAV_STATUS.map((st, i) => {
                const code = kavCode(i);
                return (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setKav(i)}
                    title={code + ' · ' + st}
                    className="hov-bright"
                    style={{
                      cursor: 'pointer',
                      font: 'inherit',
                      fontSize: 10,
                      fontFamily: 'var(--font-heading)',
                      fontWeight: 600,
                      display: 'grid',
                      placeItems: 'center',
                      borderRadius: 1,
                      background: st === 'Tidak dijual' ? 'transparent' : statusSolid(st),
                      color:
                        st === 'Booked'
                          ? 'var(--color-neutral-900)'
                          : st === 'Tidak dijual'
                            ? 'color-mix(in srgb, var(--color-text) 45%, transparent)'
                            : 'var(--color-bg)',
                      border:
                        st === 'Tidak dijual'
                          ? '1px dashed color-mix(in srgb, var(--color-text) 40%, transparent)'
                          : '0',
                      outline: kav === i ? '2px solid var(--color-text)' : 'none',
                      outlineOffset: 2,
                    }}
                  >
                    {code}
                  </button>
                );
              })}
            </div>
          </div>

          <aside style={{ width: 290, flex: 'none' }}>
            {detail ? (
              <div className="card elev-md" style={{ gap: 0 }}>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
                  <h4 style={{ margin: 0 }}>{detail.code}</h4>
                  <span className="tag" style={{ marginLeft: 'auto', background: detail.bg, color: detail.fg }}>
                    {detail.status}
                  </span>
                </div>
                <div style={{ fontSize: 12.5, color: MUTED, marginTop: 2 }}>Cluster A · Tipe 45/90</div>
                <div className="hr" style={{ margin: '14px 0' }} />
                <table className="table" style={{ fontSize: 13 }}>
                  <tbody>
                    {detail.rows.map((r) => (
                      <tr key={r.k}>
                        <td style={{ color: MUTED }}>{r.k}</td>
                        <td style={{ textAlign: 'right' }}>{r.v}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {detail.canBook && (
                  <button type="button" onClick={() => setDialog(true)} className="btn btn-primary btn-block">
                    Booking unit ini
                  </button>
                )}
                {detail.taken && (
                  <div
                    style={{
                      marginTop: 12,
                      padding: '11px 12px',
                      fontSize: 12.5,
                      background: 'color-mix(in srgb, var(--color-process-yellow) 20%, transparent)',
                    }}
                  >
                    Dalam proses oleh <b>{detail.owner}</b> · {detail.ownerMeta}
                  </div>
                )}
              </div>
            ) : (
              <div style={{ padding: '28px 20px', textAlign: 'center', border: '1px dashed var(--color-divider)' }}>
                <Icon name="ph-hand-tap" style={{ fontSize: 28, color: 'var(--color-accent)' }} />
                <div style={{ fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: 15, marginTop: 10 }}>
                  Pilih kavling
                </div>
                <p style={{ fontSize: 12.5, color: MUTED, marginTop: 6 }}>
                  Ketuk kavling pada siteplan untuk melihat ringkasan unit dan tombol Booking.
                </p>
              </div>
            )}
          </aside>
        </div>
      ) : (
        <table className="table" style={{ maxWidth: 900 }}>
          <thead>
            <tr>
              <th>Kode</th>
              <th>Tipe</th>
              <th style={{ textAlign: 'right' }}>LT / LB</th>
              <th>Posisi</th>
              <th style={{ textAlign: 'right' }}>Harga jual</th>
              <th>Status</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {availRows.map((r) => (
              <tr key={r.code}>
                <td style={{ fontFamily: 'var(--font-heading)', fontWeight: 600 }}>{r.code}</td>
                <td>{r.tipe}</td>
                <td style={{ textAlign: 'right' }}>{r.luas}</td>
                <td>{r.posisi}</td>
                <td style={{ textAlign: 'right' }}>{r.sell}</td>
                <td>
                  <span className="tag" style={{ background: r.bg, color: r.fg }}>
                    {r.status}
                  </span>
                </td>
                <td style={{ textAlign: 'right' }}>
                  <button type="button" onClick={r.onClick} className="btn btn-ghost" style={{ fontSize: 12.5 }}>
                    {r.action}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
