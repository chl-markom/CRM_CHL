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
import { INITIAL_COLUMNS, type PipeColumns, type Role } from './data';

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
  showPhaseBadges: boolean;
}

const Ctx = createContext<AppState | null>(null);

export function AppStateProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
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
   * Move a card between pipeline stages. Every move is (notionally) written
   * to the lead's timeline — the toast stands in for that here.
   */
  const moveCard = useCallback((id: number, toStage: string) => {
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
      toggleRole: () => setRole((r) => (r === 'supervisor' ? 'sales' : 'supervisor')),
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
      showPhaseBadges: CONFIG.showPhaseBadges,
    }),
    [role, theme, toast, flash, dash, pipeView, leadMode, setLeadMode, availTab, drawer, kav, dialog, columns, moveCard],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp(): AppState {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useApp must be used inside <AppStateProvider>');
  return ctx;
}

/** The signed-in user, derived from the active role. */
export function useUser() {
  const { role } = useApp();
  return role === 'supervisor'
    ? { name: 'Supervisor', role: 'Sales Supervisor · Tim 1', initial: 'SV', first: 'Supervisor' }
    : { name: 'Sales A', role: 'Sales Executive · Cluster A', initial: 'SA', first: 'Sales A' };
}
