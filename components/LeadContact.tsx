'use client';

import { useCallback, useEffect, useState } from 'react';
import { useApp, useUser } from '@/lib/app-state';
import { tautanTelepon, tautanWa, templatWa } from '@/lib/contact';
import type { Activity } from '@/lib/db';
import type { LeadView } from '@/lib/lead';
import Icon from './Icon';

/**
 * Tombol kontak dan riwayat aktivitas — dipakai bersama oleh panel samping
 * dan halaman Detail Lead, supaya keduanya tidak berbeda perilaku.
 */

const MUTED = 'color-mix(in srgb, var(--color-text) 55%, transparent)';

/**
 * WhatsApp dan Telepon adalah tautan, bukan tombol yang memanggil server:
 * keduanya cukup menyerahkan nomor ke aplikasi di perangkat sales. Menekan
 * WhatsApp juga mencatat aktivitas — itu satu-satunya bagian yang butuh backend.
 */
export function ContactButtons({ lead, block }: { lead: LeadView; block?: boolean }) {
  const { flash } = useApp();
  const user = useUser();
  const wa = tautanWa(lead.hp, templatWa(lead));
  const tel = tautanTelepon(lead.hp);

  const catat = useCallback(
    (tipe: string, ringkasan: string) => {
      if (lead.id == null) return;
      void fetch('/api/activities', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        // `oleh` bukan hiasan: mesin SLA membaca kolom ini untuk memutuskan
        // sales mana yang benar-benar menghubungi konsumennya, dan aktivitas
        // tanpa nama tidak membebaskan siapa pun dari pelanggaran.
        body: JSON.stringify({ leadId: lead.id, tipe, ringkasan, oleh: user.name }),
      }).catch(() => {
        /* pencatatan gagal tidak boleh menghalangi panggilan yang sudah dibuka */
      });
    },
    [lead.id, user.name],
  );

  const gaya: React.CSSProperties = { flex: block ? 1 : undefined, textDecoration: 'none' };

  return (
    <div style={{ display: 'flex', gap: 8 }}>
      {wa ? (
        <a
          href={wa}
          target="_blank"
          rel="noopener noreferrer"
          className="btn btn-secondary"
          style={gaya}
          onClick={() => catat('WhatsApp', `Pesan WhatsApp dibuka untuk ${lead.nama}`)}
        >
          <Icon name="ph-whatsapp-logo" />
          WhatsApp
        </a>
      ) : (
        <button
          type="button"
          className="btn btn-secondary"
          style={gaya}
          onClick={() => flash('Nomor tersamar pada data contoh — tidak bisa dibuka di WhatsApp')}
        >
          <Icon name="ph-whatsapp-logo" />
          WhatsApp
        </button>
      )}

      {tel ? (
        <a
          href={tel}
          className="btn btn-secondary"
          style={gaya}
          onClick={() => catat('Telepon', `Panggilan ke ${lead.nama} dimulai`)}
        >
          <Icon name="ph-phone" />
          Telepon
        </a>
      ) : (
        <button
          type="button"
          className="btn btn-secondary"
          style={gaya}
          onClick={() => flash('Nomor tersamar pada data contoh — tidak bisa ditelepon')}
        >
          <Icon name="ph-phone" />
          Telepon
        </button>
      )}
    </div>
  );
}

/* — riwayat — */

const IKON: Record<string, [string, string]> = {
  WhatsApp: ['ph-whatsapp-logo', 'var(--color-accent)'],
  Telepon: ['ph-phone-outgoing', 'var(--color-accent)'],
  Survey: ['ph-map-pin', 'var(--color-accent)'],
  Catatan: ['ph-note', 'color-mix(in srgb, var(--color-text) 45%, transparent)'],
  Sistem: ['ph-swap', 'color-mix(in srgb, var(--color-text) 45%, transparent)'],
};

function waktu(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

export function LeadTimeline({ lead, compact }: { lead: LeadView; compact?: boolean }) {
  const { flash } = useApp();
  const user = useUser();
  const [items, setItems] = useState<Activity[]>([]);
  const [catatan, setCatatan] = useState('');
  const [saving, setSaving] = useState(false);
  const [loaded, setLoaded] = useState(false);

  const muat = useCallback(async () => {
    if (lead.id == null) {
      setLoaded(true);
      return;
    }
    try {
      const r = await fetch(`/api/activities?leadId=${lead.id}`, { cache: 'no-store' });
      const d = (await r.json()) as { activities?: Activity[] };
      setItems(d.activities ?? []);
    } catch {
      /* riwayat kosong lebih baik daripada layar yang gagal */
    } finally {
      setLoaded(true);
    }
  }, [lead.id]);

  useEffect(() => {
    setLoaded(false);
    void muat();
  }, [muat]);

  async function simpan() {
    if (!catatan.trim() || lead.id == null) return;
    setSaving(true);
    try {
      const r = await fetch('/api/activities', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ leadId: lead.id, tipe: 'Catatan', ringkasan: catatan.trim(), oleh: user.name }),
      });
      const d = (await r.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
      if (!r.ok || !d?.ok) {
        flash(d?.error ?? `Gagal menyimpan (${r.status})`);
        return;
      }
      setCatatan('');
      flash('Catatan tersimpan di riwayat lead');
      await muat();
    } catch (e) {
      flash(e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  }

  const kunci = lead.id == null;

  return (
    <div>
      {!loaded ? (
        <p style={{ fontSize: 13, color: MUTED }}>Memuat riwayat…</p>
      ) : items.length === 0 ? (
        <p style={{ fontSize: 13, color: MUTED, margin: '0 0 12px' }}>
          {kunci
            ? 'Riwayat aktivitas tersimpan di database — sambungkan Neon untuk mulai mencatat.'
            : 'Belum ada aktivitas. Catatan pertama Anda akan muncul di sini.'}
        </p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', marginBottom: 12 }}>
          {items.map((a, i) => {
            const [ikon, warna] = IKON[a.tipe] ?? IKON.Catatan;
            return (
              <div key={a.id} style={{ display: 'flex', gap: 14, paddingBottom: compact ? 12 : 18 }}>
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', flex: 'none' }}>
                  <Icon name={ikon} style={{ fontSize: compact ? 15 : 18, color: warna }} />
                  {i < items.length - 1 && (
                    <span style={{ flex: 1, width: 1, background: 'var(--color-divider)', marginTop: 6 }} />
                  )}
                </div>
                <div>
                  <div style={{ fontSize: compact ? 13 : 14 }}>{a.ringkasan}</div>
                  <div style={{ fontSize: 11.5, color: 'color-mix(in srgb, var(--color-text) 50%, transparent)' }}>
                    {waktu(a.createdAt)} · {a.tipe} · {a.oleh}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <textarea
        className="input"
        placeholder="Tulis catatan hasil percakapan…"
        value={catatan}
        onChange={(e) => setCatatan(e.target.value)}
        rows={compact ? 2 : 3}
        disabled={kunci}
      />
      <button
        type="button"
        onClick={() => void simpan()}
        className="btn btn-secondary"
        style={{ marginTop: 8 }}
        disabled={saving || kunci || !catatan.trim()}
      >
        {saving ? 'Menyimpan…' : 'Simpan catatan'}
      </button>
    </div>
  );
}
