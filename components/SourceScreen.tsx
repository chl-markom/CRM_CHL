'use client';

import { useMemo } from 'react';
import { useApp } from '@/lib/app-state';
import { rupiah } from '@/lib/customer';
import { toCsv, unduhCsv } from '@/lib/csv';
import { Bar, Empty, FAINT, Intro, KpiRow, MUTED, SourceBanner, useCustomers } from './Screen';
import Icon from './Icon';

/**
 * Tiga layar Marketing memandang kolom yang sama — `leads.sumber` — dari sudut
 * berbeda: berapa yang masuk, berapa yang jadi, dan seberapa berkualitas.
 * Perhitungannya disatukan di sini supaya ketiganya tidak pernah berselisih.
 */
export type Sudut = 'volume' | 'atribusi' | 'kualitas';

export default function SourceScreen({ sudut, penjelasan }: { sudut: Sudut; penjelasan: string }) {
  const { leads, leadsSource, flash } = useApp();
  const { data: customers, source, reason, loading } = useCustomers();

  const baris = useMemo(() => {
    const nama = [...new Set(leads.map((l) => l.sumber).filter(Boolean))].sort();
    return nama
      .map((s) => {
        const rows = leads.filter((l) => l.sumber === s);
        // Customer tidak menyimpan sumber lead-nya; dicocokkan lewat nomor HP,
        // satu-satunya kolom yang pasti sama di kedua tabel.
        const hp = new Set(rows.map((l) => l.hp));
        const jadi = customers.filter((c) => hp.has(c.hp));
        const skor = rows.reduce((a, l) => a + l.skor, 0) / (rows.length || 1);
        return {
          nama: s,
          lead: rows.length,
          hot: rows.filter((l) => l.skor >= 75).length,
          skorRata: Math.round(skor),
          customer: jadi.length,
          konversi: rows.length ? Math.round((jadi.length / rows.length) * 100) : 0,
          nilai: jadi.reduce((a, c) => a + c.harga, 0),
        };
      })
      .sort((a, b) =>
        sudut === 'atribusi' ? b.nilai - a.nilai : sudut === 'kualitas' ? b.skorRata - a.skorRata : b.lead - a.lead,
      );
  }, [leads, customers, sudut]);

  const maks = Math.max(1, ...baris.map((b) => (sudut === 'atribusi' ? b.nilai : sudut === 'kualitas' ? b.skorRata : b.lead)));
  const totalNilai = baris.reduce((a, b) => a + b.nilai, 0);

  function ekspor() {
    unduhCsv(
      `sumber-lead-${new Date().toISOString().slice(0, 10)}.csv`,
      toCsv(['Sumber', 'Lead', 'Hot', 'Skor rata-rata', 'Jadi customer', 'Konversi %', 'Nilai transaksi'],
        baris.map((b) => [b.nama, b.lead, b.hot, b.skorRata, b.customer, b.konversi, b.nilai])),
    );
    flash(`${baris.length} sumber diekspor`);
  }

  return (
    <div style={{ maxWidth: 940 }}>
      <Intro>{penjelasan}</Intro>

      <KpiRow
        items={[
          { label: 'Sumber aktif', nilai: String(baris.length), catatan: `${leads.length} lead` },
          { label: 'Jadi customer', nilai: String(baris.reduce((a, b) => a + b.customer, 0)), catatan: 'dicocokkan lewat nomor HP' },
          { label: 'Nilai teratribusi', nilai: rupiah(totalNilai), catatan: 'dari sumber yang terlacak' },
          {
            label: 'Sumber terbaik',
            nilai: baris[0]?.nama ?? '—',
            catatan: sudut === 'atribusi' ? 'nilai terbesar' : sudut === 'kualitas' ? 'skor tertinggi' : 'lead terbanyak',
          },
        ]}
      />

      <div style={{ display: 'flex', marginBottom: 14 }}>
        <button type="button" onClick={ekspor} className="btn btn-secondary" style={{ marginLeft: 'auto' }} disabled={baris.length === 0}>
          <Icon name="ph-download-simple" />
          Ekspor
        </button>
      </div>

      <SourceBanner source={source ?? leadsSource} reason={reason} />

      {loading ? (
        <p style={{ fontSize: 13.5, color: MUTED }}>Memuat…</p>
      ) : baris.length === 0 ? (
        <Empty ikon="ph-megaphone" judul="Belum ada sumber lead" petunjuk="Sumber terisi saat lead ditambahkan atau diimpor." />
      ) : (
        <table className="table">
          <thead>
            <tr>
              <th>Sumber</th>
              <th style={{ textAlign: 'center' }}>Lead</th>
              {sudut !== 'atribusi' && <th style={{ textAlign: 'center' }}>Hot</th>}
              {sudut !== 'volume' && <th style={{ textAlign: 'center' }}>Skor rata-rata</th>}
              <th style={{ textAlign: 'center' }}>Jadi customer</th>
              <th style={{ textAlign: 'center' }}>Konversi</th>
              {sudut !== 'kualitas' && <th style={{ textAlign: 'right' }}>Nilai</th>}
              <th style={{ width: 120 }} />
            </tr>
          </thead>
          <tbody>
            {baris.map((b) => (
              <tr key={b.nama}>
                <td style={{ fontFamily: 'var(--font-heading)', fontWeight: 600 }}>{b.nama}</td>
                <td style={{ textAlign: 'center', fontSize: 13 }}>{b.lead}</td>
                {sudut !== 'atribusi' && <td style={{ textAlign: 'center', fontSize: 13, color: FAINT }}>{b.hot}</td>}
                {sudut !== 'volume' && <td style={{ textAlign: 'center', fontSize: 13 }}>{b.skorRata}</td>}
                <td style={{ textAlign: 'center', fontSize: 13 }}>{b.customer}</td>
                <td style={{ textAlign: 'center' }}>
                  <span className={`tag ${b.konversi >= 20 ? 'tag-accent' : 'tag-neutral'}`}>{b.konversi}%</span>
                </td>
                {sudut !== 'kualitas' && <td style={{ textAlign: 'right', fontSize: 13 }}>{rupiah(b.nilai)}</td>}
                <td>
                  <Bar
                    nilai={sudut === 'atribusi' ? b.nilai : sudut === 'kualitas' ? b.skorRata : b.lead}
                    maks={maks}
                    warna={sudut === 'atribusi' ? 'var(--color-accent-2)' : undefined}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {sudut === 'atribusi' && (
        <p style={{ fontSize: 12, color: FAINT, marginTop: 14, lineHeight: 1.6 }}>
          Atribusi dicocokkan lewat nomor HP karena tabel customer tidak menyimpan sumber lead-nya.
          Customer yang nomornya berubah setelah booking tidak akan terhitung di sini.
        </p>
      )}
    </div>
  );
}
