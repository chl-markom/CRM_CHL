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
import { CUSTOMERS, LEADS, type Lead } from './data';
import type { Customer, DokumenMap } from './customer';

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
  // Ditambahkan setelah tabel lead sudah beredar, jadi lewat ALTER — deployment
  // yang sudah jalan tidak boleh kehilangan datanya hanya karena skema tumbuh.
  `ALTER TABLE leads ADD COLUMN IF NOT EXISTS followup_berikutnya DATE`,
  `ALTER TABLE leads ADD COLUMN IF NOT EXISTS catatan TEXT NOT NULL DEFAULT ''`,
  `CREATE INDEX IF NOT EXISTS leads_followup_idx ON leads (followup_berikutnya)`,
  // Customer — lead yang sudah membeli. Lihat `lib/customer.ts` untuk alasan
  // pemilihan kolomnya.
  `CREATE TABLE IF NOT EXISTS customers (
     id                  SERIAL PRIMARY KEY,
     nama                TEXT NOT NULL,
     nik                 TEXT,
     npwp                TEXT NOT NULL DEFAULT '',
     alamat              TEXT NOT NULL DEFAULT '',
     hp                  TEXT NOT NULL,
     email               TEXT NOT NULL DEFAULT '',
     kontak_darurat      TEXT NOT NULL DEFAULT '',
     pekerjaan           TEXT NOT NULL DEFAULT '',
     perusahaan          TEXT NOT NULL DEFAULT '',
     penghasilan_bulanan BIGINT NOT NULL DEFAULT 0,
     cluster             TEXT NOT NULL DEFAULT '',
     unit                TEXT NOT NULL DEFAULT '',
     tipe_unit           TEXT NOT NULL DEFAULT '',
     harga               BIGINT NOT NULL DEFAULT 0,
     metode_bayar        TEXT NOT NULL DEFAULT 'KPR',
     bank_kpr            TEXT NOT NULL DEFAULT '',
     status_kpr          TEXT NOT NULL DEFAULT 'Belum diajukan',
     dp                  BIGINT NOT NULL DEFAULT 0,
     terbayar            BIGINT NOT NULL DEFAULT 0,
     tahap               TEXT NOT NULL DEFAULT 'Booking',
     tanggal_booking     DATE,
     tanggal_akad        DATE,
     sales               TEXT NOT NULL DEFAULT '—',
     followup_berikutnya DATE,
     catatan             TEXT NOT NULL DEFAULT '',
     dokumen             JSONB NOT NULL DEFAULT '{}'::jsonb,
     lead_id             INTEGER REFERENCES leads(id) ON DELETE SET NULL,
     arsip               BOOLEAN NOT NULL DEFAULT FALSE,
     created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
     updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
   )`,
  // NIK adalah identitas sungguhan seorang pembeli — satu NIK tidak boleh
  // muncul dua kali. Indeks parsial supaya customer yang NIK-nya belum
  // terkumpul tetap bisa disimpan (kolomnya NULL, dan NULL tidak bertabrakan).
  `CREATE UNIQUE INDEX IF NOT EXISTS customers_nik_key ON customers (nik) WHERE nik IS NOT NULL`,
  // Nomor HP tidak dibuat unik: pasangan suami-istri lazim memakai satu nomor.
  `CREATE INDEX IF NOT EXISTS customers_hp_idx ON customers (hp)`,
  `CREATE INDEX IF NOT EXISTS customers_tahap_idx ON customers (tahap)`,
  // Layar dibuka dengan urutan "yang paling terlambat dulu", jadi kolom inilah
  // yang paling sering diurutkan.
  `CREATE INDEX IF NOT EXISTS customers_followup_idx ON customers (followup_berikutnya)`,
  // Jejak aktivitas: panggilan, pesan, perubahan tahap, assignment. Harus dibuat
  // setelah `leads` dan `customers` karena merujuk keduanya — urutan di dalam
  // senarai ini adalah urutan eksekusi.
  //
  // PRD §6 meminta lead diarsipkan dan bukan dihapus. Tabel inilah yang membuat
  // arsip itu berarti: yang disimpan bukan cuma barisnya, tapi riwayatnya.
  `CREATE TABLE IF NOT EXISTS activities (
     id          SERIAL PRIMARY KEY,
     lead_id     INTEGER REFERENCES leads(id) ON DELETE CASCADE,
     customer_id INTEGER REFERENCES customers(id) ON DELETE CASCADE,
     tipe        TEXT NOT NULL,
     ringkasan   TEXT NOT NULL,
     oleh        TEXT NOT NULL DEFAULT '—',
     created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
   )`,
  `CREATE INDEX IF NOT EXISTS activities_lead_idx ON activities (lead_id, created_at DESC)`,
  `CREATE INDEX IF NOT EXISTS activities_customer_idx ON activities (customer_id, created_at DESC)`,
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
export async function seed(): Promise<{
  leads: { inserted: number; skipped: boolean };
  customers: { inserted: number; skipped: boolean };
}> {
  return { leads: await seedLeads(), customers: await seedCustomers() };
}

