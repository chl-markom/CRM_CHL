'use client';

import { useActionState } from 'react';
import { useFormStatus } from 'react-dom';
import { aksiGantiKataSandi, type StatusGanti } from './actions';
import { PANJANG_MIN } from '@/lib/password-batas';
import Icon from '@/components/Icon';

const AWAL: StatusGanti = { pesan: '', berhasil: false };

function Tombol() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="btn btn-primary" disabled={pending} style={{ marginTop: 18 }}>
      {pending ? 'Menyimpan…' : 'Ganti kata sandi'}
    </button>
  );
}

export default function FormGanti() {
  const [status, kirim] = useActionState(aksiGantiKataSandi, AWAL);

  return (
    <form action={kirim} noValidate style={{ maxWidth: 380 }}>
      <div className="field" style={{ marginBottom: 14 }}>
        <label htmlFor="lama">Kata sandi sekarang</label>
        <input id="lama" name="lama" type="password" className="input" autoComplete="current-password" required />
      </div>

      <div className="field" style={{ marginBottom: 14 }}>
        <label htmlFor="baru">Kata sandi baru</label>
        <input
          id="baru"
          name="baru"
          type="password"
          className="input"
          autoComplete="new-password"
          minLength={PANJANG_MIN}
          required
        />
        <span style={{ fontSize: 12, color: 'color-mix(in srgb, var(--color-text) 55%, transparent)' }}>
          Minimal {PANJANG_MIN} karakter.
        </span>
      </div>

      <div className="field">
        <label htmlFor="ulangi">Ulangi kata sandi baru</label>
        <input id="ulangi" name="ulangi" type="password" className="input" autoComplete="new-password" required />
      </div>

      {status.pesan && (
        <p
          role="status"
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            gap: 8,
            margin: '16px 0 0',
            padding: '10px 12px',
            fontSize: 13,
            lineHeight: 1.45,
            color: status.berhasil ? 'var(--color-text)' : 'var(--color-accent-2-700)',
            border: `1px solid ${
              status.berhasil
                ? 'var(--color-divider)'
                : 'color-mix(in srgb, var(--color-accent-2-700) 30%, transparent)'
            }`,
            borderRadius: 2,
          }}
        >
          <Icon
            name={status.berhasil ? 'ph-check-circle' : 'ph-warning-circle'}
            style={{
              fontSize: 17,
              flex: 'none',
              marginTop: 1,
              color: status.berhasil ? 'var(--color-accent)' : 'inherit',
            }}
          />
          {status.pesan}
        </p>
      )}

      <Tombol />
    </form>
  );
}
