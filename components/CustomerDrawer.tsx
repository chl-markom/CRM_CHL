'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  DOKUMEN,
  STATUS_DOKUMEN,
  STATUS_KPR,
  TAHAP,
  dokumenInk,
  kelengkapan,
  labelFollowup,
  persenTerbayar,
  rupiah,
  tahapInk,
  tanggalPendek,
  type Customer,
  type DokumenMap,
  type StatusDokumen,
} from '@/lib/customer';
import Icon from './Icon';

/**
 * Detail customer sebagai panel samping.
 *
 * Isinya dibagi menurut siapa yang memakainya: bagian atas untuk sales yang
 * sedang menindaklanjuti (jadwal, tahap, catatan), bagian bawah untuk admin
 * yang mencatat (dokumen, identitas). Yang bisa diubah dari sini hanya kolom
 * yang memang berubah dalam pekerjaan sehari-hari — identitas dan harga tidak.
 */

const MUTED = 'color-mix(in srgb, var(--color-text) 55%, transparent)';
const FAINT = 'color-mix(in srgb, var(--color-text) 40%, transparent)';

function Baris({ k, v }: { k: string; v: string }) {
  return (
    <div style={{ display: 'contents' }}>
      <dt style={{ color: MUTED, fontSize: 12.5 }}>{k}</dt>
      <dd style={{ margin: 0, fontSize: 13, wordBreak: 'break-word' }}>{v || '—'}</dd>
    </div>
  );
}

function Bagian({ judul, children }: { judul: string; children: React.ReactNode }) {
  return (
    <section style={{ padding: '16px 20px', borderTop: '1px solid var(--color-divider)' }}>
      <h5
        style={{
          margin: '0 0 10px',
          fontSize: 10.5,
          letterSpacing: '.14em',
          textTransform: 'uppercase',
          color: FAINT,
        }}
      >
        {judul}
      </h5>
      {children}
    </section>
  );
}

const selectStyle: React.CSSProperties = {
  width: '100%',
  padding: '6px 8px',
  fontSize: 13,
  font: 'inherit',
  fontFamily: 'var(--font-body)',
  background: 'var(--color-bg)',
  color: 'var(--color-text)',
  border: '1px solid var(--color-divider)',
  borderRadius: 2,
};

