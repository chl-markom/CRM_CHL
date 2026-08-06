'use client';

import { useMemo, useState } from 'react';
import { toCsv, unduhCsv } from '@/lib/csv';
import { useApp } from '@/lib/app-state';
import { Empty, FAINT, Intro, KpiRow, MUTED, SourceBanner, useActivities } from './Screen';
import Icon from './Icon';

const IKON: Record<string, [string, string]> = {
  WhatsApp: ['ph-whatsapp-logo', 'var(--color-accent)'],
  Telepon: ['ph-phone-outgoing', 'var(--color-accent)'],
  Survey: ['ph-map-pin', 'var(--color-accent)'],
  Catatan: ['ph-note', 'color-mix(in srgb, var(--color-text) 45%, transparent)'],
  Sistem: ['ph-swap', 'color-mix(in srgb, var(--color-text) 45%, transparent)'],
};

type Baris = { id: number; tipe: string; ringkasan: string; oleh: string; createdAt: string; subjek?: string };

/**
 * Jejak aktivitas lintas-lead.
 *
 * Layar Activities menampilkan semuanya; Communication hanya yang berupa
 * percakapan (WhatsApp, telepon, catatan) — perubahan tahap dan assignment
 * bukan komunikasi dengan pelanggan, dan mencampurnya membuat jejak percakapan
 * sulit dibaca.
 */
export default function ActivityScreen({
  hanyaKomunikasi,
  penjelasan,
}: {
  hanyaKomunikasi?: boolean;
  penjelasan: string;
}) {
  const { flash } = useApp();
  const { data, source, reason, loading } = useActivities();
  const [fTipe, setFTipe] = useState('Semua');
  const [cari, setCari] = useState('');

  const dasar = useMemo(
    () => (hanyaKomunikasi ? (data as Baris[]).filter((a) => a.tipe !== 'Sistem') : (data as Baris[])),
    [data, hanyaKomunikasi],
  );

  const baris = useMemo(() => {
    const q = cari.trim().toLowerCase();
    return dasar.filter(
      (a) =>
        (fTipe === 'Semua' || a.tipe === fTipe) &&
        (!q || `${a.ringkasan} ${a.subjek ?? ''} ${a.oleh}`.toLowerCase().includes(q)),
    );
  }, [dasar, fTipe, cari]);

  const tipeAda = [...new Set(dasar.map((a) => a.tipe))].sort();
  const hariIni = dasar.filter((a) => a.createdAt.slice(0, 10) === new Date().toISOString().slice(0, 10)).length;

  function ekspor() {
    unduhCsv(
      `aktivitas-${new Date().toISOString().slice(0, 10)}.csv`,
      toCsv(['Waktu', 'Tipe', 'Subjek', 'Ringkasan', 'Oleh'],
        baris.map((a) => [a.createdAt, a.tipe, a.subjek ?? '', a.ringkasan, a.oleh])),
    );
    flash(`${baris.length} aktivitas diekspor`);
  }

  return (
    <div style={{ maxWidth: 940 }}>
      <Intro>{penjelasan}</Intro>

      <KpiRow
        items={[
          { label: 'Tercatat', nilai: String(dasar.length), catatan: 'seluruhnya' },
          { label: 'Hari ini', nilai: String(hariIni), catatan: 'aktivitas baru' },
          { label: 'Jenis', nilai: String(tipeAda.length), catatan: tipeAda.join(', ') || '—' },
        ]}
      />

      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 14 }}>
        <label
          style={{
            display: 'flex', alignItems: 'center', gap: 8, flex: 1, minWidth: 220, maxWidth: 320,
            padding: '6px 10px', background: 'var(--color-surface)',
            border: '1px solid var(--color-divider)', borderRadius: 2,
          }}
        >
          <Icon name="ph-magnifying-glass" style={{ fontSize: 15, opacity: 0.6 }} />
          <input
            className="input" placeholder="Cari isi, nama, atau petugas" value={cari}
            onChange={(e) => setCari(e.target.value)}
            style={{ border: 0, background: 'transparent', minHeight: 'auto', padding: 0, fontSize: 13 }}
          />
        </label>
        <select value={fTipe} onChange={(e) => setFTipe(e.target.value)} className="input" style={{ width: 'auto', fontSize: 13 }} aria-label="Jenis">
          <option>Semua</option>
          {tipeAda.map((t) => <option key={t}>{t}</option>)}
        </select>
        <button type="button" onClick={ekspor} className="btn btn-secondary" disabled={baris.length === 0}>
          <Icon name="ph-download-simple" />
          Ekspor
        </button>
      </div>

      <SourceBanner source={source} reason={reason} />

      {loading ? (
        <p style={{ fontSize: 13.5, color: MUTED }}>Memuat aktivitas…</p>
      ) : baris.length === 0 ? (
        <Empty
          ikon="ph-chat-circle-dots"
          judul="Belum ada aktivitas tercatat"
          petunjuk="Aktivitas terisi saat sales menekan WhatsApp, menelepon, atau mencatat hasil follow up."
        />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          {baris.map((a) => {
            const [ikon, warna] = IKON[a.tipe] ?? IKON.Catatan;
            return (
              <div key={a.id} style={{ display: 'flex', gap: 14, padding: '12px 4px', borderBottom: '1px solid var(--color-divider)' }}>
                <Icon name={ikon} style={{ fontSize: 18, color: warna, flexShrink: 0, marginTop: 2 }} />
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontSize: 13.5 }}>{a.ringkasan}</div>
                  <div style={{ fontSize: 11.5, color: FAINT, marginTop: 2 }}>
                    {a.subjek && <>{a.subjek} · </>}
                    {a.tipe} · {a.oleh}
                  </div>
                </div>
                <span style={{ fontSize: 11.5, color: MUTED, whiteSpace: 'nowrap' }}>
                  {new Date(a.createdAt).toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
