'use client';

import { useCallback, useEffect, useState } from 'react';
import { useApp } from '@/lib/app-state';
import { useAkun } from '@/lib/akun';
import { LABEL_PERAN, type Akun, type Peran } from '@/lib/auth';
import { Empty, FAINT, Intro, KpiRow, MUTED, SourceBanner } from '@/components/Screen';
import Icon from '@/components/Icon';

/**
 * User Management — akun, peran, dan pembekuan.
 *
 * Peran di sini **bukan lagi catatan**: ia menentukan apa yang bisa dibuka dan
 * data siapa yang terkirim. Karena itu layarnya tidak lagi menulis ke tabel
 * pengguna lewat endpoint umum, melainkan lewat `/api/akun` yang tahu siapa
 * pemanggilnya dan menolak yang di luar wewenangnya.
 *
 * Daftar peran yang boleh dibuat datang dari server, bukan disusun ulang di
 * sini: aturan yang ditulis dua kali akan berbeda pada hari ketiga, dan yang
 * dipercaya orang biasanya yang salah.
 */

const input: React.CSSProperties = {
  width: '100%', padding: '7px 9px', fontSize: 13, font: 'inherit', fontFamily: 'var(--font-body)',
  background: 'var(--color-bg)', color: 'var(--color-text)',
  border: '1px solid var(--color-divider)', borderRadius: 2, boxSizing: 'border-box',
};

interface Muatan {
  akun: Akun[];
  bisaBuat: Peran[];
  saya: number | null;
  modePeragaan?: boolean;
}

