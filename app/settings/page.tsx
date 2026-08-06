'use client';

import { useEffect, useState } from 'react';
import { useApp } from '@/lib/app-state';
import { useOps } from '@/lib/use-ops';
import { Intro, MUTED, SourceBanner } from '@/components/Screen';
import Icon from '@/components/Icon';

/**
 * Settings — pengaturan disimpan sebagai pasangan kunci–nilai.
 *
 * Daftar pengaturan yang dikenali ditulis di sini, bukan di database:
 * pengaturan tanpa layar yang membacanya tidak berguna, dan membiarkan
 * siapa pun menambah kunci sembarang hanya melahirkan baris yatim.
 */
const PENGATURAN = [
  { kunci: 'nama_perusahaan', label: 'Nama perusahaan', bawaan: 'Rumah CRM', catatan: 'Muncul di judul dan ekspor.' },
  { kunci: 'sla_respons_menit', label: 'SLA respons lead (menit)', bawaan: '15', catatan: 'Batas waktu lead baru harus dihubungi.' },
  { kunci: 'jam_lead_kembali', label: 'Lead kembali ke kolam (jam)', bawaan: '4', catatan: 'Lead tak disentuh sekian jam kembali ke kolam assignment.' },
  { kunci: 'batas_diskon_sales', label: 'Batas diskon sales (%)', bawaan: '5', catatan: 'Di atas ini butuh approval supervisor saat konversi booking.' },
  { kunci: 'kapasitas_lead_sales', label: 'Kapasitas lead per sales', bawaan: '25', catatan: 'Dipakai bilah beban di layar Lead Assignment.' },
  { kunci: 'target_booking_bulanan', label: 'Target booking bulanan tim', bawaan: '24', catatan: 'Pembagi pencapaian target di dashboard.' },
];

export default function SettingsScreen() {
  const { flash } = useApp();
  const { rows, source, reason, loading, simpan } = useOps('settings');
  const [nilai, setNilai] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);

  const readOnly = source !== 'neon';

  // Nilai tersimpan menimpa bawaan; yang belum pernah disimpan memakai bawaan.
  useEffect(() => {
    const dari: Record<string, string> = {};
    for (const p of PENGATURAN) dari[p.kunci] = p.bawaan;
    for (const r of rows) dari[String(r.kunci)] = String(r.nilai ?? '');
    setNilai(dari);
  }, [rows]);

  async function simpanSatu(kunci: string) {
    if (readOnly) {
      flash('Data contoh — sambungkan database untuk menyimpan pengaturan.');
      return;
    }
    setBusy(kunci);
    const galat = await simpan('POST', { kunci, nilai: nilai[kunci] ?? '' });
    setBusy(null);
    flash(galat ?? 'Pengaturan tersimpan');
  }

  return (
    <div style={{ maxWidth: 720 }}>
      <Intro>
        Pengaturan tersimpan sebagai pasangan kunci–nilai, jadi menambah pengaturan baru tidak
        memerlukan perubahan skema. Yang tercantum di bawah adalah yang benar-benar dibaca aplikasi.
      </Intro>

      <SourceBanner source={source} reason={reason} />

      {loading ? (
        <p style={{ fontSize: 13.5, color: MUTED }}>Memuat pengaturan…</p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          {PENGATURAN.map((p) => (
            <div key={p.kunci} style={{ padding: '16px 0', borderBottom: '1px solid var(--color-divider)' }}>
              <label style={{ display: 'block', fontSize: 14, fontFamily: 'var(--font-heading)', fontWeight: 600 }}>
                {p.label}
              </label>
              <p style={{ fontSize: 12.5, color: MUTED, margin: '3px 0 8px' }}>{p.catatan}</p>
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  className="input"
                  value={nilai[p.kunci] ?? ''}
                  onChange={(e) => setNilai({ ...nilai, [p.kunci]: e.target.value })}
                  style={{ fontSize: 13, maxWidth: 280 }}
                />
                <button
                  type="button" className="btn btn-secondary"
                  disabled={busy === p.kunci || readOnly}
                  onClick={() => void simpanSatu(p.kunci)}
                >
                  {busy === p.kunci ? 'Menyimpan…' : 'Simpan'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <p style={{ fontSize: 12, color: MUTED, marginTop: 18, lineHeight: 1.6 }}>
        <Icon name="ph-info" style={{ fontSize: 14, verticalAlign: '-2px' }} /> Nilai yang belum
        pernah disimpan memakai bawaan aplikasi. Sebagian pengaturan — SLA respons dan lead kembali
        ke kolam — belum punya proses yang menjalankannya; keduanya tercatat, tapi belum menggerakkan
        apa pun secara otomatis.
      </p>
    </div>
  );
}
