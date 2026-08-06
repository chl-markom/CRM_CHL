'use client';

import { useMemo } from 'react';
import { useApp } from '@/lib/app-state';
import { skorLabel, skorTag } from '@/lib/data';
import { Bar, Empty, FAINT, Intro, KpiRow, MUTED, SourceBanner } from '@/components/Screen';

/**
 * Lead Scoring — sebaran skor dan apa yang mendorongnya.
 *
 * Ambangnya (75 Hot, 50 Hangat) ditulis di layar, bukan hanya di kode: skor
 * yang tidak bisa dijelaskan tidak akan dipercaya sales, dan skor yang tidak
 * dipercaya tidak mengubah urutan kerja siapa pun.
 */
export default function ScoringScreen() {
  const { leads, leadsSource } = useApp();

  const pita = useMemo(() => {
    const kelompok = [
      { nama: 'Hot', min: 75, maks: 100, warna: 'var(--color-accent-2)' },
      { nama: 'Hangat', min: 50, maks: 74, warna: 'var(--color-accent)' },
      { nama: 'Dingin', min: 0, maks: 49, warna: 'var(--color-neutral-400)' },
    ];
    return kelompok.map((k) => ({
      ...k,
      items: leads.filter((l) => l.skor >= k.min && l.skor <= k.maks),
    }));
  }, [leads]);

  const perSumber = useMemo(() => {
    const peta = new Map<string, { n: number; total: number }>();
    for (const l of leads) {
      const r = peta.get(l.sumber || '—') ?? { n: 0, total: 0 };
      r.n++;
      r.total += l.skor;
      peta.set(l.sumber || '—', r);
    }
    return [...peta.entries()]
      .map(([nama, v]) => ({ nama, jumlah: v.n, rata: Math.round(v.total / v.n) }))
      .sort((a, b) => b.rata - a.rata);
  }, [leads]);

  const rata = leads.length ? Math.round(leads.reduce((a, l) => a + l.skor, 0) / leads.length) : 0;
  const maksRata = Math.max(1, ...perSumber.map((s) => s.rata));

  return (
    <div style={{ maxWidth: 940 }}>
      <Intro>
        Sebaran skor lead dan sumber yang menghasilkannya. Ambangnya: 75 ke atas Hot, 50–74 Hangat,
        di bawah 50 Dingin — ditulis di sini supaya sales bisa menilai apakah skornya masuk akal.
      </Intro>

      <KpiRow
        items={[
          { label: 'Lead dinilai', nilai: String(leads.length), catatan: 'seluruhnya' },
          { label: 'Skor rata-rata', nilai: String(rata), catatan: skorLabel(rata) },
          { label: 'Hot', nilai: String(pita[0].items.length), catatan: 'skor 75 ke atas' },
          { label: 'Dingin', nilai: String(pita[2].items.length), catatan: 'skor di bawah 50', warn: pita[2].items.length > 0 },
        ]}
      />

      <SourceBanner source={leadsSource} reason={leadsSource === 'placeholder' ? 'lead belum diambil dari database' : null} />

      {leads.length === 0 ? (
        <Empty ikon="ph-target" judul="Belum ada lead" petunjuk="Jalankan “Siapkan database” di /setup." />
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: 36, alignItems: 'start' }}>
          <section>
            <h5 style={{ margin: '0 0 12px' }}>Sebaran</h5>
            {pita.map((k) => (
              <div key={k.nama} style={{ marginBottom: 18 }}>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, fontSize: 13 }}>
                  <span style={{ fontFamily: 'var(--font-heading)', fontWeight: 600 }}>{k.nama}</span>
                  <span style={{ color: FAINT, fontSize: 11.5 }}>skor {k.min}–{k.maks}</span>
                  <span style={{ marginLeft: 'auto' }}>{k.items.length}</span>
                </div>
                <Bar nilai={k.items.length} maks={leads.length} warna={k.warna} />
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
                  {k.items.slice(0, 8).map((l) => (
                    <span key={l.hp} className={`tag ${skorTag(l.skor)}`} style={{ fontSize: 11.5 }}>
                      {l.nama} {l.skor}
                    </span>
                  ))}
                  {k.items.length > 8 && <span style={{ fontSize: 11.5, color: FAINT }}>+{k.items.length - 8} lagi</span>}
                </div>
              </div>
            ))}
          </section>

          <section>
            <h5 style={{ margin: '0 0 12px' }}>Skor rata-rata per sumber</h5>
            {perSumber.map((s) => (
              <div key={s.nama} style={{ marginBottom: 12 }}>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, fontSize: 13 }}>
                  <span>{s.nama}</span>
                  <span style={{ fontSize: 11.5, color: FAINT }}>{s.jumlah} lead</span>
                  <span style={{ marginLeft: 'auto', fontFamily: 'var(--font-heading)', fontWeight: 600 }}>{s.rata}</span>
                </div>
                <Bar nilai={s.rata} maks={maksRata} />
              </div>
            ))}
          </section>
        </div>
      )}
    </div>
  );
}