export default function CustomerDrawer({
  customer,
  onClose,
  onSaved,
  readOnly,
}: {
  customer: Customer;
  onClose: () => void;
  onSaved: (c: Customer) => void;
  /** Data placeholder tidak bisa disimpan — tidak ada barisnya di database. */
  readOnly: boolean;
}) {
  const [tahap, setTahap] = useState(customer.tahap);
  const [statusKpr, setStatusKpr] = useState(customer.statusKpr);
  const [followup, setFollowup] = useState(customer.followupBerikutnya ?? '');
  const [catatan, setCatatan] = useState(customer.catatan);
  const [dokumen, setDokumen] = useState<DokumenMap>(customer.dokumen);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Panel dipakai ulang untuk baris yang berbeda, jadi isian harus ikut pindah.
  useEffect(() => {
    setTahap(customer.tahap);
    setStatusKpr(customer.statusKpr);
    setFollowup(customer.followupBerikutnya ?? '');
    setCatatan(customer.catatan);
    setDokumen(customer.dokumen);
    setError(null);
  }, [customer]);

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onClose]);

  const berubah = useMemo(
    () =>
      tahap !== customer.tahap ||
      statusKpr !== customer.statusKpr ||
      followup !== (customer.followupBerikutnya ?? '') ||
      catatan !== customer.catatan ||
      JSON.stringify(dokumen) !== JSON.stringify(customer.dokumen),
    [tahap, statusKpr, followup, catatan, dokumen, customer],
  );

  const lengkap = kelengkapan(dokumen);
  const persen = persenTerbayar(customer);

  async function simpan() {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/customers/${customer.id}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ tahap, statusKpr, followupBerikutnya: followup || null, catatan, dokumen }),
      });
      const data = (await res.json().catch(() => null)) as
        | { ok?: boolean; customer?: Customer; error?: string }
        | null;
      if (!res.ok || !data?.ok || !data.customer) {
        setError(data?.error ?? `Gagal menyimpan (${res.status})`);
        return;
      }
      onSaved(data.customer);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-label={`Detail customer ${customer.nama}`}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 20,
        display: 'flex',
        justifyContent: 'flex-end',
        background: 'color-mix(in srgb, var(--color-neutral-900) 34%, transparent)',
      }}
    >
      <div onClick={onClose} style={{ flex: 1 }} />

      <div
        style={{
          width: 480,
          maxWidth: '100%',
          background: 'var(--color-surface)',
          borderLeft: '1px solid var(--color-divider)',
          boxShadow: 'var(--shadow-lg)',
          overflowY: 'auto',
        }}
      >
        <header style={{ padding: '18px 20px 14px' }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
            <div style={{ minWidth: 0 }}>
              <h3 style={{ margin: 0, fontSize: 22 }}>{customer.nama}</h3>
              <div style={{ marginTop: 6, fontSize: 13, color: MUTED }}>
                {customer.cluster} · Unit {customer.unit || '—'} · {customer.tipeUnit || '—'}
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="btn btn-ghost btn-icon"
              style={{ marginLeft: 'auto' }}
              aria-label="Tutup"
            >
              <Icon name="ph-x" />
            </button>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
            <span style={{ fontSize: 12.5, borderBottom: `2px solid ${tahapInk(tahap)}` }}>{tahap}</span>
            <span style={{ fontSize: 12.5, color: MUTED }}>·</span>
            <span style={{ fontSize: 12.5, color: MUTED }}>{customer.sales}</span>
          </div>
        </header>

        <Bagian judul="Pembayaran">
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
            <span>
              {rupiah(customer.terbayar)} <span style={{ color: MUTED }}>dari {rupiah(customer.harga)}</span>
            </span>
            <span style={{ color: MUTED }}>{persen}%</span>
          </div>
          <div style={{ height: 6, background: 'var(--color-neutral-200)', marginTop: 8 }}>
            <div style={{ width: `${persen}%`, height: '100%', background: 'var(--color-accent)' }} />
          </div>
          <dl
            style={{
              display: 'grid',
              gridTemplateColumns: 'auto 1fr',
              gap: '5px 14px',
              margin: '14px 0 0',
            }}
          >
            <Baris k="Metode" v={customer.metodeBayar} />
            <Baris k="DP" v={rupiah(customer.dp)} />
            {customer.metodeBayar === 'KPR' && <Baris k="Bank" v={customer.bankKpr} />}
          </dl>
        </Bagian>

        <Bagian judul="Tindak lanjut">
          <label style={{ display: 'block', fontSize: 12.5, color: MUTED, marginBottom: 5 }}>
            Tahap transaksi
          </label>
          <select value={tahap} onChange={(e) => setTahap(e.target.value)} style={selectStyle}>
            {TAHAP.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>

          <label style={{ display: 'block', fontSize: 12.5, color: MUTED, margin: '12px 0 5px' }}>
            Status KPR
          </label>
          <select
            value={statusKpr}
            onChange={(e) => setStatusKpr(e.target.value)}
            style={selectStyle}
            disabled={customer.metodeBayar !== 'KPR'}
          >
            {STATUS_KPR.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>

          <label style={{ display: 'block', fontSize: 12.5, color: MUTED, margin: '12px 0 5px' }}>
            Follow up berikutnya · {labelFollowup(followup || null)}
          </label>
          <input
            type="date"
            value={followup}
            onChange={(e) => setFollowup(e.target.value)}
            style={selectStyle}
          />

          <label style={{ display: 'block', fontSize: 12.5, color: MUTED, margin: '12px 0 5px' }}>
            Catatan
          </label>
          <textarea
            value={catatan}
            onChange={(e) => setCatatan(e.target.value)}
            rows={3}
            placeholder="Hasil percakapan terakhir, janji yang dibuat, kendala…"
            style={{ ...selectStyle, resize: 'vertical', lineHeight: 1.5 }}
          />
        </Bagian>

        <Bagian judul={`Dokumen · ${lengkap.siap}/${lengkap.total} wajib terverifikasi`}>
          {DOKUMEN.map((d) => (
            <div
              key={d.key}
              style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '5px 0' }}
            >
              <Icon
                name={dokumen[d.key] === 'Terverifikasi' ? 'ph-check-circle' : 'ph-circle'}
                style={{ fontSize: 15, color: dokumenInk(dokumen[d.key]), flexShrink: 0 }}
              />
              <span style={{ fontSize: 13, flex: 1 }}>
                {d.label}
                {!d.wajib && <span style={{ color: FAINT, fontSize: 11.5 }}> · opsional</span>}
              </span>
              <select
                value={dokumen[d.key] ?? 'Belum'}
                onChange={(e) =>
                  setDokumen((prev) => ({ ...prev, [d.key]: e.target.value as StatusDokumen }))
                }
                style={{ ...selectStyle, width: 150 }}
                aria-label={`Status ${d.label}`}
              >
                {STATUS_DOKUMEN.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          ))}
        </Bagian>

        <Bagian judul="Identitas & kontak">
          <dl style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '5px 14px', margin: 0 }}>
            <Baris k="Telepon / WA" v={customer.hp} />
            <Baris k="Email" v={customer.email} />
            <Baris k="Kontak darurat" v={customer.kontakDarurat} />
            <Baris k="NIK" v={customer.nik} />
            <Baris k="NPWP" v={customer.npwp} />
            <Baris k="Alamat" v={customer.alamat} />
            <Baris k="Pekerjaan" v={customer.pekerjaan} />
            <Baris k="Perusahaan" v={customer.perusahaan} />
            <Baris k="Penghasilan / bulan" v={rupiah(customer.penghasilanBulanan)} />
            <Baris k="Tanggal booking" v={tanggalPendek(customer.tanggalBooking)} />
            <Baris k="Jadwal akad" v={tanggalPendek(customer.tanggalAkad)} />
          </dl>
        </Bagian>

        <footer
          style={{
            position: 'sticky',
            bottom: 0,
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            padding: '12px 20px',
            borderTop: '1px solid var(--color-divider)',
            background: 'var(--color-surface)',
          }}
        >
          {error && (
            <span style={{ fontSize: 12.5, color: 'var(--color-accent-2-700)' }}>{error}</span>
          )}
          {readOnly && !error && (
            <span style={{ fontSize: 12, color: MUTED }}>
              Data contoh — sambungkan database untuk menyimpan.
            </span>
          )}
          <button
            type="button"
            className="btn btn-primary"
            style={{ marginLeft: 'auto' }}
            onClick={() => void simpan()}
            disabled={saving || !berubah || readOnly}
          >
            {saving ? 'Menyimpan…' : berubah ? 'Simpan perubahan' : 'Tersimpan'}
          </button>
        </footer>
      </div>
    </div>
  );
}
