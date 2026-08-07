'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { usePathname } from 'next/navigation';
import { INITIAL_COLUMNS, LEADS, LEAD_STAGES, type Lead, type PipeColumns, type Role } from './data';
import { SLA_BAWAAN, type SlaKonfig } from './sla';
import { useAkun, usePengguna } from './akun';
import { bisa } from './auth';

/** Lead dari database membawa `id`; data placeholder tidak. */
export type LeadRow = Lead & { id?: number };

/**
 * Prototype-wide state — the counterpart of the mockup's single `state`
 * object. It lives in the root layout, so every choice the user makes
 * (role, theme, layout variants, the pipeline board) survives navigation
 * between screens exactly as it did in the single-file prototype.
 */

/** The design file's authoring props, kept as build-time defaults. */
export const CONFIG = {
  defaultRole: 'sales' as Role,
  darkMode: false,
  showPhaseBadges: true,
};

type DashVariant = 'a' | 'b';
type PipeView = 'kanban' | 'list';
type LeadMode = 'drawer' | 'page';
type AvailTab = 'grid' | 'table';

interface AppState {
  role: Role;
  toggleRole: () => void;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  toast: string;
  flash: (msg: string) => void;
  dash: DashVariant;
  setDash: (v: DashVariant) => void;
  pipeView: PipeView;
  setPipeView: (v: PipeView) => void;
  leadMode: LeadMode;
  setLeadMode: (v: LeadMode) => void;
  availTab: AvailTab;
  setAvailTab: (v: AvailTab) => void;
  drawer: number | null;
  setDrawer: (v: number | null) => void;
  kav: number | null;
  setKav: (v: number | null) => void;
  dialog: boolean;
  setDialog: (v: boolean) => void;
  columns: PipeColumns;
  moveCard: (id: number, toStage: string) => void;
  /** Sumber lead tunggal untuk seluruh aplikasi. */
  leads: LeadRow[];
  leadsSource: 'neon' | 'placeholder' | null;
  /** Kenapa yang tampil data contoh — kosong saat lead datang dari Neon. */
  leadsReason: string | null;
  reloadLeads: () => Promise<void>;
  showPhaseBadges: boolean;
  /** Keadaan SLA respons: ambang yang berlaku, pelanggaran per sales, siapa yang beku. */
  sla: SlaState;
  reloadSla: () => Promise<void>;
  /** Menjalankan sapuan SLA sekarang juga, lalu menyegarkan lead. */
  jalankanSla: () => Promise<HasilSapuan | null>;
  /**
   * Detik yang berdenyut tiap setengah menit. Hitungan "sudah 6 menit belum
   * direspon" harus bergerak sendiri — angka yang membeku sampai pengguna
   * memuat ulang halaman lebih menyesatkan daripada tidak ada angka.
   */
  tik: number;
}

/** Ringkasan per sales, sebagaimana dikirim `GET /api/sla`. */
export interface SalesSla {
  nama: string;
  pelanggaran: number;
  tertunda: number;
  beku: boolean;
  bekuSejak: string | null;
  sisa: number;
  terakhir: { leadNama: string; menit: number; pada: string }[];
}

export interface SlaState {
  konfig: SlaKonfig;
  sales: SalesSla[];
  beku: string[];
  source: 'neon' | 'placeholder' | null;
}

export interface HasilSapuan {
  dijalankan: boolean;
  dipindahkan: { leadId: number; nama: string; dari: string; ke: string | null; menit: number }[];
  dikembalikan: { leadId: number; nama: string; dari: string }[];
  tertahan: { leadId: number; nama: string; dari: string; alasan?: string }[];
  bekuBaru: string[];
}

const Ctx = createContext<AppState | null>(null);

