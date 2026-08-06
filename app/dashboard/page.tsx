'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useApp, useUser } from '@/lib/app-state';
import {
  ACTIVITY,
  FUNNEL_SALES,
  FUNNEL_SUP,
  KPIS_SALES,
  KPIS_SUP,
  LEADERBOARD,
  TODAY,
} from '@/lib/data';
import Icon from '@/components/Icon';

const MUTED = 'color-mix(in srgb, var(--color-text) 55%, transparent)';

export default function DashboardScreen() {
  const router = useRouter();
  const { role, dash, setDash, flash } = useApp();
  const user = useUser();
  const sup = role === 'supervisor';

  const kpis = (sup ? KPIS_SUP : KPIS_SALES).map((k) => ({
    ...k,
    deltaColor: k.warn ? 'var(--color-accent-2-700)' : MUTED,
    barColor: k.warn ? 'var(--color-accent-2)' : 'var(--color-accent)',
  }));

  const rows = sup ? FUNNEL_SUP : FUNNEL_SALES;
  const max = rows[0][1];
  const funnel = rows.map((r, i) => ({
    stage: r[0],
    n: String(r[1]),
    conv: r[2],
    w: Math.round((r[1] / max) * 100) + '%',
    // First stage takes the deepest cyan, the last the magenta spot; the
    // stages between step down the accent ramp.
    color:
      i === 0
        ? 'var(--color-accent-700)'
        : i === rows.length - 1
          ? 'var(--color-accent-2)'
          : `var(--color-accent-${600 - i * 100})`,
  }));

  const soon = () => flash('Modul Transaction masuk Fase 2 — kerangkanya sudah di sidebar.');
  const attention = [
    { icon: 'ph-clock-countdown', color: 'var(--color-accent-2)', text: 'Lead belum di-follow up > 24 jam', meta: sup ? 'Tersebar di 5 sales' : 'Milik Anda', n: sup ? '11' : '3', onClick: () => router.push('/sales/followup') },
    { icon: 'ph-hourglass-high', color: 'var(--color-process-yellow)', text: 'Booking mendekati expired', meta: 'Kurang dari 2 hari', n: '2', onClick: soon },
    { icon: 'ph-files', color: 'var(--color-accent)', text: 'Dokumen KPR belum lengkap', meta: 'Menunggu unggahan customer', n: '4', onClick: soon },
    { icon: 'ph-calendar-check', color: 'var(--color-accent)', text: 'Jadwal akad minggu ini', meta: 'Perlu konfirmasi bank', n: '1', onClick: soon },
  ];

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 20, marginBottom: 26 }}>
        <div>
          <h2 style={{ fontSize: 30, margin: '0 0 4px' }}>Halo, {user.first}</h2>
          <div style={{ fontSize: 13.5, color: MUTED }}>
            {TODAY} · {sup ? 'Target tim 24 unit · realisasi 17' : 'Target Anda 4 unit · realisasi 2'}
          </div>
        </div>
        <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ fontSize: 11, letterSpacing: '.1em', textTransform: 'uppercase', color: 'color-mix(in srgb, var(--color-text) 50%, transparent)' }}>
            Susunan
          </span>
          <div className="seg">
            <label className="seg-opt">
              <input type="radio" name="dash" checked={dash === 'a'} onChange={() => setDash('a')} />
              Ringkas
            </label>
            <label className="seg-opt">
              <input type="radio" name="dash" checked={dash === 'b'} onChange={() => setDash('b')} />
              Fokus funnel
            </label>
          </div>
        </div>
      </div>

      {/* KPI — 4–6 kartu per PRD §5.1; the layout switch changes their run. */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: dash === 'a' ? 'repeat(3, 1fr)' : 'repeat(6, 1fr)',
          gap: 1,
          background: 'var(--color-divider)',
          borderTop: '1px solid var(--color-divider)',
          borderBottom: '1px solid var(--color-divider)',
          marginBottom: 30,
        }}
      >
        {kpis.map((k) => (
          <div key={k.label} style={{ background: 'var(--color-bg)', padding: '16px 18px 18px' }}>
            <div style={{ fontSize: 10.5, letterSpacing: '.1em', textTransform: 'uppercase', color: MUTED, minHeight: 26 }}>
              {k.label}
            </div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 7, marginTop: 6 }}>
              <span style={{ fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: 30, letterSpacing: '-.02em', lineHeight: 1 }}>
                {k.value}
              </span>
              <span style={{ fontSize: 12, color: k.deltaColor }}>{k.delta}</span>
            </div>
            <div style={{ marginTop: 9, height: 3, background: 'color-mix(in srgb, var(--color-text) 10%, transparent)' }}>
              <div style={{ height: 3, width: k.bar, background: k.barColor }} />
            </div>
          </div>
        ))}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: dash === 'a' ? '1.35fr 1fr' : '1fr', gap: 40 }}>
        <section>
          <h4 style={{ marginBottom: 3 }}>Funnel bulan berjalan</h4>
          <p style={{ fontSize: 12.5, color: MUTED }}>
            {sup ? 'Seluruh tim' : 'Lead milik Anda'} · konversi antar tahap
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 9, marginTop: 18 }}>
            {funnel.map((f) => (
              <div key={f.stage} style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                <div style={{ width: 104, flex: 'none', fontSize: 13 }}>{f.stage}</div>
                <div style={{ flex: 1, height: 30, position: 'relative', background: 'color-mix(in srgb, var(--color-text) 6%, transparent)' }}>
                  <div style={{ position: 'absolute', inset: '0 auto 0 0', width: f.w, background: f.color }} />
                </div>
                <div style={{ width: 52, flex: 'none', textAlign: 'right', fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: 16 }}>
                  {f.n}
                </div>
                <div style={{ width: 56, flex: 'none', textAlign: 'right', fontSize: 12, color: MUTED }}>{f.conv}</div>
              </div>
            ))}
          </div>
          <div style={{ marginTop: 14, fontSize: 12.5, color: MUTED }}>
            Kebocoran terbesar: Prospek → Survey. <Link href="/leads/pipeline">Buka Pipeline</Link>
          </div>
        </section>

        <aside>
          <h4 style={{ marginBottom: 3 }}>Butuh perhatian</h4>
          <p style={{ fontSize: 12.5, color: MUTED }}>Diurutkan dari yang paling mendesak</p>
          <div style={{ display: 'flex', flexDirection: 'column', marginTop: 14, borderTop: '1px solid var(--color-divider)' }}>
            {attention.map((a) => (
              <button
                key={a.text}
                type="button"
                onClick={a.onClick}
                className="hov-5"
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 12,
                  textAlign: 'left',
                  cursor: 'pointer',
                  font: 'inherit',
                  padding: '13px 4px',
                  border: 0,
                  borderBottom: '1px solid var(--color-divider)',
                  background: 'transparent',
                  color: 'inherit',
                }}
              >
                <Icon name={a.icon} style={{ fontSize: 19, flex: 'none', marginTop: 1, color: a.color }} />
                <span>
                  <span style={{ display: 'block', fontSize: 14 }}>{a.text}</span>
                  <span style={{ display: 'block', fontSize: 11.5, color: MUTED }}>{a.meta}</span>
                </span>
                <span style={{ marginLeft: 'auto', fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: 17 }}>
                  {a.n}
                </span>
              </button>
            ))}
          </div>
        </aside>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 40, marginTop: 38 }}>
        <section>
          <h4 style={{ marginBottom: 14 }}>Aktivitas terakhir tim</h4>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
            {ACTIVITY.map((ac) => (
              <div
                key={ac.text}
                style={{
                  display: 'flex',
                  gap: 12,
                  padding: '10px 0',
                  borderBottom: '1px solid color-mix(in srgb, var(--color-text) 8%, transparent)',
                }}
              >
                <Icon name={ac.icon} style={{ fontSize: 17, opacity: 0.75, marginTop: 2 }} />
                <div style={{ flex: 1, fontSize: 13.5 }}>{ac.text}</div>
                <div style={{ fontSize: 11.5, color: 'color-mix(in srgb, var(--color-text) 50%, transparent)', whiteSpace: 'nowrap' }}>
                  {ac.time}
                </div>
              </div>
            ))}
          </div>
        </section>

        {sup ? (
          <section>
            <h4 style={{ marginBottom: 3 }}>Leaderboard bulan ini</h4>
            <p style={{ fontSize: 12.5, color: MUTED }}>Hanya untuk supervisor ke atas</p>
            <table className="table" style={{ marginTop: 12 }}>
              <thead>
                <tr>
                  <th style={{ width: 26 }}>#</th>
                  <th>Sales</th>
                  <th style={{ textAlign: 'right' }}>Booking</th>
                  <th style={{ textAlign: 'right' }}>Nilai</th>
                  <th style={{ textAlign: 'right' }}>Target</th>
                </tr>
              </thead>
              <tbody>
                {LEADERBOARD.map((l) => (
                  <tr key={l.rank}>
                    <td style={{ color: 'color-mix(in srgb, var(--color-text) 45%, transparent)' }}>{l.rank}</td>
                    <td>{l.name}</td>
                    <td style={{ textAlign: 'right' }}>{l.booking}</td>
                    <td style={{ textAlign: 'right' }}>{l.value}</td>
                    <td style={{ textAlign: 'right' }}>
                      <span className={`tag ${l.tagClass}`}>{l.pct}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        ) : (
          <section>
            <h4 style={{ marginBottom: 3 }}>Target saya</h4>
            <p style={{ fontSize: 12.5, color: MUTED }}>Agustus 2026 · 4 unit / Rp 3,2 M</p>
            <div style={{ display: 'flex', alignItems: 'flex-end', gap: 20, marginTop: 18 }}>
              {/* Broadsheet's plate numeral: C/M/Y separations out of register,
                  the dark core coming from their multiply overlap. */}
              <div className="cmyk-num" style={{ fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: 76 }}>
                <span className="paper">62%</span>
                <span className="plate plate-c" aria-hidden="true">62%</span>
                <span className="plate plate-m" aria-hidden="true">62%</span>
                <span className="plate plate-y" aria-hidden="true">62%</span>
              </div>
              <div style={{ fontSize: 13, lineHeight: 1.5, paddingBottom: 8 }}>
                <div>2 dari 4 unit sudah booking.</div>
                <div style={{ color: MUTED }}>Sisa 9 hari kerja bulan ini.</div>
              </div>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
