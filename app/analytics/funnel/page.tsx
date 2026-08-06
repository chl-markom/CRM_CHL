'use client';

import { useMemo } from 'react';
import { useApp } from '@/lib/app-state';
import { LEAD_STAGES } from '@/lib/data';
import { TAHAP, rupiah } from '@/lib/customer';
import { Bar, Empty, FAINT, Intro, KpiRow, MUTED, SourceBanner, useCustomers } from '@/components/Screen';

/**
 * Funnel — berapa lead yang bertahan di tiap tahap.
 *
 * Dua corong disandingkan karena perjalanannya memang dua: lead berhenti di
 * Booking, transaksi justru mulai dari sana. Menggabungkannya jadi satu garis
 * akan menyembunyikan tempat customer paling sering tersendat, yaitu KPR.
 */
export default function FunnelScreen() {
  const { leads, leadsSource } = useApp();
  const { data: customers, source, reason, loading } = useCustomers();

  const corongLead = useMemo(
    () => LEAD_STAGES.filter((s) => s !== 'Lost').map((s) => ({ nama: s, jumlah: leads.filter((l) => l.status === s).length })),
    [leads],
  );
  const corongTransaksi = useMemo(
    () => TAHAP.filter((t) => t !== 'Batal').map((t) => ({
      nama: t,
      jumlah: customers.filter((c) => c.tahap === t).length,
      nilai: customers.filter((c) => c.tahap === t).reduce((a, c) => a + c.harga, 0),
    })),
    [customers],
  );

  const lost = leads.filter((l) => l.status === 'Lost').length;
  const batal = customers.filter((c) => c.tahap === 'Batal').length;
  const maksLead = Math.max(1, ...corongLead.map((c) => c.jumlah));
  const maksTx = Math.max(1, ...corongTransaksi.map((c) => c.jumlah));
  const masuk = corongLead[0]?.jumlah ?? 0;
  const tutup = customers.filter((c) => c.tahap === 'Serah terima' || c.tahap === 'Akad').length;

  return (
    <div style={{ maxWidth: 900 }}>
      <Intro>
        Berapa banyak yang bertahan di tiap tahap. Corong lead dan corong transaksi dipisah karena
        perjalanannya memang dua — lead berhenti di Booking, transaksi baru mulai dari sana.
      </Intro>

      <KpiRow
        items={[
          { label: 'Lead aktif', nilai: String(leads.length), catatan: `${masuk} baru masuk` },
          { label: 'Jadi customer', nilai: String(customers.length), catatan: leads.length ? `${Math.round((customers.length / leads.length) * 100)}% dari lead` : '—' },
          { label: 'Sampai akad', nilai: String(tutup), catatan: 'akad & serah terima' },
          { label: 'Gugur', nilai: String(lost + batal), catatan: `${lost} lead lost · ${batal} batal`, warn: lost + batal > 0 },
        ]}
      />

      <SourceBanner source={source ?? leadsSource} reason={reason} />

      {loading ? (
        <p style={{ fontSize: 13.5, color: MUTED }}>Memuat…</p>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 36, alignItems: 'start' }}>
          <section>
            <h5 style={{ margin: '0 0 12px' }}>Corong lead</h5>
            {corongLead.map((c, i) => (
              <div key={c.nama} style={{ marginBottom: 12 }}>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, fontSize: 13 }}>
                  <span>{c.nama}</span>
                  <span style={{ marginLeft: 'auto', fontFamily: 'var(--font-heading)', fontWeight: 600 }}>{c.jumlah}</span>
                  {i > 0 && corongLead[i - 1].jumlah > 0 && (
                    <span style={{ fontSize: 11.5, color: FAINT, minWidth: 42, textAlign: 'right' }}>
                      {Math.round((c.jumlah / corongLead[i - 1].jumlah) * 100)}%
                    </span>
                  )}
                </div>
                <Bar nilai={c.jumlah} maks={maksLead} />
              </div>
            ))}
          </section>

          <section>
            <h5 style={{ margin: '0 0 12px' }}>Corong transaksi</h5>
            {corongTransaksi.map((c) => (
              <div key={c.nama} style={{ marginBottom: 12 }}>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, fontSize: 13 }}>
                  <span>{c.nama}</span>
                  <span style={{ marginLeft: 'auto', fontFamily: 'var(--font-heading)', fontWeight: 600 }}>{c.jumlah}</span>
                  <span style={{ fontSize: 11.5, color: FAINT, minWidth: 72, textAlign: 'right' }}>{rupiah(c.nilai)}</span>
                </div>
                <Bar nilai={c.jumlah} maks={maksTx} warna="var(--color-accent-2)" />
              </div>
            ))}
          </section>
        </div>
      )}

      {!loading && leads.length === 0 && customers.length === 0 && (
        <Empty ikon="ph-funnel" judul="Belum ada data" petunjuk="Jalankan “Siapkan database” di /setup." />
      )}
    </div>
  );
}
