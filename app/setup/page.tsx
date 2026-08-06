'use client';

import { useCallback, useEffect, useState } from 'react';
import Icon from '@/components/Icon';

/**
 * Layar diagnostik — jawaban atas "apakah Neon, Blob, dan kunci API sudah
 * jalan?". Semuanya diambil dari `/api/health`, yang benar-benar menghubungi
 * tiap layanan, bukan sekadar membaca variabel lingkungan.
 *
 * Tombol "Siapkan database" memanggil `/api/setup` untuk membuat tabel dan
 * mengisi data placeholder Fase 1.
 */

const MUTED = 'color-mix(in srgb, var(--color-text) 55%, transparent)';

interface ServiceState {
  configured?: boolean;
  variable?: string;
  ok?: boolean;
  error?: string;
  latencyMs?: number;
  version?: string;
  host?: string;
  name?: string;
  tables?: string[];
  leadCount?: number;
  customerCount?: number;
  migrated?: boolean;
  count?: number;
  model?: string;
  modelFromEnv?: boolean;
  accepts?: string[];
}

interface Health {
  ok: boolean;
  checkedAt: string;
  services: {
    database: ServiceState;
    blob: ServiceState;
    apiKey: ServiceState;
    openai: ServiceState;
  };
}

type Tone = 'ok' | 'warn' | 'bad';

const TONE: Record<Tone, { ink: string; icon: string; label: string }> = {
  ok: { ink: 'var(--color-accent-700)', icon: 'ph-check-circle', label: 'Siap' },
  warn: { ink: 'var(--color-process-yellow)', icon: 'ph-warning-circle', label: 'Perhatian' },
  bad: { ink: 'var(--color-accent-2-700)', icon: 'ph-x-circle', label: 'Belum jalan' },
};

