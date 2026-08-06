# CRM_CHL

Aplikasi CRM Sales & Marketing (Rumah CRM) — **Fase 1**.

Implementasi Next.js dari mockup Claude Design. Bundle desain aslinya disimpan
utuh di `design-source/` sebagai rujukan (prototipe, transkrip desain, PRD, dan
design system Broadsheet).

## Menjalankan

```bash
npm install
npm run dev      # http://localhost:3000
npm run build && npm start
```

## Layanan (Neon, Blob, kunci API)

Ketiganya **opsional** — tanpa satu pun, aplikasi tetap jalan memakai data
placeholder Fase 1. Buka **`/setup`** untuk melihat status masing-masing;
layar itu menguji koneksi sungguhan, bukan sekadar mengecek variabel terisi.

| Layanan | Variabel | Dipakai untuk |
| --- | --- | --- |
| Neon (Postgres) | `DATABASE_URL` | Tabel `leads` dan `assets` |
| Vercel Blob | `BLOB_READ_WRITE_TOKEN` | Gambar siteplan & foto cluster |
| OpenAI | `OPENAI_API_KEY` | Tombol “Analisis dengan AI” di All Leads |
| Kunci API | `CRM_API_KEY` | Melindungi endpoint yang mengubah data |

Di Vercel, dua yang pertama terisi otomatis saat Neon dan Blob disambungkan
lewat **Project → Storage**. Setelah menyambungkan, **deploy ulang** — variabel
lingkungan baru hanya ikut pada build berikutnya. Untuk lokal, salin
[`.env.example`](./.env.example) menjadi `.env.local`.

Sekali saja setelah database tersambung: buka `/setup` → **Siapkan database**
untuk membuat tabel dan mengisi data contoh. Aman ditekan berulang kali.

## Dokumentasi

Detail arsitektur, peta layar, dan catatan implementasi ada di
[`IMPLEMENTATION.md`](./IMPLEMENTATION.md).

## Tumpukan teknologi

- Next.js 15 (App Router) + React 19
- TypeScript
- Design system Broadsheet (`app/broadsheet.css`)
- Ikon Phosphor duotone
