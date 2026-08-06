'use client';

import { useApp } from '@/lib/app-state';
import { KAV_STATUS, statusSolid } from '@/lib/data';
import Icon from '@/components/Icon';
import ImageSlot from '@/components/ImageSlot';

const MUTED = 'color-mix(in srgb, var(--color-text) 55%, transparent)';

const TABS = [
  { label: 'Leads', icon: 'ph-users-three' },
  { label: 'Follow Up', icon: 'ph-phone-call' },
  { label: 'Availability', icon: 'ph-squares-four' },
  { label: 'Lainnya', icon: 'ph-dots-three-circle' },
];

/**
 * The three screens sales use from a phone at an exhibition or on site —
 * hamburger instead of the sidebar, primary actions within thumb reach.
 */
export default function MobileScreen() {
  const { setDialog, flash } = useApp();

  const leadRows = [
    { a: 'Bapak K', b: 'Meta Ads · Cluster A · baru 8 mnt', tag: 'Hot', tagClass: 'tag-accent-2', color: 'var(--color-accent-2)' },
    { a: 'Ibu D', b: 'Negosiasi · Unit A-07 · Rp 812 jt', tag: '91', tagClass: 'tag-accent-2', color: 'var(--color-accent-2)' },
    { a: 'Ibu P', b: 'Prospek · Cluster B · minta simulasi', tag: '63', tagClass: 'tag-accent', color: 'var(--color-accent)' },
  ];

  const fuGroups = [
    {
      name: 'Terlambat',
      color: 'var(--color-accent-2-700)',
      count: '3',
      items: [
        { nama: 'Ibu N', meta: '3 hari lalu · telepon tak diangkat' },
        { nama: 'Bapak R', meta: '2 hari lalu · nego harga' },
      ],
    },
    {
      name: 'Hari ini',
      color: 'var(--color-accent-700)',
      count: '4',
      items: [
        { nama: 'Ibu D', meta: '10:00 · kirim simulasi KPR' },
        { nama: 'Bapak K', meta: 'Sekarang · lead baru, SLA 15 mnt' },
      ],
    },
  ];

  const phones = [
    {
      title: 'Leads saya',
      kind: 'leads' as const,
      active: 0,
      caption: 'All Leads di HP — kartu, bukan tabel. Aksi WhatsApp/telepon 44px, di jangkauan jempol.',
    },
    {
      title: 'Follow Up',
      kind: 'fu' as const,
      active: 1,
      caption: 'Follow Up — dikelompokkan Terlambat / Hari ini, satu tombol untuk mencatat hasil.',
    },
    {
      title: 'Availability',
      kind: 'avail' as const,
      active: 2,
      caption: 'Availability — layar yang paling sering dibuka di depan customer. Siteplan dulu, detail menyusul.',
    },
  ];

  return (
    <div>
      <p style={{ maxWidth: 620, fontSize: 13.5, color: 'color-mix(in srgb, var(--color-text) 65%, transparent)' }}>
        Tiga layar yang dipakai sales dari HP saat di pameran atau di lokasi. Sidebar jadi menu hamburger; aksi
        utama berada di jangkauan satu jempol (bar bawah).
      </p>

      <div style={{ display: 'flex', gap: 36, flexWrap: 'wrap', marginTop: 26 }}>
        {phones.map((p) => (
          <figure key={p.title} style={{ width: 330 }}>
            <div
              style={{
                position: 'relative',
                padding: 12,
                border: '1px solid var(--color-text)',
                borderRadius: 34,
                background: 'var(--color-bg)',
              }}
            >
              <div
                style={{
                  position: 'relative',
                  height: 600,
                  overflow: 'hidden',
                  borderRadius: 24,
                  background: 'var(--color-bg)',
                  border: '1px solid var(--color-divider)',
                  display: 'flex',
                  flexDirection: 'column',
                }}
              >
                <div
                  style={{
                    flex: 'none',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '8px 16px 2px',
                    fontSize: 10.5,
                    letterSpacing: '.04em',
                  }}
                >
                  <span>09:41</span>
                  <span>▮▮▮ ⌁</span>
                </div>

                <div
                  style={{
                    flex: 'none',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    padding: '8px 14px 10px',
                    borderBottom: '1px solid var(--color-divider)',
                  }}
                >
                  <Icon name="ph-list" style={{ fontSize: 20 }} />
                  <span style={{ fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: 15 }}>{p.title}</span>
                  <Icon name="ph-magnifying-glass" style={{ fontSize: 17, marginLeft: 'auto', opacity: 0.7 }} />
                </div>

                <div style={{ flex: 1, overflow: 'hidden', padding: '12px 14px' }}>
                  {p.kind === 'leads' && (
                    <>
                      <div style={{ display: 'flex', gap: 6, marginBottom: 12, overflow: 'hidden' }}>
                        <span className="tag tag-accent">Hari ini</span>
                        <span className="tag tag-neutral">Hot</span>
                        <span className="tag tag-neutral">Cluster A</span>
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
                        {leadRows.map((r) => (
                          <div
                            key={r.a}
                            style={{
                              padding: '11px 12px',
                              background: 'var(--color-surface)',
                              borderRadius: 2,
                              borderLeft: `3px solid ${r.color}`,
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
                              <span style={{ fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: 14 }}>{r.a}</span>
                              <span className={`tag ${r.tagClass}`} style={{ marginLeft: 'auto' }}>
                                {r.tag}
                              </span>
                            </div>
                            <div style={{ fontSize: 12, color: 'color-mix(in srgb, var(--color-text) 60%, transparent)', marginTop: 3 }}>
                              {r.b}
                            </div>
                            <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
                              <button
                                type="button"
                                onClick={() => flash('Template WhatsApp dibuka')}
                                className="btn btn-primary"
                                style={{ flex: 1, fontSize: 13, minHeight: 44 }}
                              >
                                <Icon name="ph-whatsapp-logo" />
                                WhatsApp
                              </button>
                              <button
                                type="button"
                                onClick={() => flash('Panggilan dimulai')}
                                className="btn btn-secondary"
                                style={{ width: 52, minHeight: 44 }}
                              >
                                <Icon name="ph-phone" style={{ fontSize: 17 }} />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </>
                  )}

                  {p.kind === 'fu' && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                      {fuGroups.map((g) => (
                        <div key={g.name}>
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'baseline',
                              gap: 8,
                              paddingBottom: 6,
                              borderBottom: `2px solid ${g.color}`,
                            }}
                          >
                            <span style={{ fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: 13, color: g.color }}>
                              {g.name}
                            </span>
                            <span style={{ fontSize: 11.5, color: MUTED }}>{g.count}</span>
                          </div>
                          {g.items.map((i) => (
                            <div
                              key={i.nama}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: 10,
                                padding: '10px 0',
                                borderBottom: '1px solid color-mix(in srgb, var(--color-text) 8%, transparent)',
                              }}
                            >
                              <span style={{ flex: 1 }}>
                                <span style={{ display: 'block', fontSize: 13.5, fontFamily: 'var(--font-heading)', fontWeight: 600 }}>
                                  {i.nama}
                                </span>
                                <span style={{ display: 'block', fontSize: 11.5, color: MUTED }}>{i.meta}</span>
                              </span>
                              <button
                                type="button"
                                onClick={() => flash('Hasil dicatat · follow up berikutnya dijadwalkan')}
                                className="btn btn-primary"
                                style={{ fontSize: 12.5, minHeight: 44 }}
                              >
                                Catat
                              </button>
                            </div>
                          ))}
                        </div>
                      ))}
                    </div>
                  )}

                  {p.kind === 'avail' && (
                    <div>
                      <div style={{ display: 'flex', gap: 6, marginBottom: 10 }}>
                        <span className="tag tag-accent">Cluster A</span>
                        <span className="tag tag-neutral">Semua tipe</span>
                      </div>
                      <div
                        style={{
                          position: 'relative',
                          aspectRatio: '1 / 1',
                          background: 'var(--color-surface)',
                          border: '1px solid var(--color-divider)',
                        }}
                      >
                        <div style={{ position: 'absolute', inset: 0 }} className="halftone">
                          <ImageSlot id="siteplan-mobile" placeholder="Siteplan" />
                        </div>
                        <div
                          style={{
                            position: 'absolute',
                            inset: 0,
                            display: 'grid',
                            gridTemplateColumns: 'repeat(5, 1fr)',
                            gridAutoRows: '1fr',
                            gap: 4,
                            padding: 14,
                          }}
                        >
                          {KAV_STATUS.slice(0, 20).map((st, i) => (
                            <span
                              key={i}
                              style={{
                                borderRadius: 1,
                                background: st === 'Tidak dijual' ? 'transparent' : statusSolid(st),
                                border:
                                  st === 'Tidak dijual'
                                    ? '1px dashed color-mix(in srgb, var(--color-text) 40%, transparent)'
                                    : '0',
                              }}
                            />
                          ))}
                        </div>
                      </div>
                      <div style={{ marginTop: 12, padding: 12, background: 'var(--color-surface)', borderRadius: 2 }}>
                        <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
                          <span style={{ fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: 14 }}>Unit A-07</span>
                          <span className="tag tag-accent" style={{ marginLeft: 'auto' }}>
                            Tersedia
                          </span>
                        </div>
                        <div style={{ fontSize: 12, marginTop: 4, color: 'color-mix(in srgb, var(--color-text) 60%, transparent)' }}>
                          Tipe 45/90 · hook · Rp 812 jt
                        </div>
                        <button
                          type="button"
                          onClick={() => setDialog(true)}
                          className="btn btn-primary btn-block"
                          style={{ minHeight: 44 }}
                        >
                          Booking unit ini
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                <div
                  style={{
                    flex: 'none',
                    display: 'flex',
                    justifyContent: 'space-around',
                    padding: '9px 4px 12px',
                    borderTop: '1px solid var(--color-divider)',
                  }}
                >
                  {TABS.map((t, i) => (
                    <span
                      key={t.label}
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: 2,
                        fontSize: 9.5,
                        color: i === p.active ? 'var(--color-accent)' : MUTED,
                      }}
                    >
                      <Icon name={t.icon} style={{ fontSize: 20 }} />
                      {t.label}
                    </span>
                  ))}
                </div>
              </div>
            </div>
            <figcaption style={{ marginTop: 10, fontSize: 12 }}>{p.caption}</figcaption>
          </figure>
        ))}
      </div>
    </div>
  );
}
