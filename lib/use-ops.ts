'use client';

import { useCallback, useEffect, useState } from 'react';

/**
 * Baris untuk lima tabel operasional kecil (tasks, users, settings, campaigns,
 * automations). Bentuknya sengaja longgar: kolomnya berbeda per tabel, dan
 * mengetatkannya di sini hanya memindahkan penegasan tipe ke tiap layar.
 */
export type OpsRow = Record<string, unknown> & { id?: number };

export interface Ops {
  rows: OpsRow[];
  source: 'neon' | 'placeholder' | null;
  reason: string | null;
  loading: boolean;
  reload: () => Promise<void>;
  simpan: (metode: 'POST' | 'PATCH', body: Record<string, unknown>) => Promise<string | null>;
}

export function useOps(tabel: string): Ops {
  const [rows, setRows] = useState<OpsRow[]>([]);
  const [source, setSource] = useState<'neon' | 'placeholder' | null>(null);
  const [reason, setReason] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    try {
      const r = await fetch(`/api/ops?tabel=${tabel}`, { cache: 'no-store' });
      const d = (await r.json()) as { rows?: OpsRow[]; source?: 'neon' | 'placeholder'; reason?: string };
      setRows(d.rows ?? []);
      setSource(d.source ?? null);
      setReason(d.reason ?? null);
    } catch (e) {
      setReason(e instanceof Error ? e.message : String(e));
      setSource('placeholder');
    } finally {
      setLoading(false);
    }
  }, [tabel]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const simpan = useCallback(
    async (metode: 'POST' | 'PATCH', body: Record<string, unknown>): Promise<string | null> => {
      try {
        const r = await fetch(`/api/ops?tabel=${tabel}`, {
          method: metode,
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(body),
        });
        const d = (await r.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
        if (!r.ok || !d?.ok) return d?.error ?? `Gagal menyimpan (${r.status})`;
        await reload();
        return null;
      } catch (e) {
        return e instanceof Error ? e.message : String(e);
      }
    },
    [tabel, reload],
  );

  return { rows, source, reason, loading, reload, simpan };
}
