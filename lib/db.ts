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
import { CLUSTERS, CUSTOMERS, KAV_STATUS, LEADS, SALES_NAMES, UNIT_TYPES, type Lead } from './data';
import type { Customer, DokumenMap } from './customer';
import type { Cluster, TipeUnit, Unit } from './inventory';
import { TAHAP_SELESAI } from './sla';
import { peranDari, type Akun } from './auth';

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
  // — jam respons (SLA) —
  // `assigned_at` adalah saat lead menjadi milik sales yang sekarang, bukan saat
  // lead masuk: setiap pemindahan memutar ulang jamnya, karena yang diukur
  // adalah respons orang yang sedang memegangnya.
  `ALTER TABLE leads ADD COLUMN IF NOT EXISTS assigned_at TIMESTAMPTZ`,
  `ALTER TABLE leads ADD COLUMN IF NOT EXISTS responded_at TIMESTAMPTZ`,
  `ALTER TABLE leads ADD COLUMN IF NOT EXISTS transfer_count INTEGER NOT NULL DEFAULT 0`,
  // Mesin SLA menyapu tabel ini setiap menit dan hanya peduli pada lead yang
  // belum dijawab — indeks parsial supaya sapuannya tidak membaca sisanya.
  `CREATE INDEX IF NOT EXISTS leads_sla_idx ON leads (assigned_at)
     WHERE responded_at IS NULL AND arsip = FALSE`,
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
  // Kelalaian merespon lead. Ini satu-satunya bagian SLA yang *disimpan*, dan
  // alasannya tunggal: memindahkan lead memutar ulang jam pada barisnya, jadi
  // bukti bahwa sales sebelumnya pernah melewatkan batas waktu akan lenyap
  // begitu lead berpindah. Yang bisa diturunkan tetap diturunkan — status beku
  // dihitung dari jumlah baris di sini, bukan disimpan sebagai kolom tersendiri.
  //
  // `lead_nama` disalin apa adanya supaya riwayat pembekuan tetap terbaca
  // setelah leadnya diarsipkan atau dihapus.
  `CREATE TABLE IF NOT EXISTS sla_pelanggaran (
     id              SERIAL PRIMARY KEY,
     sales           TEXT NOT NULL,
     lead_id         INTEGER REFERENCES leads(id) ON DELETE SET NULL,
     lead_nama       TEXT NOT NULL DEFAULT '',
     giliran         INTEGER NOT NULL DEFAULT 0,
     ditugaskan_pada TIMESTAMPTZ NOT NULL,
     menit           INTEGER NOT NULL DEFAULT 0,
     pelanggaran     BOOLEAN NOT NULL DEFAULT FALSE,
     pelanggaran_pada TIMESTAMPTZ,
     dimaafkan       BOOLEAN NOT NULL DEFAULT FALSE,
     dimaafkan_oleh  TEXT NOT NULL DEFAULT '',
     dimaafkan_pada  TIMESTAMPTZ,
     created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
   )`,
  // Satu kelalaian per (sales, lead, giliran): mesin SLA berjalan berulang kali
  // di atas keadaan yang sama, dan tanpa kunci ini satu lead yang terlambat
  // akan menumpuk pelanggaran setiap kali mesin menyapu.
  `CREATE UNIQUE INDEX IF NOT EXISTS sla_pelanggaran_unik
     ON sla_pelanggaran (sales, lead_id, giliran)`,
  `CREATE INDEX IF NOT EXISTS sla_pelanggaran_sales_idx
     ON sla_pelanggaran (sales, pelanggaran, dimaafkan)`,
  // — inventaris —
  // Jumlah tersedia/booked/terjual sengaja TIDAK disimpan di cluster: angka itu
  // dihitung dari `units`, dan menyimpannya dua kali berarti menunggu keduanya
  // berbeda.
  `CREATE TABLE IF NOT EXISTS clusters (
     id           SERIAL PRIMARY KEY,
     nama         TEXT NOT NULL UNIQUE,
     lokasi       TEXT NOT NULL DEFAULT '',
     luas         TEXT NOT NULL DEFAULT '',
     harga_min    BIGINT NOT NULL DEFAULT 0,
     harga_max    BIGINT NOT NULL DEFAULT 0,
     status       TEXT NOT NULL DEFAULT 'Aktif',
     slot_gambar  TEXT NOT NULL DEFAULT '',
     urutan       INTEGER NOT NULL DEFAULT 0
   )`,
  `CREATE TABLE IF NOT EXISTS unit_types (
     id              SERIAL PRIMARY KEY,
     nama            TEXT NOT NULL UNIQUE,
     luas_tanah      INTEGER NOT NULL DEFAULT 0,
     luas_bangunan   INTEGER NOT NULL DEFAULT 0,
     harga           BIGINT NOT NULL DEFAULT 0,
     urutan          INTEGER NOT NULL DEFAULT 0
   )`,
  // Unit menyimpan harganya sendiri, bukan mewarisi dari tipe: harga per
  // kavling berbeda menurut posisi (hook, sudut, hadap taman), dan menurunkan
  // semuanya dari tipe akan menghapus perbedaan yang justru dijual.
  `CREATE TABLE IF NOT EXISTS units (
     id          SERIAL PRIMARY KEY,
     kode        TEXT NOT NULL UNIQUE,
     cluster     TEXT NOT NULL DEFAULT '',
     tipe        TEXT NOT NULL DEFAULT '',
     harga       BIGINT NOT NULL DEFAULT 0,
     status      TEXT NOT NULL DEFAULT 'Tersedia',
     customer_id INTEGER REFERENCES customers(id) ON DELETE SET NULL,
     urutan      INTEGER NOT NULL DEFAULT 0,
     updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
   )`,
  `CREATE INDEX IF NOT EXISTS units_cluster_idx ON units (cluster, urutan)`,
  `CREATE INDEX IF NOT EXISTS units_status_idx ON units (status)`,
  // — operasional —
  // Tugas dan janji temu satu tabel, dibedakan `jenis`: keduanya punya kolom
  // yang sama persis (judul, jatuh tempo, pemilik, selesai). Memisahkannya
  // berarti dua tabel kembar yang harus diubah bersamaan setiap kali.
  `CREATE TABLE IF NOT EXISTS tasks (
     id          SERIAL PRIMARY KEY,
     jenis       TEXT NOT NULL DEFAULT 'Tugas',
     judul       TEXT NOT NULL,
     catatan     TEXT NOT NULL DEFAULT '',
     jatuh_tempo DATE,
     waktu       TEXT NOT NULL DEFAULT '',
     lokasi      TEXT NOT NULL DEFAULT '',
     pemilik     TEXT NOT NULL DEFAULT '—',
     prioritas   TEXT NOT NULL DEFAULT 'Normal',
     selesai     BOOLEAN NOT NULL DEFAULT FALSE,
     lead_id     INTEGER REFERENCES leads(id) ON DELETE SET NULL,
     customer_id INTEGER REFERENCES customers(id) ON DELETE SET NULL,
     created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
   )`,
  `CREATE INDEX IF NOT EXISTS tasks_jenis_idx ON tasks (jenis, jatuh_tempo)`,
  `CREATE TABLE IF NOT EXISTS users (
     id         SERIAL PRIMARY KEY,
     nama       TEXT NOT NULL,
     email      TEXT NOT NULL UNIQUE,
     peran      TEXT NOT NULL DEFAULT 'sales',
     tim        TEXT NOT NULL DEFAULT '',
     telepon    TEXT NOT NULL DEFAULT '',
     aktif      BOOLEAN NOT NULL DEFAULT TRUE,
     created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
   )`,
  // — akun & sesi —
  // Ditambahkan lewat ALTER karena tabel penggunanya sudah beredar.
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS sandi_hash TEXT NOT NULL DEFAULT ''`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS cluster TEXT NOT NULL DEFAULT ''`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS harus_ganti_sandi BOOLEAN NOT NULL DEFAULT TRUE`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS terakhir_masuk TIMESTAMPTZ`,
  // Email dibandingkan tanpa memandang besar-kecil huruf: orang mengetikkan
  // alamatnya dengan cara yang berbeda-beda, dan dua akun untuk satu orang
  // adalah cara tercepat kehilangan jejak siapa melakukan apa.
  `CREATE UNIQUE INDEX IF NOT EXISTS users_email_lower_key ON users (LOWER(email))`,
  // Peran lama diseragamkan ke kunci baru. Yang tidak dikenali sengaja jatuh ke
  // peran terendah — baris lama tidak boleh diam-diam memperoleh kewenangan
  // yang tidak pernah diberikan kepadanya.
  //
  // `admin` sengaja **tidak** ikut dikenali di sini, dan itu bukan kelalaian.
  // Seed lama membuat baris "Admin Penjualan" berperan `Admin` — sebutan untuk
  // staf back office, bukan akun teknis. Meloloskannya lewat pencocokan huruf
  // kecil akan mengubah satu staf administrasi menjadi pemegang kewenangan
  // setingkat CEO pada saat migrasi berjalan, tanpa seorang pun memutuskannya.
  // Akun admin harus dibuat dengan sengaja, dari layar akun, oleh CEO.
  `UPDATE users SET peran = CASE
      WHEN peran IN ('sales','supervisor','manager','ceo','admin') THEN peran
      WHEN LOWER(peran) LIKE '%supervisor%' THEN 'supervisor'
      WHEN LOWER(peran) LIKE '%manaj%' OR LOWER(peran) LIKE '%manager%' THEN 'manager'
      WHEN LOWER(peran) LIKE '%direk%' OR LOWER(peran) LIKE '%ceo%' THEN 'ceo'
      ELSE 'sales' END
    WHERE peran NOT IN ('sales','supervisor','manager','ceo','admin')`,
  // Sesi. Yang disimpan hanya sidik tokennya, bukan tokennya sendiri: bocornya
  // isi tabel ini karena itu tidak langsung berarti sesi yang bisa dipakai masuk.
  `CREATE TABLE IF NOT EXISTS sessions (
     id          SERIAL PRIMARY KEY,
     token_hash  TEXT NOT NULL UNIQUE,
     user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
     ip          TEXT NOT NULL DEFAULT '',
     peramban    TEXT NOT NULL DEFAULT '',
     kedaluwarsa TIMESTAMPTZ NOT NULL,
     created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
   )`,
  `CREATE INDEX IF NOT EXISTS sessions_user_idx ON sessions (user_id)`,
  `CREATE INDEX IF NOT EXISTS sessions_kedaluwarsa_idx ON sessions (kedaluwarsa)`,
  // Jejak audit. Akun berkewenangan penuh tanpa jejak adalah lubang yang tidak
  // bisa ditutup belakangan: setelah sesuatu berubah tanpa sebab yang jelas,
  // tidak ada lagi cara mengetahui siapa yang mengubahnya.
  //
  // `oleh` dan `peran` disalin apa adanya, bukan hanya `user_id`: akun bisa
  // dihapus, dan riwayat yang berubah menjadi "—" saat pelakunya dihapus adalah
  // riwayat yang gagal pada satu-satunya saat ia dibutuhkan.
  `CREATE TABLE IF NOT EXISTS audit_log (
     id         SERIAL PRIMARY KEY,
     user_id    INTEGER REFERENCES users(id) ON DELETE SET NULL,
     oleh       TEXT NOT NULL DEFAULT '',
     peran      TEXT NOT NULL DEFAULT '',
     aksi       TEXT NOT NULL,
     sasaran    TEXT NOT NULL DEFAULT '',
     rincian    JSONB NOT NULL DEFAULT '{}'::jsonb,
     ip         TEXT NOT NULL DEFAULT '',
     created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
   )`,
  `CREATE INDEX IF NOT EXISTS audit_created_idx ON audit_log (created_at DESC)`,
  `CREATE INDEX IF NOT EXISTS audit_user_idx ON audit_log (user_id, created_at DESC)`,
  // Pengaturan sebagai pasangan kunci–nilai, bukan satu baris berkolom banyak:
  // menambah pengaturan baru tidak boleh butuh migrasi skema.
  `CREATE TABLE IF NOT EXISTS settings (
     kunci      TEXT PRIMARY KEY,
     nilai      TEXT NOT NULL DEFAULT '',
     updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
   )`,
  `CREATE TABLE IF NOT EXISTS campaigns (
     id         SERIAL PRIMARY KEY,
     nama       TEXT NOT NULL,
     kanal      TEXT NOT NULL DEFAULT '',
     mulai      DATE,
     selesai    DATE,
     anggaran   BIGINT NOT NULL DEFAULT 0,
     status     TEXT NOT NULL DEFAULT 'Berjalan',
     catatan    TEXT NOT NULL DEFAULT '',
     created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
   )`,
  `CREATE TABLE IF NOT EXISTS automations (
     id         SERIAL PRIMARY KEY,
     nama       TEXT NOT NULL,
     pemicu     TEXT NOT NULL DEFAULT '',
     tindakan   TEXT NOT NULL DEFAULT '',
     aktif      BOOLEAN NOT NULL DEFAULT FALSE,
     catatan    TEXT NOT NULL DEFAULT '',
     created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
   )`,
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

