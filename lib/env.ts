/**
 * Resolusi variabel lingkungan untuk layanan yang dipasang di Vercel.
 *
 * Vercel menyuntikkan nama yang berbeda-beda tergantung integrasi yang dipakai
 * (Neon lewat Marketplace, Vercel Postgres, atau connection string manual), jadi
 * setiap layanan dibaca dari daftar alias — yang pertama terisi yang dipakai.
 * Semuanya server-only: jangan pernah mengimpor modul ini dari komponen klien.
 */

const pick = (...names: string[]): { value?: string; from?: string } => {
  for (const name of names) {
    const value = process.env[name];
    if (value && value.trim()) return { value: value.trim(), from: name };
  }
  return {};
};

/** Connection string Neon / Postgres. Neon-serverless butuh varian *pooled*. */
export const databaseUrl = () =>
  pick(
    'DATABASE_URL',
    'POSTGRES_URL',
    'POSTGRES_PRISMA_URL',
    'DATABASE_URL_UNPOOLED',
    'POSTGRES_URL_NON_POOLING',
    'NEON_DATABASE_URL',
  );

/**
 * Kunci penanda tangan cookie sesi. Opsional — bila kosong, `lib/session.ts`
 * menurunkannya dari `DATABASE_URL`; alasannya dijelaskan di sana.
 */
export const authSecret = () => pick('AUTH_SECRET', 'SESSION_SECRET', 'NEXTAUTH_SECRET');

/**
 * Kata sandi awal untuk akun yang dibuat oleh seed.
 *
 * Bisa diganti lewat variabel lingkungan justru karena bawaannya tertulis di
 * repositori ini: siapa pun yang membaca kodenya tahu `chl2026`. Mengisi
 * `AUTH_DEFAULT_PASSWORD` sebelum menekan "Siapkan database" membuat kata sandi
 * awal itu hanya diketahui yang mengisinya.
 */
export const DEFAULT_PASSWORD = 'chl2026';
export const authDefaultPassword = () => pick('AUTH_DEFAULT_PASSWORD').value ?? DEFAULT_PASSWORD;

/**
 * Apakah login ditegakkan. **Bawaannya tidak.**
 *
 * Saklarnya eksplisit, dan itu hasil belajar dari versi pertama yang mengikat
 * autentikasi pada keberadaan `DATABASE_URL`. Kelihatannya rapi — akun hidup di
 * Postgres, jadi tanpa Postgres tidak ada yang bisa diperiksa — tapi akibatnya
 * fatal: menyambungkan Neon supaya data bisa *tersimpan* diam-diam juga
 * menyalakan login, sementara belum ada satu pun akun yang dibuat. Layar login
 * menyuruh membuka `/setup`, padahal `/setup` hanya untuk manajer. Tidak ada
 * yang bisa masuk, dan tidak ada jalan untuk membuat akun pertama.
 *
 * Sekarang keduanya dipisah. Menyambungkan database hanya membuat data
 * tersimpan. Login menyala hanya kalau diminta, dan urutannya jadi tidak bisa
 * salah: buat akun dulu selagi aplikasi masih terbuka, baru nyalakan.
 *
 * Nilai yang diterima: `1`, `true`, `ya`, `on` (huruf besar-kecil bebas).
 */
export const AUTH_AKTIF_NAMES = ['AUTH_AKTIF', 'AUTH_ENABLED'];
export const authAktif = () => {
  const { value } = pick(...AUTH_AKTIF_NAMES);
  if (!/^(1|true|ya|on)$/i.test(value ?? '')) return false;
  // Login tanpa tempat menyimpan akun tidak akan pernah bisa dilewati siapa
  // pun. Menyalakannya dalam keadaan itu hanya akan mengunci semua orang di
  // luar, jadi saklarnya diabaikan sampai databasenya ada.
  return Boolean(databaseUrl().value);
};

/** Token baca-tulis Vercel Blob. */
export const blobToken = () => pick('BLOB_READ_WRITE_TOKEN');

/**
 * Kunci API aplikasi. Bila diisi, endpoint yang mengubah data (`/api/setup`)
 * menolak permintaan tanpa header `x-api-key` yang cocok.
 */
export const appApiKey = () => pick('CRM_API_KEY', 'APP_API_KEY', 'API_KEY');

/**
 * Kunci OpenAI — dipakai tombol “Analisis dengan AI” di layar All Leads.
 *
 * `OPEN_AI_API_KEY` ikut dibaca karena mudah sekali salah ketik: nama resmi
 * OpenAI tidak memakai garis bawah setelah `OPEN`, tapi tangan menuliskannya
 * begitu. Menerima keduanya lebih baik daripada gagal diam-diam.
 */
export const openaiKey = () => pick('OPENAI_API_KEY', 'OPEN_AI_API_KEY');

/** Nama yang diterima, untuk ditampilkan saat tidak satu pun terbaca. */
export const OPENAI_KEY_NAMES = ['OPENAI_API_KEY', 'OPEN_AI_API_KEY'];

/**
 * Model yang dipakai untuk analisis.
 *
 * Sengaja bisa diganti lewat variabel lingkungan: daftar model OpenAI berubah
 * lebih cepat daripada kode ini, dan kunci yang berbeda punya akses yang
 * berbeda pula. Bawaannya model kecil yang murah — analisis ini meringkas
 * puluhan baris, bukan menalar berat.
 */
export const openaiModel = () => openaiModelName().value ?? DEFAULT_MODEL;
export const DEFAULT_MODEL = 'gpt-4o-mini';
const openaiModelName = () => pick('OPENAI_MODEL');

/** Apakah Neon terkonfigurasi — dipakai halaman/route untuk memilih sumber data. */
export const hasDatabase = () => Boolean(databaseUrl().value);
export const hasBlob = () => Boolean(blobToken().value);
export const hasOpenAI = () => Boolean(openaiKey().value);

/**
 * Ringkasan aman-untuk-ditampilkan: nama variabel yang terbaca, tapi tidak
 * pernah nilainya. Host database ikut ditampilkan karena berguna untuk
 * memastikan yang tersambung memang proyek Neon yang benar.
 */
export function envSummary() {
  const db = databaseUrl();
  const blob = blobToken();
  const key = appApiKey();
  const openai = openaiKey();

  let dbHost: string | undefined;
  let dbName: string | undefined;
  if (db.value) {
    try {
      const u = new URL(db.value);
      dbHost = u.hostname;
      dbName = u.pathname.replace(/^\//, '') || undefined;
    } catch {
      /* connection string tidak berbentuk URL — biarkan kosong, dilaporkan saat ping */
    }
  }

  return {
    database: { configured: Boolean(db.value), variable: db.from, host: dbHost, name: dbName },
    blob: { configured: Boolean(blob.value), variable: blob.from },
    apiKey: { configured: Boolean(key.value), variable: key.from },
    openai: {
      configured: Boolean(openai.value),
      variable: openai.from,
      model: openaiModel(),
      modelFromEnv: Boolean(openaiModelName().value),
    },
  };
}