export function AppStateProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { akun, modePeragaan } = useAkun();
  const [role, setRole] = useState<Role>(CONFIG.defaultRole);
  const [theme, setTheme] = useState<'light' | 'dark'>(CONFIG.darkMode ? 'dark' : 'light');
  const [toast, setToast] = useState('');
  const [dash, setDash] = useState<DashVariant>('a');
  const [pipeView, setPipeView] = useState<PipeView>('kanban');
  const [leadMode, setLeadModeRaw] = useState<LeadMode>('drawer');
  const [availTab, setAvailTab] = useState<AvailTab>('grid');
  const [drawer, setDrawer] = useState<number | null>(null);
  const [kav, setKav] = useState<number | null>(null);
  const [dialog, setDialog] = useState(false);
  const [columns, setColumns] = useState<PipeColumns>(INITIAL_COLUMNS);
  const [leads, setLeads] = useState<LeadRow[]>(LEADS);
  const [leadsSource, setLeadsSource] = useState<'neon' | 'placeholder' | null>(null);
  const [leadsReason, setLeadsReason] = useState<string | null>(null);
  const [sla, setSla] = useState<SlaState>({
    konfig: SLA_BAWAAN,
    sales: [],
    beku: [],
    source: null,
  });
  const [tik, setTik] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const flash = useCallback((msg: string) => {
    if (timer.current) clearTimeout(timer.current);
    setToast(msg);
    timer.current = setTimeout(() => setToast(''), 2600);
  }, []);

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  // Navigating anywhere closes the side panel, as `go()` did in the prototype.
  useEffect(() => { setDrawer(null); }, [pathname]);

  /**
   * Susunan layar mengikuti akun yang sedang masuk, bukan tombol tukar peran.
   *
   * Dashboard punya dua susunan — satu untuk sales, satu untuk yang mengawasi.
   * Sejak ada autentikasi, yang menentukan adalah peran akunnya; tombol tukar
   * peran hanya tersisa di mode peragaan, tempat memang tidak ada yang masuk.
   */
  useEffect(() => {
    if (!akun) return;
    setRole(bisa(akun.peran, 'lihat_lead_tim') ? 'supervisor' : 'sales');
  }, [akun]);

  const setLeadMode = useCallback((v: LeadMode) => {
    setLeadModeRaw(v);
    if (v === 'page') setDrawer(null);
  }, []);

  /**
   * Lead diambil sekali di sini, bukan di tiap layar.
   *
   * All Leads, Pipeline, Lead Assignment, Follow Up, dan panel detail semuanya
   * memandang kumpulan yang sama. Kalau masing-masing mengambil sendiri, satu
   * layar bisa menampilkan tahap yang sudah usang sementara layar sebelah sudah
   * memperbaruinya — dan pengguna yang menanggung kebingungannya.
   */
  const reloadLeads = useCallback(async () => {
    try {
      const r = await fetch('/api/leads', { cache: 'no-store' });
      const d = (await r.json()) as {
        leads?: LeadRow[];
        source?: 'neon' | 'placeholder';
        reason?: string;
      };
      if (d.leads) {
        setLeads(d.leads);
        setLeadsSource(d.source ?? null);
        // Alasannya ikut disimpan: "data contoh" tanpa sebab membuat pengguna
        // menebak-nebak, dan yang paling sering ditebak salah justru yang
        // paling mudah diperbaiki sendiri.
        setLeadsReason(d.source === 'neon' ? null : (d.reason ?? null));
      }
    } catch (e) {
      // Biarkan data placeholder yang sudah terpasang — layar tetap tergambar.
      setLeadsSource('placeholder');
      setLeadsReason(e instanceof Error ? e.message : String(e));
    }
  }, []);

  useEffect(() => {
    void reloadLeads();
  }, [reloadLeads]);

  /* — SLA respons lead — */

  const reloadSla = useCallback(async () => {
    try {
      const r = await fetch('/api/sla', { cache: 'no-store' });
      const d = (await r.json()) as Partial<SlaState> & { source?: 'neon' | 'placeholder' };
      setSla({
        konfig: d.konfig ?? SLA_BAWAAN,
        sales: d.sales ?? [],
        beku: d.beku ?? [],
        source: d.source ?? null,
      });
    } catch {
      // Ambang bawaan tetap dipakai supaya layar bisa menyebutkan aturannya;
      // yang tidak diketahui hanyalah siapa yang sedang beku.
      setSla((s) => ({ ...s, source: 'placeholder' }));
    }
  }, []);

  /**
   * Satu sapuan mesin SLA, lalu muat ulang apa yang berubah.
   *
   * Aplikasi ini tidak punya penjadwal sendiri, jadi tab yang terbuka ikut
   * memicunya (`/api/sla` menjelaskan alasannya). Sapuannya idempoten: lima tab
   * yang memanggil bersamaan tidak memindahkan lead lima kali.
   */
  const jalankanSla = useCallback(async (): Promise<HasilSapuan | null> => {
    // Tanpa database tidak ada yang bisa disapu, dan memanggilnya tetap hanya
    // menghasilkan 503 yang berulang tiap menit di setiap deployment yang belum
    // menyambungkan Neon — galat yang selalu muncul mengajarkan orang
    // mengabaikan galat.
    if (leadsSource !== 'neon') return null;
    try {
      const r = await fetch('/api/sla', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ aksi: 'jalankan' }),
      });
      const d = (await r.json().catch(() => null)) as (HasilSapuan & { ok?: boolean }) | null;
      if (!r.ok || !d?.ok) return null;
      // Memuat ulang hanya bila ada yang benar-benar berubah: sapuan yang tidak
      // menemukan apa-apa adalah keadaan yang paling sering terjadi, dan
      // menarik seluruh daftar lead tiap menit demi itu hanya membuang tenaga.
      const berubah =
        d.dipindahkan.length > 0 || d.dikembalikan.length > 0 || d.bekuBaru.length > 0;
      if (berubah) await reloadLeads();
      if (berubah || d.tertahan.length > 0) await reloadSla();
      return d;
    } catch {
      return null;
    }
  }, [reloadLeads, reloadSla, leadsSource]);

  useEffect(() => {
    void reloadSla();
  }, [reloadSla]);

  /**
   * Denyut aplikasi: satu pengatur waktu untuk seluruh layar.
   *
   * Setiap setengah menit hitungan di layar bergerak; setiap dua denyut mesin
   * SLA disapu. Berhenti saat tab tersembunyi — memindahkan lead atas nama
   * jendela yang tidak dilihat siapa pun hanya menghabiskan kuota fungsi, dan
   * sapuan berikutnya tetap menemukan seluruh lead yang tertunda.
   */
  useEffect(() => {
    let sejak = 0;
    const denyut = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      setTik((t) => t + 1);
      sejak += 1;
      if (sejak % 2 === 1) void jalankanSla();
    };
    denyut();
    const id = setInterval(denyut, 30_000);
    const bangun = () => {
      // Kembali ke tab yang lama ditinggalkan: sapu segera, jangan menunggu
      // giliran berikutnya — justru selama ditinggalkan itulah antrean menumpuk.
      if (document.visibilityState === 'visible') denyut();
    };
    document.addEventListener('visibilitychange', bangun);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', bangun);
    };
  }, [jalankanSla]);

  /**
   * Papan Pipeline dibangun ulang dari lead setiap kali daftarnya berubah.
   * Tahap lead adalah kebenarannya; kolom papan hanya cara menampilkannya.
   */
  useEffect(() => {
    if (leadsSource !== 'neon') return;
    const next: PipeColumns = {};
    for (const stage of LEAD_STAGES) next[stage] = [];
    for (const l of leads) {
      const stage = (LEAD_STAGES as readonly string[]).includes(l.status) ? l.status : 'Baru';
      next[stage].push({
        id: l.id ?? -1,
        nama: l.nama,
        cluster: l.cluster,
        budget: l.budget,
        skor: l.skor,
        flag: '',
      });
    }
    setColumns(next);
  }, [leads, leadsSource]);

  /**
   * Move a card between pipeline stages. Every move is (notionally) written
   * to the lead's timeline — the toast stands in for that here.
   */
  const moveCard = useCallback((id: number, toStage: string) => {
    // Optimistis: kartu berpindah seketika, penyimpanannya menyusul. Kalau
    // gagal, `reloadLeads` di pemanggil yang mengembalikannya ke keadaan asli.
    setColumns((prev) => {
      let card = null;
      const next: PipeColumns = {};
      for (const stage of Object.keys(prev)) {
        next[stage] = prev[stage].filter((c) => {
          if (c.id === id) { card = c; return false; }
          return true;
        });
      }
      if (!card) return prev;
      next[toStage] = [...next[toStage], card];
      return next;
    });
  }, []);

  const value = useMemo<AppState>(
    () => ({
      role,
      // Hanya berguna di mode peragaan; dengan akun sungguhan perannya sudah
      // ditentukan akun itu sendiri.
      toggleRole: () => {
        if (modePeragaan) setRole((r) => (r === 'supervisor' ? 'sales' : 'supervisor'));
      },
      theme,
      toggleTheme: () => setTheme((t) => (t === 'dark' ? 'light' : 'dark')),
      toast,
      flash,
      dash,
      setDash,
      pipeView,
      setPipeView,
      leadMode,
      setLeadMode,
      availTab,
      setAvailTab,
      drawer,
      setDrawer,
      kav,
      setKav,
      dialog,
      setDialog,
      columns,
      moveCard,
      leads,
      leadsSource,
      leadsReason,
      reloadLeads,
      showPhaseBadges: CONFIG.showPhaseBadges,
      sla,
      reloadSla,
      jalankanSla,
      tik,
    }),
    [role, theme, toast, flash, dash, pipeView, leadMode, setLeadMode, availTab, drawer, kav, dialog, columns, moveCard, leads, leadsSource, leadsReason, reloadLeads, sla, reloadSla, jalankanSla, tik, modePeragaan],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp(): AppState {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useApp must be used inside <AppStateProvider>');
  return ctx;
}

/**
 * Pengguna yang sedang masuk.
 *
 * Dulu diturunkan dari tombol tukar peran; sekarang dari akunnya. Bentuk
 * kembaliannya sengaja tidak berubah supaya layar yang memakainya — Topbar,
 * Dashboard, tombol kontak, notifikasi SLA — tidak perlu ikut diubah.
 */
export function useUser() {
  const p = usePengguna();
  return { name: p.nama, role: p.labelPeran, initial: p.inisial, first: p.panggilan };
}
