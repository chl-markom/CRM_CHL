'use client';

import { useCallback, useEffect, useState } from 'react';
import type { Cluster, TipeUnit, Unit } from './inventory';

/**
 * Data inventaris untuk ketiga layar Inventory.
 *
 * Satu hook, satu permintaan: Cluster, Unit, dan Availability memandang
 * kumpulan yang sama, jadi jumlah "tersedia" di satu layar tidak boleh berbeda
 * dari layar sebelahnya.
 */
export interface Inventaris {
  clusters: Cluster[];
  tipe: TipeUnit[];
  units: Unit[];
  source: 'neon' | 'placeholder' | null;
  reason: string | null;
  loading: boolean;
  reload: () => Promise<void>;
  /** Menyimpan satu perubahan; mengembalikan pesan galat, atau null bila berhasil. */
  simpan: (body: Record<string, unknown>) => Promise<string | null>;
}

export function useInventory(): Inventaris {
  const [clusters, setClusters] = useState<Cluster[]>([]);
  const [tipe, setTipe] = useState<TipeUnit[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [source, setSource] = useState<'neon' | 'placeholder' | null>(null);
  const [reason, setReason] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    try {
      const r = await fetch('/api/inventory', { cache: 'no-store' });
      const d = (await r.json()) as {
        clusters?: Cluster[];
        tipe?: TipeUnit[];
        units?: Unit[];
        source?: 'neon' | 'placeholder';
        reason?: string;
      };
      setClusters(d.clusters ?? []);
      setTipe(d.tipe ?? []);
      setUnits(d.units ?? []);
      setSource(d.source ?? null);
      setReason(d.reason ?? null);
    } catch (e) {
      setReason(e instanceof Error ? e.message : String(e));
      setSource('placeholder');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const simpan = useCallback(
    async (body: Record<string, unknown>): Promise<string | null> => {
      try {
        const r = await fetch('/api/inventory', {
          method: 'PATCH',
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
    [reload],
  );

  return { clusters, tipe, units, source, reason, loading, reload, simpan };
}
