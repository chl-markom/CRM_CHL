'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useApp } from '@/lib/app-state';
import { LEAD_STAGES, SALES_NAMES, type Lead, skorLabel, skorTag } from '@/lib/data';
import { parseCsv, petakanKolom, toCsv, unduhCsv } from '@/lib/csv';
import Icon from '@/components/Icon';
import LeadForm from '@/components/LeadForm';
import { LeadAnalysisPanel, useLeadAnalysis } from '@/components/LeadAnalysis';

const MUTED = 'color-mix(in srgb, var(--color-text) 55%, transparent)';
const PER_HALAMAN = 25;

type LeadRow = Lead & { id?: number };

/** Judul kolom yang diterima saat impor — longgar, karena berkas lapangan beragam. */
const ALIAS_IMPOR: Record<string, string[]> = {
  nama: ['nama', 'name', 'nama lead', 'nama customer', 'full name'],
  hp: ['hp', 'no hp', 'nomor hp', 'telepon', 'phone', 'whatsapp', 'wa', 'kontak'],
  sumber: ['sumber', 'source', 'asal', 'channel'],
  cluster: ['cluster', 'klaster', 'perumahan', 'project'],
  budget: ['budget', 'anggaran', 'harga', 'kisaran harga'],
  skor: ['skor', 'score', 'nilai'],
  status: ['status', 'tahap', 'stage'],
  sales: ['sales', 'sales person', 'pic', 'penanggung jawab'],
  masuk: ['masuk', 'tanggal masuk', 'tgl masuk', 'created'],
  last: ['last', 'aktivitas terakhir', 'catatan', 'keterangan'],
};

/** Satu penyaring bernilai tunggal; "Semua" berarti tidak menyaring. */
function Dropdown({
  label,
  nilai,
  pilihan,
  onPilih,
}: {
  label: string;
  nilai: string;
  pilihan: string[];
  onPilih: (v: string) => void;
}) {
  const aktif = nilai !== 'Semua';
  return (
    <label
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 6,
        padding: '5px 9px',
        fontSize: 13,
        whiteSpace: 'nowrap',
        border: '1px solid var(--color-divider)',
        borderRadius: 2,
        background: aktif ? 'color-mix(in srgb, var(--color-accent) 12%, transparent)' : 'transparent',
      }}
    >
      <span style={{ color: MUTED, fontSize: 12 }}>{label}</span>
      <select
        value={nilai}
        onChange={(e) => onPilih(e.target.value)}
        aria-label={label}
        style={{
          font: 'inherit',
          fontSize: 13,
          border: 0,
          background: 'transparent',
          color: 'inherit',
          cursor: 'pointer',
        }}
      >
        <option>Semua</option>
        {pilihan.map((p) => (
          <option key={p}>{p}</option>
        ))}
      </select>
    </label>
  );
}

