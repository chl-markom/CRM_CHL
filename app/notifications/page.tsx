'use client';

import { useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { useApp } from '@/lib/app-state';
import { hariKeFollowup, kelengkapan, labelFollowup } from '@/lib/customer';
import { useSlaNotifikasi } from '@/lib/use-sla';
import { kalimatKonfig } from '@/lib/sla';
import { Empty, FAINT, Intro, KpiRow, MUTED, useCustomers } from '@/components/Screen';
import Icon from '@/components/Icon';

/**
 * Notifications — versi lengkap dari lonceng di topbar.
 *
 * Sama seperti loncengnya, isinya diturunkan dari data, bukan tabel notifikasi
 * tersendiri. Tabel terpisah hanya akan menyimpan salinan yang bisa basi, dan
 * notifikasi basi lebih buruk daripada tidak ada notifikasi.
 */
export default function NotificationsScreen() {
  const router = useRouter();
  const { leads, sla } = useApp();
  const slaItems = useSlaNotifikasi();
  const { data: customers, loading } = useCustomers();

  const items = useMemo(() => {
    const out: { ikon: string; warna: string; judul: string; detail: string; href: string; kelompok: string }[] =
      slaItems.map((n) => ({ ...n }));

    for (const l of leads) {
      const d = hariKeFollowup(l.followup ?? null);
      if (d != null && d < 0)
        out.push({ ikon: 'ph-clock-countdown', warna: 'var(--color-accent-2)', judul: `Follow up ${l.nama} terlambat`,
          detail: `${labelFollowup(l.followup ?? null)} · ${l.status} · ${l.sales}`, href: '/sales/followup', kelompok: 'Perlu tindakan' });
    }
    const belumAssign = leads.filter((l) => !l.sales || l.sales === '—');
    if (belumAssign.length)
      out.push({ ikon: 'ph-user-plus', warna: 'var(--color-process-yellow)', judul: `${belumAssign.length} lead belum di-assign`,
        detail: belumAssign.map((l) => l.nama).join(', '), href: '/leads/assignment', kelompok: 'Perlu tindakan' });

    for (const c of customers) {
      const k = kelengkapan(c.dokumen);
      if (!k.lengkap && c.tahap !== 'Batal')
        out.push({ ikon: 'ph-file-dashed', warna: 'var(--color-process-yellow)', judul: `Dokumen ${c.nama} belum lengkap`,
          detail: `${k.siap}/${k.total} berkas wajib · tahap ${c.tahap}`, href: '/customer/documents', kelompok: 'Administrasi' });
      if (c.statusKpr === 'Ditolak')
        out.push({ ikon: 'ph-warning-octagon', warna: 'var(--color-accent-2)', judul: `KPR ${c.nama} ditolak`,
          detail: `${c.bankKpr || 'bank'} · unit ${c.unit}`, href: '/transaction/kpr', kelompok: 'Perlu tindakan' });
    }

    const baru = leads.filter((l) => l.status === 'Baru' && (!l.last || /belum/i.test(l.last)));
    if (baru.length)
      out.push({ ikon: 'ph-fire', warna: 'var(--color-accent)', judul: `${baru.length} lead baru belum dihubungi`,
        detail: baru.map((l) => l.nama).join(', '), href: '/leads', kelompok: 'Informasi' });

    return out;
  }, [leads, customers, slaItems]);

  const kelompok = ['Perlu tindakan', 'Administrasi', 'Informasi'].map((k) => ({
    nama: k,
    items: items.filter((i) => i.kelompok === k),
  })).filter((g) => g.items.length > 0);

  return (
    <div style={{ maxWidth: 820 }}>
      <Intro>
        Diturunkan dari lead dan customer, bukan dari tabel notifikasi tersendiri — salinan yang
        disimpan terpisah cepat basi, dan notifikasi basi lebih buruk daripada tidak ada.{' '}
        {kalimatKonfig(sla.konfig)} Ambangnya diatur di{' '}
        <a href="/settings" style={{ color: 'inherit' }}>
          Settings
        </a>
        .
      </Intro>

      <KpiRow
        items={[
          { label: 'Perlu tindakan', nilai: String(items.filter((i) => i.kelompok === 'Perlu tindakan').length), catatan: 'mendesak', warn: items.some((i) => i.kelompok === 'Perlu tindakan') },
          { label: 'Administrasi', nilai: String(items.filter((i) => i.kelompok === 'Administrasi').length), catatan: 'berkas & proses' },
          { label: 'Informasi', nilai: String(items.filter((i) => i.kelompok === 'Informasi').length), catatan: 'sekadar tahu' },
        ]}
      />

      {loading ? (
        <p style={{ fontSize: 13.5, color: MUTED }}>Memuat…</p>
      ) : items.length === 0 ? (
        <Empty ikon="ph-check-circle" judul="Tidak ada yang perlu ditindaklanjuti" petunjuk="Semua follow up terjadwal dan berkas lengkap." />
      ) : (
        kelompok.map((g) => (
          <section key={g.nama} style={{ marginBottom: 24 }}>
            <h5 style={{ margin: '0 0 8px', paddingBottom: 6, borderBottom: '1px solid var(--color-divider)' }}>
              {g.nama} <span style={{ fontSize: 12.5, color: MUTED, fontWeight: 400 }}>{g.items.length}</span>
            </h5>
            {g.items.map((n, i) => (
              <button
                key={i} type="button" className="hov-5" onClick={() => router.push(n.href)}
                style={{
                  display: 'flex', gap: 12, width: '100%', textAlign: 'left', padding: '12px 6px',
                  border: 0, borderBottom: '1px solid var(--color-divider)', background: 'transparent', cursor: 'pointer',
                }}
              >
                <Icon name={n.ikon} style={{ fontSize: 18, color: n.warna, flexShrink: 0, marginTop: 1 }} />
                <span style={{ minWidth: 0 }}>
                  <span style={{ display: 'block', fontSize: 13.5 }}>{n.judul}</span>
                  <span style={{ display: 'block', fontSize: 11.5, color: FAINT, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {n.detail}
                  </span>
                </span>
                <Icon name="ph-caret-right" style={{ marginLeft: 'auto', fontSize: 14, color: FAINT, flexShrink: 0 }} />
              </button>
            ))}
          </section>
        ))
      )}
    </div>
  );
}
