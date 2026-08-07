'use client';

import { useMemo } from 'react';
import { useApp, useUser, type LeadRow } from './app-state';
import { labelMenit, sedangDihitung, statusSla, warnaFase, type SlaKonfig } from './sla';

/**
 * Notifikasi SLA, diturunkan dari lead dan pelanggaran yang sudah tersimpan.
 *
 * Satu turunan dipakai bersama oleh lonceng di topbar dan layar Notifications,
 * karena dua daftar yang disusun terpisah akan mulai berbeda pada hari ketiga —
 * dan pengguna yang melihat angka berbeda di dua tempat berhenti mempercayai
 * keduanya.
 *
 * **Siapa yang diberi tahu.** Aplikasi ini belum punya autentikasi, jadi
 * "sales yang bersangkutan" adalah peran yang sedang aktif di topbar. Sebagai
 * sales, yang tampil hanya lead miliknya sendiri — itulah yang diminta:
 * peringatan bagi orang yang bisa menindaklanjutinya. Sebagai supervisor,
 * seluruh tim tampil.
 */

export interface SlaNotif {
  ikon: string;
  warna: string;
  judul: string;
  detail: string;
  href: string;
  kelompok: 'Perlu tindakan' | 'Informasi';
  /** Untuk mengurutkan: makin besar makin mendesak. */
  bobot: number;
}

/** Menit yang tersisa saat peringatan dini mulai ditampilkan kepada pemiliknya. */
const AMBANG_DINI = 2;

export function useSlaNotifikasi(): SlaNotif[] {
  const { leads, leadsSource, sla, tik } = useApp();
  const user = useUser();
  const supervisor = user.name === 'Supervisor';

  return useMemo(() => {
    // Data contoh tidak punya jam respons, dan memperingatkan tentang lead yang
    // tidak nyata hanya melatih orang mengabaikan peringatan.
    if (leadsSource !== 'neon') return [];

    const sekarang = Date.now();
    const k: SlaKonfig = sla.konfig;
    const out: SlaNotif[] = [];
    const milik = (l: LeadRow) => supervisor || l.sales === user.name;

    for (const l of leads) {
      if (!sedangDihitung(l) || !milik(l)) continue;
      const s = statusSla(l, k, sekarang);

      if (s.fase === 'aman') {
        // Peringatan dini hanya untuk pemiliknya sendiri: supervisor tidak
        // butuh diberi tahu tentang lead yang masih dalam batas waktu.
        if (supervisor || s.sisaTransfer > AMBANG_DINI) continue;
        out.push({
          ikon: 'ph-hourglass-medium',
          warna: warnaFase('aman'),
          judul: `${l.nama} menunggu — sisa ${s.sisaTransfer} menit`,
          detail: `Belum direspon ${labelMenit(s.menit)} · lewat ${k.transferMenit} menit lead pindah ke sales berikutnya`,
          href: '/sales/followup',
          kelompok: 'Informasi',
          bobot: 100 + s.menit,
        });
        continue;
      }

      const pindah = (l.transferCount ?? 0) > 0;
      out.push({
        ikon: s.fase === 'pelanggaran' ? 'ph-warning-octagon' : 'ph-clock-countdown',
        warna: warnaFase(s.fase),
        judul: supervisor
          ? `${l.sales} belum merespon ${l.nama} — ${labelMenit(s.menit)}`
          : `${l.nama} belum Anda respon ${labelMenit(s.menit)}`,
        detail:
          s.fase === 'pelanggaran'
            ? `Lewat ${k.bekuMenit} menit · tercatat sebagai pelanggaran${pindah ? ` · sudah dipindahkan ${l.transferCount}×` : ''}`
            : `Lewat batas ${k.transferMenit} menit · dipindahkan ke sales berikutnya pada sapuan terdekat${pindah ? ` · sudah dipindahkan ${l.transferCount}×` : ''}`,
        href: '/sales/followup',
        kelompok: 'Perlu tindakan',
        bobot: 1000 + s.menit,
      });
    }

    for (const s of sla.sales) {
      if (!supervisor && s.nama !== user.name) continue;

      if (s.beku) {
        out.push({
          ikon: 'ph-snowflake',
          warna: 'var(--color-accent-2)',
          judul: supervisor ? `Akun ${s.nama} dibekukan` : 'Akun Anda dibekukan',
          detail: `${s.pelanggaran} pelanggaran · berhenti menerima lead sampai dicairkan supervisor`,
          href: '/users',
          kelompok: 'Perlu tindakan',
          bobot: 2000 + s.pelanggaran,
        });
        continue;
      }
      if (s.pelanggaran > 0) {
        out.push({
          ikon: 'ph-warning',
          warna: 'var(--color-process-yellow)',
          judul: supervisor
            ? `${s.nama}: ${s.pelanggaran} pelanggaran respons`
            : `Anda punya ${s.pelanggaran} pelanggaran respons`,
          detail: `${s.sisa} lagi dan akun ${supervisor ? 'itu' : 'Anda'} dibekukan · terakhir: ${s.terakhir[0]?.leadNama ?? '—'}`,
          href: '/leads/assignment',
          kelompok: 'Perlu tindakan',
          bobot: 500 + s.pelanggaran,
        });
      }
    }

    return out.sort((a, b) => b.bobot - a.bobot);
    // `tik` sengaja ikut: hitungan menit harus bergerak sendiri, dan tanpa ini
    // daftar hanya disusun ulang saat lead berubah.
  }, [leads, leadsSource, sla, user.name, supervisor, tik]);
}
