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

/** Token baca-tulis Vercel Blob. */
export const blobToken = () => pick('BLOB_READ_WRITE_TOKEN');

/**
 * Kunci API aplikasi. Bila diisi, endpoint yang mengubah data (`/api/setup`)
 * menolak permintaan tanpa header `x-api-key` yang cocok.
 */
export const appApiKey = () => pick('CRM_API_KEY', 'APP_API_KEY', 'API_KEY');

/** Kunci penyedia model, dilaporkan di health check tapi belum dipakai fitur apa pun. */
export const providerKey = () => pick('ANTHROPIC_API_KEY', 'OPENAI_API_KEY', 'GOOGLE_API_KEY');

/** Apakah Neon terkonfigurasi — dipakai halaman/route untuk memilih sumber data. */
export const hasDatabase = () => Boolean(databaseUrl().value);
export const hasBlob = () => Boolean(blobToken().value);

/**
 * Ringkasan aman-untuk-ditampilkan: nama variabel yang terbaca, tapi tidak
 * pernah nilainya. Host database ikut ditampilkan karena berguna untuk
 * memastikan yang tersambung memang proyek Neon yang benar.
 */
export function envSummary() {
  const db = databaseUrl();
  const blob = blobToken();
  const key = appApiKey();
  const provider = providerKey();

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
    providerKey: { configured: Boolean(provider.value), variable: provider.from },
  };
}
