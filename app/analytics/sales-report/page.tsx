'use client';

import { useMemo } from 'react';
import { useApp } from '@/lib/app-state';
import { SALES_NAMES } from '@/lib/data';
import { TAHAP_AKTIF, rupiah, type Tahap } from '@/lib/customer';
import { toCsv, unduhCsv } from '@/lib/csv';
import { Bar, FAINT, Intro, Intro as _I, KpiRow, MUTED, SourceBanner, useCustomers } from '@/components/Screen';
import Icon from '@/components/Icon';

/** Laporan per sales: lead yang dipegang, konversi, dan nilai yang dibawa masuk. */
export default function SalesReportScreen() {
  const { leads, leadsSource, flash } = useApp();
  const { data: customers, source, reason, loading } = useCustomers();

  const baris = useMemo(() => {
    // Nama sales diambil dari data, bukan hanya dari daftar tetap — sales yang
    // diketik manual saat impor tetap harus muncul di laporan.
    const nama = [...new Set([...SALES_NAMES, ...leads.map((l) => l.sales), ...customers.map((c) => c.sales)])]
      .filter((n) => n && n !== '—')
      .sort();
    return nama.map((n) => {
      const lead = leads.filter((l) => l.sales === n);
      const cust = customers.filter((c) => c.sales === n);
      const aktif = cust.filter((c) => TAHAP_AKTIF.includes(c.tahap as Tahap));
      const tutup = cust.filter((c) => c.tahap === 'Akad' || c.tahap === 'Serah terima');
      return {
        nama: n,
        lead: lead.length,
        customer: cust.length,
        konversi: lead.length ? Math.round((cust.length / (lead.length + cust.length)) * 100) : 0,
        nilaiAktif: aktif.reduce((a, c) => a + c.harga, 0),
        nilaiTutup: tutup.reduce((a, c) => a + c.harga, 0),
        terbayar: cust.reduce((a, c) => a + c.terbayar, 0),
      };
    }).sort((a, b) => b.nilaiTutup - a.nilaiTutup);
  }, [leads, customers]);

  const maks = Math.max(1, ...baris.map((b) => b.nilaiTutup));

  function ekspor() {
    unduhCsv(
      `laporan-sales-${new Date().toISOString().slice(0, 10)}.csv`,
      toCsv(
        ['Sales', 'Lead dipegang', 'Customer', 'Konversi %', 'Nilai aktif', 'Nilai closing', 'Terbayar'],
        baris.map((b) => [b.nama, b.lead, b.customer, b.konversi, b.nilaiAktif, b.nilaiTutup, b.terbayar]),
      ),
    );
    flash(`${baris.length} baris laporan diekspor`);
  }

  return (
    <div style={{ maxWidth: 1000 }}>
      <Intro>
        Kinerja per sales, dihitung dari lead yang dipegang dan customer yang dihasilkan. Konversi
        dihitung terhadap seluruh lead yang pernah dipegang, bukan hanya yang masih terbuka.
      </Intro>

      <KpiRow
        items={[
          { label: 'Sales aktif', nilai: String(baris.filter((b) => b.lead + b.customer > 0).length), catatan: `dari ${baris.length} terdaftar` },
          { label: 'Nilai closing', nilai: rupiah(baris.reduce((a, b) => a + b.nilaiTutup, 0)), catatan: 'akad & serah terima' },
          { label: 'Nilai berjalan', nilai: rupiah(baris.reduce((a, b) => a + b.nilaiAktif, 0)), catatan: 'belum akad' },
          { label: 'Sudah terbayar', nilai: rupiah(baris.reduce((a, b) => a + b.terbayar, 0)), catatan: 'seluruh customer' },
        ]}
      />

      <div style={{ display: 'flex', marginBottom: 14 }}>
        <button type="button" onClick={ekspor} className="btn btn-secondary" style={{ marginLeft: 'auto' }}>
          <Icon name="ph-download-simple" />
          Ekspor
        </button>
      </div>

      <SourceBanner source={source ?? leadsSource} reason={reason} />

      {loading ? (
        <p style={{ fontSize: 13.5, color: MUTED }}>Memuat…</p>
      ) : (
        <table className="table">
          <thead>
            <tr>
              <th>Sales</th>
              <th style={{ textAlign: 'center' }}>Lead</th>
              <th style={{ textAlign: 'center' }}>Customer</th>
              <th style={{ textAlign: 'center' }}>Konversi</th>
              <th style={{ textAlign: 'right' }}>Nilai berjalan</th>
              <th style={{ textAlign: 'right' }}>Nilai closing</th>
              <th style={{ width: 130 }} />
            </tr>
          </thead>
          <tbody>
            {baris.map((b) => (
              <tr key={b.nama}>
                <td style={{ fontFamily: 'var(--font-heading)', fontWeight: 600 }}>{b.nama}</td>
                <td style={{ textAlign: 'center', fontSize: 13 }}>{b.lead}</td>
                <td style={{ textAlign: 'center', fontSize: 13 }}>{b.customer}</td>
                <td style={{ textAlign: 'center' }}>
                  <span className={`tag ${b.konversi >= 40 ? 'tag-accent' : 'tag-neutral'}`}>{b.konversi}%</span>
                </td>
                <td style={{ textAlign: 'right', fontSize: 13 }}>{rupiah(b.nilaiAktif)}</td>
                <td style={{ textAlign: 'right', fontSize: 13 }}>{rupiah(b.nilaiTutup)}</td>
                <td><Bar nilai={b.nilaiTutup} maks={maks} warna="var(--color-accent-2)" /></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
