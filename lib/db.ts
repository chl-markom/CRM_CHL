/**
 * Klien Neon (Postgres serverless) + skema Fase 1.
 *
 * Dipakai lewat HTTP driver `@neondatabase/serverless`, bukan TCP — inilah yang
 * membuatnya bisa jalan di runtime serverless Vercel tanpa connection pool yang
 * bocor antar-invocation.
 *
 * Aturan main di seluruh aplikasi: database itu *opsional*. Bila
 * `DATABASE_URL` belum diisi, layar tetap tampil memakai data placeholder di
 * `lib/data.ts` — persis seperti prototipe Fase 1. Tidak ada layar yang boleh
 * gagal render hanya karena Neon belum tersambung.
 */

import { neon } from '@neondatabase/serverless';
import { databaseUrl } from './env';
import { LEADS, type Lead } from './data';

export class DatabaseNotConfiguredError extends Error {
  constructor() {
    super('DATABASE_URL belum diisi — sambungkan Neon di Vercel → Storage.');
    this.name = 'DatabaseNotConfiguredError';
  }
}

type Sql = ReturnType<typeof neon>;

let cached: { url: string; sql: Sql } | null = null;

/** Klien SQL untuk connection string yang aktif; dipakai ulang antar-permintaan. */
export function sqlClient(): Sql {
  const { value } = databaseUrl();
  if (!value) throw new DatabaseNotConfiguredError();
  if (cached?.url !== value) cached = { url: value, sql: neon(value) };
  return cached.sql;
}

/* — skema — */

/**
 * DDL idempoten. Sengaja dijalankan sebagai pernyataan terpisah: HTTP driver
 * Neon menolak multi-statement dalam satu query.
 */
const SCHEMA: string[] = [
  `CREATE TABLE IF NOT EXISTS leads (
     id          SERIAL PRIMARY KEY,
     nama        TEXT NOT NULL,
     hp          TEXT NOT NULL,
     sumber      TEXT NOT NULL DEFAULT '',
     cluster     TEXT NOT NULL DEFAULT '',
     budget      TEXT NOT NULL DEFAULT '',
     skor        INTEGER NOT NULL DEFAULT 0,
     status      TEXT NOT NULL DEFAULT 'Baru',
     sales       TEXT NOT NULL DEFAULT '—',
     masuk       TEXT NOT NULL DEFAULT '',
     last        TEXT NOT NULL DEFAULT '',
     arsip       BOOLEAN NOT NULL DEFAULT FALSE,
     created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
     updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
   )`,
  // Deteksi duplikat nomor HP (PRD §5.1) ditegakkan di level basis data.
  `CREATE UNIQUE INDEX IF NOT EXISTS leads_hp_key ON leads (hp)`,
  `CREATE INDEX IF NOT EXISTS leads_status_idx ON leads (status)`,
  // Gambar yang diunggah ke Blob: satu baris per slot (siteplan, foto cluster).
  `CREATE TABLE IF NOT EXISTS assets (
     slot        TEXT PRIMARY KEY,
     url         TEXT NOT NULL,
     pathname    TEXT NOT NULL DEFAULT '',
     content_type TEXT NOT NULL DEFAULT '',
     size        INTEGER NOT NULL DEFAULT 0,
     updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
   )`,
];

/** Membuat tabel & indeks bila belum ada. Aman dipanggil berulang kali. */
export async function migrate(): Promise<void> {
  const sql = sqlClient();
  for (const statement of SCHEMA) await sql.query(statement);
}

/**
 * Mengisi tabel `leads` dengan data placeholder Fase 1 — hanya bila tabel masih
 * kosong, supaya menekan tombol "siapkan database" dua kali tidak menggandakan
 * atau menimpa data sungguhan.
 */
export async function seed(): Promise<{ inserted: number; skipped: boolean }> {
  const sql = sqlClient();
  const [{ count }] = (await sql.query('SELECT COUNT(*)::int AS count FROM leads')) as {
    count: number;
  }[];
  if (count > 0) return { inserted: 0, skipped: true };

  for (const l of LEADS) {
    await sql.query(
      `INSERT INTO leads (nama, hp, sumber, cluster, budget, skor, status, sales, masuk, last)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
       ON CONFLICT (hp) DO NOTHING`,
      [l.nama, l.hp, l.sumber, l.cluster, l.budget, l.skor, l.status, l.sales, l.masuk, l.last],
    );
  }
  return { inserted: LEADS.length, skipped: false };
}

