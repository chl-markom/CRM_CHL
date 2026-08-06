import Link from 'next/link';

/**
 * Catatan desainer — the assumptions the mockup rests on, shown before any
 * screen so the reviewer knows what is decided and what is still open.
 */
export default function NotesScreen() {
  return (
    <div style={{ maxWidth: 840 }}>
      <div
        style={{
          fontSize: 10.5,
          letterSpacing: '.14em',
          textTransform: 'uppercase',
          color: 'var(--color-accent)',
          marginBottom: 10,
        }}
      >
        Catatan desainer · sebelum layar
      </div>
      <h2 style={{ fontSize: 34, margin: '0 0 20px' }}>Asumsi, konteks, dan cara membaca mockup ini</h2>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: '30px 40px',
          fontSize: 14.5,
          lineHeight: 1.6,
        }}
      >
        <div>
          <h5 style={{ marginBottom: 6 }}>Cakupan</h5>
          <p>
            Fase 1 digambar hi-fi: Dashboard, All Leads, Pipeline, Lead Assignment, Follow Up, Cluster, Unit,
            Availability. Sepuluh menu lain tetap ada di sidebar agar struktur navigasi final, tapi belum berisi
            layar.
          </p>
          <h5 style={{ marginBottom: 6 }}>Peran</h5>
          <p>
            Dashboard punya dua sudut pandang — Sales Executive (angka sendiri) dan Supervisor (angka tim +
            leaderboard). Tombol avatar di kanan atas menukar peran.
          </p>
          <h5 style={{ marginBottom: 6 }}>Data</h5>
          <p>
            Semua isi memakai placeholder netral: Cluster A/B/C, Unit A-01, Sales A. Siteplan masih placeholder
            dengan overlay status di atasnya — tinggal ditukar gambar denah asli.
          </p>
        </div>

        <div>
          <h5 style={{ marginBottom: 6 }}>Penyesuaian visual</h5>
          <p>
            PRD meminta aksen properti (hijau zaitun / emas). Design system proyek ini adalah <em>Broadsheet</em> —
            kertas terang, Source Serif 4, dua tinta proses: sian dan magenta. Saya ikut design system, jadi warna
            status dipetakan ulang, bukan diambil dari PRD:
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, margin: '0 0 15px' }}>
            <span className="tag tag-accent" style={{ whiteSpace: 'nowrap' }}>
              Tersedia · sian
            </span>
            <span
              className="tag"
              style={{
                whiteSpace: 'nowrap',
                background: 'color-mix(in srgb, var(--color-process-yellow) 26%, transparent)',
                color: 'var(--color-neutral-900)',
              }}
            >
              Booked · kuning proses
            </span>
            <span className="tag tag-accent-2" style={{ whiteSpace: 'nowrap' }}>
              Terjual / Terlambat · magenta
            </span>
            <span className="tag tag-neutral" style={{ whiteSpace: 'nowrap' }}>
              Hold · netral
            </span>
          </div>
          <h5 style={{ marginBottom: 6 }}>Yang perlu Anda putuskan</h5>
          <p>
            Tiga layar punya alternatif yang bisa ditukar langsung di layarnya: susunan Dashboard, Pipeline (kanban
            vs daftar bertahap), dan Detail Lead (drawer vs halaman penuh). Pilih satu per layar.
          </p>
        </div>
      </div>

      <div className="hr" />

      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        <Link href="/dashboard" className="btn btn-primary">
          Mulai dari Dashboard
        </Link>
        <Link href="/inventory/availability" className="btn btn-secondary">
          Lihat Availability
        </Link>
        <Link href="/mobile" className="btn btn-secondary">
          Tampilan HP sales
        </Link>
        <Link href="/states" className="btn btn-secondary">
          Empty / loading / error
        </Link>
        <Link href="/setup" className="btn btn-secondary">
          Status layanan
        </Link>
      </div>
    </div>
  );
}
