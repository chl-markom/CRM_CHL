'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  TAHAP,
  TAHAP_AKTIF,
  hariKeFollowup,
  kelengkapan,
  labelFollowup,
  persenTerbayar,
  rupiah,
  tahapInk,
  type Customer,
} from '@/lib/customer';
import { useApp } from '@/lib/app-state';
import { toCsv, unduhCsv } from '@/lib/csv';
import Icon from '@/components/Icon';
import CustomerDrawer from '@/components/CustomerDrawer';
import CustomerForm from '@/components/CustomerForm';

/**
 * Database Customer — daftar pembeli beserta keadaan transaksinya.
 *
 * Urutan bawaannya adalah jadwal follow up, bukan abjad atau tanggal masuk:
 * layar ini dibuka untuk menjawab "siapa yang harus saya hubungi sekarang",
 * dan urutan itulah satu-satunya yang menjawabnya tanpa perlu disortir dulu.
 */

const MUTED = 'color-mix(in srgb, var(--color-text) 55%, transparent)';
const FAINT = 'color-mix(in srgb, var(--color-text) 40%, transparent)';

type Saring = 'Semua' | 'Perlu follow up' | 'Dokumen kurang' | (typeof TAHAP)[number];

const SARINGAN: Saring[] = ['Semua', 'Perlu follow up', 'Dokumen kurang', ...TAHAP];

function Kpi({ label, nilai, catatan, warn }: { label: string; nilai: string; catatan: string; warn?: boolean }) {
  return (
    <div
      style={{
        flex: '1 1 150px',
        padding: '12px 14px',
        border: '1px solid var(--color-divider)',
        borderTop: `2px solid ${warn ? 'var(--color-accent-2)' : 'var(--color-accent)'}`,
        background: 'var(--color-surface)',
      }}
    >
      <div style={{ fontSize: 10.5, letterSpacing: '.12em', textTransform: 'uppercase', color: FAINT }}>
        {label}
      </div>
      <div style={{ fontSize: 26, fontFamily: 'var(--font-heading)', margin: '4px 0 2px' }}>{nilai}</div>
      <div style={{ fontSize: 12, color: MUTED }}>{catatan}</div>
    </div>
  );
}

