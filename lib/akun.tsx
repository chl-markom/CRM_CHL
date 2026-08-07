'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { bisa, inisial, LABEL_PERAN, type Akun, type Kemampuan, type Peran } from './auth';

/**
 * Siapa yang sedang masuk — dibaca sekali di sini, dipakai seluruh layar.
 *
 * Yang disimpan di sini hanya **salinan untuk menggambar layar**: menyembunyikan
 * tombol yang tidak berhak ditekan. Keputusan sebenarnya selalu diambil server
 * (`lib/penjaga.ts`), karena apa pun yang dipegang peramban bisa diubah oleh
 * siapa saja yang membuka DevTools.
 */

export interface AkunMasuk extends Akun {
  kemampuan: Kemampuan[];
}

interface KeadaanAkun {
  /** `null` saat belum masuk; `undefined` selama masih dimuat. */
  akun: AkunMasuk | null | undefined;
  /** Tanpa database tidak ada tempat menyimpan akun — aplikasi berjalan terbuka. */
  modePeragaan: boolean;
  /** Apakah aplikasi sudah punya akun. `null` = tidak bisa dipastikan. */
  adaAkun: boolean | null;
  /** Terisi bila database tidak bisa dihubungi. */
  galat: string | null;
  muatUlang: () => Promise<void>;
  keluar: () => Promise<void>;
  /** Cek kemampuan untuk menggambar layar — bukan penjagaan. */
  boleh: (k: Kemampuan) => boolean;
}

const Ctx = createContext<KeadaanAkun | null>(null);

export function AkunProvider({ children }: { children: ReactNode }) {
  const [akun, setAkun] = useState<AkunMasuk | null | undefined>(undefined);
  const [modePeragaan, setModePeragaan] = useState(false);
  const [adaAkun, setAdaAkun] = useState<boolean | null>(false);
  const [galat, setGalat] = useState<string | null>(null);

  const muatUlang = useCallback(async () => {
    try {
      const r = await fetch('/api/auth', { cache: 'no-store' });
      const d = (await r.json()) as {
        akun?: AkunMasuk | null;
        modePeragaan?: boolean;
        adaAkun?: boolean | null;
        galat?: string;
      };
      setAkun(d.akun ?? null);
      setModePeragaan(Boolean(d.modePeragaan));
      setAdaAkun(d.adaAkun ?? null);
      setGalat(d.galat ?? null);
    } catch (e) {
      // Tidak bisa memastikan — dianggap belum masuk. Menganggap sudah masuk
      // saat penjaganya tidak bisa dihubungi adalah kesalahan yang tidak boleh
      // dibuat sekali pun.
      setAkun(null);
      setModePeragaan(false);
      setAdaAkun(null);
      setGalat(e instanceof Error ? e.message : String(e));
    }
  }, []);

  useEffect(() => {
    void muatUlang();
  }, [muatUlang]);

  const keluar = useCallback(async () => {
    try {
      await fetch('/api/auth', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ aksi: 'keluar' }),
      });
    } finally {
      setAkun(null);
      await muatUlang();
    }
  }, [muatUlang]);

  const nilai = useMemo<KeadaanAkun>(
    () => ({
      akun,
      modePeragaan,
      adaAkun,
      galat,
      muatUlang,
      keluar,
      boleh: (k) => (modePeragaan ? true : akun ? bisa(akun.peran, k) : false),
    }),
    [akun, modePeragaan, adaAkun, galat, muatUlang, keluar],
  );

  return <Ctx.Provider value={nilai}>{children}</Ctx.Provider>;
}

export function useAkun(): KeadaanAkun {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useAkun harus dipakai di dalam <AkunProvider>');
  return ctx;
}

/**
 * Pengguna untuk keperluan tampilan — nama, inisial, label peran.
 *
 * Dalam mode peragaan tidak ada yang masuk, jadi dipakai identitas contoh
 * "Sales A" seperti sebelum ada autentikasi. Layarnya tetap tergambar, dan itu
 * memang keadaan Fase 1 yang sengaja dipertahankan.
 */
export function usePengguna(): {
  nama: string;
  peran: Peran;
  labelPeran: string;
  inisial: string;
  panggilan: string;
} {
  const { akun, modePeragaan } = useAkun();
  if (akun) {
    return {
      nama: akun.nama,
      peran: akun.peran,
      labelPeran: LABEL_PERAN[akun.peran] + (akun.cluster ? ` · ${akun.cluster}` : akun.tim ? ` · ${akun.tim}` : ''),
      inisial: inisial(akun.nama),
      panggilan: akun.nama.split(/\s+/)[0],
    };
  }
  const nama = modePeragaan ? 'Sales A' : '—';
  return {
    nama,
    peran: 'sales',
    labelPeran: modePeragaan ? 'Mode peragaan · tanpa database' : '—',
    inisial: inisial(nama),
    panggilan: nama.split(/\s+/)[0],
  };
}
