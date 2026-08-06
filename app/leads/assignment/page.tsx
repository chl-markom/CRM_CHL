'use client';

import { useMemo, useState } from 'react';
import { useApp } from '@/lib/app-state';
import { SALES_NAMES, skorTag } from '@/lib/data';
import Icon from '@/components/Icon';

const MUTED = 'color-mix(in srgb, var(--color-text) 55%, transparent)';

/**
 * Layar supervisor: kolam lead belum ter-assign di kiri, beban sales di kanan.
 *
 * Kolam dan beban dihitung dari lead yang sama — bukan dari dua senarai
 * terpisah. Kalau keduanya punya sumber sendiri, membagi lead akan mengubah
 * satu sisi tanpa menggerakkan sisi lain, dan angkanya berbohong.
 */
export default function AssignmentScreen() {
  const { flash, leads, leadsSource, reloadLeads } = useApp();
  const [pilih, setPilih] = useState<Set<number>>(new Set());
  const [busy, setBusy] = useState(false);

  const readOnly = leadsSource !== 'neon';

  /** Lead tanpa pemilik — tanda "—" adalah nilai bawaan kolom `sales`. */
  const kolam = useMemo(
    () => leads.filter((l) => !l.sales || l.sales === '—'),
    [leads],
  );

  /** Beban tiap sales dihitung langsung, bukan disimpan terpisah. */
  const beban = useMemo(() => {
    const kapasitas = 25;
    return SALES_NAMES.map((nama) => {
      const jumlah = leads.filter((l) => l.sales === nama).length;
      const persen = Math.min(100, Math.round((jumlah / kapasitas) * 100));
      return {
        nama,
        initial: nama.split(' ').map((w) => w[0]).join(''),
        jumlah,
        kapasitas,
        persen,
        penuh: persen > 90,
      };
    });
  }, [leads]);

  function toggle(id: number) {
    setPilih((p) => {
      const n = new Set(p);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  }

  async function assign(ids: number[], sales: string) {
    if (ids.length === 0) {
      flash('Pilih dulu lead yang akan di-assign.');
      return;
    }
    if (readOnly) {
      flash('Data contoh — sambungkan database untuk menyimpan assignment.');
      return;
    }
    setBusy(true);
    try {
      const res = await fetch('/api/leads/bulk', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ ids, sales, oleh: 'Supervisor' }),
      });
      const d = (await res.json().catch(() => null)) as { ok?: boolean; jumlah?: number; error?: string } | null;
      if (!res.ok || !d?.ok) {
        flash(d?.error ?? `Gagal (${res.status})`);
        return;
      }
      flash(`${d.jumlah} lead di-assign ke ${sales} · tercatat di riwayat`);
      setPilih(new Set());
      await reloadLeads();
    } catch (e) {
      flash(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  /**
   * Round-robin membagi seluruh kolam ke sales dengan beban paling ringan
   * lebih dulu, bukan sekadar berputar menurut abjad — sales yang sudah penuh
   * tidak pantas menerima jatah yang sama dengan yang baru mulai.
   */
  async function bagiOtomatis() {
    if (kolam.length === 0) {
      flash('Kolam sudah kosong.');
      return;
    }
    if (readOnly) {
      flash('Data contoh — sambungkan database untuk menyimpan assignment.');
      return;
    }

    const antre = [...beban].sort((a, b) => a.jumlah - b.jumlah);
    const jatah = new Map<string, number[]>();
    kolam.forEach((l, i) => {
      if (l.id == null) return;
      const sales = antre[i % antre.length].nama;
      jatah.set(sales, [...(jatah.get(sales) ?? []), l.id]);
    });

    setBusy(true);
    try {
      let total = 0;
      for (const [sales, ids] of jatah) {
        const res = await fetch('/api/leads/bulk', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ ids, sales, oleh: 'Supervisor (round-robin)' }),
        });
        const d = (await res.json().catch(() => null)) as { ok?: boolean; jumlah?: number } | null;
        if (d?.ok) total += d.jumlah ?? 0;
      }
      flash(`${total} lead dibagi ke ${jatah.size} sales`);
      setPilih(new Set());
      await reloadLeads();
    } catch (e) {
      flash(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 40, alignItems: 'start' }}>
      <section>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, marginBottom: 4 }}>
          <h4 style={{ margin: 0 }}>Kolam lead belum ter-assign</h4>
          <span style={{ fontSize: 12.5, color: MUTED }}>{kolam.length} lead</span>
        </div>
        <p style={{ fontSize: 12.5, color: MUTED }}>
          Lead tanpa sales pemilik. Pilih beberapa, lalu tekan tombol sales di sebelah kanan.
        </p>

        <div style={{ display: 'flex', gap: 8, margin: '14px 0', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => void bagiOtomatis()}
            className="btn btn-primary"
            disabled={busy || kolam.length === 0}
          >
            <Icon name="ph-shuffle" />
            Bagi otomatis (round-robin)
          </button>
          {pilih.size > 0 && (
            <button type="button" className="btn btn-ghost" onClick={() => setPilih(new Set())}>
              Batalkan {pilih.size} pilihan
            </button>
          )}
        </div>

        {kolam.length === 0 ? (
          <div
            style={{
              padding: '30px 12px',
              textAlign: 'center',
              border: '1px dashed var(--color-divider)',
              fontSize: 13,
              color: MUTED,
            }}
          >
            Semua lead sudah punya sales pemilik.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            {kolam.map((p) => {
              const dipilih = p.id != null && pilih.has(p.id);
              return (
                <div
                  key={p.id ?? p.hp}
                  onClick={() =>
                    p.id != null
                      ? toggle(p.id)
                      : flash('Data contoh — sambungkan database agar lead bisa di-assign.')
                  }
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                    padding: '11px 10px',
                    borderBottom: '1px solid var(--color-divider)',
                    cursor: 'pointer',
                    background: dipilih ? 'color-mix(in srgb, var(--color-accent) 8%, transparent)' : 'transparent',
                  }}
                >
                  <Icon
                    name={dipilih ? 'ph-check-square' : 'ph-square'}
                    style={{ fontSize: 16, opacity: p.id == null ? 0.25 : 0.6 }}
                  />
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: 14 }}>{p.nama}</div>
                    <div style={{ fontSize: 12, color: MUTED }}>
                      {p.sumber} · {p.cluster} · {p.budget}
                    </div>
                  </div>
                  <span className={`tag ${skorTag(p.skor)}`} style={{ marginLeft: 'auto' }}>
                    {p.skor}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, marginBottom: 4 }}>
          <h4 style={{ margin: 0 }}>Beban sales</h4>
          <span style={{ fontSize: 12.5, color: MUTED }}>{SALES_NAMES.length} orang</span>
        </div>
        <p style={{ fontSize: 12.5, color: MUTED }}>
          Dihitung dari lead aktif yang dipegang tiap sales. Kapasitas 25 lead per orang.
        </p>

        <div style={{ display: 'flex', flexDirection: 'column', marginTop: 14 }}>
          {beban.map((s) => (
            <div
              key={s.nama}
              style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 0', borderBottom: '1px solid var(--color-divider)' }}
            >
              <span
                style={{
                  width: 32,
                  height: 32,
                  flex: 'none',
                  display: 'grid',
                  placeItems: 'center',
                  fontSize: 12,
                  fontFamily: 'var(--font-heading)',
                  background: 'var(--color-neutral-200)',
                  borderRadius: '50%',
                }}
              >
                {s.initial}
              </span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
                  <span style={{ fontSize: 14, fontFamily: 'var(--font-heading)', fontWeight: 600 }}>{s.nama}</span>
                  <span style={{ fontSize: 12, color: MUTED }}>
                    {s.jumlah} / {s.kapasitas}
                  </span>
                </div>
                <div style={{ height: 5, background: 'var(--color-neutral-200)', marginTop: 6 }}>
                  <div
                    style={{
                      width: `${s.persen}%`,
                      height: '100%',
                      background: s.penuh ? 'var(--color-accent-2)' : 'var(--color-accent)',
                    }}
                  />
                </div>
              </div>
              <button
                type="button"
                className="btn btn-secondary"
                style={{ fontSize: 12.5 }}
                disabled={busy || pilih.size === 0}
                onClick={() => void assign([...pilih], s.nama)}
                title={pilih.size === 0 ? 'Pilih lead di kolam terlebih dulu' : undefined}
              >
                Assign {pilih.size > 0 ? pilih.size : ''}
              </button>
            </div>
          ))}
        </div>

        {readOnly && (
          <p style={{ fontSize: 12.5, color: MUTED, marginTop: 14 }}>
            Data contoh —{' '}
            <a href="/setup" style={{ color: 'inherit' }}>
              sambungkan database
            </a>{' '}
            agar assignment tersimpan.
          </p>
        )}
      </section>
    </div>
  );
}
