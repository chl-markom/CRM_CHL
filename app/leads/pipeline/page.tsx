'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useApp } from '@/lib/app-state';
import { STAGE_ACCENT, STAGE_VALUE } from '@/lib/data';
import Icon from '@/components/Icon';

const MUTED = 'color-mix(in srgb, var(--color-text) 55%, transparent)';

export default function PipelineScreen() {
  const router = useRouter();
  const { columns, moveCard, pipeView, setPipeView, leadMode, setDrawer, flash, leads, leadsSource, reloadLeads } =
    useApp();
  const [dragId, setDragId] = useState<number | null>(null);

  const openLead = (nama: string) => {
    const idx = leads.findIndex((r) => r.nama === nama);
    const i = idx < 0 ? 1 : idx;
    if (leadMode === 'drawer') setDrawer(i);
    else router.push(`/leads/detail/${i}`);
  };

  const drop = async (stage: string) => {
    if (dragId == null) return;
    let card = null;
    for (const s of Object.keys(columns)) {
      const hit = columns[s].find((c) => c.id === dragId);
      if (hit) card = hit;
    }
    // Kartu berpindah dulu supaya seretan terasa langsung; penyimpanannya
    // menyusul, dan `reloadLeads` mengembalikannya bila server menolak.
    moveCard(dragId, stage);
    setDragId(null);
    if (!card) return;

    if (leadsSource !== 'neon') {
      flash(`${card.nama} dipindahkan ke ${stage} — data contoh, tidak tersimpan`);
      return;
    }

    try {
      const res = await fetch(`/api/leads/${dragId}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ status: stage }),
      });
      const d = (await res.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
      if (!res.ok || !d?.ok) {
        flash(d?.error ?? `Gagal memindahkan (${res.status})`);
        await reloadLeads();
        return;
      }
      // Setiap perubahan tahap tercatat di riwayat lead (PRD §5.2) — dilakukan
      // oleh endpoint-nya, bukan di sini.
      flash(`${card.nama} dipindahkan ke ${stage} · tercatat di riwayat`);
      await reloadLeads();
    } catch (e) {
      flash(e instanceof Error ? e.message : String(e));
      await reloadLeads();
    }
  };

  const stages = Object.keys(columns).map((name) => ({
    name,
    accent: STAGE_ACCENT[name],
    count: columns[name].length,
    value: STAGE_VALUE[name],
    empty: columns[name].length === 0,
    bg: name === 'Lost' ? 'color-mix(in srgb, var(--color-accent-2) 7%, transparent)' : 'var(--color-surface)',
    cards: columns[name].map((c) => ({
      ...c,
      // A card with no explicit flag still shows its dwell time; Lost cards
      // demand a reason before the move is complete.
      flagText: c.flag || (name === 'Lost' ? 'Alasan wajib dipilih' : 'Aktivitas terakhir 1 hari'),
      flagIcon: c.flag ? 'ph-warning' : 'ph-clock',
      flagColor: c.flag ? 'var(--color-accent-2-700)' : MUTED,
    })),
  }));

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap', marginBottom: 20 }}>
        <div style={{ fontSize: 13.5, color: 'color-mix(in srgb, var(--color-text) 60%, transparent)' }}>
          Tarik kartu antar kolom — setiap perpindahan tercatat di timeline lead.
        </div>
        <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ fontSize: 11, letterSpacing: '.1em', textTransform: 'uppercase', color: 'color-mix(in srgb, var(--color-text) 50%, transparent)' }}>
            Tampilan
          </span>
          <div className="seg">
            <label className="seg-opt">
              <input type="radio" name="pipeview" checked={pipeView === 'kanban'} onChange={() => setPipeView('kanban')} />
              Kanban
            </label>
            <label className="seg-opt">
              <input type="radio" name="pipeview" checked={pipeView === 'list'} onChange={() => setPipeView('list')} />
              Daftar bertahap
            </label>
          </div>
        </div>
      </div>

      {pipeView === 'kanban' ? (
        <div style={{ display: 'flex', gap: 14, overflowX: 'auto', paddingBottom: 14, alignItems: 'flex-start' }}>
          {stages.map((c) => (
            <div
              key={c.name}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                void drop(c.name);
              }}
              style={{
                width: 236,
                flex: 'none',
                display: 'flex',
                flexDirection: 'column',
                gap: 9,
                padding: 12,
                borderRadius: 2,
                background: c.bg,
                borderTop: `3px solid ${c.accent}`,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
                <span style={{ fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: 14 }}>{c.name}</span>
                <span style={{ fontSize: 12, color: MUTED }}>{c.count}</span>
              </div>
              <div style={{ fontSize: 11.5, letterSpacing: '.04em', color: MUTED, marginTop: -6 }}>{c.value}</div>

              {c.cards.map((k) => (
                <div
                  key={k.id}
                  draggable
                  onDragStart={() => setDragId(k.id)}
                  onDragEnd={() => setDragId(null)}
                  onClick={() => openLead(k.nama)}
                  style={{
                    cursor: 'grab',
                    padding: '11px 12px',
                    background: 'var(--color-bg)',
                    borderRadius: 2,
                    boxShadow: 'var(--shadow-sm)',
                    opacity: dragId === k.id ? 0.4 : 1,
                    borderLeft: `3px solid ${k.flagColor}`,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
                    <span style={{ fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: 14 }}>{k.nama}</span>
                    <span style={{ marginLeft: 'auto', fontSize: 11, color: MUTED }}>{k.skor}</span>
                  </div>
                  <div style={{ fontSize: 12, marginTop: 3, color: 'color-mix(in srgb, var(--color-text) 65%, transparent)' }}>
                    {k.cluster} · {k.budget}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 8, fontSize: 11, color: k.flagColor }}>
                    <Icon name={k.flagIcon} style={{ fontSize: 13 }} />
                    {k.flagText}
                  </div>
                </div>
              ))}

              {c.empty && (
                <div
                  style={{
                    padding: '16px 10px',
                    textAlign: 'center',
                    fontSize: 12,
                    border: '1px dashed var(--color-divider)',
                    color: 'color-mix(in srgb, var(--color-text) 50%, transparent)',
                  }}
                >
                  Belum ada lead di tahap ini
                </div>
              )}
            </div>
          ))}
        </div>
      ) : (
        <div style={{ maxWidth: 940 }}>
          {stages.map((c) => (
            <section key={c.name} style={{ marginBottom: 26 }}>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, paddingBottom: 8, borderBottom: `2px solid ${c.accent}` }}>
                <h5 style={{ margin: 0 }}>{c.name}</h5>
                <span style={{ fontSize: 12.5, color: MUTED }}>
                  {c.count} lead · {c.value}
                </span>
                <button
                  type="button"
                  onClick={() => flash('Pilih lead dari tahap sebelumnya untuk dipindahkan ke ' + c.name)}
                  className="btn btn-ghost"
                  style={{ marginLeft: 'auto', fontSize: 12.5 }}
                >
                  Pindahkan lead ke sini
                </button>
              </div>

              {c.cards.map((k) => (
                <div
                  key={k.id}
                  onClick={() => openLead(k.nama)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 16,
                    cursor: 'pointer',
                    padding: '11px 4px',
                    borderBottom: '1px solid color-mix(in srgb, var(--color-text) 8%, transparent)',
                  }}
                >
                  <span style={{ width: 150, fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: 14 }}>{k.nama}</span>
                  <span style={{ width: 110, fontSize: 13 }}>{k.cluster}</span>
                  <span style={{ width: 100, fontSize: 13 }}>{k.budget}</span>
                  <span style={{ width: 64, fontSize: 12 }}>{k.skor}</span>
                  <span style={{ flex: 1, fontSize: 12, color: k.flagColor }}>{k.flagText}</span>
                  <Icon name="ph-dots-three-vertical" style={{ fontSize: 16, opacity: 0.5 }} />
                </div>
              ))}

              {c.empty && (
                <div style={{ padding: '12px 4px', fontSize: 12.5, color: 'color-mix(in srgb, var(--color-text) 50%, transparent)' }}>
                  Belum ada lead di tahap ini.
                </div>
              )}
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