async function seedLeads(): Promise<{ inserted: number; skipped: boolean }> {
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

/**
 * Diperiksa terpisah dari lead: deployment yang sudah lebih dulu menjalankan
 * seed versi lama punya tabel lead terisi tapi tabel customer kosong, dan
 * memeriksa lead saja akan membuat customer tidak pernah terisi.
 */
async function seedCustomers(): Promise<{ inserted: number; skipped: boolean }> {
  const sql = sqlClient();
  const [{ count }] = (await sql.query('SELECT COUNT(*)::int AS count FROM customers')) as {
    count: number;
  }[];
  if (count > 0) return { inserted: 0, skipped: true };

  for (const c of CUSTOMERS) await insertCustomer(c);
  return { inserted: CUSTOMERS.length, skipped: false };
}

/* — kueri — */

export interface LeadRow extends Lead {
  id: number;
}

/** Lead aktif, terbaru dulu. */
export async function listLeads(limit = 200): Promise<LeadRow[]> {
  const sql = sqlClient();
  const rows = (await sql.query(
    `SELECT id, nama, hp, sumber, cluster, budget, skor, status, sales, masuk, last,
            followup_berikutnya, catatan
       FROM leads
      WHERE arsip = FALSE
      ORDER BY id ASC
      LIMIT $1`,
    [Math.min(Math.max(limit, 1), 500)],
  )) as (LeadRow & { followup_berikutnya: Date | string | null })[];
  return rows.map((r) => ({ ...r, followup: isoDate(r.followup_berikutnya) }));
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
    `INSERT INTO leads (nama, hp, sumber, cluster, budget, skor, status, sales, masuk, last,
                        followup_berikutnya, catatan)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
     ON CONFLICT (hp) DO NOTHING
     RETURNING id, nama, hp, sumber, cluster, budget, skor, status, sales, masuk, last,
               followup_berikutnya, catatan`,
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
      input.followup || null,
      input.catatan ?? '',
    ],
  )) as (LeadRow & { followup_berikutnya: Date | string | null })[];
  const r = rows[0];
  return r ? { ...r, followup: isoDate(r.followup_berikutnya) } : null;
}

/* — perubahan lead — */

/** Kolom lead yang boleh diubah dari layar. */
export type LeadPatch = Partial<{
  status: string;
  sales: string;
  skor: number;
  followup: string | null;
  catatan: string;
  last: string;
  arsip: boolean;
}>;

const LEAD_PATCH_COLS: Record<keyof LeadPatch, string> = {
  status: 'status',
  sales: 'sales',
  skor: 'skor',
  followup: 'followup_berikutnya',
  catatan: 'catatan',
  last: 'last',
  arsip: 'arsip',
};

function buildSet(
  patch: Record<string, unknown>,
  cols: Record<string, string>,
): { sets: string[]; values: unknown[] } {
  const sets: string[] = [];
  const values: unknown[] = [];
  for (const [key, column] of Object.entries(cols)) {
    if (!(key in patch)) continue;
    values.push(patch[key] === '' && key === 'followup' ? null : patch[key]);
    sets.push(`${column} = $${values.length}`);
  }
  return { sets, values };
}

