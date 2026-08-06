'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useApp } from '@/lib/app-state';
import { LEADS, LEAD_FILTERS, type Lead, skorLabel, skorTag } from '@/lib/data';
import Icon from '@/components/Icon';
import { LeadAnalysisPanel, useLeadAnalysis } from '@/components/LeadAnalysis';

const MUTED = 'color-mix(in srgb, var(--color-text) 55%, transparent)';

export default function AllLeadsScreen() {
  const router = useRouter();
  const { leadMode, setLeadMode, setDrawer, flash } = useApp();

  /**
   * Daftar lead datang dari Neon lewat `/api/leads`. Endpoint itu jatuh
   * kembali ke placeholder Fase 1 bila database belum tersambung, jadi layar
   * ini tidak pernah kosong — `source` dipakai untuk memberitahu pengguna dari
   * mana angkanya berasal. Data placeholder juga dipakai sebagai keadaan awal
   * agar tabel langsung tergambar tanpa kedipan.
   */
  const [rows, setRows] = useState<Lead[]>(LEADS);
  const [source, setSource] = useState<'neon' | 'placeholder' | null>(null);
  const analysis = useLeadAnalysis();

  useEffect(() => {
    let live = true;
    fetch('/api/leads', { cache: 'no-store' })
      .then((r) => r.json() as Promise<{ leads?: Lead[]; source?: 'neon' | 'placeholder' }>)
      .then((d) => {
        if (!live || !d.leads) return;
        setRows(d.leads);
        setSource(d.source ?? null);
      })
      .catch(() => {
        if (live) setSource('placeholder');
      });
    return () => {
      live = false;
    };
  }, []);

  const leads = rows.map((l, i) => ({
    ...l,
    skorClass: skorTag(l.skor),
    label: skorLabel(l.skor),
    // Two rows stand selected so the bulk-action bar has something to act on.
    check: i < 2 ? 'ph-check-square' : 'ph-square',
    rowBg: i < 2 ? 'color-mix(in srgb, var(--color-accent) 6%, transparent)' : 'transparent',
    statusColor:
      l.status === 'Negosiasi'
        ? 'var(--color-accent-2)'
        : l.status === 'Baru'
          ? 'var(--color-accent)'
          : 'color-mix(in srgb, var(--color-text) 25%, transparent)',
    onClick: () => (leadMode === 'drawer' ? setDrawer(i) : router.push(`/leads/detail/${i}`)),
  }));

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 18 }}>
        <button
          type="button"
          onClick={() => flash('Form tambah lead — deteksi duplikat nomor HP aktif')}
          className="btn btn-primary"
        >
          <Icon name="ph-plus" />
          Tambah lead
        </button>
        <button
          type="button"
          onClick={() => flash('Impor Excel/CSV · pemetaan kolom di langkah berikutnya')}
          className="btn btn-secondary"
        >
          <Icon name="ph-upload-simple" />
          Impor Excel
        </button>
        <button type="button" onClick={() => flash('126 lead diekspor ke Excel')} className="btn btn-secondary">
          <Icon name="ph-download-simple" />
          Ekspor
        </button>
        <button
          type="button"
          onClick={analysis.run}
          disabled={analysis.streaming}
          className="btn btn-secondary"
          style={{ color: 'var(--color-accent-700)' }}
        >
          <Icon name="ph-sparkle" />
          {analysis.streaming ? 'Menganalisis…' : 'Analisis dengan AI'}
        </button>
        <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ fontSize: 11, letterSpacing: '.1em', textTransform: 'uppercase', color: 'color-mix(in srgb, var(--color-text) 50%, transparent)' }}>
            Detail lead
          </span>
          <div className="seg">
            <label className="seg-opt">
              <input type="radio" name="leadmode" checked={leadMode === 'drawer'} onChange={() => setLeadMode('drawer')} />
              Panel samping
            </label>
            <label className="seg-opt">
              <input type="radio" name="leadmode" checked={leadMode === 'page'} onChange={() => setLeadMode('page')} />
              Halaman penuh
            </label>
          </div>
        </div>
      </div>

      <LeadAnalysisPanel state={analysis} />

      {/* Filters stick to the top of the scroll area — long list, PRD §5.2. */}
      <div
        style={{
          position: 'sticky',
          top: -30,
          zIndex: 2,
          display: 'flex',
          flexWrap: 'wrap',
          gap: 8,
          alignItems: 'center',
          padding: '14px 0',
          marginBottom: 4,
          background: 'var(--color-bg)',
          borderBottom: '1px solid var(--color-divider)',
        }}
      >
        <label
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            flex: 1,
            minWidth: 220,
            maxWidth: 320,
            padding: '6px 10px',
            background: 'var(--color-surface)',
            border: '1px solid var(--color-divider)',
            borderRadius: 2,
          }}
        >
          <Icon name="ph-magnifying-glass" style={{ fontSize: 15, opacity: 0.6 }} />
          <input
            className="input"
            placeholder="Nama atau nomor HP"
            style={{ border: 0, background: 'transparent', minHeight: 'auto', padding: 0, fontSize: 13 }}
          />
        </label>
        {LEAD_FILTERS.map((label) => (
          <button
            key={label}
            type="button"
            onClick={() => flash('Filter ' + label + ' dibuka')}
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
              background: 'transparent',
              color: 'inherit',
            }}
          >
            {label}
            <Icon name="ph-caret-down" style={{ fontSize: 11, opacity: 0.55 }} />
          </button>
        ))}
        <span style={{ marginLeft: 'auto', fontSize: 12.5, color: MUTED }}>
          {source === 'neon' ? `${rows.length} lead · dari Neon` : '126 lead · 2 filter aktif'}
        </span>
      </div>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          padding: '10px 4px',
          fontSize: 13,
          background: 'color-mix(in srgb, var(--color-accent) 8%, transparent)',
        }}
      >
        <Icon name="ph-check-square" style={{ fontSize: 16, color: 'var(--color-accent)' }} />
        <span>2 baris dipilih</span>
        <button
          type="button"
          onClick={() => flash('2 lead di-assign · riwayat assignment tersimpan')}
          className="btn btn-ghost"
          style={{ fontSize: 13 }}
        >
          Assign ke sales
        </button>
        <button
          type="button"
          onClick={() => flash('Status 2 lead diubah menjadi Dihubungi')}
          className="btn btn-ghost"
          style={{ fontSize: 13 }}
        >
          Ubah status
        </button>
        {/* Archive, never delete — the audit trail keeps every lead (PRD §6). */}
        <button
          type="button"
          onClick={() => flash('2 lead diarsipkan — tidak dihapus permanen (jejak audit)')}
          className="btn btn-ghost"
          style={{ fontSize: 13, color: 'var(--color-accent-2-700)' }}
        >
          Arsipkan
        </button>
      </div>

      <table className="table" style={{ marginTop: 6 }}>
        <thead>
          <tr>
            <th style={{ width: 26 }} />
            <th>Nama</th>
            <th>Kontak</th>
            <th>Sumber</th>
            <th>Cluster</th>
            <th style={{ textAlign: 'right' }}>Budget</th>
            <th style={{ textAlign: 'center' }}>Skor</th>
            <th>Status</th>
            <th>Sales</th>
            <th>Aktivitas terakhir</th>
          </tr>
        </thead>
        <tbody>
          {leads.map((l) => (
            <tr key={l.hp} onClick={l.onClick} style={{ cursor: 'pointer', background: l.rowBg }}>
              <td>
                <Icon name={l.check} style={{ fontSize: 15, opacity: 0.55 }} />
              </td>
              <td>
                <div style={{ fontFamily: 'var(--font-heading)', fontWeight: 600 }}>{l.nama}</div>
                <div style={{ fontSize: 11.5, color: 'color-mix(in srgb, var(--color-text) 50%, transparent)' }}>
                  Masuk {l.masuk}
                </div>
              </td>
              <td style={{ fontSize: 13 }}>{l.hp}</td>
              <td style={{ fontSize: 13 }}>{l.sumber}</td>
              <td style={{ fontSize: 13 }}>{l.cluster}</td>
              <td style={{ textAlign: 'right', fontSize: 13 }}>{l.budget}</td>
              <td style={{ textAlign: 'center' }}>
                <span className={`tag ${l.skorClass}`} style={{ minWidth: 56, justifyContent: 'center' }}>
                  {l.skor} {l.label}
                </span>
              </td>
              <td>
                <span style={{ fontSize: 13, borderBottom: `2px solid ${l.statusColor}` }}>{l.status}</span>
              </td>
              <td style={{ fontSize: 13 }}>{l.sales}</td>
              <td style={{ fontSize: 12.5, color: 'color-mix(in srgb, var(--color-text) 60%, transparent)' }}>{l.last}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginTop: 16, fontSize: 13 }}>
        <span style={{ color: MUTED }}>
          {source === 'neon'
            ? `Menampilkan ${rows.length} lead tersimpan`
            : `Menampilkan 1–${rows.length} dari 126`}
        </span>
        {source === 'placeholder' && (
          <span style={{ fontSize: 12, color: MUTED }}>
            · data contoh —{' '}
            <a href="/setup" style={{ color: 'inherit' }}>
              sambungkan database
            </a>
          </span>
        )}
        <div style={{ marginLeft: 'auto', display: 'flex', gap: 6 }}>
          <button type="button" className="btn btn-secondary btn-icon" onClick={() => flash('Halaman berikutnya')}>
            <Icon name="ph-caret-left" />
          </button>
          <button type="button" className="btn btn-secondary btn-icon" onClick={() => flash('Halaman berikutnya')}>
            <Icon name="ph-caret-right" />
          </button>
        </div>
      </div>
    </div>
  );
}
