'use client';

import { useMemo, useState } from 'react';
import { DOKUMEN, dokumenInk, kelengkapan, type Customer, type StatusDokumen } from '@/lib/customer';
import { toCsv, unduhCsv } from '@/lib/csv';
import { useApp } from '@/lib/app-state';
import { Empty, FAINT, Intro, KpiRow, MUTED, SourceBanner, useCustomers } from '@/components/Screen';
import Icon from '@/components/Icon';

/**
 * Documents — papan kelengkapan berkas seluruh customer sekaligus.
 *
 * Panel di Database Customer menunjukkan berkas satu orang; layar ini menjawab
 * pertanyaan admin yang berbeda: berkas mana yang paling sering tertahan, dan
 * siapa saja yang menahannya.
 */
export default function DocumentsScreen() {
  const { flash } = useApp();
  const { data, source, reason, loading, reload } = useCustomers();
  const [hanyaKurang, setHanyaKurang] = useState(true);
  const [busy, setBusy] = useState(false);

  const readOnly = source !== 'neon';
  const baris = useMemo(
    () => (hanyaKurang ? data.filter((c) => !kelengkapan(c.dokumen).lengkap) : data),
    [data, hanyaKurang],
  );

  /** Berkas mana yang paling sering belum beres — itu yang layak dikejar dulu. */
  const tertahan = useMemo(
    () =>
      DOKUMEN.map((d) => ({
        ...d,
        kurang: data.filter((c) => c.dokumen[d.key] !== 'Terverifikasi').length,
      })).sort((a, b) => b.kurang - a.kurang),
    [data],
  );

  async function ubah(c: Customer, key: string, nilai: StatusDokumen) {
    if (readOnly) {
      flash('Data contoh — sambungkan database untuk mengubah status dokumen.');
      return;
    }
    setBusy(true);
    try {
      const r = await fetch(`/api/customers/${c.id}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ dokumen: { ...c.dokumen, [key]: nilai } }),
      });
      const d = (await r.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
      flash(!r.ok || !d?.ok ? (d?.error ?? `Gagal (${r.status})`) : `Dokumen ${c.nama} diperbarui`);
      if (r.ok && d?.ok) await reload();
    } finally {
      setBusy(false);
    }
  }

  function ekspor() {
    unduhCsv(
      `dokumen-customer-${new Date().toISOString().slice(0, 10)}.csv`,
      toCsv(['Customer', 'Unit', 'Tahap', ...DOKUMEN.map((d) => d.label), 'Wajib beres'],
        data.map((c) => {
          const k = kelengkapan(c.dokumen);
          return [c.nama, c.unit, c.tahap, ...DOKUMEN.map((d) => c.dokumen[d.key] ?? 'Belum'), `${k.siap}/${k.total}`];
        })),
    );
    flash('Rekap dokumen diekspor');
  }

  const lengkap = data.filter((c) => kelengkapan(c.dokumen).lengkap).length;

  return (
    <div>
      <Intro>
        Kelengkapan berkas seluruh customer dalam satu papan. Berkas wajib yang belum terverifikasi
        menahan proses akad, jadi kolom paling merah di kanan adalah antrean kerja hari ini.
      </Intro>

      <KpiRow
        items={[
          { label: 'Customer', nilai: String(data.length), catatan: 'seluruhnya' },
          { label: 'Berkas lengkap', nilai: String(lengkap), catatan: 'siap akad' },
          { label: 'Belum lengkap', nilai: String(data.length - lengkap), catatan: 'menahan proses', warn: data.length - lengkap > 0 },
          { label: 'Paling sering tertahan', nilai: tertahan[0]?.label ?? '—', catatan: `${tertahan[0]?.kurang ?? 0} customer` },
        ]}
      />

      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 14, flexWrap: 'wrap' }}>
        <label style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 13, cursor: 'pointer' }}>
          <input type="checkbox" checked={hanyaKurang} onChange={(e) => setHanyaKurang(e.target.checked)} />
          Hanya yang belum lengkap
        </label>
        <button type="button" onClick={ekspor} className="btn btn-secondary" style={{ marginLeft: 'auto' }} disabled={data.length === 0}>
          <Icon name="ph-download-simple" />
          Ekspor
        </button>
      </div>

      <SourceBanner source={source} reason={reason} />

      {loading ? (
        <p style={{ fontSize: 13.5, color: MUTED }}>Memuat…</p>
      ) : baris.length === 0 ? (
        <Empty ikon="ph-check-circle" judul="Semua berkas lengkap" petunjuk="Tidak ada customer yang berkasnya menahan proses." />
      ) : (
        <table className="table">
          <thead>
            <tr>
              <th>Customer</th>
              <th>Tahap</th>
              {DOKUMEN.map((d) => (
                <th key={d.key} style={{ textAlign: 'center', fontSize: 11 }}>
                  {d.label}
                  {!d.wajib && <span style={{ color: FAINT }}> ·opsional</span>}
                </th>
              ))}
              <th style={{ textAlign: 'center' }}>Wajib</th>
            </tr>
          </thead>
          <tbody>
            {baris.map((c) => {
              const k = kelengkapan(c.dokumen);
              return (
                <tr key={c.id}>
                  <td>
                    <div style={{ fontFamily: 'var(--font-heading)', fontWeight: 600 }}>{c.nama}</div>
                    <div style={{ fontSize: 11.5, color: FAINT }}>{c.cluster} {c.unit}</div>
                  </td>
                  <td style={{ fontSize: 13 }}>{c.tahap}</td>
                  {DOKUMEN.map((d) => (
                    <td key={d.key} style={{ textAlign: 'center' }}>
                      <button
                        type="button"
                        disabled={busy}
                        title={`${d.label}: ${c.dokumen[d.key] ?? 'Belum'} — klik untuk menandai terverifikasi`}
                        onClick={() =>
                          void ubah(c, d.key, c.dokumen[d.key] === 'Terverifikasi' ? 'Belum' : 'Terverifikasi')
                        }
                        style={{ border: 0, background: 'transparent', cursor: 'pointer', padding: 2 }}
                      >
                        <Icon
                          name={c.dokumen[d.key] === 'Terverifikasi' ? 'ph-check-circle' : 'ph-circle'}
                          style={{ fontSize: 17, color: dokumenInk(c.dokumen[d.key]) }}
                        />
                      </button>
                    </td>
                  ))}
                  <td style={{ textAlign: 'center' }}>
                    <span className={`tag ${k.lengkap ? 'tag-accent' : 'tag-neutral'}`}>{k.siap}/{k.total}</span>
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