export default function CustomerDatabaseScreen() {
  const { flash } = useApp();
  const [rows, setRows] = useState<Customer[]>([]);
  const [source, setSource] = useState<'neon' | 'placeholder' | null>(null);
  const [reason, setReason] = useState<string | null>(null);
  const [writable, setWritable] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saring, setSaring] = useState<Saring>('Semua');
  const [cari, setCari] = useState('');
  const [aktif, setAktif] = useState<Customer | null>(null);
  const [formOpen, setFormOpen] = useState(false);

  const muat = useCallback(async () => {
    setLoading(true);
    try {
      const r = await fetch('/api/customers', { cache: 'no-store' });
      const d = (await r.json()) as {
        customers?: Customer[];
        source?: 'neon' | 'placeholder';
        writable?: boolean;
        reason?: string;
      };
      setRows(d.customers ?? []);
      setSource(d.source ?? null);
      setWritable(Boolean(d.writable));
      setReason(d.source === 'neon' ? null : (d.reason ?? null));
    } catch (e: unknown) {
      setReason(e instanceof Error ? e.message : String(e));
      setWritable(false);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void muat();
  }, [muat]);

  /**
   * Yang menentukan boleh-tidaknya menulis adalah database yang menjawab, bukan
   * baris yang kebetulan sedang tampil. Tabel yang masih kosong menampilkan
   * data contoh tetapi tetap bisa diisi — kalau tidak, customer pertama tidak
   * akan pernah bisa dimasukkan.
   */
  const readOnly = !writable;

  const kpi = useMemo(() => {
    const aktifRows = rows.filter((c) => TAHAP_AKTIF.includes(c.tahap as (typeof TAHAP_AKTIF)[number]));
    const terlambat = rows.filter((c) => {
      const d = hariKeFollowup(c.followupBerikutnya);
      return d != null && d < 0;
    });
    const dokKurang = aktifRows.filter((c) => !kelengkapan(c.dokumen).lengkap);
    const nilaiAktif = aktifRows.reduce((t, c) => t + c.harga, 0);
    const terbayar = rows.reduce((t, c) => t + c.terbayar, 0);
    return { aktifRows, terlambat, dokKurang, nilaiAktif, terbayar };
  }, [rows]);

  const terlihat = useMemo(() => {
    const q = cari.trim().toLowerCase();
    return rows.filter((c) => {
      if (q) {
        const cocok = [c.nama, c.hp, c.unit, c.cluster, c.sales, c.nik]
          .join(' ')
          .toLowerCase()
          .includes(q);
        if (!cocok) return false;
      }
      if (saring === 'Semua') return true;
      if (saring === 'Perlu follow up') {
        const d = hariKeFollowup(c.followupBerikutnya);
        return d != null && d <= 0;
      }
      if (saring === 'Dokumen kurang') return !kelengkapan(c.dokumen).lengkap;
      return c.tahap === saring;
    });
  }, [rows, cari, saring]);

  function ekspor() {
    const isi = toCsv(
      ['Nama', 'HP', 'NIK', 'Cluster', 'Unit', 'Tipe', 'Harga', 'Terbayar', 'Metode', 'Bank',
       'Status KPR', 'Tahap', 'Dokumen wajib', 'Follow up', 'Sales', 'Catatan'],
      terlihat.map((c: Customer) => {
        const d = kelengkapan(c.dokumen);
        return [c.nama, c.hp, c.nik, c.cluster, c.unit, c.tipeUnit, c.harga, c.terbayar,
                c.metodeBayar, c.bankKpr, c.statusKpr, c.tahap, `${d.siap}/${d.total}`,
                c.followupBerikutnya ?? '', c.sales, c.catatan];
      }),
    );
    unduhCsv(`customers-${new Date().toISOString().slice(0, 10)}.csv`, isi);
    flash(`${terlihat.length} customer diekspor ke CSV`);
  }

  /** Baris yang diperbarui dari panel harus langsung tercermin di tabel. */
  function terapkan(c: Customer) {
    setRows((prev) => prev.map((r) => (r.id === c.id ? c : r)));
    setAktif(c);
    flash(`Perubahan ${c.nama} tersimpan`);
  }

  return (
    <div>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 18 }}>
        <Kpi
          label="Customer aktif"
          nilai={String(kpi.aktifRows.length)}
          catatan={`dari ${rows.length} total tercatat`}
        />
        <Kpi
          label="Follow up terlambat"
          nilai={String(kpi.terlambat.length)}
          catatan="lewat dari jadwal"
          warn={kpi.terlambat.length > 0}
        />
        <Kpi
          label="Dokumen belum lengkap"
          nilai={String(kpi.dokKurang.length)}
          catatan="menahan proses akad"
          warn={kpi.dokKurang.length > 0}
        />
        <Kpi label="Nilai transaksi aktif" nilai={rupiah(kpi.nilaiAktif)} catatan="di luar yang batal" />
        <Kpi label="Sudah terbayar" nilai={rupiah(kpi.terbayar)} catatan="seluruh customer" />
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 14 }}>
        <button type="button" className="btn btn-primary" onClick={() => setFormOpen(true)}>
          <Icon name="ph-user-plus" />
          Tambah customer
        </button>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={ekspor}
        >
          <Icon name="ph-download-simple" />
          Ekspor
        </button>
        <span style={{ marginLeft: 'auto', fontSize: 12.5, color: MUTED }}>
          {source === 'neon' ? `${rows.length} customer · dari Neon` : 'data contoh'}
        </span>
      </div>

      {source === 'placeholder' && reason && (
        <p
          style={{
            fontSize: 12.5,
            color: MUTED,
            margin: '0 0 14px',
            padding: '9px 12px',
            border: '1px solid var(--color-divider)',
            background: 'color-mix(in srgb, var(--color-process-yellow) 12%, transparent)',
          }}
        >
          Menampilkan data contoh — {reason}.{' '}
          <a href="/setup" style={{ color: 'inherit' }}>
            Buka status layanan
          </a>
        </p>
      )}

      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: 8,
          alignItems: 'center',
          padding: '12px 0',
          borderBottom: '1px solid var(--color-divider)',
          marginBottom: 4,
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
            placeholder="Nama, HP, NIK, atau unit"
            value={cari}
            onChange={(e) => setCari(e.target.value)}
            style={{ border: 0, background: 'transparent', minHeight: 'auto', padding: 0, fontSize: 13 }}
          />
        </label>

        {SARINGAN.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setSaring(s)}
            className="hov-6"
            style={{
              cursor: 'pointer',
              font: 'inherit',
              fontSize: 12.5,
              whiteSpace: 'nowrap',
              padding: '6px 10px',
              borderRadius: 2,
              border: '1px solid var(--color-divider)',
              background: saring === s ? 'color-mix(in srgb, var(--color-accent) 14%, transparent)' : 'transparent',
              color: 'inherit',
            }}
          >
            {s}
          </button>
        ))}
      </div>

      {loading ? (
        <p style={{ fontSize: 13.5, color: MUTED, padding: '24px 4px' }}>Memuat customer…</p>
      ) : terlihat.length === 0 ? (
        <div style={{ padding: '40px 4px', textAlign: 'center' }}>
          <Icon name="ph-user-circle-dashed" style={{ fontSize: 34, color: FAINT }} />
          <p style={{ fontSize: 14, margin: '10px 0 4px' }}>Tidak ada customer yang cocok</p>
          <p style={{ fontSize: 13, color: MUTED, margin: 0 }}>
            Ubah kata kunci atau saringannya.
          </p>
        </div>
      ) : (
        <table className="table" style={{ marginTop: 6 }}>
          <thead>
            <tr>
              <th>Customer</th>
              <th>Unit</th>
              <th style={{ textAlign: 'right' }}>Nilai</th>
              <th style={{ textAlign: 'right' }}>Terbayar</th>
              <th>Pembayaran</th>
              <th>Tahap</th>
              <th style={{ textAlign: 'center' }}>Dokumen</th>
              <th>Follow up</th>
              <th>Sales</th>
            </tr>
          </thead>
          <tbody>
            {terlihat.map((c) => {
              const dok = kelengkapan(c.dokumen);
              const sisa = hariKeFollowup(c.followupBerikutnya);
              const telat = sisa != null && sisa < 0;
              return (
                <tr
                  key={c.id}
                  onClick={() => setAktif(c)}
                  style={{ cursor: 'pointer' }}
                  className="hov-5"
                >
                  <td>
                    <div style={{ fontFamily: 'var(--font-heading)', fontWeight: 600 }}>{c.nama}</div>
                    <div style={{ fontSize: 11.5, color: FAINT }}>{c.hp}</div>
                  </td>
                  <td style={{ fontSize: 13 }}>
                    {c.unit || '—'}
                    <div style={{ fontSize: 11.5, color: FAINT }}>
                      {c.cluster} · {c.tipeUnit}
                    </div>
                  </td>
                  <td style={{ textAlign: 'right', fontSize: 13 }}>{rupiah(c.harga)}</td>
                  <td style={{ textAlign: 'right', fontSize: 13 }}>
                    {rupiah(c.terbayar)}
                    <div style={{ fontSize: 11.5, color: FAINT }}>{persenTerbayar(c)}%</div>
                  </td>
                  <td style={{ fontSize: 13 }}>
                    {c.metodeBayar}
                    {c.metodeBayar === 'KPR' && (
                      <div style={{ fontSize: 11.5, color: FAINT }}>
                        {c.bankKpr || 'bank belum dipilih'} · {c.statusKpr}
                      </div>
                    )}
                  </td>
                  <td>
                    <span style={{ fontSize: 13, borderBottom: `2px solid ${tahapInk(c.tahap)}` }}>
                      {c.tahap}
                    </span>
                  </td>
                  <td style={{ textAlign: 'center' }}>
                    <span
                      className={`tag ${dok.lengkap ? 'tag-accent' : 'tag-neutral'}`}
                      style={{ minWidth: 48, justifyContent: 'center' }}
                    >
                      {dok.siap}/{dok.total}
                    </span>
                  </td>
                  <td style={{ fontSize: 12.5, color: telat ? 'var(--color-accent-2-700)' : MUTED }}>
                    {labelFollowup(c.followupBerikutnya)}
                  </td>
                  <td style={{ fontSize: 13 }}>{c.sales}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}

      {!loading && terlihat.length > 0 && (
        <p style={{ fontSize: 12.5, color: MUTED, marginTop: 14 }}>
          Menampilkan {terlihat.length} dari {rows.length} customer · diurutkan menurut jadwal follow up
        </p>
      )}

      {aktif && (
        <CustomerDrawer
          customer={aktif}
          onClose={() => setAktif(null)}
          onSaved={terapkan}
          readOnly={readOnly}
        />
      )}

      {formOpen && (
        <CustomerForm
          disabled={readOnly}
          onClose={() => setFormOpen(false)}
          onCreated={(c) => {
            setFormOpen(false);
            flash(`Customer ${c.nama} ditambahkan`);
            // Dimuat ulang, bukan disisipkan ke daftar yang sedang tampil: bila
            // yang tampil masih data contoh, menyisipkan satu baris sungguhan
            // di antaranya menghasilkan daftar yang separuhnya bohong.
            void muat();
          }}
        />
      )}
    </div>
  );
}
