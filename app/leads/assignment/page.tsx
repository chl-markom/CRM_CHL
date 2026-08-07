'use client';

import { useMemo, useState } from 'react';
import { useApp } from '@/lib/app-state';
import { SALES_NAMES, skorTag } from '@/lib/data';
import { kalimatKonfig, labelMenit, sedangDihitung, statusSla, warnaFase } from '@/lib/sla';
import Icon from '@/components/Icon';

const MUTED = 'color-mix(in srgb, var(--color-text) 55%, transparent)';
const FAINT = 'color-mix(in srgb, var(--color-text) 40%, transparent)';

/**
 * Layar supervisor: kolam lead belum ter-assign di kiri, beban sales di kanan.
 *
 * Kolam dan beban dihitung dari lead yang sama — bukan dari dua senarai
 * terpisah. Kalau keduanya punya sumber sendiri, membagi lead akan mengubah
 * satu sisi tanpa menggerakkan sisi lain, dan angkanya berbohong.
 */
export default function AssignmentScreen() {
  const { flash, leads, leadsSource, reloadLeads, sla, tik, jalankanSla } = useApp();
  const [pilih, setPilih] = useState<Set<number>>(new Set());
  const [busy, setBusy] = useState(false);
  const [sapu, setSapu] = useState(false);

  const readOnly = leadsSource !== 'neon';

  /** Lead tanpa pemilik — tanda "—" adalah nilai bawaan kolom `sales`. */
  const kolam = useMemo(
    () => leads.filter((l) => !l.sales || l.sales === '—'),
    [leads],
  );

  /**
   * Beban tiap sales dihitung langsung, bukan disimpan terpisah.
   *
   * Daftarnya digabung dengan ringkasan SLA supaya satu baris menjawab dua
   * pertanyaan yang selalu ditanyakan bersamaan: berapa lead yang ia pegang,
   * dan apakah ia masih boleh menerima lead baru.
   */
  const beban = useMemo(() => {
    const kapasitas = 25;
    const nama = [...new Set([...SALES_NAMES, ...sla.sales.map((s) => s.nama)])];
    return nama.map((n) => {
      const jumlah = leads.filter((l) => l.sales === n).length;
      const persen = Math.min(100, Math.round((jumlah / kapasitas) * 100));
      const catatanSla = sla.sales.find((s) => s.nama === n);
      return {
        nama: n,
        initial: n.split(' ').map((w) => w[0]).join(''),
        jumlah,
        kapasitas,
        persen,
        penuh: persen > 90,
        beku: catatanSla?.beku ?? false,
        pelanggaran: catatanSla?.pelanggaran ?? 0,
        sisa: catatanSla?.sisa ?? sla.konfig.bekuStrike,
      };
    });
  }, [leads, sla]);

  /**
   * Lead yang jam responsnya sedang berjalan, yang paling lama menunggu di
   * atas. Inilah yang sebentar lagi dikerjakan mesin SLA — menampilkannya
   * membuat pemindahan otomatis berhenti terasa seperti sesuatu yang terjadi
   * diam-diam.
   */
  const menunggu = useMemo(() => {
    const sekarang = Date.now();
    return leads
      .filter(sedangDihitung)
      .map((l) => ({ lead: l, s: statusSla(l, sla.konfig, sekarang) }))
      .sort((a, b) => b.s.menit - a.s.menit)
      .slice(0, 8);
    // `tik` membuat hitungan menitnya bergerak sendiri.
  }, [leads, sla.konfig, tik]);

  async function periksaSekarang() {
    if (readOnly) {
      flash('Data contoh — sambungkan database agar mesin SLA punya yang diperiksa.');
      return;
    }
    setSapu(true);
    const hasil = await jalankanSla();
    setSapu(false);
    if (!hasil) {
      flash('Pemeriksaan gagal dijalankan.');
      return;
    }
    if (!hasil.dijalankan) {
      flash('Mesin SLA sedang dimatikan di Settings.');
      return;
    }
    const bagian = [
      hasil.dipindahkan.length ? `${hasil.dipindahkan.length} lead dipindahkan` : '',
      hasil.dikembalikan.length ? `${hasil.dikembalikan.length} kembali ke kolam` : '',
      hasil.bekuBaru.length ? `${hasil.bekuBaru.length} akun dibekukan` : '',
      hasil.tertahan.length ? `${hasil.tertahan.length} tertahan tanpa tujuan` : '',
    ].filter(Boolean);
    flash(bagian.length ? bagian.join(' · ') : 'Tidak ada yang lewat batas waktu.');
  }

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
    if (sla.beku.includes(sales)) {
      flash(`Akun ${sales} sedang beku — cairkan dulu di User Management.`);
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

    // Akun beku tidak ikut dibagi: lead yang mendarat di sana tidak akan
    // direspon, dan sepuluh menit kemudian mesin SLA memindahkannya lagi.
    const antre = beban.filter((s) => !s.beku).sort((a, b) => a.jumlah - b.jumlah);
    if (antre.length === 0) {
      flash('Semua akun sales sedang beku — cairkan dulu di User Management.');
      return;
    }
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
    <>
      <section style={{ marginBottom: 34 }}>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap', marginBottom: 4 }}>
          <h4 style={{ margin: 0 }}>Jam respons berjalan</h4>
          <span style={{ fontSize: 12.5, color: MUTED }}>{menunggu.length} lead menunggu dijawab</span>
          <button
            type="button"
            className="btn btn-secondary"
            style={{ marginLeft: 'auto', fontSize: 12.5 }}
            disabled={sapu || readOnly}
            onClick={() => void periksaSekarang()}
          >
            <Icon name="ph-arrows-clockwise" />
            {sapu ? 'Memeriksa…' : 'Periksa sekarang'}
          </button>
        </div>
        <p style={{ fontSize: 12.5, color: MUTED, margin: '0 0 12px', maxWidth: 760, lineHeight: 1.6 }}>
          {kalimatKonfig(sla.konfig)} Pemeriksaan berjalan sendiri setiap menit selama ada yang
          membuka aplikasi; tombol di atas hanya mempercepat sapuan berikutnya. Ambangnya diubah di{' '}
          <a href="/settings" style={{ color: 'inherit' }}>
            Settings
          </a>
          .
        </p>

        {menunggu.length === 0 ? (
          <div
            style={{
              padding: '22px 12px',
              textAlign: 'center',
              border: '1px dashed var(--color-divider)',
              fontSize: 13,
              color: MUTED,
            }}
          >
            {readOnly
              ? 'Data contoh — jam respons hanya berjalan di atas lead sungguhan.'
              : 'Tidak ada lead yang sedang menunggu dijawab.'}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            {menunggu.map(({ lead: l, s }) => (
              <div
                key={l.id ?? l.hp}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12,
                  flexWrap: 'wrap',
                  padding: '10px 4px',
                  borderBottom: '1px solid var(--color-divider)',
                }}
              >
                <Icon
                  name={s.fase === 'aman' ? 'ph-hourglass-medium' : 'ph-clock-countdown'}
                  style={{ fontSize: 16, color: warnaFase(s.fase) }}
                />
                <span style={{ fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: 14, minWidth: 130 }}>
                  {l.nama}
                </span>
                <span style={{ fontSize: 12.5, color: MUTED, minWidth: 90 }}>{l.sales}</span>
                <span style={{ fontSize: 12.5, color: warnaFase(s.fase), minWidth: 120 }}>
                  menunggu {labelMenit(s.menit)}
                </span>
                <span style={{ fontSize: 12, color: FAINT, flex: 1, minWidth: 200 }}>
                  {s.fase === 'aman'
                    ? `pindah otomatis dalam ${s.sisaTransfer} menit`
                    : s.fase === 'telat'
                      ? 'lewat batas — dipindahkan pada sapuan terdekat'
                      : `lewat ${sla.konfig.bekuMenit} menit — tercatat sebagai pelanggaran`}
                  {(l.transferCount ?? 0) > 0 ? ` · sudah dipindahkan ${l.transferCount}×` : ''}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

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
          Dihitung dari lead aktif yang dipegang tiap sales. Kapasitas 25 lead per orang. Akun yang
          beku berhenti menerima lead — baik dari tombol di bawah maupun dari pemindahan otomatis.
        </p>

        <div style={{ display: 'flex', flexDirection: 'column', marginTop: 14 }}>
          {beban.map((s) => (
            <div
              key={s.nama}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                padding: '12px 0',
                borderBottom: '1px solid var(--color-divider)',
                opacity: s.beku ? 0.62 : 1,
              }}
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
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}>
                  <span style={{ fontSize: 14, fontFamily: 'var(--font-heading)', fontWeight: 600 }}>{s.nama}</span>
                  <span style={{ fontSize: 12, color: MUTED }}>
                    {s.jumlah} / {s.kapasitas}
                  </span>
                  {s.beku ? (
                    <span className="tag tag-accent-2" title={`${s.pelanggaran} pelanggaran respons`}>
                      Beku
                    </span>
                  ) : s.pelanggaran > 0 ? (
                    <span style={{ fontSize: 11.5, color: 'var(--color-process-yellow)' }}>
                      {s.pelanggaran} pelanggaran · {s.sisa} lagi beku
                    </span>
                  ) : null}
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
                disabled={busy || pilih.size === 0 || s.beku}
                onClick={() => void assign([...pilih], s.nama)}
                title={
                  s.beku
                    ? 'Akun beku — cairkan dulu di User Management'
                    : pilih.size === 0
                      ? 'Pilih lead di kolam terlebih dulu'
                      : undefined
                }
              >
                {s.beku ? 'Beku' : `Assign ${pilih.size > 0 ? pilih.size : ''}`}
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
    </>
  );
}
