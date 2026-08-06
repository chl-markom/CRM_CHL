'use client';

import { useMemo, useState } from 'react';
import {
  kelengkapan,
  labelFollowup,
  persenTerbayar,
  rupiah,
  tahapInk,
  tanggalPendek,
  type Customer,
} from '@/lib/customer';
import { toCsv, unduhCsv } from '@/lib/csv';
import { useApp } from '@/lib/app-state';
import { Bar, Empty, FAINT, Intro, KpiRow, MUTED, SourceBanner, useCustomers } from './Screen';
import Icon from './Icon';

/**
 * Satu layar untuk kelima tahap Transaction.
 *
 * Booking, SPK, Pengajuan KPR, Akad, dan Serah terima bukan lima kumpulan data
 * yang berbeda — semuanya baris `customers` pada tahap yang berbeda. Menulis
 * lima layar terpisah berarti lima tempat yang harus diperbaiki setiap kali
 * kolomnya berubah.
 */
export default function TransactionScreen({
  tahap,
  penjelasan,
  kolomKhusus,
}: {
  tahap: string;
  penjelasan: string;
  /** Kolom yang hanya relevan pada tahap ini. */
  kolomKhusus?: 'kpr' | 'akad' | 'dokumen';
}) {
  const { flash } = useApp();
  const { data, source, reason, loading } = useCustomers();
  const [cari, setCari] = useState('');

  const baris = useMemo(() => {
    const q = cari.trim().toLowerCase();
    return data
      .filter((c) => c.tahap === tahap)
      .filter((c) => !q || `${c.nama} ${c.unit} ${c.cluster} ${c.sales}`.toLowerCase().includes(q));
  }, [data, tahap, cari]);

  const nilai = baris.reduce((t, c) => t + c.harga, 0);
  const terbayar = baris.reduce((t, c) => t + c.terbayar, 0);
  const dokKurang = baris.filter((c) => !kelengkapan(c.dokumen).lengkap).length;

  function ekspor() {
    const isi = toCsv(
      ['Customer', 'HP', 'Cluster', 'Unit', 'Tipe', 'Nilai', 'Terbayar', 'Metode', 'Status KPR', 'Dokumen', 'Follow up', 'Sales'],
      baris.map((c) => {
        const d = kelengkapan(c.dokumen);
        return [c.nama, c.hp, c.cluster, c.unit, c.tipeUnit, c.harga, c.terbayar, c.metodeBayar,
                c.statusKpr, `${d.siap}/${d.total}`, c.followupBerikutnya ?? '', c.sales];
      }),
    );
    unduhCsv(`${tahap.toLowerCase().replace(/\s+/g, '-')}-${new Date().toISOString().slice(0, 10)}.csv`, isi);
    flash(`${baris.length} transaksi diekspor ke CSV`);
  }

  return (
    <div>
      <Intro>{penjelasan}</Intro>

      <KpiRow
        items={[
          { label: `Di tahap ${tahap}`, nilai: String(baris.length), catatan: `dari ${data.length} customer` },
          { label: 'Nilai transaksi', nilai: rupiah(nilai), catatan: 'total di tahap ini' },
          { label: 'Sudah terbayar', nilai: rupiah(terbayar), catatan: nilai ? `${Math.round((terbayar / nilai) * 100)}% dari nilai` : '—' },
          { label: 'Dokumen kurang', nilai: String(dokKurang), catatan: 'menahan proses', warn: dokKurang > 0 },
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
            className="input"
            placeholder="Nama, unit, atau sales"
            value={cari}
            onChange={(e) => setCari(e.target.value)}
            style={{ border: 0, background: 'transparent', minHeight: 'auto', padding: 0, fontSize: 13 }}
          />
        </label>
        <button type="button" onClick={ekspor} className="btn btn-secondary" disabled={baris.length === 0}>
          <Icon name="ph-download-simple" />
          Ekspor
        </button>
        <span style={{ marginLeft: 'auto', fontSize: 12.5, color: MUTED }}>
          {source === 'neon' ? 'dari Neon' : 'data contoh'}
        </span>
      </div>

      <SourceBanner source={source} reason={reason} />

      {loading ? (
        <p style={{ fontSize: 13.5, color: MUTED, padding: '24px 4px' }}>Memuat transaksi…</p>
      ) : baris.length === 0 ? (
        <Empty
          ikon="ph-receipt"
          judul={`Tidak ada transaksi di tahap ${tahap}`}
          petunjuk="Tahap customer diubah dari layar Database Customer."
        />
      ) : (
        <table className="table">
          <thead>
            <tr>
              <th>Customer</th>
              <th>Unit</th>
              <th style={{ textAlign: 'right' }}>Nilai</th>
              <th>Pembayaran</th>
              {kolomKhusus === 'kpr' && <th>Status KPR</th>}
              {kolomKhusus === 'akad' && <th>Jadwal akad</th>}
              {kolomKhusus === 'dokumen' && <th style={{ textAlign: 'center' }}>Dokumen</th>}
              <th>Follow up</th>
              <th>Sales</th>
            </tr>
          </thead>
          <tbody>
            {baris.map((c) => {
              const dok = kelengkapan(c.dokumen);
              const pct = persenTerbayar(c);
              return (
                <tr key={c.id}>
                  <td>
                    <div style={{ fontFamily: 'var(--font-heading)', fontWeight: 600 }}>{c.nama}</div>
                    <div style={{ fontSize: 11.5, color: FAINT }}>{c.hp}</div>
                  </td>
                  <td style={{ fontSize: 13 }}>
                    {c.unit || '—'}
                    <div style={{ fontSize: 11.5, color: FAINT }}>{c.cluster} · {c.tipeUnit}</div>
                  </td>
                  <td style={{ textAlign: 'right', fontSize: 13 }}>{rupiah(c.harga)}</td>
                  <td style={{ minWidth: 130 }}>
                    <div style={{ fontSize: 12.5 }}>{rupiah(c.terbayar)} · {pct}%</div>
                    <Bar nilai={pct} maks={100} />
                  </td>
                  {kolomKhusus === 'kpr' && (
                    <td style={{ fontSize: 13 }}>
                      {c.bankKpr || '—'}
                      <div style={{ fontSize: 11.5, color: FAINT }}>{c.statusKpr}</div>
                    </td>
                  )}
                  {kolomKhusus === 'akad' && (
                    <td style={{ fontSize: 13 }}>{tanggalPendek(c.tanggalAkad)}</td>
                  )}
                  {kolomKhusus === 'dokumen' && (
                    <td style={{ textAlign: 'center' }}>
                      <span className={`tag ${dok.lengkap ? 'tag-accent' : 'tag-neutral'}`}>
                        {dok.siap}/{dok.total}
                      </span>
                    </td>
                  )}
                  <td style={{ fontSize: 12.5, color: MUTED }}>{labelFollowup(c.followupBerikutnya)}</td>
                  <td style={{ fontSize: 13 }}>{c.sales}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </div>
  );
}