/* — kueri — */

export interface LeadRow extends Lead {
  id: number;
}

/** Lead aktif, terbaru dulu. */
export async function listLeads(limit = 100): Promise<LeadRow[]> {
  const sql = sqlClient();
  const rows = (await sql.query(
    `SELECT id, nama, hp, sumber, cluster, budget, skor, status, sales, masuk, last
       FROM leads
      WHERE arsip = FALSE
      ORDER BY id ASC
      LIMIT $1`,
    [Math.min(Math.max(limit, 1), 500)],
  )) as LeadRow[];
  return rows;
}

export async function countLeads(): Promise<number> {
  const sql = sqlClient();
  const [{ count }] = (await sql.query(
    'SELECT COUNT(*)::int AS count FROM leads WHERE arsip = FALSE',
  )) as { count: number }[];
  return count;
}

/** Menambah lead. Nomor HP ganda ditolak — itulah deteksi duplikat di PRD §5.1. */
export async function insertLead(input: Partial<Lead> & { nama: string; hp: string }) {
  const sql = sqlClient();
  const rows = (await sql.query(
    `INSERT INTO leads (nama, hp, sumber, cluster, budget, skor, status, sales, masuk, last)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
     ON CONFLICT (hp) DO NOTHING
     RETURNING id, nama, hp, sumber, cluster, budget, skor, status, sales, masuk, last`,
    [
      input.nama,
      input.hp,
      input.sumber ?? '',
      input.cluster ?? '',
      input.budget ?? '',
      input.skor ?? 0,
      input.status ?? 'Baru',
      input.sales ?? '—',
      input.masuk ?? '',
      input.last ?? '',
    ],
  )) as LeadRow[];
  return rows[0] ?? null;
}

/* — aset gambar — */

export interface AssetRow {
  slot: string;
  url: string;
}

export async function listAssets(): Promise<AssetRow[]> {
  const sql = sqlClient();
  return (await sql.query('SELECT slot, url FROM assets')) as AssetRow[];
}

export async function saveAsset(a: {
  slot: string;
  url: string;
  pathname?: string;
  contentType?: string;
  size?: number;
}): Promise<void> {
  const sql = sqlClient();
  await sql.query(
    `INSERT INTO assets (slot, url, pathname, content_type, size, updated_at)
     VALUES ($1,$2,$3,$4,$5, NOW())
     ON CONFLICT (slot) DO UPDATE
       SET url = EXCLUDED.url,
           pathname = EXCLUDED.pathname,
           content_type = EXCLUDED.content_type,
           size = EXCLUDED.size,
           updated_at = NOW()`,
    [a.slot, a.url, a.pathname ?? '', a.contentType ?? '', a.size ?? 0],
  );
}

/* — diagnostik — */

export interface DbPing {
  ok: boolean;
  latencyMs?: number;
  version?: string;
  tables?: string[];
  leadCount?: number;
  error?: string;
}

/**
 * Uji koneksi sungguhan: satu round-trip ke Neon, lalu daftar tabel yang sudah
 * ada. Dipakai `/api/health` dan layar `/setup`.
 */
export async function pingDatabase(timeoutMs = 8_000): Promise<DbPing> {
  const started = Date.now();
  // Batas waktu tegas: Neon yang tidak menjawab tidak boleh menahan health
  // check sampai fungsi Vercel-nya sendiri kehabisan waktu.
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), timeoutMs);
  const opts = { fetchOptions: { signal: abort.signal } };
  try {
    const sql = sqlClient();
    const [{ version }] = (await sql.query('SELECT version() AS version', [], opts)) as {
      version: string;
    }[];
    const latencyMs = Date.now() - started;

    const tableRows = (await sql.query(
      `SELECT table_name FROM information_schema.tables
        WHERE table_schema = 'public' ORDER BY table_name`,
      [],
      opts,
    )) as { table_name: string }[];
    const tables = tableRows.map((r) => r.table_name);

    let leadCount: number | undefined;
    if (tables.includes('leads')) leadCount = await countLeads();

    // "PostgreSQL 17.2 on …" → "PostgreSQL 17.2"
    return { ok: true, latencyMs, version: version.split(' ').slice(0, 2).join(' '), tables, leadCount };
  } catch (e) {
    if (abort.signal.aborted) {
      return { ok: false, error: `Tidak ada balasan dalam ${timeoutMs / 1000} detik — periksa DATABASE_URL.` };
    }
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  } finally {
    clearTimeout(timer);
  }
}
