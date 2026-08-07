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
| Kunci API | `CRM_API_KEY` | Melindungi endpoint dari pemanggil non-peramban |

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

## Masuk & peran

Aplikasi ini punya akun. Buka aplikasinya: kalau belum ada satu pun akun, layar
masuk menawarkan pembuatan **akun CEO pertama** — dari sana seluruh akun lain
dibuat lewat **User Management**.

Lima peran: **sales** → **supervisor** → **manager** → **CEO**, ditambah
**admin** untuk penanganan masalah (kewenangan setingkat CEO, di luar hierarki
penjualan, setiap tindakannya tercatat). Hak menumpuk ke atas; mengelola akun
dibatasi pada tingkat di bawahnya.

Tanpa `DATABASE_URL` aplikasi berjalan dalam **mode peragaan** seperti Fase 1 —
tanpa akun, memakai data contoh. Rinciannya di
[`IMPLEMENTATION.md`](./IMPLEMENTATION.md#autentikasi-peran-dan-jejak-audit).

## SLA respons lead

Lead yang tidak direspon **5 menit** pindah sendiri ke sales berikutnya, dan
sales yang melewatkannya mendapat notifikasi. Lewat **15 menit** kelalaian itu
tercatat sebagai pelanggaran; **3 pelanggaran** membekukan akun sales sampai
supervisor mencairkannya di **User Management**.

Ketiga angka itu keputusan bisnis, bukan angka yang dikunci di kode: ubah di
layar **Settings** (`sla_respons_menit`, `sla_beku_menit`, `sla_beku_strike`,
plus saklar `sla_aktif`), dan pemeriksaan berikutnya sudah memakai yang baru —
tanpa deploy ulang.

Mesinnya dijalankan Vercel Cron tiap menit (`vercel.json`) dan juga oleh setiap
tab aplikasi yang terbuka. Bila `CRM_API_KEY` diisi, isi `CRON_SECRET` dengan
nilai yang sama supaya cron ikut diterima. Rinciannya di
[`IMPLEMENTATION.md`](./IMPLEMENTATION.md#sla-respons-pemindahan-lead--pembekuan-akun).

## Dokumentasi

Detail arsitektur, peta layar, dan catatan implementasi ada di
[`IMPLEMENTATION.md`](./IMPLEMENTATION.md).

## Tumpukan teknologi

- Next.js 15 (App Router) + React 19
- TypeScript
- Design system Broadsheet (`app/broadsheet.css`)
- Ikon Phosphor duotone
