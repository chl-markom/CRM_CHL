/**
 * Analisis lead dengan OpenAI.
 *
 * Dipakai `POST /api/leads/analyze`, yang menyalurkan keluarannya ke layar
 * All Leads sepotong demi sepotong. Modul ini server-only — jangan pernah
 * mengimpornya dari komponen klien, karena membawa kunci API.
 */

import OpenAI from 'openai';
import { openaiKey, openaiModel } from './env';
import type { Lead } from './data';

export class OpenAINotConfiguredError extends Error {
  constructor() {
    super('OPENAI_API_KEY belum diisi — pasang di Vercel → Settings → Environment Variables.');
    this.name = 'OpenAINotConfiguredError';
  }
}

let cached: { key: string; client: OpenAI } | null = null;

function client(): OpenAI {
  const { value } = openaiKey();
  if (!value) throw new OpenAINotConfiguredError();
  if (cached?.key !== value) cached = { key: value, client: new OpenAI({ apiKey: value }) };
  return cached.client;
}

/* — penyusunan prompt — */

/**
 * Menyamarkan nomor HP sebelum dikirim keluar.
 *
 * Analisis ini tidak butuh nomor yang bisa dihubungi — cukup tahu bahwa lead
 * punya kontak. Data placeholder Fase 1 memang sudah tersamar, tetapi data
 * sungguhan di Neon tidak, dan lead ini orang betulan. Menyamarkannya di sini
 * berarti nomor pelanggan tidak pernah meninggalkan server.
 */
function maskPhone(hp: string): string {
  const digits = hp.replace(/\D/g, '');
  if (digits.length < 4) return '••••';
  return `${digits.slice(0, 4)}••••${digits.slice(-2)}`;
}

/** Satu baris per lead — CSV lebih hemat token daripada JSON untuk tabel selebar ini. */
function toTable(leads: Lead[]): string {
  const header = 'nama|kontak|sumber|cluster|budget|skor|status|sales|masuk|aktivitas_terakhir';
  const rows = leads.map((l) =>
    [
      l.nama,
      maskPhone(l.hp),
      l.sumber,
      l.cluster,
      l.budget,
      String(l.skor),
      l.status,
      l.sales,
      l.masuk,
      l.last,
    ].join('|'),
  );
  return [header, ...rows].join('\n');
}

const SYSTEM = `Anda analis penjualan properti berpengalaman di sebuah pengembang perumahan Indonesia.
Anda membaca tabel lead dan memberi supervisor sales bacaan yang bisa langsung ditindaklanjuti.

Aturan menulis:
- Bahasa Indonesia, lugas, tanpa basa-basi pembuka.
- Sebut nama lead dan angkanya. "Ibu D skor 91 mandek 3 jam" berguna; "beberapa lead perlu perhatian" tidak.
- Prioritaskan yang mendesak dan berisiko hilang di atas yang enak dibaca.
- Bila datanya tidak cukup untuk suatu kesimpulan, katakan begitu — jangan mengarang angka,
  tanggal, atau riwayat yang tidak ada di tabel.

Format keluaran, persis empat bagian dengan judul berikut:
## Tindakan hari ini
## Risiko
## Pola yang terlihat
## Catatan data

Di tiap bagian pakai butir "- ". Maksimal empat butir per bagian, satu sampai dua kalimat per butir.
Bagian "Catatan data" berisi keterbatasan analisis ini — misalnya kolom yang tidak tersedia,
jumlah lead yang terbaca, atau hal yang tidak bisa disimpulkan dari tabel.
Jangan menulis apa pun di luar keempat bagian itu.`;

function userPrompt(leads: Lead[], source: 'neon' | 'placeholder'): string {
  const catatanSumber =
    source === 'placeholder'
      ? 'Tabel ini data contoh Fase 1, bukan lead sungguhan. Sebutkan itu di bagian "Catatan data".'
      : 'Tabel ini lead sungguhan dari database.';

  return `${catatanSumber}
Jumlah lead terbaca: ${leads.length}.
Skor 75 ke atas = Hot, 50–74 = Hangat, di bawah 50 = Dingin.
Sales bertanda "—" berarti lead belum di-assign.

Tabel lead (dipisah tanda "|"):
${toTable(leads)}`;
}

/* — pemanggilan — */

export interface AnalyzeOptions {
  leads: Lead[];
  source: 'neon' | 'placeholder';
  /** Dibatalkan saat peramban menutup koneksi, supaya token tidak terus ditagih. */
  signal?: AbortSignal;
}

/**
 * Membuka aliran analisis. Mengembalikan potongan teks apa adanya — pemanggil
 * yang memutuskan cara menyalurkannya.
 */
export async function* streamAnalysis({
  leads,
  source,
  signal,
}: AnalyzeOptions): AsyncGenerator<string> {
  const stream = await client().chat.completions.create(
    {
      model: openaiModel(),
      stream: true,
      // Analisis harus stabil antar-pemanggilan: supervisor yang menekan tombol
      // dua kali untuk data yang sama tidak boleh mendapat prioritas berbeda.
      temperature: 0.3,
      max_tokens: 900,
      messages: [
        { role: 'system', content: SYSTEM },
        { role: 'user', content: userPrompt(leads, source) },
      ],
    },
    { signal },
  );

  for await (const chunk of stream) {
    const text = chunk.choices[0]?.delta?.content;
    if (text) yield text;
  }
}