export async function updateLead(id: number, patch: LeadPatch): Promise<LeadRow | null> {
  const { sets, values } = buildSet(patch as Record<string, unknown>, LEAD_PATCH_COLS);
  if (sets.length === 0) return null;
  values.push(id);
  const sql = sqlClient();
  const rows = (await sql.query(
    `UPDATE leads SET ${sets.join(', ')}, updated_at = NOW()
      WHERE id = $${values.length}
      RETURNING id, nama, hp, sumber, cluster, budget, skor, status, sales, masuk, last,
                followup_berikutnya, catatan`,
    values,
  )) as (LeadRow & { followup_berikutnya: Date | string | null })[];
  const r = rows[0];
  return r ? { ...r, followup: isoDate(r.followup_berikutnya) } : null;
}

/**
 * Perubahan massal untuk baris terpilih. Satu pernyataan, bukan perulangan
 * `updateLead` — aksi massal di layar harus terlihat seketika, dan
 * mengirim dua puluh permintaan HTTP berturut-turut membuatnya tersendat.
 */
export async function bulkUpdateLeads(ids: number[], patch: LeadPatch): Promise<number> {
  if (ids.length === 0) return 0;
  const { sets, values } = buildSet(patch as Record<string, unknown>, LEAD_PATCH_COLS);
  if (sets.length === 0) return 0;
  values.push(ids);
  const sql = sqlClient();
  const rows = (await sql.query(
    `UPDATE leads SET ${sets.join(', ')}, updated_at = NOW()
      WHERE id = ANY($${values.length}::int[])
      RETURNING id`,
    values,
  )) as { id: number }[];
  return rows.length;
}

/* — aktivitas — */

export interface Activity {
  id: number;
  leadId: number | null;
  customerId: number | null;
  tipe: string;
  ringkasan: string;
  oleh: string;
  createdAt: string;
}

interface ActivityDbRow {
  id: number;
  lead_id: number | null;
  customer_id: number | null;
  tipe: string;
  ringkasan: string;
  oleh: string;
  created_at: Date | string;
}

const toActivity = (r: ActivityDbRow): Activity => ({
  id: r.id,
  leadId: r.lead_id,
  customerId: r.customer_id,
  tipe: r.tipe,
  ringkasan: r.ringkasan,
  oleh: r.oleh,
  createdAt: typeof r.created_at === 'string' ? r.created_at : r.created_at.toISOString(),
});

export async function insertActivity(a: {
  leadId?: number | null;
  customerId?: number | null;
  tipe: string;
  ringkasan: string;
  oleh?: string;
}): Promise<Activity> {
  const sql = sqlClient();
  const rows = (await sql.query(
    `INSERT INTO activities (lead_id, customer_id, tipe, ringkasan, oleh)
     VALUES ($1,$2,$3,$4,$5)
     RETURNING id, lead_id, customer_id, tipe, ringkasan, oleh, created_at`,
    [a.leadId ?? null, a.customerId ?? null, a.tipe, a.ringkasan, a.oleh ?? '—'],
  )) as ActivityDbRow[];
  return toActivity(rows[0]);
}

export async function listActivities(
  scope: { leadId?: number; customerId?: number },
  limit = 50,
): Promise<Activity[]> {
  const sql = sqlClient();
  const where = scope.leadId != null ? 'lead_id = $1' : 'customer_id = $1';
  const id = scope.leadId ?? scope.customerId ?? 0;
  const rows = (await sql.query(
    `SELECT id, lead_id, customer_id, tipe, ringkasan, oleh, created_at
       FROM activities WHERE ${where}
      ORDER BY created_at DESC, id DESC LIMIT $2`,
    [id, Math.min(Math.max(limit, 1), 200)],
  )) as ActivityDbRow[];
  return rows.map(toActivity);
}

/* — customer — */

/** Kolom yang dibaca layar, dipetakan sekali supaya tidak berulang di tiap kueri. */
const CUSTOMER_COLS = `id, nama, nik, npwp, alamat, hp, email, kontak_darurat,
  pekerjaan, perusahaan, penghasilan_bulanan, cluster, unit, tipe_unit, harga,
  metode_bayar, bank_kpr, status_kpr, dp, terbayar, tahap,
  tanggal_booking, tanggal_akad, sales, followup_berikutnya, catatan, dokumen, lead_id`;

