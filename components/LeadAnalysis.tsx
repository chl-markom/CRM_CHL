'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Icon from './Icon';

/**
 * Analisis lead dengan AI, ditampilkan sambil mengalir.
 *
 * `POST /api/leads/analyze` membalas teks polos yang bertambah sedikit demi
 * sedikit, jadi layar ini membaca potongannya dan menambahkannya ke state —
 * hasilnya tampak seperti sedang diketik, tanpa perlu polling atau websocket.
 *
 * Hook dan panelnya dipisah supaya layar All Leads bisa menaruh tombolnya di
 * dalam baris tindakan dan panelnya di bawah baris itu.
 */

const MUTED = 'color-mix(in srgb, var(--color-text) 55%, transparent)';

export interface LeadAnalysis {
  text: string;
  streaming: boolean;
  error: string | null;
  /** Belum pernah dijalankan — panel disembunyikan sepenuhnya. */
  idle: boolean;
  run: () => void;
  stop: () => void;
  dismiss: () => void;
}

export function useLeadAnalysis(): LeadAnalysis {
  const [text, setText] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [idle, setIdle] = useState(true);
  const abort = useRef<AbortController | null>(null);

  // Membatalkan permintaan yang masih berjalan bila pengguna meninggalkan layar.
  useEffect(() => () => abort.current?.abort(), []);

  const stop = useCallback(() => {
    abort.current?.abort();
    abort.current = null;
    setStreaming(false);
  }, []);

  const dismiss = useCallback(() => {
    stop();
    setIdle(true);
    setText('');
    setError(null);
  }, [stop]);

  const run = useCallback(() => {
    abort.current?.abort();
    const controller = new AbortController();
    abort.current = controller;

    setIdle(false);
    setText('');
    setError(null);
    setStreaming(true);

    void (async () => {
      try {
        const res = await fetch('/api/leads/analyze', {
          method: 'POST',
          signal: controller.signal,
        });

        if (!res.ok) {
          // Galat sebelum aliran dimulai masih berbentuk JSON.
          const data = (await res.json().catch(() => null)) as { error?: string } | null;
          setError(data?.error ?? `Analisis gagal (${res.status})`);
          return;
        }
        if (!res.body) {
          setError('Peramban ini tidak mendukung respons mengalir.');
          return;
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          // `stream: true` menahan potongan karakter multi-byte yang terbelah
          // di batas chunk — tanpa itu huruf beraksen bisa muncul rusak.
          const piece = decoder.decode(value, { stream: true });
          if (piece) setText((prev) => prev + piece);
        }
      } catch (e) {
        // Pembatalan oleh pengguna bukan galat.
        if ((e as Error)?.name !== 'AbortError') {
          setError(e instanceof Error ? e.message : String(e));
        }
      } finally {
        if (abort.current === controller) abort.current = null;
        setStreaming(false);
      }
    })();
  }, []);

  return { text, streaming, error, idle, run, stop, dismiss };
}

/* — penyaji — */

type Line = { kind: 'heading' | 'bullet' | 'para'; text: string };

/**
 * Penyaji seadanya untuk keluaran model: hanya judul `## ` dan butir `- `,
 * yang memang satu-satunya struktur yang diminta prompt. Sengaja tidak memakai
 * pustaka Markdown — teks yang setengah jadi selama mengalir akan membuat
 * parser sungguhan tersedak, sedangkan ini menyajikan apa pun yang sudah tiba.
 */
function parse(text: string): Line[] {
  return text.split('\n').flatMap<Line>((raw) => {
    const line = raw.trimEnd();
    if (!line.trim()) return [];
    if (line.startsWith('## ')) return [{ kind: 'heading', text: line.slice(3).trim() }];
    if (line.startsWith('- ')) return [{ kind: 'bullet', text: line.slice(2).trim() }];
    return [{ kind: 'para', text: line.trim() }];
  });
}

function Caret() {
  return (
    <span
      aria-hidden
      style={{
        display: 'inline-block',
        width: '0.5em',
        marginLeft: 2,
        borderBottom: '2px solid var(--color-accent)',
        animation: 'caretBlink 1s step-end infinite',
        verticalAlign: 'baseline',
      }}
    />
  );
}

export function LeadAnalysisPanel({ state }: { state: LeadAnalysis }) {
  const { text, streaming, error, idle, stop, run, dismiss } = state;
  const lines = parse(text);

  if (idle) return null;

  return (
    <section
      aria-live="polite"
      aria-busy={streaming}
      style={{
        marginBottom: 18,
        border: '1px solid var(--color-divider)',
        borderLeft: '3px solid var(--color-accent)',
        background: 'var(--color-surface)',
      }}
    >
      <header
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          padding: '10px 14px',
          borderBottom: lines.length || error ? '1px solid var(--color-divider)' : 'none',
        }}
      >
        <Icon name="ph-sparkle" style={{ fontSize: 16, color: 'var(--color-accent)' }} />
        <span
          style={{
            fontSize: 11,
            letterSpacing: '.1em',
            textTransform: 'uppercase',
            color: MUTED,
          }}
        >
          Analisis AI
        </span>
        {streaming && <span style={{ fontSize: 12, color: MUTED }}>menulis…</span>}

        <span style={{ marginLeft: 'auto', display: 'flex', gap: 6 }}>
          {streaming ? (
            <button type="button" className="btn btn-ghost" style={{ fontSize: 12.5 }} onClick={stop}>
              Hentikan
            </button>
          ) : (
            <button type="button" className="btn btn-ghost" style={{ fontSize: 12.5 }} onClick={run}>
              <Icon name="ph-arrows-clockwise" style={{ fontSize: 13 }} />
              Ulangi
            </button>
          )}
          <button
            type="button"
            className="btn btn-ghost"
            style={{ fontSize: 12.5, color: MUTED }}
            onClick={dismiss}
            aria-label="Tutup analisis"
          >
            Tutup
          </button>
        </span>
      </header>

      {error && (
        <p style={{ margin: 0, padding: '14px', fontSize: 13, color: 'var(--color-accent-2-700)' }}>
          {error}
        </p>
      )}

      {(lines.length > 0 || streaming) && (
        <div style={{ padding: '4px 14px 16px' }}>
          {lines.map((line, i) => {
            const last = i === lines.length - 1;
            const caret = streaming && last ? <Caret /> : null;

            if (line.kind === 'heading') {
              return (
                <h4
                  key={i}
                  style={{
                    margin: '16px 0 6px',
                    fontSize: 13.5,
                    letterSpacing: '.02em',
                    fontFamily: 'var(--font-heading)',
                  }}
                >
                  {line.text}
                  {caret}
                </h4>
              );
            }
            if (line.kind === 'bullet') {
              return (
                <div
                  key={i}
                  style={{
                    display: 'flex',
                    gap: 8,
                    fontSize: 13.5,
                    lineHeight: 1.55,
                    margin: '5px 0',
                  }}
                >
                  <span aria-hidden style={{ color: 'var(--color-accent)', flexShrink: 0 }}>
                    ·
                  </span>
                  <span>
                    {line.text}
                    {caret}
                  </span>
                </div>
              );
            }
            return (
              <p key={i} style={{ margin: '6px 0', fontSize: 13.5, lineHeight: 1.55 }}>
                {line.text}
                {caret}
              </p>
            );
          })}

          {/* Jeda sebelum token pertama tiba. */}
          {lines.length === 0 && streaming && (
            <p style={{ margin: '10px 0', fontSize: 13.5, color: MUTED }}>
              Membaca lead
              <Caret />
            </p>
          )}
        </div>
      )}
    </section>
  );
}