/**
 * Dua instance serverless yang kebetulan menjalankan DDL yang sama pada detik
 * yang sama: `IF NOT EXISTS` memeriksa dan membuat dalam dua langkah terpisah,
 * jadi yang kalah cepat bisa mendapat "already exists" — hasil akhirnya justru
 * yang diinginkan, dan menggagalkan permintaan pengguna karenanya tidak masuk
 * akal.
 */
function isDdlRace(e: unknown): boolean {
  const code = (e as { code?: unknown } | null)?.code;
  // 42P07 tabel/indeks sudah ada · 42710 objek sudah ada · 23505 tabrakan di
  // katalog sistem saat dua CREATE berjalan bersamaan.
  if (code === '42P07' || code === '42710' || code === '23505') return true;
  const msg = e instanceof Error ? e.message : String(e);
  return /already exists|duplicate key value violates unique constraint "pg_/i.test(msg);
}

/** Membuat tabel & indeks bila belum ada. Aman dipanggil berulang kali. */
export async function migrate(): Promise<void> {
  const sql = sqlClient();
  for (const statement of SCHEMA) {
    try {
      await sql.query(statement);
    } catch (e) {
      if (!isDdlRace(e)) throw e;
    }
  }
}

/* — kesiapan skema — */

/**
 * Migrasi otomatis, dijalankan paling banyak sekali per proses.
 *
 * Menyambungkan Neon di Vercel dulunya belum cukup: tabelnya baru ada setelah
 * seseorang membuka `/setup` dan menekan tombolnya. Sampai itu terjadi setiap
 * kueri gagal, tiap layar diam-diam jatuh ke data contoh, dan tombol simpan
 * ikut mati — persis "tambah data tidak berfungsi" tanpa satu pun pesan yang
 * menyebutkan tabelnya yang belum dibuat. Prasyarat tersembunyi seperti itu
 * lebih baik dikerjakan sendiri oleh aplikasi.
 *
 * Yang tetap manual hanya *pengisian* data contoh (`seed`) — membuat tabel
 * kosong tidak menghapus apa pun, sedangkan mengisi baris adalah keputusan.
 */
