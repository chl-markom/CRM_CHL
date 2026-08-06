'use client';

import { useMemo, useState } from 'react';
import { persenTerbayar, rupiah, tanggalPendek } from '@/lib/customer';
import { toCsv, unduhCsv } from '@/lib/csv';
import { useApp } from '@/lib/app-state';
import { Bar, Empty, FAINT, Intro, KpiRow, MUTED, SourceBanner, useCustomers } from '@/components/Screen';
import Icon from '@/components/Icon';

/**
 * Payments — posisi pembayaran tiap customer.
 *
 * Diurutkan menurut sisa tagihan terbesar, bukan abjad: yang menentukan urutan
 * kerja penagihan adalah berapa yang belum masuk, bukan huruf depan namanya.
 */
export default function PaymentsScreen() {
  const { flash } = useApp();
  const { data, source, reason, loading, reload } = useCustomers();
  const [ubah, setUbah] = useState<number | null>(null);
  const [jumlah, setJumlah] = useState('');
  const [busy, setBusy] = useState(false);

  const readOnly = source !== 'neon';

  const baris = useMemo(
    () =>
      data
        .filter((c) => c.tahap !== 'Batal')
        .map((c) => ({ ...c, sisa: Math.max(0, c.harga - c.terbayar) }))
        .sort((a, b) => b.sisa - a.sisa),
    [data],
  );

  const nilai = baris.reduce((a, c) => a + c.harga, 0);
  const terbayar = baris.reduce((a, c) => a + c.terbayar, 0);
  const sisa = baris.reduce((a, c) => a + c.sisa, 0);
  const lunas = baris.filter((c) => c.sisa === 0).length;

  async function simpanBayar(id: number) {
    const n = Number(jumlah.replace(/[^\d]/g, ''));
    if (!n && n !== 0) {
      flash('Isi dulu jumlah yang sudah terbayar.');
      return;
    }
    if (readOnly) {
      flash('Data contoh — sambungkan database untuk mencatat pembayaran.');
      return;
    }
    setBusy(true);
    try {
      const r = await fetch(`/api/customers/${id}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ terbayar: n }),
      });
      const d = (await r.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
      if (!r.ok || !d?.ok) {
        flash(d?.error ?? `Gagal (${r.status})`);
        return;
      }
      flash('Jumlah terbayar diperbarui');
      setUbah(null);
      setJumlah('');
      await reload();
    } finally {
      setBusy(false);
    }
  }

  function ekspor() {
    unduhCsv(
      `pembayaran-${new Date().toISOString().slice(0, 10)}.csv`,
      toCsv(['Customer', 'Unit', 'Tahap', 'Metode', 'Nilai', 'DP', 'Terbayar', 'Sisa', '% terbayar', 'Jadwal akad'],
        baris.map((c) => [c.nama, c.unit, c.tahap, c.metodeBayar, c.harga, c.dp, c.terbayar, c.sisa, persenTerbayar(c), c.tanggalAkad ?? ''])),
    );
    flash('Rekap pembayaran diekspor');
  }

  return (
    <div>
      <Intro>
        Posisi pembayaran tiap customer, diurutkan menurut sisa tagihan terbesar. Yang menentukan
        urutan kerja penagihan adalah berapa yang belum masuk, bukan huruf depan namanya.
      </Intro>

      <KpiRow
        items={[
          { label: 'Nilai kontrak', nilai: rupiah(nilai), catatan: `${baris.length} transaksi aktif` },
          { label: 'Sudah diterima', nilai: rupiah(terbayar), catatan: nilai ? `${Math.round((terbayar / nilai) * 100)}%` : '—' },
          { label: 'Sisa tagihan', nilai: rupiah(sisa), catatan: 'belum masuk', warn: sisa > 0 },
          { label: 'Lunas', nilai: String(lunas), catatan: `dari ${baris.length}` },
        ]}
      />

      <div style={{ display: 'flex', marginBottom: 14 }}>
        <button type="button" onClick={ekspor} className="btn btn-secondary" style={{ marginLeft: 'auto' }} disabled={baris.length === 0}>
          <Icon name="ph-download-simple" />
          Ekspor
        </button>
      </div>

      <SourceBanner source={source} reason={reason} />

      {loading ? (
        <p style={{ fontSize: 13.5, color: MUTED }}>Memuat…</p>
      ) : baris.length === 0 ? (
        <Empty ikon="ph-currency-circle-dollar" judul="Belum ada transaksi aktif" petunjuk="Jalankan “Siapkan database” di /setup." />
      ) : (
        <table className="table">
          <thead>
            <tr>
              <th>Customer</th>
              <th>Metode</th>
              <th style={{ textAlign: 'right' }}>Nilai</th>
              <th style={{ textAlign: 'right' }}>Terbayar</th>
              <th style={{ textAlign: 'right' }}>Sisa</th>
              <th style={{ width: 140 }}>Progres</th>
              <th>Akad</th>
              <th style={{ width: 200 }} />
            </tr>
          </thead>
          <tbody>
            {baris.map((c) => (
              <tr key={c.id}>
                <td>
                  <div style={{ fontFamily: 'var(--font-heading)', fontWeight: 600 }}>{c.nama}</div>
                  <div style={{ fontSize: 11.5, color: FAINT }}>{c.cluster} {c.unit} · {c.tahap}</div>
                </td>
                <td style={{ fontSize: 13 }}>
                  {c.metodeBayar}
                  {c.metodeBayar === 'KPR' && <div style={{ fontSize: 11.5, color: FAINT }}>{c.bankKpr || '—'}</div>}
                </td>
                <td style={{ textAlign: 'right', fontSize: 13 }}>{rupiah(c.harga)}</td>
                <td style={{ textAlign: 'right', fontSize: 13 }}>{rupiah(c.terbayar)}</td>
                <td style={{ textAlign: 'right', fontSize: 13, color: c.sisa > 0 ? 'var(--color-accent-2-700)' : MUTED }}>
                  {rupiah(c.sisa)}
                </td>
                <td>
                  <div style={{ fontSize: 11.5, color: FAINT }}>{persenTerbayar(c)}%</div>
                  <Bar nilai={persenTerbayar(c)} maks={100} />
                </td>
                <td style={{ fontSize: 12.5, color: MUTED }}>{tanggalPendek(c.tanggalAkad)}</td>
                <td>
                  {ubah === c.id ? (
                    <span style={{ display: 'flex', gap: 6 }}>
                      <input
                        className="input" inputMode="numeric" autoFocus value={jumlah}
                        onChange={(e) => setJumlah(e.target.value)}
                        style={{ fontSize: 12.5, minHeight: 'auto', padding: '4px 6px' }}
                      />
                      <button type="button" className="btn btn-primary" style={{ fontSize: 12 }} disabled={busy} onClick={() => void simpanBayar(c.id)}>
                        Simpan
                      </button>
                      <button type="button" className="btn btn-ghost" style={{ fontSize: 12 }} onClick={() => setUbah(null)}>
                        Batal
                      </button>
                    </span>
                  ) : (
                    <button
                      type="button" className="btn btn-secondary" style={{ fontSize: 12.5 }}
                      onClick={() => { setUbah(c.id); setJumlah(String(c.terbayar)); }}
                    >
                      <Icon name="ph-pencil-simple" />
                      Catat bayar
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
