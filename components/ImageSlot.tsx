'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * User-fillable image placeholder — the React port of the prototype's
 * `<image-slot>` custom element (project/image-slot.js).
 *
 * Drop a real image onto a slot (or click to browse) and it shows
 * immediately. Where the prototype persisted the drop through its design-tool
 * bridge, this build uploads it to Vercel Blob and records the URL in Neon
 * (`POST /api/upload`), so siteplans and cluster photography survive a reload.
 *
 * When neither service is configured the component falls back to the mock
 * behaviour: a local object URL that lasts for the session. The optimistic
 * preview is shown either way, so the slot never feels slow.
 */
export default function ImageSlot({
  id,
  placeholder = 'Drop an image',
  src,
  alt = '',
}: {
  id?: string;
  placeholder?: string;
  src?: string;
  alt?: string;
}) {
  const [url, setUrl] = useState<string | undefined>(src);
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const objectUrl = useRef<string | null>(null);

  useEffect(
    () => () => {
      if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
    },
    [],
  );

  // Tampilkan kembali gambar yang pernah diunggah untuk slot ini.
  useEffect(() => {
    if (!id || src) return;
    let live = true;
    fetch('/api/assets')
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { assets?: Record<string, string> } | null) => {
        const saved = d?.assets?.[id];
        // Jangan timpa gambar yang baru saja dijatuhkan pengguna.
        if (live && saved && !objectUrl.current) setUrl(saved);
      })
      .catch(() => {
        /* aset tersimpan bersifat tambahan — diamkan bila tidak terjangkau */
      });
    return () => {
      live = false;
    };
  }, [id, src]);

  const take = useCallback(
    (file: File | undefined) => {
      if (!file || !file.type.startsWith('image/')) return;
      if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
      objectUrl.current = URL.createObjectURL(file);
      setUrl(objectUrl.current);
      setError(null);

      // Tanpa `id` tidak ada slot yang bisa dijadikan kunci — pratinjau lokal saja.
      if (!id) return;

      const body = new FormData();
      body.append('slot', id);
      body.append('file', file);

      setBusy(true);
      fetch('/api/upload', { method: 'POST', body })
        .then(async (r) => {
          const data = (await r.json().catch(() => null)) as
            | { ok?: boolean; url?: string; error?: string; persisted?: boolean }
            | null;
          if (!r.ok || !data?.ok || !data.url) {
            // 503 = Blob belum dipasang. Itu keadaan yang sah untuk prototipe,
            // jadi cukup pertahankan pratinjau lokal tanpa memerahkan layar.
            if (r.status !== 503) setError(data?.error ?? `Unggah gagal (${r.status})`);
            return;
          }
          // Berkasnya sampai di Blob tetapi URL-nya gagal dicatat: gambarnya
          // akan hilang saat halaman dimuat ulang. Itu perlu dikatakan sekarang,
          // bukan ditemukan sendiri oleh pengguna besok pagi.
          if (data.persisted === false) {
            setError('Terunggah, tapi belum tercatat di database — bisa hilang saat halaman dimuat ulang.');
          }
          setUrl(data.url);
          if (objectUrl.current) {
            URL.revokeObjectURL(objectUrl.current);
            objectUrl.current = null;
          }
        })
        .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Unggah gagal'))
        .finally(() => setBusy(false));
    },
    [id],
  );

  return (
    <div
      style={{ position: 'relative', width: '100%', height: '100%', font: '13px/1.3 system-ui, -apple-system, sans-serif' }}
      onDragOver={(e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'copy';
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        take(e.dataTransfer.files?.[0]);
      }}
    >
      <div
        style={{
          position: 'absolute',
          inset: 0,
          overflow: 'hidden',
          background: over ? 'rgba(201,100,66,.10)' : 'rgba(127,127,127,.08)',
          outline: over ? '2px solid #c96442' : 'none',
          outlineOffset: '-2px',
        }}
      >
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt={alt} style={{ width: '100%', height: '100%', objectFit: 'cover' }} draggable={false} />
        ) : (
          <button
            type="button"
            onClick={() => input.current?.click()}
            style={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              textAlign: 'center',
              padding: 12,
              cursor: 'pointer',
              userSelect: 'none',
              border: 0,
              background: 'transparent',
              color: 'inherit',
              font: 'inherit',
            }}
          >
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" style={{ opacity: 0.45 }}>
              <rect x="3" y="3" width="18" height="18" rx="2" />
              <circle cx="8.5" cy="8.5" r="1.5" />
              <path d="m21 15-5-5L5 21" />
            </svg>
            <span style={{ maxWidth: '90%', fontWeight: 500, letterSpacing: '.01em', opacity: 0.75 }}>{placeholder}</span>
            <span style={{ fontSize: 11, opacity: 0.75 }}>
              atau <u style={{ textUnderlineOffset: 2 }}>pilih berkas</u>
            </span>
          </button>
        )}
        {!url && (
          <span
            style={{
              position: 'absolute',
              inset: 0,
              pointerEvents: 'none',
              border: '1.5px dashed currentColor',
              borderColor: over ? '#c96442' : 'currentColor',
              opacity: over ? 1 : 0.35,
            }}
          />
        )}
        {(busy || error) && (
          <span
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              bottom: 0,
              padding: '4px 8px',
              fontSize: 11,
              lineHeight: 1.35,
              color: '#fff',
              background: error ? 'rgba(160,40,30,.88)' : 'rgba(0,0,0,.62)',
              pointerEvents: 'none',
            }}
          >
            {error ?? 'Mengunggah…'}
          </span>
        )}
      </div>
      <input
        ref={input}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => take(e.target.files?.[0])}
      />
    </div>
  );
}