let schemaFor: string | null = null;
let schemaRun: Promise<void> | null = null;
let schemaBerjalan = false;

export function ensureSchema(force = false): Promise<void> {
  const { value } = databaseUrl();
  if (!value) return Promise.reject(new DatabaseNotConfiguredError());
  // `force` yang datang saat migrasi sedang berjalan ikut menunggu yang itu,
  // bukan menyalakan yang kedua: satu permintaan yang gagal bersamaan dengan
  // sepuluh lainnya tidak boleh berarti sebelas migrasi serentak.
  if ((force && !schemaBerjalan) || schemaRun == null || schemaFor !== value) {
    schemaFor = value;
    schemaBerjalan = true;
    // Kegagalan tidak di-cache: percobaan berikutnya harus mencoba lagi, bukan
    // mewarisi galat dari saat Neon kebetulan sedang tidak menjawab.
    schemaRun = migrate()
      .catch((e: unknown) => {
        schemaRun = null;
        throw e;
      })
      .finally(() => {
        schemaBerjalan = false;
      });
  }
  return schemaRun;
}

/**
 * `42P01` tabel belum ada, `42703` kolom belum ada. Keduanya berarti hal yang
 * sama bagi pemanggil: skemanya tertinggal dari kode, dan `migrate()` yang
 * idempoten itu memperbaikinya.
 */
function isSchemaLag(e: unknown): boolean {
  const code = (e as { code?: unknown } | null)?.code;
  if (code === '42P01' || code === '42703') return true;
  const msg = e instanceof Error ? e.message : String(e);
  return /relation .+ does not exist|column .+ does not exist/i.test(msg);
}

/**
 * Menjalankan kueri; bila gagal hanya karena skemanya tertinggal, migrasikan
 * lalu coba sekali lagi. Percobaan ulangnya tunggal dan sengaja demikian —
 * galat yang bertahan setelah migrasi adalah galat sungguhan yang harus naik
 * ke pemanggil apa adanya.
 */
export async function withSchema<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof DatabaseNotConfiguredError || !isSchemaLag(e)) throw e;
    await ensureSchema(true);
    return fn();
  }
}

/**
 * Mengisi tabel `leads` dengan data placeholder Fase 1 — hanya bila tabel masih
 * kosong, supaya menekan tombol "siapkan database" dua kali tidak menggandakan
 * atau menimpa data sungguhan.
 */
export async function seed(): Promise<{
  leads: { inserted: number; skipped: boolean };
  customers: { inserted: number; skipped: boolean };
  inventaris: { inserted: number; skipped: boolean };
  operasional: { inserted: number; skipped: boolean };
}> {
  return {
    leads: await seedLeads(),
    customers: await seedCustomers(),
    inventaris: await seedInventaris(),
    operasional: await seedOperasional(),
  };
}

/**
 * Mengisi daftar pengguna dari nama sales yang sudah dipakai di seluruh
 * aplikasi, supaya layar User Management tidak kosong sementara nama-nama itu
 * sudah muncul di mana-mana.
 */
async function seedOperasional(): Promise<{ inserted: number; skipped: boolean }> {
  const sql = sqlClient();
  const [{ count }] = (await sql.query('SELECT COUNT(*)::int AS count FROM users')) as {
    count: number;
  }[];
  if (count > 0) return { inserted: 0, skipped: true };

  // Peran memakai kunci yang dikenali `lib/auth.ts`. Akun contoh ini sengaja
  // dibuat **tanpa kata sandi**: yang bisa masuk hanya akun yang sandinya
  // ditetapkan seseorang, dan akun contoh berkata sandi yang bisa ditebak jauh
  // lebih berbahaya daripada daftar pengguna yang masih kosong.
  const orang = [
    ['Supervisor 1', 'supervisor@rumahcrm.id', 'supervisor', 'Tim 1'],
    ...SALES_NAMES.map((n) => [
      n,
      `${n.toLowerCase().replace(/\s+/g, '.')}@rumahcrm.id`,
      'sales',
      'Tim 1',
    ]),
  ];
  for (const [nama, email, peran, tim] of orang) {
    await sql.query(
      `INSERT INTO users (nama, email, peran, tim) VALUES ($1,$2,$3,$4)
       ON CONFLICT (email) DO NOTHING`,
      [nama, email, peran, tim],
    );
  }
  return { inserted: orang.length, skipped: false };
}

/**
 * Mengisi cluster, tipe unit, dan kavling dari data placeholder Fase 1.
 *
 * Kode kavling dibangkitkan per cluster (A-01…A-40) supaya siteplan punya
 * sesuatu yang nyata untuk digambar. Status 40 kavling Cluster A disalin dari
 * `KAV_STATUS`; cluster lain diberi pola yang wajar.
 */
