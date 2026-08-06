'use client';

import { useState } from 'react';
import { useApp } from '@/lib/app-state';
import Icon from '@/components/Icon';

/** Every list has three states besides "has content" (PRD §7). */
export default function StatesScreen() {
  const { setDialog, flash } = useApp();
  const [demo, setDemo] = useState<'empty' | 'load' | 'err'>('empty');

  return (
    <div style={{ maxWidth: 1040 }}>
      <p style={{ fontSize: 13.5, color: 'color-mix(in srgb, var(--color-text) 65%, transparent)' }}>
        Setiap daftar punya tiga keadaan selain “ada isinya”. Tekan tombol di bawah untuk melihatnya pada tabel All
        Leads.
      </p>

      <div className="seg" style={{ margin: '16px 0 26px' }}>
        <label className="seg-opt">
          <input type="radio" name="demo" checked={demo === 'empty'} onChange={() => setDemo('empty')} />
          Empty
        </label>
        <label className="seg-opt">
          <input type="radio" name="demo" checked={demo === 'load'} onChange={() => setDemo('load')} />
          Loading
        </label>
        <label className="seg-opt">
          <input type="radio" name="demo" checked={demo === 'err'} onChange={() => setDemo('err')} />
          Error
        </label>
      </div>

      <div style={{ border: '1px solid var(--color-divider)', padding: 30, minHeight: 320, display: 'grid', placeItems: 'center' }}>
        {demo === 'empty' && (
          <div style={{ textAlign: 'center', maxWidth: 380 }}>
            <Icon name="ph-users-three" style={{ fontSize: 40, color: 'var(--color-accent)' }} />
            <h4 style={{ margin: '14px 0 6px' }}>Belum ada lead yang cocok</h4>
            <p style={{ fontSize: 13.5, color: 'color-mix(in srgb, var(--color-text) 60%, transparent)' }}>
              Tidak ada lead pada kombinasi filter ini. Longgarkan filter, atau tambahkan lead baru secara manual.
            </p>
            {/* An empty state always offers the next action. */}
            <div style={{ display: 'flex', gap: 8, justifyContent: 'center', marginTop: 16 }}>
              <button
                type="button"
                onClick={() => flash('Form tambah lead — deteksi duplikat nomor HP aktif')}
                className="btn btn-primary"
              >
                Tambah lead
              </button>
              <button type="button" onClick={() => flash('Filter direset')} className="btn btn-secondary">
                Reset filter
              </button>
            </div>
          </div>
        )}

        {demo === 'load' && (
          <div style={{ width: '100%' }}>
            {[1, 2, 3, 4, 5, 6].map((sk) => (
              <div
                key={sk}
                style={{
                  display: 'flex',
                  gap: 14,
                  padding: '13px 0',
                  borderBottom: '1px solid color-mix(in srgb, var(--color-text) 8%, transparent)',
                  animation: 'shimmer 1.4s ease-in-out infinite',
                }}
              >
                <span style={{ width: 150, height: 13, background: 'color-mix(in srgb, var(--color-text) 14%, transparent)' }} />
                <span style={{ width: 110, height: 13, background: 'color-mix(in srgb, var(--color-text) 10%, transparent)' }} />
                <span style={{ flex: 1, height: 13, background: 'color-mix(in srgb, var(--color-text) 8%, transparent)' }} />
                <span style={{ width: 60, height: 13, background: 'color-mix(in srgb, var(--color-text) 12%, transparent)' }} />
              </div>
            ))}
          </div>
        )}

        {demo === 'err' && (
          <div style={{ textAlign: 'center', maxWidth: 380 }}>
            <Icon name="ph-plugs" style={{ fontSize: 40, color: 'var(--color-accent-2)' }} />
            <h4 style={{ margin: '14px 0 6px' }}>Data lead gagal dimuat</h4>
            <p style={{ fontSize: 13.5, color: 'color-mix(in srgb, var(--color-text) 60%, transparent)' }}>
              Sambungan ke server terputus. Data yang sudah Anda isi tidak hilang.
            </p>
            <button type="button" onClick={() => flash('Memuat ulang…')} className="btn btn-primary" style={{ marginTop: 16 }}>
              <Icon name="ph-arrow-clockwise" />
              Coba lagi
            </button>
          </div>
        )}
      </div>

      <div style={{ display: 'flex', gap: 10, marginTop: 22, flexWrap: 'wrap' }}>
        <button type="button" onClick={() => setDialog(true)} className="btn btn-secondary">
          Lihat modal approval diskon
        </button>
        <button
          type="button"
          onClick={() => flash('Booking berhasil disimpan · Unit A-07 terkunci sampai 13 Agu')}
          className="btn btn-secondary"
        >
          Lihat toast
        </button>
      </div>
    </div>
  );
}
