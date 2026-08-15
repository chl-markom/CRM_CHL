'use client';

import { useActionState } from 'react';
import { useFormStatus } from 'react-dom';
import { aksiMasuk, type StatusForm } from './actions';
import Icon from '@/components/Icon';

const AWAL: StatusForm = { pesan: '' };

/**
 * Tombol kirim dengan keadaan "sedang memeriksa".
 *
 * Dipisah jadi komponen sendiri karena `useFormStatus` hanya melaporkan form
 * di atasnya — dipanggil di komponen yang sama dengan `<form>`, ia selalu
 * menjawab `pending: false`.
 *
 * Kata sandi discrypt di server, dan itu memang dibuat lambat — sepersekian
 * detik yang tanpa penanda ini terlihat seperti tombol yang tidak bereaksi.
 */
function TombolMasuk() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="btn btn-primary btn-block" disabled={pending} style={{ marginTop: 18 }}>
      {pending ? 'Memeriksa…' : 'Masuk'}
    </button>
  );
}

export default function FormMasuk({ next }: { next: string }) {
  const [status, kirim] = useActionState(aksiMasuk, AWAL);

  return (
    <form action={kirim} noValidate>
      <input type="hidden" name="next" value={next} />

      <div className="field" style={{ marginBottom: 14 }}>
        <label htmlFor="username">Username</label>
        <input
          id="username"
          name="username"
          className="input"
          autoComplete="username"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          autoFocus
          required
        />
      </div>

      <div className="field">
        <label htmlFor="kataSandi">Kata sandi</label>
        <input
          id="kataSandi"
          name="kataSandi"
          type="password"
          className="input"
          autoComplete="current-password"
          required
        />
      </div>

      {status.pesan && (
        <p
          role="alert"
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            gap: 8,
            margin: '16px 0 0',
            padding: '10px 12px',
            fontSize: 13,
            lineHeight: 1.45,
            color: 'var(--color-accent-2-700)',
            background: 'color-mix(in srgb, var(--color-accent-2-700) 8%, transparent)',
            border: '1px solid color-mix(in srgb, var(--color-accent-2-700) 30%, transparent)',
            borderRadius: 2,
          }}
        >
          <Icon name="ph-warning-circle" style={{ fontSize: 17, flex: 'none', marginTop: 1 }} />
          {status.pesan}
        </p>
      )}

      <TombolMasuk />
    </form>
  );
}