async function seedInventaris(): Promise<{ inserted: number; skipped: boolean }> {
  const sql = sqlClient();
  const [{ count }] = (await sql.query('SELECT COUNT(*)::int AS count FROM units')) as {
    count: number;
  }[];
  if (count > 0) return { inserted: 0, skipped: true };

  for (const [i, c] of CLUSTERS.entries()) {
    await sql.query(
      `INSERT INTO clusters (nama, lokasi, luas, harga_min, harga_max, status, slot_gambar, urutan)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT (nama) DO NOTHING`,
      [c.name, c.loc.split(' · ')[0], c.loc.split(' · ')[1] ?? '', c.hargaMin, c.hargaMax, c.status, c.slotId, i],
    );
  }
  for (const [i, t] of UNIT_TYPES.entries()) {
    await sql.query(
      `INSERT INTO unit_types (nama, luas_tanah, luas_bangunan, harga, urutan)
       VALUES ($1,$2,$3,$4,$5) ON CONFLICT (nama) DO NOTHING`,
      [t.name, parseInt(t.lt), parseInt(t.lb), t.hargaAngka, i],
    );
  }

  // Satu pernyataan untuk seluruh kavling. Neon bicara lewat HTTP, jadi seratus
  // INSERT terpisah berarti seratus perjalanan pulang-pergi — cukup untuk
  // membuat tombol "Siapkan database" tampak menggantung.
  const nilai: unknown[] = [];
  const potong: string[] = [];
  for (const c of CLUSTERS) {
    const huruf = c.name.replace('Cluster ', '');
    for (let i = 0; i < c.jumlahUnit; i++) {
      const tipe = UNIT_TYPES[i % UNIT_TYPES.length];
      // Cluster A memakai status sungguhan dari siteplan prototipe; cluster
      // lain diberi pola berulang yang masih masuk akal.
      const status =
        huruf === 'A' && i < KAV_STATUS.length
          ? KAV_STATUS[i]
          : (['Tersedia', 'Tersedia', 'Booked', 'Terjual', 'Tersedia', 'Hold'] as const)[i % 6];
      const n = nilai.length;
      potong.push(`($${n + 1},$${n + 2},$${n + 3},$${n + 4},$${n + 5},$${n + 6})`);
      nilai.push(`${huruf}-${String(i + 1).padStart(2, '0')}`, c.name, tipe.name, tipe.hargaAngka, status, i);
    }
  }
  await sql.query(
    `INSERT INTO units (kode, cluster, tipe, harga, status, urutan)
     VALUES ${potong.join(', ')} ON CONFLICT (kode) DO NOTHING`,
    nilai,
  );
  return { inserted: potong.length, skipped: false };
}

