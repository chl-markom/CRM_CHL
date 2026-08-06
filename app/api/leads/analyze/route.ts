/**
 * Analisis lead — POST /api/leads/analyze
 *
 * Menyalurkan hasil analisis sebagai teks polos begitu OpenAI mengeluarkannya,
 * supaya layar bisa menampilkannya huruf demi huruf alih-alih menunggu satu
 * respons utuh. Bukan JSON: badan responsnya memang untuk dibaca sambil
 * mengalir, dan `text/plain` membuat sisi peramban sesederhana membaca
 * potongan dari `response.body`.
 */

import { NextResponse } from 'next/server';
import { checkSameOrigin } from '@/lib/api-guard';
import { hasDatabase, hasOpenAI, OPENAI_KEY_NAMES } from '@/lib/env';
import { listLeads } from '@/lib/db';
import { LEADS, type Lead } from '@/lib/data';
import { streamAnalysis } from '@/lib/analyze';

export const dynamic = 'force-dynamic';
/** Analisis panjang bisa lewat batas 10 detik bawaan Vercel. */
export const maxDuration = 60;

/** Sumber lead yang sama dengan `GET /api/leads`, termasuk kemunduran ke placeholder. */
async function loadLeads(): Promise<{ leads: Lead[]; source: 'neon' | 'placeholder' }> {
  if (!hasDatabase()) return { leads: LEADS, source: 'placeholder' };
  try {
    const rows = await listLeads();
    // Database tersambung tapi masih kosong — data contoh lebih berguna untuk
    // dianalisis daripada tabel nol baris.
    if (rows.length === 0) return { leads: LEADS, source: 'placeholder' };
    return { leads: rows, source: 'neon' };
  } catch {
    return { leads: LEADS, source: 'placeholder' };
  }
}

export async function POST(req: Request) {
  // Hanya pemeriksaan asal-permintaan, sama seperti unggah gambar: tombolnya
  // ditekan dari peramban, yang tidak bisa membawa kunci rahasia. Yang menahan
  // penyalahgunaan di sini adalah batas `max_tokens` dan ukuran tabel di bawah.
  const allowed = checkSameOrigin(req);
  if (!allowed.ok) {
    return NextResponse.json({ ok: false, error: allowed.message }, { status: allowed.status });
  }
  if (!hasOpenAI()) {
    return NextResponse.json(
      {
        ok: false,
        error: `Kunci OpenAI tidak terbaca. Nama yang dicari: ${OPENAI_KEY_NAMES.join(' atau ')}. Buka /setup untuk memeriksanya.`,
      },
      { status: 503 },
    );
  }

  const { leads, source } = await loadLeads();
  if (leads.length === 0) {
    return NextResponse.json({ ok: false, error: 'Belum ada lead untuk dianalisis.' }, { status: 422 });
  }

  // Membatasi biaya per penekanan tombol; 200 baris sudah jauh melebihi yang
  // muat dibaca sekali duduk.
  const sample = leads.slice(0, 200);

  const pieces = streamAnalysis({ leads: sample, source, signal: req.signal });

  // Menarik potongan pertama sebelum membalas, supaya kegagalan yang terjadi di
  // awal — kunci ditolak, model tidak dikenal, kuota habis — keluar sebagai
  // status HTTP dan pesan galat sungguhan. Begitu header terkirim, status tidak
  // bisa diubah lagi dan galat hanya bisa disisipkan ke dalam teks analisis,
  // yang membuatnya tampak seperti temuan padahal bukan.
  let first: string;
  try {
    const opening = await pieces.next();
    if (opening.done) {
      return NextResponse.json(
        { ok: false, error: 'Model tidak mengembalikan apa pun.' },
        { status: 502 },
      );
    }
    first = opening.value;
  } catch (e) {
    if (req.signal.aborted) return new Response(null, { status: 499 });
    return NextResponse.json(
      { ok: false, error: e instanceof Error ? e.message : String(e) },
      { status: 502 },
    );
  }

  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        controller.enqueue(encoder.encode(first));
        for await (const piece of pieces) {
          controller.enqueue(encoder.encode(piece));
        }
      } catch (e) {
        // Header sudah terkirim, jadi status HTTP tidak bisa diubah lagi —
        // galat disampaikan di dalam aliran supaya tetap terlihat pengguna.
        if (!req.signal.aborted) {
          const msg = e instanceof Error ? e.message : String(e);
          controller.enqueue(encoder.encode(`\n\n## Analisis terputus\n- ${msg}`));
        }
      } finally {
        controller.close();
      }
    },
  });

  return new Response(body, {
    headers: {
      'content-type': 'text/plain; charset=utf-8',
      'cache-control': 'no-store',
      // Mencegah proxy menahan respons sampai penuh — tanpa ini efek mengetiknya hilang.
      'x-accel-buffering': 'no',
      'x-lead-source': source,
      'x-lead-count': String(sample.length),
    },
  });
}
