'use client';

import { useState } from 'react';
import { useAkun } from '@/lib/akun';

/**
 * Layar masuk — sekaligus pembuatan akun pertama.
 *
 * Keduanya di satu tempat karena keduanya adalah keadaan yang sama dari sudut
 * pandang orang yang membukanya: aplikasi belum bisa dipakai, dan ini yang
 * harus dilakukan supaya bisa. Yang membedakan hanya apakah aplikasinya sudah
 * punya akun sama sekali.
 */

const MUTED = 'color-mix(in srgb, var(--color-text) 55%, transparent)';
const FAINT = 'color-mix(in srgb, var(--color-text) 40%, transparent)';

const isian: React.CSSProperties = {
  width: '100%',
  padding: '9px 11px',
  fontSize: 14,
  fontFamily: 'var(--font-body)',
  background: 'var(--color-surface)',
  color: 'var(--color-text)',
  border: '1px solid var(--color-divider)',
  borderRadius: 2,
  boxSizing: 'border-box',
};

const label: React.CSSProperties = {
  display: 'block',
  fontSize: 11,
  letterSpacing: '.1em',
  textTransform: 'uppercase',
  color: FAINT,
  marginBottom: 5,
};

export default function Masuk({
  adaAkun,
  galat: galatMuat,
}: {
  adaAkun: boolean | null;
  galat: string | null;
}) {
  const { muatUlang } = useAkun();
  // `null` berarti tidak bisa dipastikan — database sedang tidak menjawab.
  // Menawarkan pembuatan akun pertama dalam keadaan itu akan menyesatkan:
  // akunnya mungkin sudah ada, hanya tidak terbaca dari sini.
  const takPasti = adaAkun === null;
  const pertama = adaAkun === false;

  const [nama, setNama] = useState('');
  const [email, setEmail] = useState('');
  const [sandi, setSandi] = useState('');
  const [busy, setBusy] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);

  async function kirim(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setGalat(null);
    try {
      const r = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(
          pertama ? { aksi: 'akun-pertama', nama, email, sandi } : { aksi: 'masuk', email, sandi },
        ),
      });
      const d = (await r.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
      if (!r.ok || !d?.ok) {
        setGalat(d?.error ?? `Gagal (${r.status})`);
        return;
      }
      // Memuat ulang keadaan akun akan membuat shell menggambar aplikasinya.
      await muatUlang();
    } catch (err) {
      setGalat(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'grid',
        placeItems: 'center',
        padding: '32px 18px',
        background: 'var(--color-surface)',
        color: 'var(--color-text)',
        fontFamily: 'var(--font-body)',
      }}
    >
      <form
        onSubmit={kirim}
        style={{
          width: '100%',
          maxWidth: 360,
          padding: '30px 28px',
          background: 'var(--color-bg)',
          border: '1px solid var(--color-divider)',
          boxShadow: 'var(--shadow-md)',
        }}
      >
        <div style={{ textAlign: 'center', marginBottom: 22 }}>
          <div style={{ fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: 21 }}>
            Rumah <span style={{ color: 'var(--color-accent)' }}>CRM</span>
          </div>
          <div
            style={{
              fontSize: 9,
              letterSpacing: '.18em',
              textTransform: 'uppercase',
              color: FAINT,
              marginTop: 3,
            }}
          >
            Sales &amp; Marketing
          </div>
        </div>

        {pertama && (
          <p style={{ fontSize: 12.5, color: MUTED, margin: '0 0 18px', lineHeight: 1.55 }}>
            Aplikasi ini belum punya akun. Yang pertama dibuat berperan <b>CEO</b> — dari sana
            seluruh akun lain bisa dibuat. Setelah akun pertama ada, layar ini tidak muncul lagi.
          </p>
        )}

        {takPasti && (
          <p
            style={{
              fontSize: 12.5,
              lineHeight: 1.55,
              margin: '0 0 16px',
              padding: '10px 12px',
              border: '1px solid var(--color-divider)',
              background: 'color-mix(in srgb, var(--color-process-yellow) 14%, transparent)',
              color: MUTED,
            }}
          >
            Database belum bisa dihubungi, jadi daftar akun tidak terbaca dari sini. Masuk masih
            bisa dicoba — kalau tetap gagal, periksa sambungan Neon di{' '}
            <a href="/setup" style={{ color: 'inherit' }}>
              status layanan
            </a>
            .
            {galatMuat && (
              <span style={{ display: 'block', marginTop: 5, color: FAINT, fontSize: 11.5 }}>
                {galatMuat}
              </span>
            )}
          </p>
        )}

        {galat && (
          <p
            role="alert"
            style={{
              fontSize: 12.5,
              lineHeight: 1.5,
              margin: '0 0 14px',
              padding: '9px 11px',
              border: '1px solid var(--color-accent-2)',
              background: 'var(--color-accent-2-100)',
              color: 'var(--color-accent-2-800)',
            }}
          >
            {galat}
          </p>
        )}

        {pertama && (
          <div style={{ marginBottom: 14 }}>
            <label htmlFor="nama" style={label}>
              Nama
            </label>
            <input
              id="nama"
              required
              autoComplete="name"
              value={nama}
              onChange={(e) => setNama(e.target.value)}
              style={isian}
            />
          </div>
        )}

        <div style={{ marginBottom: 14 }}>
          <label htmlFor="email" style={label}>
            Email
          </label>
          <input
            id="email"
            type="email"
            required
            autoComplete="username"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            style={isian}
          />
        </div>

        <div style={{ marginBottom: 18 }}>
          <label htmlFor="sandi" style={label}>
            Kata sandi
          </label>
          <input
            id="sandi"
            type="password"
            required
            autoComplete={pertama ? 'new-password' : 'current-password'}
            value={sandi}
            onChange={(e) => setSandi(e.target.value)}
            style={isian}
          />
          {pertama && (
            <p style={{ fontSize: 11.5, color: FAINT, margin: '6px 0 0', lineHeight: 1.5 }}>
              Minimal 10 karakter, memuat huruf dan angka.
            </p>
          )}
        </div>

        <button
          type="submit"
          className="btn btn-primary"
          disabled={busy}
          style={{ width: '100%', justifyContent: 'center', padding: '9px', fontSize: 14 }}
        >
          {busy ? 'Sebentar…' : pertama ? 'Buat akun & masuk' : 'Masuk'}
        </button>

        {!pertama && (
          <p style={{ fontSize: 11.5, color: FAINT, textAlign: 'center', margin: '14px 0 0', lineHeight: 1.5 }}>
            Lupa kata sandi? Hubungi atasan langsung Anda — ia yang bisa mengaturnya ulang.
          </p>
        )}
      </form>
    </div>
  );
}
