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
import { labelPeran, type Pengguna } from './pengguna';

/** Lead dari database membawa `id`; data placeholder tidak. */
export type LeadRow = Lead & { id?: number };

/**
 * Prototype-wide state — the counterpart of the mockup's single `state`
 * object. It lives in the root layout, so every choice the user makes
 * (role, theme, layout variants, the pipeline board) survives navigation
 * between screens exactly as it did in the single-file prototype.
 */

/**
 * The design file's authoring props, kept as build-time defaults.
 *
 * `defaultRole` kini hanya berlaku saat tidak ada yang masuk — di mode
 * prototipe tanpa database. Begitu autentikasi aktif, peran datang dari kolom
 * `akses` milik pengguna, bukan dari sini.
 */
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
  /** Pengguna yang sedang masuk; `null` di layar login. */
  pengguna: Pengguna | null;
  role: Role;
  /**
   * Menukar tampilan Sales ↔ Supervisor. Hanya tersedia di mode prototipe —
   * lihat `bisaTukarPeran`. Dengan autentikasi aktif, peran seseorang bukan
   * saklar tampilan.
   */
  toggleRole: () => void;
  bisaTukarPeran: boolean;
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
}

const Ctx = createContext<AppState | null>(null);

export function AppStateProvider({
  pengguna = null,
  children,
}: {
  pengguna?: Pengguna | null;
  children: ReactNode;
}) {
  const pathname = usePathname();
  // Mode prototipe (tanpa database) tetap boleh menukar tampilan, karena di
  // sana peran memang cuma pilihan tampilan. Begitu ada yang benar-benar
  // masuk, peran ditentukan hak aksesnya dan saklarnya hilang.
  const bisaTukarPeran = pengguna == null || pengguna.tamu;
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
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const flash = useCallback((msg: string) => {
    if (timer.current) clearTimeout(timer.current);
    setToast(msg);
    timer.current = setTimeout(() => setToast(''), 2600);
  }, []);

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  // Navigating anywhere closes the side panel, as `go()` did in the prototype.
  useEffect(() => { setDrawer(null); }, [pathname]);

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

  /**
   * Peran mengikuti hak akses pengguna. Diselaraskan lewat efek dan bukan
   * `useState(...)` awal saja: `pengguna` bisa berganti tanpa provider ini
   * dilepas — misalnya sesudah login, saat layout dirender ulang.
   */
  useEffect(() => {
    if (pengguna && !pengguna.tamu) setRole(pengguna.akses === 'manager' ? 'supervisor' : 'sales');
  }, [pengguna]);

  useEffect(() => {
    // Layar login belum berhak melihat lead apa pun; permintaannya hanya akan
    // dijawab 401 oleh middleware.
    if (pengguna == null) return;
    void reloadLeads();
  }, [reloadLeads, pengguna]);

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
      pengguna,
      role,
      toggleRole: () => {
        if (!bisaTukarPeran) return;
        setRole((r) => (r === 'supervisor' ? 'sales' : 'supervisor'));
      },
      bisaTukarPeran,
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
    }),
    [pengguna, bisaTukarPeran, role, theme, toast, flash, dash, pipeView, leadMode, setLeadMode, availTab, drawer, kav, dialog, columns, moveCard, leads, leadsSource, leadsReason, reloadLeads],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp(): AppState {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useApp must be used inside <AppStateProvider>');
  return ctx;
}

/**
 * Pengguna yang digambar di Topbar.
 *
 * Dulu ini menurunkan nama dan jabatan dari saklar peran — dua orang khayalan
 * yang bertukar tempat saat tombolnya ditekan. Sekarang datanya datang dari
 * baris `users` yang sungguhan. Bentuk kembaliannya dipertahankan supaya
 * komponen yang sudah memakainya tidak perlu ikut berubah.
 *
 * Di mode prototipe (tanpa database) peran masih bisa ditukar, dan nama yang
 * ditampilkan mengikuti saklar itu — jujur menyebut dirinya contoh.
 */
export function useUser() {
  const { pengguna, role } = useApp();

  if (pengguna && !pengguna.tamu) {
    return {
      name: pengguna.nama,
      role: labelPeran(pengguna),
      initial: pengguna.inisial,
      first: pengguna.nama.split(/\s+/)[0],
    };
  }

  return role === 'supervisor'
    ? { name: 'Supervisor', role: 'Sales Supervisor · Tim 1 (contoh)', initial: 'SV', first: 'Supervisor' }
    : { name: 'Sales A', role: 'Sales Executive · Cluster A (contoh)', initial: 'SA', first: 'Sales A' };
}
