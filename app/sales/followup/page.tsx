'use client';

import { useMemo, useState } from 'react';
import { useApp, useUser, type LeadRow } from '@/lib/app-state';
import { hariKeFollowup, labelFollowup } from '@/lib/customer';
import { tautanTelepon, tautanWa, templatWa } from '@/lib/contact';
import { skorLabel, skorTag } from '@/lib/data';
import Icon from '@/components/Icon';

const MUTED = 'color-mix(in srgb, var(--color-text) 55%, transparent)';

/**
 * Layar kerja harian sales (PRD §5.3).
 *
 * Kelompoknya dihitung dari kolom `followup_berikutnya` pada lead, bukan dari
 * daftar tetap: yang menentukan sebuah lead "terlambat" adalah tanggalnya,
 * dan tanggal itu bergerak setiap kali hasil dicatat.
 */

type Kelompok = { nama: string; warna: string; items: LeadRow[] };

/** Menambah hari pada hari ini, dikembalikan sebagai `YYYY-MM-DD`. */
function tanggalPlus(hari: number): string {
  const d = new Date();
  d.setDate(d.getDate() + hari);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export default function FollowUpScreen() {
  const { flash, leads, leadsSource, reloadLeads } = useApp();
  const user = useUser();
  // Kunci baris: id bila ada, nomor HP bila belum tersimpan di database.
  // Memakai id saja membuat tombol pada data contoh diam tanpa penjelasan.
  const [buka, setBuka] = useState<string | null>(null);
  const [hasil, setHasil] = useState('');
  const [jadwal, setJadwal] = useState(tanggalPlus(2));
  const [busy, setBusy] = useState(false);

  const readOnly = leadsSource !== 'neon';

  const kelompok = useMemo<Kelompok[]>(() => {
    const terlambat: LeadRow[] = [];
    const hariIni: LeadRow[] = [];
    const mendatang: LeadRow[] = [];
    const belum: LeadRow[] = [];

    for (const l of leads) {
      const d = hariKeFollowup(l.followup ?? null);
      if (d == null) belum.push(l);
      else if (d < 0) terlambat.push(l);
      else if (d === 0) hariIni.push(l);
      else mendatang.push(l);
    }
    const urut = (a: LeadRow, b: LeadRow) => (a.followup ?? '').localeCompare(b.followup ?? '');

    return [
      { nama: 'Terlambat', warna: 'var(--color-accent-2-700)', items: terlambat.sort(urut) },
      { nama: 'Hari ini', warna: 'var(--color-accent-700)', items: hariIni.sort(urut) },
      { nama: 'Mendatang', warna: MUTED, items: mendatang.sort(urut) },
      { nama: 'Belum dijadwalkan', warna: MUTED, items: belum },
    ].filter((g) => g.items.length > 0);
  }, [leads]);

  async function catatHasil(lead: LeadRow) {
    if (!hasil.trim()) {
      flash('Tulis dulu hasil percakapannya.');
      return;
    }
    if (lead.id == null || readOnly) {
      flash('Data contoh — sambungkan database untuk mencatat hasil.');
      return;
    }
    setBusy(true);
    try {
      const res = await fetch('/api/activities', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          leadId: lead.id,
          tipe: 'Catatan',
          ringkasan: hasil.trim(),
          oleh: user.name,
          // Mencatat hasil dan menjadwalkan ulang adalah satu gerakan — kalau
          // dipisah, sales mencatat lalu lupa menjadwalkan.
          followup: jadwal || null,
        }),
      });
      const d = (await res.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
      if (!res.ok || !d?.ok) {
        flash(d?.error ?? `Gagal (${res.status})`);
        return;
      }
      flash(
        jadwal
          ? `Hasil dicatat · follow up berikutnya ${labelFollowup(jadwal).toLowerCase()}`
          : 'Hasil dicatat · jadwal dikosongkan',
      );
      setBuka(null);
      setHasil('');
      setJadwal(tanggalPlus(2));
      await reloadLeads();
    } catch (e) {
      flash(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  const total = kelompok.reduce((t, g) => t + g.items.length, 0);

  return (
    <div style={{ maxWidth: 1000 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 22 }}>
        <div style={{ fontSize: 13.5, color: 'color-mix(in srgb, var(--color-text) 60%, transparent)' }}>
          Layar kerja harian. Satu klik untuk mencatat hasil sekaligus menjadwalkan follow up berikutnya.
        </div>
        <span style={{ marginLeft: 'auto', fontSize: 12.5, color: MUTED }}>
          {total} lead {leadsSource === 'neon' ? '· dari Neon' : '· data contoh'}
        </span>
      </div>

      {total === 0 && (
        <div style={{ padding: '40px 12px', textAlign: 'center', border: '1px dashed var(--color-divider)' }}>
          <Icon name="ph-check-circle" style={{ fontSize: 32, color: 'var(--color-accent)' }} />
          <p style={{ fontSize: 14, margin: '10px 0 4px' }}>Tidak ada follow up tertunda</p>
          <p style={{ fontSize: 13, color: MUTED, margin: 0 }}>Semua lead sudah punya jadwal ke depan.</p>
        </div>
      )}

      {kelompok.map((g) => (
        <section key={g.nama} style={{ marginBottom: 26 }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'baseline',
              gap: 10,
              paddingBottom: 8,
              borderBottom: `2px solid ${g.warna}`,
            }}
          >
            <h5 style={{ margin: 0, color: g.warna }}>{g.nama}</h5>
            <span style={{ fontSize: 12.5, color: MUTED }}>{g.items.length} lead</span>
          </div>

          {g.items.map((l) => {
            const wa = tautanWa(l.hp, templatWa(l));
            const tel = tautanTelepon(l.hp);
            const kunci = String(l.id ?? l.hp);
            const terbuka = buka === kunci;
            return (
              <div key={l.id ?? l.hp} style={{ borderBottom: '1px solid var(--color-divider)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '13px 4px', flexWrap: 'wrap' }}>
                  <div style={{ minWidth: 180 }}>
                    <div style={{ fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: 14.5 }}>{l.nama}</div>
                    <div style={{ fontSize: 12, color: MUTED }}>
                      {l.cluster} · {l.status}
                    </div>
                  </div>

                  <span className={`tag ${skorTag(l.skor)}`}>
                    {l.skor} {skorLabel(l.skor)}
                  </span>

                  <div style={{ flex: 1, minWidth: 200, fontSize: 13, color: MUTED }}>
                    {l.catatan || l.last || 'Belum ada catatan'}
                  </div>

                  <span style={{ fontSize: 12.5, color: g.warna, minWidth: 110 }}>
                    {labelFollowup(l.followup ?? null)}
                  </span>

                  <div style={{ display: 'flex', gap: 6 }}>
                    {wa ? (
                      <a href={wa} target="_blank" rel="noopener noreferrer" className="btn btn-secondary btn-icon" aria-label="WhatsApp" style={{ textDecoration: 'none' }}>
                        <Icon name="ph-whatsapp-logo" />
                      </a>
                    ) : (
                      <button type="button" className="btn btn-secondary btn-icon" aria-label="WhatsApp" onClick={() => flash('Nomor tersamar pada data contoh')}>
                        <Icon name="ph-whatsapp-logo" />
                      </button>
                    )}
                    {tel ? (
                      <a href={tel} className="btn btn-secondary btn-icon" aria-label="Telepon" style={{ textDecoration: 'none' }}>
                        <Icon name="ph-phone" />
                      </a>
                    ) : (
                      <button type="button" className="btn btn-secondary btn-icon" aria-label="Telepon" onClick={() => flash('Nomor tersamar pada data contoh')}>
                        <Icon name="ph-phone" />
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn-primary"
                      style={{ fontSize: 12.5 }}
                      onClick={() => {
                        setBuka(terbuka ? null : kunci);
                        setHasil('');
                      }}
                    >
                      {terbuka ? 'Tutup' : 'Catat hasil'}
                    </button>
                  </div>
                </div>

                {terbuka && (
                  <div
                    style={{
                      display: 'flex',
                      gap: 10,
                      alignItems: 'flex-end',
                      flexWrap: 'wrap',
                      padding: '0 4px 14px',
                    }}
                  >
                    <label style={{ flex: 1, minWidth: 260 }}>
                      <span style={{ display: 'block', fontSize: 12.5, color: MUTED, marginBottom: 4 }}>
                        Hasil percakapan
                      </span>
                      <textarea
                        className="input"
                        rows={2}
                        autoFocus
                        value={hasil}
                        onChange={(e) => setHasil(e.target.value)}
                        placeholder="Mis. minta dihubungi lagi setelah gajian, minta simulasi KPR…"
                      />
                    </label>
                    <label>
                      <span style={{ display: 'block', fontSize: 12.5, color: MUTED, marginBottom: 4 }}>
                        Follow up berikutnya
                      </span>
                      <input
                        type="date"
                        className="input"
                        value={jadwal}
                        onChange={(e) => setJadwal(e.target.value)}
                      />
                    </label>
                    <button
                      type="button"
                      className="btn btn-primary"
                      disabled={busy}
                      onClick={() => void catatHasil(l)}
                    >
                      {busy ? 'Menyimpan…' : 'Simpan'}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </section>
      ))}
    </div>
  );
}
