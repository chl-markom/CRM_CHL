'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * User-fillable image placeholder — the React port of the prototype's
 * `<image-slot>` custom element (project/image-slot.js).
 *
 * Siteplans and cluster photography are placeholders in this build, as
 * agreed in the design chat: drop a real image onto a slot (or click to
 * browse) and it shows immediately. The prototype persisted the drop to a
 * sidecar file through its design-tool bridge; here the fill lasts for the
 * session, which is all a mock needs — swap in real `src` values when the
 * asset library exists.
 */
export default function ImageSlot({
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
  const input = useRef<HTMLInputElement>(null);
  const objectUrl = useRef<string | null>(null);

  useEffect(
    () => () => {
      if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
    },
    [],
  );

  const take = useCallback((file: File | undefined) => {
    if (!file || !file.type.startsWith('image/')) return;
    if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
    objectUrl.current = URL.createObjectURL(file);
    setUrl(objectUrl.current);
  }, []);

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