export default function UsersScreen() {
  const { flash, sla, reloadSla } = useApp();
  const { boleh, modePeragaan } = useAkun();

  const [data, setData] = useState<Muatan>({ akun: [], bisaBuat: [], saya: null });
  const [loading, setLoading] = useState(true);
  const [reason, setReason] = useState<string | null>(null);
  const [buka, setBuka] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sibuk, setSibuk] = useState<number | null>(null);
  const [sandiBaru, setSandiBaru] = useState<{ email: string; sandi: string } | null>(null);
  const [d, setD] = useState({ nama: '', email: '', peran: 'sales' as Peran, tim: '', cluster: '' });

  const muat = useCallback(async () => {
    try {
      const r = await fetch('/api/akun', { cache: 'no-store' });
      const j = (await r.json()) as Muatan & { ok?: boolean; error?: string };
      if (!r.ok || !j.ok) {
        setReason(j.error ?? `Gagal memuat (${r.status})`);
        return;
      }
      setData({ akun: j.akun ?? [], bisaBuat: j.bisaBuat ?? [], saya: j.saya ?? null, modePeragaan: j.modePeragaan });
      setReason(null);
    } catch (e) {
      setReason(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void muat();
  }, [muat]);

  useEffect(() => {
    if (data.bisaBuat.length > 0 && !data.bisaBuat.includes(d.peran)) {
      setD((v) => ({ ...v, peran: data.bisaBuat[0] }));
    }
  }, [data.bisaBuat, d.peran]);

  const bisaKelola = data.bisaBuat.length > 0;
  const aktif = data.akun.filter((a) => a.aktif).length;
  const catatanSla = (nama: string) => sla.sales.find((s) => s.nama === nama);

  async function kirim(metode: 'POST' | 'PATCH', body: Record<string, unknown>): Promise<boolean> {
    try {
      const r = await fetch('/api/akun', {
        method: metode,
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      });
      const j = (await r.json().catch(() => null)) as
        | { ok?: boolean; error?: string; sandiAwal?: string; akun?: Akun }
        | null;
      if (!r.ok || !j?.ok) {
        flash(j?.error ?? `Gagal (${r.status})`);
        return false;
      }
      if (j.sandiAwal) {
        setSandiBaru({ email: String(body.email ?? j.akun?.email ?? ''), sandi: j.sandiAwal });
      }
      await muat();
      return true;
    } catch (e) {
      flash(e instanceof Error ? e.message : String(e));
      return false;
    }
  }

  async function tambah(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const ok = await kirim('POST', d);
    setBusy(false);
    if (ok) {
      flash(`${d.nama} ditambahkan sebagai ${LABEL_PERAN[d.peran]}`);
      setBuka(false);
      setD({ nama: '', email: '', peran: data.bisaBuat[0] ?? 'sales', tim: '', cluster: '' });
    }
  }

  async function cairkan(nama: string) {
    setSibuk(-1);
    try {
      const r = await fetch('/api/sla', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ aksi: 'cairkan', sales: nama }),
      });
      const j = (await r.json().catch(() => null)) as { ok?: boolean; jumlah?: number; error?: string } | null;
      if (!r.ok || !j?.ok) {
        flash(j?.error ?? `Gagal mencairkan (${r.status})`);
        return;
      }
      flash(`${nama} bisa menerima lead lagi · ${j.jumlah} pelanggaran dimaafkan`);
      await reloadSla();
    } finally {
      setSibuk(null);
    }
  }

  return (
    <div style={{ maxWidth: 1000 }}>
      <Intro>
        Akun, peran, dan pembekuan. Peran di sini menentukan apa yang bisa dibuka dan data siapa
        yang terkirim — bukan sekadar catatan. Tiap orang hanya bisa mengelola akun pada tingkat di
        bawahnya, dan aturan itu ditegakkan server, bukan oleh tombol yang disembunyikan.
      </Intro>

      {modePeragaan && (
        <p
          style={{
            fontSize: 12.5, color: MUTED, margin: '0 0 16px', padding: '9px 12px',
            border: '1px solid var(--color-divider)',
            background: 'color-mix(in srgb, var(--color-process-yellow) 12%, transparent)',
          }}
        >
          Mode peragaan — belum ada database, jadi belum ada akun yang bisa disimpan.{' '}
          <a href="/setup" style={{ color: 'inherit' }}>Sambungkan Neon</a> untuk menyalakan
          autentikasi.
        </p>
      )}

      <KpiRow
        items={[
          { label: 'Akun', nilai: String(data.akun.length), catatan: 'terdaftar' },
          { label: 'Aktif', nilai: String(aktif), catatan: 'bisa masuk' },
          { label: 'Nonaktif', nilai: String(data.akun.length - aktif), catatan: 'akses dicabut' },
          {
            label: 'Dibekukan',
            nilai: String(sla.beku.length),
            catatan: `${sla.konfig.bekuStrike}× tak merespon`,
            warn: sla.beku.length > 0,
          },
        ]}
      />

      {sandiBaru && (
        <div
          style={{
            margin: '0 0 16px', padding: '12px 14px',
            border: '1px solid var(--color-accent)', background: 'var(--color-accent-100)',
            color: 'var(--color-accent-800)',
          }}
        >
          <div style={{ fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: 14 }}>
            Kata sandi awal untuk {sandiBaru.email}
          </div>
          <div style={{ fontSize: 22, fontWeight: 600, letterSpacing: '.04em', margin: '6px 0 4px' }}>
            {sandiBaru.sandi}
          </div>
          <p style={{ fontSize: 12, margin: 0, lineHeight: 1.55 }}>
            Ditampilkan <b>sekali ini saja</b> — tidak disimpan dalam bentuk yang bisa dibaca lagi.
            Sampaikan langsung kepada orangnya; ia wajib menggantinya saat pertama masuk.{' '}
            <button
              type="button"
              onClick={() => setSandiBaru(null)}
              style={{ font: 'inherit', fontSize: 12, background: 'none', border: 0, textDecoration: 'underline', cursor: 'pointer', color: 'inherit', padding: 0 }}
            >
              Saya sudah menyalinnya
            </button>
          </p>
        </div>
      )}

      {bisaKelola && (
        <div style={{ display: 'flex', marginBottom: 14 }}>
          <button type="button" className="btn btn-primary" onClick={() => setBuka((b) => !b)}>
            <Icon name="ph-user-plus" />
            {buka ? 'Tutup form' : 'Tambah pengguna'}
          </button>
        </div>
      )}

      {buka && bisaKelola && (
        <form
          onSubmit={tambah}
          style={{
            display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px 14px', padding: 16,
            marginBottom: 18, border: '1px solid var(--color-divider)', background: 'var(--color-surface)',
          }}
        >
          {([['nama', 'Nama'], ['email', 'Email'], ['tim', 'Tim'], ['cluster', 'Cluster']] as const).map(([k, l]) => (
            <label key={k}>
              <span style={{ display: 'block', fontSize: 12.5, color: MUTED, marginBottom: 4 }}>{l}</span>
              <input
                required={k === 'nama' || k === 'email'}
                type={k === 'email' ? 'email' : 'text'}
                value={d[k]}
                onChange={(e) => setD({ ...d, [k]: e.target.value })}
                style={input}
              />
            </label>
          ))}
          <label>
            <span style={{ display: 'block', fontSize: 12.5, color: MUTED, marginBottom: 4 }}>Peran</span>
            <select
              value={d.peran}
              onChange={(e) => setD({ ...d, peran: e.target.value as Peran })}
              style={input}
            >
              {data.bisaBuat.map((p) => (
                <option key={p} value={p}>{LABEL_PERAN[p]}</option>
              ))}
            </select>
          </label>
          <div style={{ gridColumn: '1 / -1', display: 'flex', gap: 8, alignItems: 'center' }}>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy ? 'Menyimpan…' : 'Buat akun'}
            </button>
            <span style={{ fontSize: 12, color: MUTED }}>
              Kata sandi awal dibangkitkan sistem dan ditampilkan sekali setelah tersimpan.
            </span>
          </div>
        </form>
      )}

      <SourceBanner source={reason ? 'placeholder' : null} reason={reason} />

      {loading ? (
        <p style={{ fontSize: 13.5, color: MUTED }}>Memuat…</p>
      ) : data.akun.length === 0 ? (
        <Empty
          ikon="ph-user-gear"
          judul="Belum ada akun lain"
          petunjuk={bisaKelola ? 'Tekan “Tambah pengguna” untuk membuat yang pertama.' : 'Hanya atasan Anda yang bisa menambah akun.'}
        />
      ) : (
        <table className="table">
          <thead>
            <tr>
              <th>Nama</th><th>Email</th><th>Peran</th><th>Cluster / tim</th>
              <th>Respons SLA</th><th style={{ textAlign: 'center' }}>Status</th><th></th>
            </tr>
          </thead>
          <tbody>
            {data.akun.map((a) => {
              const s = catatanSla(a.nama);
              const sendiri = a.id === data.saya;
              return (
                <tr key={a.id} style={{ opacity: a.aktif ? 1 : 0.55 }}>
                  <td style={{ fontFamily: 'var(--font-heading)', fontWeight: 600 }}>
                    {a.nama}
                    {sendiri && <span style={{ fontSize: 11, color: FAINT, fontWeight: 400 }}> · Anda</span>}
                  </td>
                  <td style={{ fontSize: 13 }}>{a.email}</td>
                  <td style={{ fontSize: 13 }}>
                    <span className="tag tag-neutral">{LABEL_PERAN[a.peran]}</span>
                  </td>
                  <td style={{ fontSize: 13, color: FAINT }}>{a.cluster || a.tim || '—'}</td>
                  <td style={{ fontSize: 12.5 }}>
                    {s?.beku ? (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <span className="tag tag-accent-2">Beku</span>
                        <span style={{ color: MUTED }}>{s.pelanggaran} pelanggaran</span>
                        {boleh('freeze_sales') && (
                          <button
                            type="button" className="btn btn-secondary" style={{ fontSize: 12 }}
                            disabled={sibuk === -1}
                            onClick={() => void cairkan(a.nama)}
                          >
                            Cairkan
                          </button>
                        )}
                      </span>
                    ) : s && s.pelanggaran > 0 ? (
                      <span style={{ color: 'var(--color-process-yellow)' }}>
                        {s.pelanggaran} pelanggaran · {s.sisa} lagi beku
                      </span>
                    ) : (
                      <span style={{ color: FAINT }}>—</span>
                    )}
                  </td>
                  <td style={{ textAlign: 'center' }}>
                    <button
                      type="button"
                      className={`tag ${a.aktif ? 'tag-accent' : 'tag-neutral'}`}
                      style={{ border: 0, cursor: bisaKelola && !sendiri ? 'pointer' : 'default' }}
                      disabled={!bisaKelola || sendiri || sibuk === a.id}
                      title={sendiri ? 'Akun Anda sendiri tidak bisa dinonaktifkan dari sini' : undefined}
                      onClick={async () => {
                        setSibuk(a.id);
                        const ok = await kirim('PATCH', { id: a.id, aktif: !a.aktif });
                        setSibuk(null);
                        if (ok) flash(a.aktif ? `Akses ${a.nama} dicabut · sesinya diputus` : `Akses ${a.nama} dipulihkan`);
                      }}
                    >
                      {a.aktif ? 'Aktif' : 'Nonaktif'}
                    </button>
                  </td>
                  <td>
                    {bisaKelola && (
                      <button
                        type="button" className="btn btn-secondary" style={{ fontSize: 12 }}
                        disabled={sibuk === a.id}
                        onClick={async () => {
                          setSibuk(a.id);
                          const ok = await kirim('PATCH', { id: a.id, email: a.email, resetSandi: true });
                          setSibuk(null);
                          if (ok) flash(`Kata sandi ${a.nama} diatur ulang`);
                        }}
                      >
                        Reset sandi
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}

      <p style={{ fontSize: 12, color: FAINT, marginTop: 16, lineHeight: 1.6, maxWidth: 82 * 8 }}>
        <Icon name="ph-snowflake" style={{ fontSize: 14, verticalAlign: '-2px' }} /> <b>Beku</b>{' '}
        berbeda dari <b>Nonaktif</b>. Nonaktif adalah keputusan atasan; beku adalah akibat dari
        aturan yang berjalan sendiri — {sla.konfig.bekuStrike} kali tidak merespon lead lebih dari{' '}
        {sla.konfig.bekuMenit} menit. Keduanya menutup akses, tetapi dicairkan lewat jalan yang
        berbeda. Menonaktifkan akun memutus sesinya seketika, bukan menunggu sesinya kedaluwarsa
        sendiri.
      </p>
    </div>
  );
}