/** Bentuk baris apa adanya dari Postgres — snake_case, tanggal sebagai objek. */
interface CustomerDbRow {
  id: number;
  nama: string;
  nik: string | null;
  npwp: string;
  alamat: string;
  hp: string;
  email: string;
  kontak_darurat: string;
  pekerjaan: string;
  perusahaan: string;
  penghasilan_bulanan: string | number;
  cluster: string;
  unit: string;
  tipe_unit: string;
  harga: string | number;
  metode_bayar: string;
  bank_kpr: string;
  status_kpr: string;
  dp: string | number;
  terbayar: string | number;
  tahap: string;
  tanggal_booking: Date | string | null;
  tanggal_akad: Date | string | null;
  sales: string;
  followup_berikutnya: Date | string | null;
  catatan: string;
  dokumen: DokumenMap;
  lead_id: number | null;
}

/** `BIGINT` kembali sebagai string dari driver — dijadikan angka di satu tempat. */
const num = (v: string | number | null): number => (v == null ? 0 : Number(v));

/** `DATE` dijadikan `YYYY-MM-DD` supaya bebas zona waktu saat dikirim ke peramban. */
const isoDate = (v: Date | string | null): string | null => {
  if (!v) return null;
  if (typeof v === 'string') return v.slice(0, 10);
  return v.toISOString().slice(0, 10);
};

function toCustomer(r: CustomerDbRow): Customer {
  return {
    id: r.id,
    nama: r.nama,
    nik: r.nik ?? '',
    npwp: r.npwp,
    alamat: r.alamat,
    hp: r.hp,
    email: r.email,
    kontakDarurat: r.kontak_darurat,
    pekerjaan: r.pekerjaan,
    perusahaan: r.perusahaan,
    penghasilanBulanan: num(r.penghasilan_bulanan),
    cluster: r.cluster,
    unit: r.unit,
    tipeUnit: r.tipe_unit,
    harga: num(r.harga),
    metodeBayar: r.metode_bayar,
    bankKpr: r.bank_kpr,
    statusKpr: r.status_kpr,
    dp: num(r.dp),
    terbayar: num(r.terbayar),
    tahap: r.tahap,
    tanggalBooking: isoDate(r.tanggal_booking),
    tanggalAkad: isoDate(r.tanggal_akad),
    sales: r.sales,
    followupBerikutnya: isoDate(r.followup_berikutnya),
    catatan: r.catatan,
    dokumen: r.dokumen ?? {},
    leadId: r.lead_id,
  };
}

/**
 * Customer aktif. Diurutkan menurut jadwal follow up — yang paling terlambat
 * di atas, yang belum dijadwalkan di bawah. Urutan itu bukan selera: layar ini
 * dibuka sales untuk tahu siapa yang harus dihubungi lebih dulu.
 */
export async function listCustomers(limit = 200): Promise<Customer[]> {
  const sql = sqlClient();
  const rows = (await sql.query(
    `SELECT ${CUSTOMER_COLS}
       FROM customers
      WHERE arsip = FALSE
      ORDER BY followup_berikutnya ASC NULLS LAST, id ASC
      LIMIT $1`,
    [Math.min(Math.max(limit, 1), 500)],
  )) as CustomerDbRow[];
  return rows.map(toCustomer);
}

export async function getCustomer(id: number): Promise<Customer | null> {
  const sql = sqlClient();
  const rows = (await sql.query(
    `SELECT ${CUSTOMER_COLS} FROM customers WHERE id = $1`,
    [id],
  )) as CustomerDbRow[];
  return rows[0] ? toCustomer(rows[0]) : null;
}

export type NewCustomer = Partial<Omit<Customer, 'id'>> & { nama: string; hp: string };

