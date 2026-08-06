import Link from 'next/link';
import Icon from '@/components/Icon';

/**
 * Modules that exist in the locked navigation but belong to Fase 2/3.
 * The skeleton is drawn so the structure is final; the content follows.
 */
export default function SoonScreen() {
  return (
    <div style={{ maxWidth: 560, paddingTop: 40 }}>
      <Icon name="ph-compass-tool" style={{ fontSize: 38, color: 'var(--color-accent)' }} />
      <h3 style={{ margin: '16px 0 8px' }}>Layar ini belum digambar</h3>
      <p style={{ fontSize: 14, color: 'color-mix(in srgb, var(--color-text) 65%, transparent)' }}>
        Modul ini ada di struktur navigasi (dikunci sesuai PRD) tapi masuk Fase 2/3. Sesi ini fokus pada delapan
        layar Fase 1 — sebutkan kalau Anda mau saya lanjut ke modul ini berikutnya.
      </p>
      <Link href="/dashboard" className="btn btn-secondary" style={{ marginTop: 12 }}>
        Kembali ke Dashboard
      </Link>
    </div>
  );
}