export default function AllLeadsScreen() {
  const router = useRouter();
  const { leadMode, setLeadMode, setDrawer, flash, leads, leadsSource, leadsReason, reloadLeads } =
    useApp();
  const analysis = useLeadAnalysis();

  // Daftar lead datang dari app-state supaya Pipeline, Assignment, dan panel
  // detail memandang kumpulan yang sama persis.
  const rows = leads;
  const source = leadsSource;
  const [busy, setBusy] = useState(false);
  const [pilih, setPilih] = useState<Set<number>>(new Set());
  const [halaman, setHalaman] = useState(0);
  const [formOpen, setFormOpen] = useState(false);
  const berkas = useRef<HTMLInputElement>(null);

  const [cari, setCari] = useState('');
  const [fStatus, setFStatus] = useState('Semua');
  const [fSumber, setFSumber] = useState('Semua');
  const [fSales, setFSales] = useState('Semua');
  const [fCluster, setFCluster] = useState('Semua');
  const [fSkor, setFSkor] = useState('Semua');

  const readOnly = source !== 'neon';

  const muat = reloadLeads;

  /* — penyaringan — */

  const nilaiUnik = (ambil: (l: LeadRow) => string) =>
    [...new Set(rows.map(ambil).filter(Boolean))].sort();

  const tersaring = useMemo(() => {
    const q = cari.trim().toLowerCase();
    return rows.filter((l) => {
      if (q && !`${l.nama} ${l.hp}`.toLowerCase().includes(q)) return false;
      if (fStatus !== 'Semua' && l.status !== fStatus) return false;
      if (fSumber !== 'Semua' && l.sumber !== fSumber) return false;
      if (fSales !== 'Semua' && l.sales !== fSales) return false;
      if (fCluster !== 'Semua' && l.cluster !== fCluster) return false;
      if (fSkor === 'Hot' && l.skor < 75) return false;
      if (fSkor === 'Hangat' && (l.skor < 50 || l.skor >= 75)) return false;
      if (fSkor === 'Dingin' && l.skor >= 50) return false;
      return true;
    });
  }, [rows, cari, fStatus, fSumber, fSales, fCluster, fSkor]);

  // Halaman harus kembali ke awal saat hasilnya menyusut, atau pengguna
  // mendarat di halaman kosong tanpa tahu kenapa.
  useEffect(() => setHalaman(0), [cari, fStatus, fSumber, fSales, fCluster, fSkor]);

  const totalHalaman = Math.max(1, Math.ceil(tersaring.length / PER_HALAMAN));
  const halamanAman = Math.min(halaman, totalHalaman - 1);
  const terlihat = tersaring.slice(halamanAman * PER_HALAMAN, (halamanAman + 1) * PER_HALAMAN);

  const adaFilter =
    cari.trim() !== '' ||
    [fStatus, fSumber, fSales, fCluster, fSkor].some((f) => f !== 'Semua');

  function resetFilter() {
    setCari('');
    setFStatus('Semua');
    setFSumber('Semua');
    setFSales('Semua');
    setFCluster('Semua');
    setFSkor('Semua');
  }

  /* — pemilihan baris — */

  const idTerlihat = terlihat.map((l) => l.id).filter((v): v is number => v != null);
  const semuaTerpilih = idTerlihat.length > 0 && idTerlihat.every((id) => pilih.has(id));

  function togglePilih(id: number) {
    setPilih((p) => {
      const n = new Set(p);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  }

  function toggleSemua() {
    setPilih((p) => {
      const n = new Set(p);
      if (semuaTerpilih) idTerlihat.forEach((id) => n.delete(id));
      else idTerlihat.forEach((id) => n.add(id));
      return n;
    });
  }

  /* — aksi massal — */

  async function aksiMassal(patch: Record<string, unknown>, pesan: string) {
    const ids = [...pilih];
    if (ids.length === 0) return;
    setBusy(true);
    try {
      const res = await fetch('/api/leads/bulk', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ ids, ...patch }),
      });
      const d = (await res.json().catch(() => null)) as { ok?: boolean; jumlah?: number; error?: string } | null;
      if (!res.ok || !d?.ok) {
        flash(d?.error ?? `Gagal (${res.status})`);
        return;
      }
      flash(`${d.jumlah} lead ${pesan}`);
      setPilih(new Set());
      await muat();
    } catch (e) {
      flash(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  /* — ekspor & impor — */

  function ekspor() {
    const isi = toCsv(
      ['Nama', 'Kontak', 'Sumber', 'Cluster', 'Budget', 'Skor', 'Status', 'Sales', 'Masuk', 'Aktivitas terakhir'],
      tersaring.map((l) => [l.nama, l.hp, l.sumber, l.cluster, l.budget, l.skor, l.status, l.sales, l.masuk, l.last]),
    );
    unduhCsv(`leads-${new Date().toISOString().slice(0, 10)}.csv`, isi);
    flash(`${tersaring.length} lead diekspor ke CSV`);
  }

  async function impor(file: File) {
    setBusy(true);
    try {
      const baris = parseCsv(await file.text());
      if (baris.length < 2) {
        flash('Berkas kosong atau hanya berisi judul kolom.');
        return;
      }
      const peta = petakanKolom(baris[0], ALIAS_IMPOR);
      if (peta.nama == null || peta.hp == null) {
        flash('Berkas harus punya kolom nama dan nomor HP.');
        return;
      }
      const data = baris.slice(1).map((r) =>
        Object.fromEntries(
          Object.entries(peta).map(([kolom, i]) => [kolom, r[i] ?? '']),
        ),
      );

      const res = await fetch('/api/leads/import', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ rows: data }),
      });
      const d = (await res.json().catch(() => null)) as
        | { ok?: boolean; masuk?: number; dilewati?: number; gagal?: number; error?: string }
        | null;
      if (!res.ok || !d?.ok) {
        flash(d?.error ?? `Impor gagal (${res.status})`);
        return;
      }
      const bagian = [`${d.masuk} lead masuk`];
      if (d.dilewati) bagian.push(`${d.dilewati} dilewati (HP sudah ada)`);
      if (d.gagal) bagian.push(`${d.gagal} gagal`);
      flash(bagian.join(' · '));
      await muat();
    } catch (e) {
      flash(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
      if (berkas.current) berkas.current.value = '';
    }
  }

  /* — tampilan — */

  const bukaLead = (l: LeadRow, i: number) => {
    const indeks = rows.findIndex((r) => r === l);
    if (leadMode === 'drawer') setDrawer(indeks >= 0 ? indeks : i);
    else router.push(`/leads/detail/${indeks >= 0 ? indeks : i}`);
  };

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 18 }}>
        <button type="button" onClick={() => setFormOpen(true)} className="btn btn-primary">
          <Icon name="ph-plus" />
          Tambah lead
        </button>

        <input
          ref={berkas}
          type="file"
          accept=".csv,text/csv"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void impor(f);
          }}
        />
        <button
          type="button"
          onClick={() => berkas.current?.click()}
          className="btn btn-secondary"
          disabled={busy || readOnly}
          title={readOnly ? 'Butuh database tersambung' : 'Berkas CSV — Excel bisa menyimpan ke format ini'}
        >
          <Icon name="ph-upload-simple" />
          Impor CSV
        </button>

        <button type="button" onClick={ekspor} className="btn btn-secondary">
          <Icon name="ph-download-simple" />
          Ekspor
        </button>

        <button
          type="button"
          onClick={analysis.run}
          disabled={analysis.streaming}
          className="btn btn-secondary"
          style={{ color: 'var(--color-accent-700)' }}
        >
          <Icon name="ph-sparkle" />
          {analysis.streaming ? 'Menganalisis…' : 'Analisis dengan AI'}
        </button>

        <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 10 }}>
          <span
            style={{
              fontSize: 11,
              letterSpacing: '.1em',
              textTransform: 'uppercase',
              color: 'color-mix(in srgb, var(--color-text) 50%, transparent)',
            }}
          >
            Detail lead
          </span>
          <div className="seg">
            <label className="seg-opt">
              <input type="radio" name="leadmode" checked={leadMode === 'drawer'} onChange={() => setLeadMode('drawer')} />
              Panel samping
            </label>
            <label className="seg-opt">
              <input type="radio" name="leadmode" checked={leadMode === 'page'} onChange={() => setLeadMode('page')} />
              Halaman penuh
            </label>
          </div>
        </div>
      </div>

      {/* Sebab data contoh dipakai disebutkan di layar, sama seperti di Database
          Customer dan Inventaris — "data contoh" tanpa alasan membuat pengguna
          menebak, dan tebakan yang salah menghabiskan sore. */}
      {source === 'placeholder' && leadsReason && (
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
          Menampilkan data contoh — {leadsReason}.{' '}
          <a href="/setup" style={{ color: 'inherit' }}>
            Buka status layanan
          </a>
        </p>
      )}

      <LeadAnalysisPanel state={analysis} />

      <div
        style={{
          position: 'sticky',
          top: -30,
          zIndex: 2,
          display: 'flex',
          flexWrap: 'wrap',
          gap: 8,
          alignItems: 'center',
          padding: '14px 0',
          marginBottom: 4,
          background: 'var(--color-bg)',
          borderBottom: '1px solid var(--color-divider)',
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
            placeholder="Nama atau nomor HP"
            value={cari}
            onChange={(e) => setCari(e.target.value)}
            style={{ border: 0, background: 'transparent', minHeight: 'auto', padding: 0, fontSize: 13 }}
          />
        </label>

        <Dropdown label="Status" nilai={fStatus} pilihan={[...LEAD_STAGES]} onPilih={setFStatus} />
        <Dropdown label="Sumber" nilai={fSumber} pilihan={nilaiUnik((l) => l.sumber)} onPilih={setFSumber} />
        <Dropdown label="Sales" nilai={fSales} pilihan={nilaiUnik((l) => l.sales)} onPilih={setFSales} />
        <Dropdown label="Cluster" nilai={fCluster} pilihan={nilaiUnik((l) => l.cluster)} onPilih={setFCluster} />
        <Dropdown label="Skor" nilai={fSkor} pilihan={['Hot', 'Hangat', 'Dingin']} onPilih={setFSkor} />

        {adaFilter && (
          <button type="button" className="btn btn-ghost" style={{ fontSize: 12.5 }} onClick={resetFilter}>
            Reset
          </button>
        )}

        <span style={{ marginLeft: 'auto', fontSize: 12.5, color: MUTED }}>
          {tersaring.length} dari {rows.length} lead
          {source === 'neon' ? ' · dari Neon' : ' · data contoh'}
        </span>
      </div>

      {pilih.size > 0 && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            flexWrap: 'wrap',
            padding: '10px 4px',
            fontSize: 13,
            background: 'color-mix(in srgb, var(--color-accent) 8%, transparent)',
          }}
        >
          <Icon name="ph-check-square" style={{ fontSize: 16, color: 'var(--color-accent)' }} />
          <span>{pilih.size} baris dipilih</span>

          <select
            value=""
            disabled={busy}
            onChange={(e) => e.target.value && void aksiMassal({ sales: e.target.value }, `di-assign ke ${e.target.value}`)}
            style={{ font: 'inherit', fontSize: 13, padding: '4px 6px', background: 'transparent', color: 'inherit', border: '1px solid var(--color-divider)' }}
            aria-label="Assign ke sales"
          >
            <option value="">Assign ke sales…</option>
            {SALES_NAMES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>

          <select
            value=""
            disabled={busy}
            onChange={(e) => e.target.value && void aksiMassal({ status: e.target.value }, `diubah ke ${e.target.value}`)}
            style={{ font: 'inherit', fontSize: 13, padding: '4px 6px', background: 'transparent', color: 'inherit', border: '1px solid var(--color-divider)' }}
            aria-label="Ubah status"
          >
            <option value="">Ubah status…</option>
            {LEAD_STAGES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>

          {/* Arsip, bukan hapus — jejak audit menyimpan setiap lead (PRD §6). */}
          <button
            type="button"
            disabled={busy}
            onClick={() => void aksiMassal({ arsip: true }, 'diarsipkan — tidak dihapus permanen')}
            className="btn btn-ghost"
            style={{ fontSize: 13, color: 'var(--color-accent-2-700)' }}
          >
            Arsipkan
          </button>

          <button type="button" className="btn btn-ghost" style={{ fontSize: 13 }} onClick={() => setPilih(new Set())}>
            Batalkan pilihan
          </button>
        </div>
      )}

      {terlihat.length === 0 ? (
        <div style={{ padding: '48px 4px', textAlign: 'center' }}>
          <Icon name="ph-users-three" style={{ fontSize: 34, color: MUTED }} />
          <p style={{ fontSize: 14, margin: '10px 0 4px' }}>Tidak ada lead yang cocok</p>
          <p style={{ fontSize: 13, color: MUTED, margin: 0 }}>Ubah kata kunci atau saringannya.</p>
        </div>
      ) : (
        <table className="table" style={{ marginTop: 6 }}>
          <thead>
            <tr>
              <th style={{ width: 26 }}>
                <button
                  type="button"
                  onClick={toggleSemua}
                  disabled={idTerlihat.length === 0}
                  aria-label="Pilih semua baris di halaman ini"
                  style={{ border: 0, background: 'transparent', cursor: 'pointer', padding: 0 }}
                >
                  <Icon
                    name={semuaTerpilih ? 'ph-check-square' : 'ph-square'}
                    style={{ fontSize: 15, opacity: idTerlihat.length === 0 ? 0.3 : 0.7 }}
                  />
                </button>
              </th>
              <th>Nama</th>
              <th>Kontak</th>
              <th>Sumber</th>
              <th>Cluster</th>
              <th style={{ textAlign: 'right' }}>Budget</th>
              <th style={{ textAlign: 'center' }}>Skor</th>
              <th>Status</th>
              <th>Sales</th>
              <th>Aktivitas terakhir</th>
            </tr>
          </thead>
          <tbody>
            {terlihat.map((l, i) => {
              const dipilih = l.id != null && pilih.has(l.id);
              return (
                <tr
                  key={l.id ?? l.hp}
                  onClick={() => bukaLead(l, i)}
                  style={{
                    cursor: 'pointer',
                    background: dipilih ? 'color-mix(in srgb, var(--color-accent) 6%, transparent)' : 'transparent',
                  }}
                >
                  <td onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      onClick={() => l.id != null && togglePilih(l.id)}
                      disabled={l.id == null}
                      aria-label={`Pilih ${l.nama}`}
                      style={{ border: 0, background: 'transparent', cursor: l.id == null ? 'default' : 'pointer', padding: 0 }}
                    >
                      <Icon
                        name={dipilih ? 'ph-check-square' : 'ph-square'}
                        style={{ fontSize: 15, opacity: l.id == null ? 0.25 : 0.55 }}
                      />
                    </button>
                  </td>
                  <td>
                    <div style={{ fontFamily: 'var(--font-heading)', fontWeight: 600 }}>{l.nama}</div>
                    <div style={{ fontSize: 11.5, color: 'color-mix(in srgb, var(--color-text) 50%, transparent)' }}>
                      Masuk {l.masuk}
                    </div>
                  </td>
                  <td style={{ fontSize: 13 }}>{l.hp}</td>
                  <td style={{ fontSize: 13 }}>{l.sumber}</td>
                  <td style={{ fontSize: 13 }}>{l.cluster}</td>
                  <td style={{ textAlign: 'right', fontSize: 13 }}>{l.budget}</td>
                  <td style={{ textAlign: 'center' }}>
                    <span className={`tag ${skorTag(l.skor)}`} style={{ minWidth: 56, justifyContent: 'center' }}>
                      {l.skor} {skorLabel(l.skor)}
                    </span>
                  </td>
                  <td>
                    <span
                      style={{
                        fontSize: 13,
                        borderBottom: `2px solid ${
                          l.status === 'Negosiasi'
                            ? 'var(--color-accent-2)'
                            : l.status === 'Baru'
                              ? 'var(--color-accent)'
                              : 'color-mix(in srgb, var(--color-text) 25%, transparent)'
                        }`,
                      }}
                    >
                      {l.status}
                    </span>
                  </td>
                  <td style={{ fontSize: 13 }}>{l.sales}</td>
                  <td style={{ fontSize: 12.5, color: 'color-mix(in srgb, var(--color-text) 60%, transparent)' }}>
                    {l.last}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}

      <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginTop: 16, fontSize: 13 }}>
        <span style={{ color: MUTED }}>
          {tersaring.length === 0
            ? 'Tidak ada baris'
            : `Menampilkan ${halamanAman * PER_HALAMAN + 1}–${Math.min((halamanAman + 1) * PER_HALAMAN, tersaring.length)} dari ${tersaring.length}`}
        </span>
        {readOnly && (
          <span style={{ fontSize: 12, color: MUTED }}>
            · data contoh —{' '}
            <a href="/setup" style={{ color: 'inherit' }}>
              sambungkan database
            </a>
          </span>
        )}
        <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{ color: MUTED, fontSize: 12.5 }}>
            Halaman {halamanAman + 1} / {totalHalaman}
          </span>
          <button
            type="button"
            className="btn btn-secondary btn-icon"
            onClick={() => setHalaman((h) => Math.max(0, h - 1))}
            disabled={halamanAman === 0}
            aria-label="Halaman sebelumnya"
          >
            <Icon name="ph-caret-left" />
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-icon"
            onClick={() => setHalaman((h) => Math.min(totalHalaman - 1, h + 1))}
            disabled={halamanAman >= totalHalaman - 1}
            aria-label="Halaman berikutnya"
          >
            <Icon name="ph-caret-right" />
          </button>
        </div>
      </div>

      {formOpen && (
        <LeadForm
          readOnly={readOnly}
          reason={leadsReason}
          onClose={() => setFormOpen(false)}
          onCreated={(l) => {
            setFormOpen(false);
            flash(`Lead ${l.nama} ditambahkan`);
            void reloadLeads();
          }}
        />
      )}
    </div>
  );
}
