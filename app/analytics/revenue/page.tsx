'use client';

import { useMemo } from 'react';
import { rupiah } from '@/lib/customer';
import { toCsv, unduhCsv } from '@/lib/csv';
import { useApp } from '@/lib/app-state';
import { Bar, Empty, FAINT, Intro, KpiRow, MUTED, SourceBanner, useCustomers } from '@/components/Screen';
import Icon from '@/components/Icon';

/**
 * Revenue — uang yang benar-benar masuk, dipisah dari nilai yang baru dijanjikan.
 *
 * Dua angka itu sering dicampur dan itu berbahaya: nilai kontrak tidak membayar
 * gaji, uang yang sudah diterima yang membayarnya.
 */
export default function RevenueScreen() {
  const { flash } = useApp();
  const { data, source, reason, loading } = useCustomers();

  const perBulan = useMemo(() => {
    const peta = new Map<string, { nilai: number; terbayar: number; jumlah: number }>();
    for (const c of data) {
      const kunci = (c.tanggalBooking ?? '').slice(0, 7) || 'Tanpa tanggal';
      const r = peta.get(kunci) ?? { nilai: 0, terbayar: 0, jumlah: 0 };
      r.nilai += c.harga;
      r.terbayar += c.terbayar;
      r.jumlah++;
      peta.set(kunci, r);
    }
    return [...peta.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [data]);

  const perCluster = useMemo(() => {
    const peta = new Map<string, number>();
    for (const c of data) peta.set(c.cluster || '—', (peta.get(c.cluster || '—') ?? 0) + c.terbayar);
    return [...peta.entries()].sort((a, b) => b[1] - a[1]);
  }, [data]);

  const nilai = data.reduce((a, c) => a + c.harga, 0);
  const terbayar = data.reduce((a, c) => a + c.terbayar, 0);
  const piutang = data.filter((c) => c.tahap !== 'Batal').reduce((a, c) => a + Math.max(0, c.harga - c.terbayar), 0);
  const maksBulan = Math.max(1, ...perBulan.map(([, v]) => v.nilai));
  const maksCluster = Math.max(1, ...perCluster.map(([, v]) => v));

  function ekspor() {
    unduhCsv(
      `revenue-${new Date().toISOString().slice(0, 10)}.csv`,
      toCsv(['Bulan booking', 'Jumlah transaksi', 'Nilai kontrak', 'Sudah terbayar'],
        perBulan.map(([b, v]) => [b, v.jumlah, v.nilai, v.terbayar])),
    );
    flash('Rekap revenue diekspor');
  }

  return (
    <div style={{ maxWidth: 900 }}>
      <Intro>
        Uang yang sudah diterima dipisah dari nilai yang baru dijanjikan. Nilai kontrak tidak
        membayar gaji; uang yang sudah masuk yang membayarnya.
      </Intro>

      <KpiRow
        items={[
          { label: 'Nilai kontrak', nilai: rupiah(nilai), catatan: `${data.length} transaksi` },
          { label: 'Sudah diterima', nilai: rupiah(terbayar), catatan: nilai ? `${Math.round((terbayar / nilai) * 100)}% dari kontrak` : '—' },
          { label: 'Piutang berjalan', nilai: rupiah(piutang), catatan: 'di luar yang batal', warn: piutang > 0 },
          { label: 'Rata-rata transaksi', nilai: data.length ? rupiah(Math.round(nilai / data.length)) : '—', catatan: 'per customer' },
        ]}
      />

      <div style={{ display: 'flex', marginBottom: 14 }}>
        <button type="button" onClick={ekspor} className="btn btn-secondary" style={{ marginLeft: 'auto' }} disabled={data.length === 0}>
          <Icon name="ph-download-simple" />
          Ekspor
        </button>
      </div>

      <SourceBanner source={source} reason={reason} />

      {loading ? (
        <p style={{ fontSize: 13.5, color: MUTED }}>Memuat…</p>
      ) : data.length === 0 ? (
        <Empty ikon="ph-currency-circle-dollar" judul="Belum ada transaksi" petunjuk="Jalankan “Siapkan database” di /setup." />
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 36, alignItems: 'start' }}>
          <section>
            <h5 style={{ margin: '0 0 12px' }}>Per bulan booking</h5>
            {perBulan.map(([bulan, v]) => (
              <div key={bulan} style={{ marginBottom: 12 }}>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, fontSize: 13 }}>
                  <span>{bulan}</span>
                  <span style={{ fontSize: 11.5, color: FAINT }}>{v.jumlah} transaksi</span>
                  <span style={{ marginLeft: 'auto', fontFamily: 'var(--font-heading)', fontWeight: 600 }}>{rupiah(v.nilai)}</span>
                </div>
                <Bar nilai={v.nilai} maks={maksBulan} />
                <div style={{ fontSize: 11.5, color: FAINT, marginTop: 3 }}>diterima {rupiah(v.terbayar)}</div>
              </div>
            ))}
          </section>

          <section>
            <h5 style={{ margin: '0 0 12px' }}>Uang diterima per cluster</h5>
            {perCluster.map(([cluster, v]) => (
              <div key={cluster} style={{ marginBottom: 12 }}>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, fontSize: 13 }}>
                  <span>{cluster}</span>
                  <span style={{ marginLeft: 'auto', fontFamily: 'var(--font-heading)', fontWeight: 600 }}>{rupiah(v)}</span>
                </div>
                <Bar nilai={v} maks={maksCluster} warna="var(--color-accent-2)" />
              </div>
            ))}
          </section>
        </div>
      )}
    </div>
  );
}