async function seedLeads(): Promise<{ inserted: number; skipped: boolean }> {
  const sql = sqlClient();
  const [{ count }] = (await sql.query('SELECT COUNT(*)::int AS count FROM leads')) as {
    count: number;
  }[];
  if (count > 0) return { inserted: 0, skipped: true };

  for (const l of LEADS) {
    // Jam SLA ikut diisi supaya mekanisme respons bisa dilihat bekerja segera
    // setelah "Siapkan database", tanpa menyalakan kegaduhan: lead contoh yang
    // catatannya sudah menyebut kontak ditandai *sudah* direspon, jadi yang
    // benar-benar menghitung mundur hanya yang memang belum dihubungi.
    const punyaSales = l.sales !== '—' && l.sales !== '';
    const sudahDirespon = punyaSales && !/belum/i.test(l.last);
    await sql.query(
      `INSERT INTO leads (nama, hp, sumber, cluster, budget, skor, status, sales, masuk, last,
                          assigned_at, responded_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,
               CASE WHEN $11::boolean THEN NOW() ELSE NULL END,
               CASE WHEN $12::boolean THEN NOW() ELSE NULL END)
       ON CONFLICT (hp) DO NOTHING`,
      [
        l.nama, l.hp, l.sumber, l.cluster, l.budget, l.skor, l.status, l.sales, l.masuk, l.last,
        punyaSales, sudahDirespon,
      ],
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

/** Kolom lead yang dibaca layar — satu tempat, supaya tiap kueri tidak berbeda. */
const LEAD_COLS = `id, nama, hp, sumber, cluster, budget, skor, status, sales, masuk, last,
  followup_berikutnya, catatan, assigned_at, responded_at, transfer_count`;

/** Bentuk baris lead apa adanya dari Postgres. */
type LeadDbRow = LeadRow & {
  followup_berikutnya: Date | string | null;
  assigned_at: Date | string | null;
  responded_at: Date | string | null;
  transfer_count: number | string | null;
};

/** `TIMESTAMPTZ` ke ISO — jam SLA dihitung di klien, jadi zona waktunya harus ikut. */
const isoWaktu = (v: Date | string | null): string | null => {
  if (!v) return null;
  return typeof v === 'string' ? v : v.toISOString();
};

function toLead(r: LeadDbRow): LeadRow {
  return {
    ...r,
    followup: isoDate(r.followup_berikutnya),
    assignedAt: isoWaktu(r.assigned_at),
    respondedAt: isoWaktu(r.responded_at),
    transferCount: Number(r.transfer_count ?? 0),
  };
}

/** Lead aktif, terbaru dulu. */
export async function listLeads(limit = 200): Promise<LeadRow[]> {
  const sql = sqlClient();
  const rows = (await sql.query(
    `SELECT ${LEAD_COLS}
       FROM leads
      WHERE arsip = FALSE
      ORDER BY id ASC
      LIMIT $1`,
    [Math.min(Math.max(limit, 1), 500)],
  )) as LeadDbRow[];
  return rows.map(toLead);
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
                        followup_berikutnya, catatan, assigned_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,
             CASE WHEN $8 = '—' OR $8 = '' THEN NULL ELSE NOW() END)
     ON CONFLICT (hp) DO NOTHING
     RETURNING ${LEAD_COLS}`,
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
  )) as LeadDbRow[];
  const r = rows[0];
  return r ? toLead(r) : null;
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

/**
 * Potongan SQL tambahan yang menjaga jam respons tetap jujur.
 *
 * Berganti pemilik memutar ulang jamnya: sales yang baru menerima lead belum
 * merespon siapa pun, dan mewarisi `responded_at` pendahulunya akan membuatnya
 * kebal SLA. Dikerjakan di dalam pernyataan yang sama, bukan sebagai UPDATE
 * kedua — dua pernyataan berarti ada jendela waktu saat pemiliknya sudah baru
 * tetapi jamnya masih milik yang lama.
 */
function jejakSla(patch: LeadPatch): string {
  const bagian: string[] = [];
  if (patch.sales !== undefined) bagian.push('assigned_at = NOW()', 'responded_at = NULL');
  // Lead yang bergerak melewati "Baru" jelas sudah disentuh seseorang —
  // menandainya direspon di sini menghindari SLA memindahkan lead yang sedang
  // dikerjakan hanya karena sales lupa menekan tombol catat.
  if (patch.status !== undefined && patch.status !== 'Baru') {
    bagian.push('responded_at = COALESCE(responded_at, NOW())');
  }
  return bagian.length ? `, ${bagian.join(', ')}` : '';
}

export async function updateLead(id: number, patch: LeadPatch): Promise<LeadRow | null> {
  const { sets, values } = buildSet(patch as Record<string, unknown>, LEAD_PATCH_COLS);
  if (sets.length === 0) return null;
  values.push(id);
  const sql = sqlClient();
  const rows = (await sql.query(
    `UPDATE leads SET ${sets.join(', ')}, updated_at = NOW()${jejakSla(patch)}
      WHERE id = $${values.length}
      RETURNING ${LEAD_COLS}`,
    values,
  )) as LeadDbRow[];
  const r = rows[0];
  return r ? toLead(r) : null;
}

/**
 * Menandai lead sudah direspon pemiliknya. `COALESCE` menjaga waktu respons
 * *pertama* — itulah yang diukur SLA; panggilan kedua tidak boleh memundurkan
 * catatan bahwa sales sudah menjawab tepat waktu.
 */
export async function tandaiDirespon(id: number): Promise<void> {
  const sql = sqlClient();
  await sql.query(
    'UPDATE leads SET responded_at = COALESCE(responded_at, NOW()), updated_at = NOW() WHERE id = $1',
    [id],
  );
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
    `UPDATE leads SET ${sets.join(', ')}, updated_at = NOW()${jejakSla(patch)}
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

/* — akun, sesi, jejak audit — */

const AKUN_COLS = `id, nama, email, peran, tim, cluster, aktif, harus_ganti_sandi, terakhir_masuk`;

/** Kolom yang sama, berawalan alias `u` — dipakai kueri yang menggabung tabel. */
const AKUN_COLS_U = `u.id, u.nama, u.email, u.peran, u.tim, u.cluster, u.aktif,
  u.harus_ganti_sandi, u.terakhir_masuk`;

function toAkun(r: Record<string, unknown>): Akun {
  return {
    id: r.id as number,
    nama: r.nama as string,
    email: r.email as string,
    peran: peranDari(r.peran),
    tim: (r.tim as string) ?? '',
    cluster: (r.cluster as string) ?? '',
    aktif: Boolean(r.aktif),
    harusGantiSandi: Boolean(r.harus_ganti_sandi),
    terakhirMasuk: isoWaktu(r.terakhir_masuk as Date | string | null),
  };
}

/** Berapa akun yang sudah punya kata sandi — nol berarti aplikasi belum disiapkan. */
export async function jumlahAkunSiap(): Promise<number> {
  const sql = sqlClient();
  const [{ count }] = (await sql.query(
    `SELECT COUNT(*)::int AS count FROM users WHERE sandi_hash <> ''`,
  )) as { count: number }[];
  return count;
}

/** Akun berikut sandinya — hanya untuk jalur masuk, tidak pernah dikirim ke layar. */
export async function akunUntukMasuk(
  email: string,
): Promise<(Akun & { sandiHash: string }) | null> {
  const sql = sqlClient();
  const rows = (await sql.query(
    `SELECT ${AKUN_COLS}, sandi_hash FROM users WHERE LOWER(email) = LOWER($1)`,
    [email],
  )) as Record<string, unknown>[];
  return rows[0] ? { ...toAkun(rows[0]), sandiHash: (rows[0].sandi_hash as string) ?? '' } : null;
}

export async function akunById(id: number): Promise<Akun | null> {
  const sql = sqlClient();
  const rows = (await sql.query(`SELECT ${AKUN_COLS} FROM users WHERE id = $1`, [id])) as Record<
    string,
    unknown
  >[];
  return rows[0] ? toAkun(rows[0]) : null;
}

export async function listAkun(): Promise<Akun[]> {
  const sql = sqlClient();
  const rows = (await sql.query(
    `SELECT ${AKUN_COLS} FROM users ORDER BY aktif DESC, nama ASC`,
  )) as Record<string, unknown>[];
  return rows.map(toAkun);
}

export async function buatAkun(a: {
  nama: string;
  email: string;
  peran: string;
  tim?: string;
  cluster?: string;
  sandiHash: string;
  harusGantiSandi?: boolean;
}): Promise<Akun | null> {
  const sql = sqlClient();
  const rows = (await sql.query(
    `INSERT INTO users (nama, email, peran, tim, cluster, sandi_hash, harus_ganti_sandi)
     VALUES ($1,$2,$3,$4,$5,$6,$7)
     ON CONFLICT DO NOTHING
     RETURNING ${AKUN_COLS}`,
    [a.nama, a.email, a.peran, a.tim ?? '', a.cluster ?? '', a.sandiHash, a.harusGantiSandi ?? true],
  )) as Record<string, unknown>[];
  return rows[0] ? toAkun(rows[0]) : null;
}

export type AkunPatch = Partial<{
  nama: string;
  peran: string;
  tim: string;
  cluster: string;
  aktif: boolean;
}>;

const AKUN_PATCH_COLS: Record<keyof AkunPatch, string> = {
  nama: 'nama',
  peran: 'peran',
  tim: 'tim',
  cluster: 'cluster',
  aktif: 'aktif',
};

export async function ubahAkun(id: number, patch: AkunPatch): Promise<Akun | null> {
  const { sets, values } = buildSet(patch as Record<string, unknown>, AKUN_PATCH_COLS);
  if (sets.length === 0) return akunById(id);
  values.push(id);
  const sql = sqlClient();
  const rows = (await sql.query(
    `UPDATE users SET ${sets.join(', ')} WHERE id = $${values.length} RETURNING ${AKUN_COLS}`,
    values,
  )) as Record<string, unknown>[];
  return rows[0] ? toAkun(rows[0]) : null;
}

/**
 * Mengganti kata sandi. Seluruh sesi milik akun itu ikut dihapus — kata sandi
 * yang diganti karena diduga bocor tidak menutup apa pun bila sesi yang sudah
 * telanjur terbuka tetap berjalan.
 */
export async function gantiSandi(id: number, sandiHash: string, harusGanti = false): Promise<void> {
  const sql = sqlClient();
  await sql.query(
    'UPDATE users SET sandi_hash = $2, harus_ganti_sandi = $3 WHERE id = $1',
    [id, sandiHash, harusGanti],
  );
  await sql.query('DELETE FROM sessions WHERE user_id = $1', [id]);
}

/* — sesi — */

export interface SesiAktif {
  akun: Akun;
  sesiId: number;
}

export async function buatSesi(a: {
  userId: number;
  tokenHash: string;
  hariBerlaku: number;
  ip?: string;
  peramban?: string;
}): Promise<void> {
  const sql = sqlClient();
  await sql.query(
    `INSERT INTO sessions (token_hash, user_id, ip, peramban, kedaluwarsa)
     VALUES ($1,$2,$3,$4, NOW() + make_interval(days => $5::int))`,
    [a.tokenHash, a.userId, a.ip ?? '', (a.peramban ?? '').slice(0, 300), a.hariBerlaku],
  );
  // Sekalian bersihkan sesi yang sudah lewat waktunya. Tidak butuh penjadwal
  // sendiri: yang membersihkannya adalah orang berikutnya yang masuk.
  await sql.query('DELETE FROM sessions WHERE kedaluwarsa < NOW()');
}

/**
 * Akun di balik sebuah token, bila sesinya masih berlaku **dan** akunnya masih
 * aktif. Keduanya diperiksa dalam satu kueri: akun yang dinonaktifkan harus
 * kehilangan aksesnya seketika, bukan pada saat sesinya kebetulan kedaluwarsa.
 */
export async function sesiDariToken(tokenHash: string): Promise<SesiAktif | null> {
  const sql = sqlClient();
  const rows = (await sql.query(
    `SELECT s.id AS sesi_id, ${AKUN_COLS_U}
       FROM sessions s JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = $1 AND s.kedaluwarsa > NOW() AND u.aktif = TRUE`,
    [tokenHash],
  )) as Record<string, unknown>[];
  return rows[0] ? { akun: toAkun(rows[0]), sesiId: rows[0].sesi_id as number } : null;
}

export async function hapusSesi(tokenHash: string): Promise<void> {
  const sql = sqlClient();
  await sql.query('DELETE FROM sessions WHERE token_hash = $1', [tokenHash]);
}

export async function hapusSesiAkun(userId: number): Promise<number> {
  const sql = sqlClient();
  const rows = (await sql.query('DELETE FROM sessions WHERE user_id = $1 RETURNING id', [
    userId,
  ])) as { id: number }[];
  return rows.length;
}

export async function tandaiMasuk(userId: number): Promise<void> {
  const sql = sqlClient();
  await sql.query('UPDATE users SET terakhir_masuk = NOW() WHERE id = $1', [userId]);
}

/* — jejak audit — */

export interface BarisAudit {
  id: number;
  oleh: string;
  peran: string;
  aksi: string;
  sasaran: string;
  rincian: Record<string, unknown>;
  ip: string;
  createdAt: string;
}

export async function catatAudit(a: {
  userId?: number | null;
  oleh: string;
  peran: string;
  aksi: string;
  sasaran?: string;
  rincian?: Record<string, unknown>;
  ip?: string;
}): Promise<void> {
  const sql = sqlClient();
  await sql.query(
    `INSERT INTO audit_log (user_id, oleh, peran, aksi, sasaran, rincian, ip)
     VALUES ($1,$2,$3,$4,$5,$6::jsonb,$7)`,
    [
      a.userId ?? null,
      a.oleh,
      a.peran,
      a.aksi,
      a.sasaran ?? '',
      JSON.stringify(a.rincian ?? {}),
      a.ip ?? '',
    ],
  );
}

export async function listAudit(limit = 100): Promise<BarisAudit[]> {
  const sql = sqlClient();
  const rows = (await sql.query(
    `SELECT id, oleh, peran, aksi, sasaran, rincian, ip, created_at
       FROM audit_log ORDER BY created_at DESC, id DESC LIMIT $1`,
    [Math.min(Math.max(limit, 1), 500)],
  )) as Record<string, unknown>[];
  return rows.map((r) => ({
    id: r.id as number,
    oleh: r.oleh as string,
    peran: r.peran as string,
    aksi: r.aksi as string,
    sasaran: r.sasaran as string,
    rincian: (r.rincian as Record<string, unknown>) ?? {},
    ip: r.ip as string,
    createdAt: isoWaktu(r.created_at as Date | string | null) ?? '',
  }));
}

/* — SLA respons lead — */

/** Pengaturan sebagai peta kunci→nilai; kunci yang belum pernah disimpan absen. */
export async function bacaPengaturan(kunci: string[]): Promise<Record<string, string>> {
  if (kunci.length === 0) return {};
  const sql = sqlClient();
  const rows = (await sql.query('SELECT kunci, nilai FROM settings WHERE kunci = ANY($1::text[])', [
    kunci,
  ])) as { kunci: string; nilai: string }[];
  return Object.fromEntries(rows.map((r) => [r.kunci, r.nilai]));
}

/**
 * Sales yang boleh menerima lead, urut nama.
 *
 * Sumbernya tabel `users` supaya daftar giliran mengikuti siapa yang benar-benar
 * bekerja hari ini — bukan senarai tetap di kode. Deployment yang tabel
 * penggunanya masih kosong jatuh ke `SALES_NAMES`, karena mesin yang berhenti
 * memindahkan lead hanya karena User Management belum diisi akan gagal persis
 * pada hari pertama pemakaian.
 */
export async function daftarSalesAktif(): Promise<string[]> {
  const sql = sqlClient();
  const rows = (await sql.query(
    `SELECT nama FROM users
      WHERE aktif = TRUE AND peran = 'sales'
      ORDER BY nama ASC`,
  )) as { nama: string }[];
  return rows.length > 0 ? rows.map((r) => r.nama) : [...SALES_NAMES];
}

export interface Kelalaian {
  id: number;
  sales: string;
  leadId: number | null;
  leadNama: string;
  giliran: number;
  ditugaskanPada: string;
  menit: number;
  pelanggaran: boolean;
  pelanggaranPada: string | null;
  dimaafkan: boolean;
  createdAt: string;
}

const toKelalaian = (r: Record<string, unknown>): Kelalaian => ({
  id: r.id as number,
  sales: r.sales as string,
  leadId: (r.lead_id as number | null) ?? null,
  leadNama: (r.lead_nama as string) ?? '',
  giliran: Number(r.giliran ?? 0),
  ditugaskanPada: isoWaktu(r.ditugaskan_pada as Date | string | null) ?? '',
  menit: Number(r.menit ?? 0),
  pelanggaran: Boolean(r.pelanggaran),
  pelanggaranPada: isoWaktu(r.pelanggaran_pada as Date | string | null),
  dimaafkan: Boolean(r.dimaafkan),
  createdAt: isoWaktu(r.created_at as Date | string | null) ?? '',
});

const KELALAIAN_COLS = `id, sales, lead_id, lead_nama, giliran, ditugaskan_pada, menit,
  pelanggaran, pelanggaran_pada, dimaafkan, created_at`;

/**
 * Lead yang jam responsnya sudah lewat batas.
 *
 * Lead yang sudah dijawab, yang belum punya pemilik, dan yang tahapnya sudah
 * selesai tidak ikut: memindahkan lead yang sudah closing atau yang sudah
 * dinyatakan hilang hanya membuat gaduh tanpa menolong siapa pun.
 */
export async function leadsLewatTenggat(menit: number, limit = 200): Promise<
  { id: number; nama: string; sales: string; giliran: number; assignedAt: string; menit: number }[]
> {
  const sql = sqlClient();
  const rows = (await sql.query(
    `SELECT id, nama, sales, transfer_count, assigned_at,
            FLOOR(EXTRACT(EPOCH FROM (NOW() - assigned_at)) / 60)::int AS menit
       FROM leads
      WHERE arsip = FALSE
        AND responded_at IS NULL
        AND assigned_at IS NOT NULL
        AND sales <> '—' AND sales <> ''
        AND status <> ALL($2::text[])
        AND NOW() - assigned_at >= make_interval(mins => $1::int)
      ORDER BY assigned_at ASC
      LIMIT $3`,
    [menit, [...TAHAP_SELESAI], Math.min(Math.max(limit, 1), 500)],
  )) as Record<string, unknown>[];
  return rows.map((r) => ({
    id: r.id as number,
    nama: r.nama as string,
    sales: r.sales as string,
    giliran: Number(r.transfer_count ?? 0),
    assignedAt: isoWaktu(r.assigned_at as Date | string | null) ?? '',
    menit: Number(r.menit ?? 0),
  }));
}

/**
 * Mencatat bahwa seorang sales melewatkan batas respons sebuah lead.
 *
 * Baris ini belum berarti pelanggaran — ia baru menjadi pelanggaran bila sales
 * tetap tidak menghubungi konsumennya sampai ambang kedua terlewat. Kuncinya
 * (sales, lead, giliran) membuat sapuan berulang tidak menggandakan catatan.
 */
export async function catatKelalaian(k: {
  sales: string;
  leadId: number;
  leadNama: string;
  giliran: number;
  ditugaskanPada: string;
  menit: number;
}): Promise<boolean> {
  const sql = sqlClient();
  const rows = (await sql.query(
    `INSERT INTO sla_pelanggaran (sales, lead_id, lead_nama, giliran, ditugaskan_pada, menit)
     VALUES ($1,$2,$3,$4,$5,$6)
     ON CONFLICT (sales, lead_id, giliran) DO NOTHING
     RETURNING id`,
    [k.sales, k.leadId, k.leadNama, k.giliran, k.ditugaskanPada, k.menit],
  )) as { id: number }[];
  return rows.length > 0;
}

/**
 * Menaikkan kelalaian yang sudah lewat ambang kedua menjadi pelanggaran.
 *
 * Yang menyelamatkan sales dari pelanggaran adalah aktivitas atas lead itu
 * **atas namanya sendiri**: lead boleh saja sudah berpindah, tetapi sales yang
 * tetap menelepon konsumennya sudah melakukan pekerjaan yang diminta, dan
 * menghukumnya karena kalah cepat dengan mesin akan mengajarkan hal yang salah.
 */
export async function promosikanPelanggaran(menit: number): Promise<Kelalaian[]> {
  const sql = sqlClient();
  const rows = (await sql.query(
    `UPDATE sla_pelanggaran p
        SET pelanggaran = TRUE,
            pelanggaran_pada = NOW(),
            menit = FLOOR(EXTRACT(EPOCH FROM (NOW() - p.ditugaskan_pada)) / 60)::int
      WHERE p.pelanggaran = FALSE
        AND p.dimaafkan = FALSE
        AND NOW() - p.ditugaskan_pada >= make_interval(mins => $1::int)
        AND NOT EXISTS (
              SELECT 1 FROM activities a
               WHERE a.lead_id = p.lead_id
                 AND a.oleh = p.sales
                 AND a.tipe <> 'Sistem'
                 AND a.created_at >= p.ditugaskan_pada)
      RETURNING ${KELALAIAN_COLS}`,
    [menit],
  )) as Record<string, unknown>[];
  return rows.map(toKelalaian);
}

/** Kelalaian yang sudah dijawab sebelum ambang kedua — dibersihkan, bukan disimpan. */
export async function bersihkanKelalaianTerjawab(): Promise<number> {
  const sql = sqlClient();
  const rows = (await sql.query(
    `DELETE FROM sla_pelanggaran p
      WHERE p.pelanggaran = FALSE
        AND EXISTS (
              SELECT 1 FROM activities a
               WHERE a.lead_id = p.lead_id
                 AND a.oleh = p.sales
                 AND a.tipe <> 'Sistem'
                 AND a.created_at >= p.ditugaskan_pada)
      RETURNING id`,
  )) as { id: number }[];
  return rows.length;
}

/**
 * Memindahkan lead ke sales berikutnya.
 *
 * Syarat `sales = $2` bukan hiasan: dua sapuan yang berjalan bersamaan — cron
 * dan sebuah tab peramban — bisa sama-sama memutuskan memindahkan lead yang
 * sama, dan tanpa syarat itu yang kedua akan memindahkannya sekali lagi dari
 * pemilik yang sudah bukan pemiliknya.
 */
export async function pindahLead(id: number, dari: string, ke: string): Promise<LeadRow | null> {
  const sql = sqlClient();
  const rows = (await sql.query(
    `UPDATE leads
        SET sales = $3,
            assigned_at = NOW(),
            responded_at = NULL,
            transfer_count = transfer_count + 1,
            updated_at = NOW()
      WHERE id = $1 AND sales = $2 AND responded_at IS NULL
      RETURNING ${LEAD_COLS}`,
    [id, dari, ke],
  )) as LeadDbRow[];
  return rows[0] ? toLead(rows[0]) : null;
}

/**
 * Mengembalikan lead ke kolam belum-ter-assign.
 *
 * Dipakai saat lead sudah berkeliling satu putaran penuh tanpa direspon siapa
 * pun, dan saat tidak ada satu pun sales yang bisa menerimanya. Lead di kolam
 * berhenti menghitung SLA dan muncul di layar Lead Assignment — keputusannya
 * dikembalikan kepada supervisor, yang memang satu-satunya yang bisa
 * menyelesaikannya.
 */
export async function kembalikanKeKolam(id: number, dari: string): Promise<LeadRow | null> {
  const sql = sqlClient();
  const rows = (await sql.query(
    `UPDATE leads
        SET sales = '—', assigned_at = NULL, responded_at = NULL, updated_at = NOW()
      WHERE id = $1 AND sales = $2 AND responded_at IS NULL
      RETURNING ${LEAD_COLS}`,
    [id, dari],
  )) as LeadDbRow[];
  return rows[0] ? toLead(rows[0]) : null;
}

/** Seluruh kelalaian yang masih berlaku, terbaru dulu. */
export async function listKelalaian(limit = 300): Promise<Kelalaian[]> {
  const sql = sqlClient();
  const rows = (await sql.query(
    `SELECT ${KELALAIAN_COLS} FROM sla_pelanggaran
      WHERE dimaafkan = FALSE
      ORDER BY created_at DESC, id DESC
      LIMIT $1`,
    [Math.min(Math.max(limit, 1), 1000)],
  )) as Record<string, unknown>[];
  return rows.map(toKelalaian);
}

/**
 * Nama sales yang akunnya sedang beku.
 *
 * Keadaan beku **diturunkan**, bukan disimpan sebagai kolom: satu-satunya
 * kebenarannya adalah jumlah pelanggaran yang belum dimaafkan. Menyimpannya
 * juga di baris pengguna berarti menunggu keduanya berbeda — dan yang
 * ditampilkan biasanya yang salah.
 */
export async function salesBeku(bekuStrike: number): Promise<string[]> {
  const sql = sqlClient();
  const rows = (await sql.query(
    `SELECT sales FROM sla_pelanggaran
      WHERE pelanggaran = TRUE AND dimaafkan = FALSE
      GROUP BY sales HAVING COUNT(*) >= $1::int`,
    [Math.max(1, bekuStrike)],
  )) as { sales: string }[];
  return rows.map((r) => r.sales);
}

/**
 * Mencairkan pembekuan: seluruh pelanggaran aktif sales itu dimaafkan.
 *
 * Memaafkan, bukan menghapus. Baris yang sudah terjadi tetap tersimpan supaya
 * riwayatnya bisa dibaca saat pola yang sama terulang bulan depan.
 */
export async function cairkanBeku(sales: string, oleh: string): Promise<number> {
  const sql = sqlClient();
  const rows = (await sql.query(
    `UPDATE sla_pelanggaran
        SET dimaafkan = TRUE, dimaafkan_oleh = $2, dimaafkan_pada = NOW()
      WHERE sales = $1 AND dimaafkan = FALSE
      RETURNING id`,
    [sales, oleh],
  )) as { id: number }[];
  return rows.length;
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

/* — inventaris — */

const num2 = (v: unknown): number => (v == null ? 0 : Number(v));

export async function listClusters(): Promise<Cluster[]> {
  const sql = sqlClient();
  const rows = (await sql.query(
    `SELECT id, nama, lokasi, luas, harga_min, harga_max, status, slot_gambar, urutan
       FROM clusters ORDER BY urutan ASC, nama ASC`,
  )) as Record<string, unknown>[];
  return rows.map((r) => ({
    id: r.id as number,
    nama: r.nama as string,
    lokasi: r.lokasi as string,
    luas: r.luas as string,
    hargaMin: num2(r.harga_min),
    hargaMax: num2(r.harga_max),
    status: r.status as string,
    slotGambar: r.slot_gambar as string,
    urutan: num2(r.urutan),
  }));
}

export async function listUnitTypes(): Promise<TipeUnit[]> {
  const sql = sqlClient();
  const rows = (await sql.query(
    `SELECT id, nama, luas_tanah, luas_bangunan, harga, urutan
       FROM unit_types ORDER BY urutan ASC, nama ASC`,
  )) as Record<string, unknown>[];
  return rows.map((r) => ({
    id: r.id as number,
    nama: r.nama as string,
    luasTanah: num2(r.luas_tanah),
    luasBangunan: num2(r.luas_bangunan),
    harga: num2(r.harga),
    urutan: num2(r.urutan),
  }));
}

export async function listUnits(limit = 2000): Promise<Unit[]> {
  const sql = sqlClient();
  const rows = (await sql.query(
    `SELECT id, kode, cluster, tipe, harga, status, customer_id, urutan
       FROM units ORDER BY cluster ASC, urutan ASC, kode ASC LIMIT $1`,
    [Math.min(Math.max(limit, 1), 5000)],
  )) as Record<string, unknown>[];
  return rows.map((r) => ({
    id: r.id as number,
    kode: r.kode as string,
    cluster: r.cluster as string,
    tipe: r.tipe as string,
    harga: num2(r.harga),
    status: r.status as string,
    customerId: (r.customer_id as number | null) ?? null,
    urutan: num2(r.urutan),
  }));
}

export async function updateUnit(
  id: number,
  patch: { status?: string; harga?: number },
): Promise<Unit | null> {
  const sets: string[] = [];
  const values: unknown[] = [];
  if (patch.status != null) {
    values.push(patch.status);
    sets.push(`status = $${values.length}`);
  }
  if (patch.harga != null) {
    values.push(patch.harga);
    sets.push(`harga = $${values.length}`);
  }
  if (sets.length === 0) return null;
  values.push(id);
  const sql = sqlClient();
  const rows = (await sql.query(
    `UPDATE units SET ${sets.join(', ')}, updated_at = NOW()
      WHERE id = $${values.length}
      RETURNING id, kode, cluster, tipe, harga, status, customer_id, urutan`,
    values,
  )) as Record<string, unknown>[];
  const r = rows[0];
  return r
    ? {
        id: r.id as number,
        kode: r.kode as string,
        cluster: r.cluster as string,
        tipe: r.tipe as string,
        harga: num2(r.harga),
        status: r.status as string,
        customerId: (r.customer_id as number | null) ?? null,
        urutan: num2(r.urutan),
      }
    : null;
}

/** Perubahan harga massal per tipe — dipakai layar Unit. */
export async function bulkUpdateHargaTipe(tipe: string, harga: number): Promise<number> {
  const sql = sqlClient();
  await sql.query('UPDATE unit_types SET harga = $1 WHERE nama = $2', [harga, tipe]);
  // Hanya unit yang belum terjual/booked yang ikut berubah: mengubah harga unit
  // yang sudah dibeli akan menulis ulang nilai transaksi yang sudah disepakati.
  const rows = (await sql.query(
    `UPDATE units SET harga = $1, updated_at = NOW()
      WHERE tipe = $2 AND status IN ('Tersedia', 'Hold', 'Tidak dijual')
      RETURNING id`,
    [harga, tipe],
  )) as { id: number }[];
  return rows.length;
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