function Row({
  title,
  tone,
  note,
  detail,
}: {
  title: string;
  tone: Tone;
  note: string;
  detail?: (readonly [string, string])[];
}) {
  const t = TONE[tone];
  return (
    <div style={{ display: 'flex', gap: 12, padding: '16px 0', borderBottom: '1px solid var(--color-divider)' }}>
      <Icon name={t.icon} style={{ fontSize: 20, color: t.ink, flexShrink: 0, marginTop: 1 }} />
      <div style={{ minWidth: 0, flex: 1 }}>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}>
          <span style={{ fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: 15 }}>{title}</span>
          <span style={{ fontSize: 11, letterSpacing: '.1em', textTransform: 'uppercase', color: t.ink }}>
            {t.label}
          </span>
        </div>
        <div style={{ fontSize: 13, marginTop: 4, color: MUTED, wordBreak: 'break-word' }}>{note}</div>
        {detail && detail.length > 0 && (
          <dl
            style={{
              display: 'grid',
              gridTemplateColumns: 'auto 1fr',
              gap: '3px 14px',
              margin: '10px 0 0',
              fontSize: 12.5,
            }}
          >
            {detail.map(([k, v]) => (
              <div key={k} style={{ display: 'contents' }}>
                <dt style={{ color: MUTED }}>{k}</dt>
                <dd style={{ margin: 0, wordBreak: 'break-word' }}>{v}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
    </div>
  );
}

export default function SetupScreen() {
  const [health, setHealth] = useState<Health | null>(null);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<string | null>(null);

  const check = useCallback(async () => {
    setLoading(true);
    setFetchError(null);
    try {
      // `/api/health` membalas 503 saat ada layanan yang mati — itu bukan
      // kegagalan permintaan, jadi bodinya tetap dibaca.
      const r = await fetch('/api/health', { cache: 'no-store' });
      setHealth((await r.json()) as Health);
    } catch (e) {
      setFetchError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void check();
  }, [check]);

  const runSetup = useCallback(async () => {
    setBusy(true);
    setResult(null);
    try {
      const r = await fetch('/api/setup', { method: 'POST' });
      type Seeded = { inserted: number; skipped: boolean };
      const d = (await r.json()) as {
        ok?: boolean;
        error?: string;
        seeded?: { leads: Seeded; customers: Seeded; inventaris: Seeded; operasional: Seeded };
        leadCount?: number;
        customerCount?: number;
      };
      if (!r.ok || !d.ok) {
        setResult(d.error ?? `Gagal (${r.status})`);
      } else {
        // Lead dan customer bisa berbeda nasib: deployment yang sudah pernah
        // di-seed sebelum tabel customer ada akan melewati lead tapi mengisi
        // customer, jadi keduanya dilaporkan terpisah.
        const lapor = (s: Seeded | undefined, nama: string, sudahAda: number) =>
          s?.skipped ? `${sudahAda} ${nama} sudah ada` : `${s?.inserted ?? 0} ${nama} diisi`;
        const bagian = [
          lapor(d.seeded?.leads, 'lead', d.leadCount ?? 0),
          lapor(d.seeded?.customers, 'customer', d.customerCount ?? 0),
          lapor(d.seeded?.inventaris, 'kavling', 0),
          lapor(d.seeded?.operasional, 'pengguna', 0),
        ];
        setResult(`Tabel siap. ${bagian.join(' · ')}. Tidak ada data yang ditimpa.`);
      }
    } catch (e) {
      setResult(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
      void check();
    }
  }, [check]);

  const s = health?.services;

  const dbTone: Tone = !s?.database.configured ? 'bad' : !s.database.ok ? 'bad' : s.database.migrated ? 'ok' : 'warn';
  const dbNote = !s?.database.configured
    ? 'DATABASE_URL belum terbaca. Sambungkan Neon di Vercel → Storage, lalu deploy ulang.'
    : !s.database.ok
      ? (s.database.error ?? 'Tidak bisa terhubung.')
      : s.database.migrated
        ? 'Terhubung dan tabelnya sudah ada.'
        : 'Terhubung. Tabel dibuat sendiri saat data pertama kali dibaca atau disimpan; tombol “Siapkan database” membuatnya sekarang juga sekaligus mengisi data contoh Fase 1.';

  const blobTone: Tone = !s?.blob.configured ? 'bad' : s.blob.ok ? 'ok' : 'bad';
  const blobNote = !s?.blob.configured
    ? 'BLOB_READ_WRITE_TOKEN belum terbaca. Buat Blob store di Vercel → Storage, lalu deploy ulang.'
    : s.blob.ok
      ? 'Terhubung. Gambar yang dijatuhkan ke slot siteplan akan tersimpan permanen.'
      : (s.blob.error ?? 'Tidak bisa terhubung.');

  const keyTone: Tone = s?.apiKey.configured ? 'ok' : 'warn';
  const keyNote = s?.apiKey.configured
    ? 'Aktif untuk panggilan dari luar aplikasi (skrip, curl, integrasi): endpoint tulis mewajibkan header x-api-key. Permintaan dari halaman aplikasi ini sendiri lolos lewat pemeriksaan asal-permintaan — peramban tidak punya tempat aman untuk menyimpan kunci, dan mewajibkannya di sana hanya akan mematikan setiap tombol simpan.'
    : 'Belum diisi. Endpoint tulis hanya dilindungi pemeriksaan asal-permintaan — cukup untuk uji coba, isi CRM_API_KEY sebelum dipakai sungguhan.';

  return (
    <div style={{ maxWidth: 760 }}>
      <p style={{ fontSize: 14, lineHeight: 1.6, color: MUTED, marginTop: 0 }}>
        Status layanan yang dipasang di Vercel. Setiap baris diuji dengan koneksi sungguhan ke
        layanannya, bukan sekadar mengecek variabel lingkungan terisi. Sumber datanya{' '}
        <code>/api/health</code>.
      </p>

      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', margin: '18px 0 6px' }}>
        <button type="button" className="btn btn-secondary" onClick={() => void check()} disabled={loading}>
          <Icon name="ph-arrows-clockwise" />
          {loading ? 'Memeriksa…' : 'Periksa ulang'}
        </button>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => void runSetup()}
          disabled={busy || !s?.database.ok}
          title={s?.database.ok ? undefined : 'Butuh koneksi database yang berhasil'}
        >
          <Icon name="ph-database" />
          {busy ? 'Menyiapkan…' : 'Siapkan database'}
        </button>
      </div>

      {result && (
        <div
          style={{
            fontSize: 13,
            padding: '10px 12px',
            marginTop: 8,
            border: '1px solid var(--color-divider)',
            background: 'color-mix(in srgb, var(--color-accent) 7%, transparent)',
          }}
        >
          {result}
        </div>
      )}

      {fetchError && (
        <div style={{ fontSize: 13, marginTop: 14, color: 'var(--color-accent-2-700)' }}>
          Tidak bisa membaca /api/health: {fetchError}
        </div>
      )}

      {s && (
        <div style={{ marginTop: 18, borderTop: '1px solid var(--color-divider)' }}>
          <Row
            title="Neon · Postgres"
            tone={dbTone}
            note={dbNote}
            detail={[
              ['Variabel', s.database.variable ?? '—'],
              ['Host', s.database.host ?? '—'],
              ['Basis data', s.database.name ?? '—'],
              ['Versi', s.database.version ?? '—'],
              ['Balasan', s.database.latencyMs != null ? `${s.database.latencyMs} ms` : '—'],
              ['Tabel', s.database.tables?.length ? s.database.tables.join(', ') : '—'],
              ['Lead tersimpan', s.database.leadCount != null ? String(s.database.leadCount) : '—'],
              [
                'Customer tersimpan',
                s.database.customerCount != null ? String(s.database.customerCount) : '—',
              ],
            ]}
          />
          <Row
            title="Vercel Blob"
            tone={blobTone}
            note={blobNote}
            detail={[
              ['Variabel', s.blob.variable ?? '—'],
              ['Berkas di crm/', s.blob.count != null ? String(s.blob.count) : '—'],
              ['Balasan', s.blob.latencyMs != null ? `${s.blob.latencyMs} ms` : '—'],
            ]}
          />
          <Row
            title="Kunci API aplikasi"
            tone={keyTone}
            note={keyNote}
            detail={[['Variabel', s.apiKey.variable ?? '—']]}
          />
          <Row
            title="OpenAI"
            tone={s.openai.configured ? 'ok' : 'bad'}
            note={
              s.openai.configured
                ? 'Tombol “Analisis dengan AI” di layar All Leads aktif. Kunci tidak diuji di sini — menguji berarti membayar token setiap kali halaman ini dibuka; kunci yang salah ketahuan saat tombolnya ditekan.'
                : `Tidak ada yang terbaca. Periksa ejaan nama variabelnya di Vercel → Settings → Environment Variables, lalu deploy ulang — variabel baru hanya ikut pada build berikutnya.`
            }
            detail={[
              ['Variabel terbaca', s.openai.variable ?? '—'],
              ['Nama yang diterima', (s.openai.accepts ?? []).join(' · ') || '—'],
              ['Model', s.openai.model ?? '—'],
              ['Asal model', s.openai.modelFromEnv ? 'OPENAI_MODEL' : 'bawaan aplikasi'],
            ]}
          />
        </div>
      )}

      {health && (
        <p style={{ fontSize: 12, color: MUTED, marginTop: 16 }}>
          Diperiksa {new Date(health.checkedAt).toLocaleString('id-ID')}
        </p>
      )}
    </div>
  );
}
