'use client';

import { useMemo } from 'react';
import { useApp } from '@/lib/app-state';
import { rupiah } from '@/lib/customer';
import { Bar, FAINT, Intro, KpiRow, MUTED, SourceBanner, useCustomers } from '@/components/Screen';

/**
 * Forecast — nilai pipeline dibobot menurut peluang tiap tahap.
 *
 * Bobotnya ditulis terbuka di layar, bukan disembunyikan di kode. Angka ramalan
 * yang tidak bisa ditelusuri asalnya lebih berbahaya daripada tidak ada ramalan:
 * orang memperlakukannya sebagai fakta.
 */
const BOBOT: Record<string, number> = {
  Booking: 0.6,
  SPK: 0.75,
  'Pengajuan KPR': 0.7,
  Akad: 0.95,
  'Serah terima': 1,
  Batal: 0,
};

export default function ForecastScreen() {
  const { leadsSource } = useApp();
  const { data, source, reason, loading } = useCustomers();

  const baris = useMemo(
    () =>
      Object.keys(BOBOT)
        .filter((t) => t !== 'Batal' && t !== 'Serah terima')
        .map((tahap) => {
          const rows = data.filter((c) => c.tahap === tahap);
          const nilai = rows.reduce((a, c) => a + c.harga, 0);
          return { tahap, jumlah: rows.length, nilai, bobot: BOBOT[tahap], dibobot: Math.round(nilai * BOBOT[tahap]) };
        }),
    [data],
  );

  const totalKotor = baris.reduce((a, b) => a + b.nilai, 0);
  const totalBobot = baris.reduce((a, b) => a + b.dibobot, 0);
  const sudahTutup = data.filter((c) => c.tahap === 'Serah terima').reduce((a, c) => a + c.harga, 0);
  const maks = Math.max(1, ...baris.map((b) => b.nilai));

  return (
    <div style={{ maxWidth: 860 }}>
      <Intro>
        Nilai pipeline dikalikan peluang tiap tahap. Bobotnya ditulis di tabel, bukan disembunyikan
        di kode — ramalan yang tidak bisa ditelusuri asalnya cenderung diperlakukan sebagai fakta.
      </Intro>

      <KpiRow
        items={[
          { label: 'Pipeline kotor', nilai: rupiah(totalKotor), catatan: 'belum dibobot' },
          { label: 'Perkiraan tercapai', nilai: rupiah(totalBobot), catatan: totalKotor ? `${Math.round((totalBobot / totalKotor) * 100)}% dari kotor` : '—' },
          { label: 'Sudah selesai', nilai: rupiah(sudahTutup), catatan: 'serah terima' },
          { label: 'Proyeksi total', nilai: rupiah(totalBobot + sudahTutup), catatan: 'selesai + perkiraan' },
        ]}
      />

      <SourceBanner source={source ?? leadsSource} reason={reason} />

      {loading ? (
        <p style={{ fontSize: 13.5, color: MUTED }}>Memuat…</p>
      ) : (
        <table className="table">
          <thead>
            <tr>
              <th>Tahap</th>
              <th style={{ textAlign: 'center' }}>Transaksi</th>
              <th style={{ textAlign: 'right' }}>Nilai kotor</th>
              <th style={{ textAlign: 'center' }}>Peluang</th>
              <th style={{ textAlign: 'right' }}>Dibobot</th>
              <th style={{ width: 130 }} />
            </tr>
          </thead>
          <tbody>
            {baris.map((b) => (
              <tr key={b.tahap}>
                <td style={{ fontFamily: 'var(--font-heading)', fontWeight: 600 }}>{b.tahap}</td>
                <td style={{ textAlign: 'center', fontSize: 13 }}>{b.jumlah}</td>
                <td style={{ textAlign: 'right', fontSize: 13 }}>{rupiah(b.nilai)}</td>
                <td style={{ textAlign: 'center', fontSize: 13, color: FAINT }}>{Math.round(b.bobot * 100)}%</td>
                <td style={{ textAlign: 'right', fontSize: 13, fontFamily: 'var(--font-heading)', fontWeight: 600 }}>{rupiah(b.dibobot)}</td>
                <td><Bar nilai={b.nilai} maks={maks} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <p style={{ fontSize: 12, color: FAINT, marginTop: 14, lineHeight: 1.6 }}>
        Pengajuan KPR diberi peluang lebih rendah dari SPK karena penolakan bank adalah penyebab
        batal tersering. Sesuaikan bobotnya di <code>app/analytics/forecast/page.tsx</code> bila
        angka historis Anda berbeda.
      </p>
    </div>
  );
}
