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

Tabel dibuat sendiri saat data pertama kali dibaca atau disimpan, jadi
menyambungkan Neon sudah cukup untuk mulai memakai form. Tombol `/setup` →
**Siapkan database** membuatnya sekarang juga sekaligus mengisi data contoh
Fase 1; aman ditekan berulang kali.

`CRM_API_KEY` berlaku untuk pemanggil dari luar aplikasi — skrip, curl,
integrasi lain. Halaman aplikasi sendiri tidak diwajibkan membawanya: peramban
tidak punya tempat aman untuk menyimpan kunci itu.

## Dokumentasi

Detail arsitektur, peta layar, dan catatan implementasi ada di
[`IMPLEMENTATION.md`](./IMPLEMENTATION.md).

## Tumpukan teknologi

- Next.js 15 (App Router) + React 19
- TypeScript
- Design system Broadsheet (`app/broadsheet.css`)
- Ikon Phosphor duotone
