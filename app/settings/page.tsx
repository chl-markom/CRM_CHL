'use client';

import { useEffect, useState } from 'react';
import { useApp } from '@/lib/app-state';
import { useOps } from '@/lib/use-ops';
import { SLA_BAWAAN, SLA_KUNCI, kalimatKonfig } from '@/lib/sla';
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
  {
    kunci: SLA_KUNCI.aktif,
    label: 'Mesin SLA respons',
    bawaan: SLA_BAWAAN.aktif ? 'ya' : 'tidak',
    catatan: 'Isi "ya" atau "tidak". Dimatikan berarti tidak ada pemindahan otomatis dan tidak ada pelanggaran baru.',
  },
  {
    kunci: SLA_KUNCI.transferMenit,
    label: 'Pindahkan lead setelah (menit)',
    bawaan: String(SLA_BAWAAN.transferMenit),
    catatan: 'Lead yang belum direspon selama ini dipindahkan ke sales berikutnya, dan pemiliknya diberi tahu.',
  },
  {
    kunci: SLA_KUNCI.bekuMenit,
    label: 'Catat pelanggaran setelah (menit)',
    bawaan: String(SLA_BAWAAN.bekuMenit),
    catatan: 'Tetap tak direspon selama ini, kelalaiannya menjadi pelanggaran. Tidak boleh lebih cepat dari ambang pemindahan.',
  },
  {
    kunci: SLA_KUNCI.bekuStrike,
    label: 'Bekukan akun setelah (pelanggaran)',
    bawaan: String(SLA_BAWAAN.bekuStrike),
    catatan: 'Sebanyak ini pelanggaran yang belum dimaafkan membekukan akun sales.',
  },
  {
    kunci: SLA_KUNCI.maksPutaran,
    label: 'Putaran sebelum kembali ke kolam',
    bawaan: String(SLA_BAWAAN.maksPutaran),
    catatan: 'Lead yang sudah keliling sebanyak ini putaran tanpa direspon siapa pun dikembalikan ke kolam supervisor.',
  },
  { kunci: 'jam_lead_kembali', label: 'Lead kembali ke kolam (jam)', bawaan: '4', catatan: 'Lead tak disentuh sekian jam kembali ke kolam assignment.' },
  { kunci: 'batas_diskon_sales', label: 'Batas diskon sales (%)', bawaan: '5', catatan: 'Di atas ini butuh approval supervisor saat konversi booking.' },
  { kunci: 'kapasitas_lead_sales', label: 'Kapasitas lead per sales', bawaan: '25', catatan: 'Dipakai bilah beban di layar Lead Assignment.' },
  { kunci: 'target_booking_bulanan', label: 'Target booking bulanan tim', bawaan: '24', catatan: 'Pembagi pencapaian target di dashboard.' },
];

export default function SettingsScreen() {
  const { flash, sla, reloadSla } = useApp();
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
    if (galat) {
      flash(galat);
      return;
    }
    // Ambang SLA berlaku pada sapuan berikutnya — mesin membacanya ulang setiap
    // kali berjalan. Yang perlu disegarkan hanya angka di layar.
    if ((Object.values(SLA_KUNCI) as string[]).includes(kunci)) {
      await reloadSla();
      flash('Tersimpan — berlaku mulai pemeriksaan berikutnya');
      return;
    }
    flash('Pengaturan tersimpan');
  }

  return (
    <div style={{ maxWidth: 720 }}>
      <Intro>
        Pengaturan tersimpan sebagai pasangan kunci–nilai, jadi menambah pengaturan baru tidak
        memerlukan perubahan skema. Yang tercantum di bawah adalah yang benar-benar dibaca aplikasi.
      </Intro>

      <p
        style={{
          fontSize: 12.5,
          margin: '0 0 18px',
          padding: '10px 12px',
          border: '1px solid var(--color-divider)',
          borderLeft: '2px solid var(--color-accent)',
          background: 'var(--color-surface)',
          lineHeight: 1.6,
        }}
      >
        <b>Aturan SLA yang sedang berlaku.</b> {kalimatKonfig(sla.konfig)} Angka-angka itu keputusan
        bisnis, bukan angka yang dikunci di kode: ubah di bawah, simpan, dan pemeriksaan berikutnya —
        paling lama satu menit kemudian — sudah memakai yang baru. Tidak perlu deploy ulang, dan
        lead yang sedang berjalan ikut dinilai dengan ambang yang baru.
      </p>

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
        pernah disimpan memakai bawaan aplikasi. Nilai yang di luar akal — nol, negatif, atau bukan
        angka — diabaikan mesin dan diganti bawaannya, supaya satu salah ketik tidak mematikan
        aturan tanpa ada yang menyadarinya. Yang belum punya proses penjalan tinggal “lead kembali
        ke kolam (jam)”; ambang SLA di atas sudah benar-benar berjalan.
      </p>
    </div>
  );
}