export async function insertCustomer(c: NewCustomer): Promise<Customer | null> {
  const sql = sqlClient();
  const rows = (await sql.query(
    `INSERT INTO customers (
       nama, nik, npwp, alamat, hp, email, kontak_darurat,
       pekerjaan, perusahaan, penghasilan_bulanan,
       cluster, unit, tipe_unit, harga,
       metode_bayar, bank_kpr, status_kpr, dp, terbayar,
       tahap, tanggal_booking, tanggal_akad,
       sales, followup_berikutnya, catatan, dokumen, lead_id)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,
             $20,$21,$22,$23,$24,$25,$26::jsonb,$27)
     ON CONFLICT (nik) WHERE nik IS NOT NULL DO NOTHING
     RETURNING ${CUSTOMER_COLS}`,
    [
      c.nama,
      // String kosong harus jadi NULL: indeks unik NIK memperlakukan '' sebagai
      // nilai sungguhan, jadi dua customer tanpa NIK akan bertabrakan.
      c.nik?.trim() || null,
      c.npwp ?? '',
      c.alamat ?? '',
      c.hp,
      c.email ?? '',
      c.kontakDarurat ?? '',
      c.pekerjaan ?? '',
      c.perusahaan ?? '',
      c.penghasilanBulanan ?? 0,
      c.cluster ?? '',
      c.unit ?? '',
      c.tipeUnit ?? '',
      c.harga ?? 0,
      c.metodeBayar ?? 'KPR',
      c.bankKpr ?? '',
      c.statusKpr ?? 'Belum diajukan',
      c.dp ?? 0,
      c.terbayar ?? 0,
      c.tahap ?? 'Booking',
      c.tanggalBooking || null,
      c.tanggalAkad || null,
      c.sales ?? '—',
      c.followupBerikutnya || null,
      c.catatan ?? '',
      JSON.stringify(c.dokumen ?? {}),
      c.leadId ?? null,
    ],
  )) as CustomerDbRow[];
  return rows[0] ? toCustomer(rows[0]) : null;
}

/** Kolom yang boleh diubah dari layar — sengaja sempit, bukan seluruh baris. */
export type CustomerPatch = Partial<
  Pick<Customer, 'tahap' | 'statusKpr' | 'followupBerikutnya' | 'catatan' | 'terbayar' | 'dokumen'>
>;

const PATCH_COLS: Record<keyof CustomerPatch, string> = {
  tahap: 'tahap',
  statusKpr: 'status_kpr',
  followupBerikutnya: 'followup_berikutnya',
  catatan: 'catatan',
  terbayar: 'terbayar',
  dokumen: 'dokumen',
};

export async function updateCustomer(id: number, patch: CustomerPatch): Promise<Customer | null> {
  const sets: string[] = [];
  const values: unknown[] = [];

  for (const [key, column] of Object.entries(PATCH_COLS) as [keyof CustomerPatch, string][]) {
    if (!(key in patch)) continue;
    const raw = patch[key];
    values.push(key === 'dokumen' ? JSON.stringify(raw) : key === 'followupBerikutnya' ? raw || null : raw);
    sets.push(`${column} = $${values.length}${key === 'dokumen' ? '::jsonb' : ''}`);
  }
  if (sets.length === 0) return getCustomer(id);

  values.push(id);
  const sql = sqlClient();
  const rows = (await sql.query(
    `UPDATE customers SET ${sets.join(', ')}, updated_at = NOW()
      WHERE id = $${values.length}
      RETURNING ${CUSTOMER_COLS}`,
    values,
  )) as CustomerDbRow[];
  return rows[0] ? toCustomer(rows[0]) : null;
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
  customerCount?: number;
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

    let customerCount: number | undefined;
    if (tables.includes('customers')) {
      const [{ count }] = (await sql.query(
        'SELECT COUNT(*)::int AS count FROM customers WHERE arsip = FALSE',
        [],
        opts,
      )) as { count: number }[];
      customerCount = count;
    }

    // "PostgreSQL 17.2 on …" → "PostgreSQL 17.2"
    return {
      ok: true,
      latencyMs,
      version: version.split(' ').slice(0, 2).join(' '),
      tables,
      leadCount,
      customerCount,
    };
  } catch (e) {
    if (abort.signal.aborted) {
      return { ok: false, error: `Tidak ada balasan dalam ${timeoutMs / 1000} detik — periksa DATABASE_URL.` };
    }
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  } finally {
    clearTimeout(timer);
  }
}
