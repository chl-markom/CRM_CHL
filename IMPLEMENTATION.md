# Rumah CRM — implementasi Fase 1

Implementasi Next.js dari mockup Claude Design di `design-source/project/CRM Sales Marketing.dc.html`.
Bundle desain aslinya disimpan utuh di `design-source/` sebagai rujukan: prototipe,
transkrip percakapan desain, PRD, dan design system Broadsheet.

## Menjalankan

```bash
npm install
npm run dev      # http://localhost:3000
npm run build && npm start
```

## Peta layar

| Rute | Layar |
| --- | --- |
| `/` | Catatan desainer (asumsi & konteks) |
| `/dashboard` | Dashboard — dua peran, dua susunan |
| `/leads` | All Leads |
| `/leads/detail/[index]` | Detail Lead, alternatif "Halaman penuh" |
| `/leads/pipeline` | Pipeline — Kanban (drag & drop) / Daftar bertahap |
| `/leads/assignment` | Lead Assignment |
| `/sales/followup` | Follow Up |
| `/inventory/cluster` | Cluster |
| `/inventory/unit` | Unit |
| `/inventory/availability` | Availability — Siteplan / Tabel |
| `/mobile` | Tampilan HP sales (tiga layar) |
| `/states` | Empty · Loading · Error |
| `/setup` | Status layanan — Neon, Blob, kunci API |
| rute lain | "Layar ini belum digambar" (modul Fase 2/3) |

Detail Lead alternatif "Panel samping" muncul sebagai drawer di atas daftar, bukan rute
tersendiri — persis seperti pada mockup.

## Struktur

- `app/` — satu rute per layar; `layout.tsx` memasang design system, font, dan shell.
- `components/` — shell aplikasi (sidebar, topbar, drawer, dialog, toast) dan `ImageSlot`.
- `lib/data.ts` — seluruh data placeholder (Cluster A/B/C, Sales A–E, Bapak K / Ibu D).
- `lib/app-state.tsx` — state lintas layar: peran, tema, pilihan alternatif, papan pipeline.
- `lib/nav.ts` — struktur 12 menu, dikunci sesuai PRD v2.0 §4.
- `app/broadsheet.css` — design system Broadsheet, disalin apa adanya dari bundle desain.
- `lib/env.ts` — pembacaan variabel lingkungan beserta aliasnya.
- `lib/db.ts` — klien Neon, skema, kueri, dan uji koneksi.
- `lib/blob.ts` — unggahan ke Vercel Blob dan uji koneksi.
- `lib/api-guard.ts` — penjaga endpoint yang mengubah data.
- `app/api/` — `health`, `setup`, `leads`, `upload`, `assets`.

## Layanan

Neon, Blob, dan kunci API semuanya **opsional dan gagal-lunak**: tanpa satu pun,
setiap layar tetap tergambar memakai data placeholder Fase 1. Ini disengaja —
tidak ada layar yang boleh gagal hanya karena sebuah layanan belum tersambung
atau sedang tidak menjawab.

| Endpoint | Perilaku |
| --- | --- |
| `GET /api/health` | Menghubungi Neon dan Blob sungguhan, batas waktu 8 detik per layanan. `200` bila keduanya sehat, `503` bila tidak. Tidak pernah membocorkan nilai rahasia — hanya nama variabel dan nama host. |
| `POST /api/setup` | Membuat tabel, lalu mengisi data contoh **hanya bila tabel `leads` masih kosong**. Idempoten. |
| `GET /api/leads` | Dari Neon bila tersambung; selain itu jatuh kembali ke placeholder dengan `source: 'placeholder'` dan alasannya. Selalu `200`. |
| `POST /api/leads` | Menambah lead. Nomor HP ganda → `409` (deteksi duplikat PRD §5.1, ditegakkan lewat indeks unik). |
| `POST /api/upload` | Multipart ke Vercel Blob. Hanya tipe gambar, maksimum 8 MB. URL-nya dicatat di tabel `assets` — pencatatan itu *best effort*, unggahan yang berhasil tidak dibatalkan hanya karena database sedang mati. |
| `GET /api/assets` | Peta slot → URL, untuk memulihkan gambar yang pernah diunggah. |
| `POST /api/leads/analyze` | Analisis lead dengan OpenAI, dibalas sebagai teks mengalir (`text/plain`). |

## Analisis lead dengan AI

Tombol **Analisis dengan AI** di layar All Leads mengirim tabel lead ke OpenAI
dan menampilkan hasilnya sambil mengalir — huruf demi huruf, bukan menunggu satu
respons utuh. Model diminta membalas dalam empat bagian tetap: Tindakan hari ini,
Risiko, Pola yang terlihat, dan Catatan data.

- **Nomor HP disamarkan sebelum keluar** (`0812••••21`). Analisis ini tidak butuh
  nomor yang bisa dihubungi, dan lead di database adalah orang sungguhan — jadi
  nomor mereka tidak pernah meninggalkan server.
- **Model bisa diganti** lewat `OPENAI_MODEL`. Bawaannya `gpt-4o-mini`: analisis
  ini meringkas puluhan baris, bukan menalar berat. Daftar model OpenAI berubah
  lebih cepat daripada kode ini, jadi pilihannya sengaja tidak dikunci.
- **Bagian "Catatan data"** memaksa model menyebutkan keterbatasannya sendiri —
  data contoh atau sungguhan, berapa lead terbaca, apa yang tidak bisa
  disimpulkan dari tabel.
- **Batas biaya per penekanan:** maksimum 200 lead dikirim dan 900 token keluar.
  Menutup panel membatalkan permintaan lewat `AbortSignal`, jadi token berhenti
  ditagih begitu pengguna berpaling.
- **Galat di awal** (kunci ditolak, model tidak dikenal, kuota habis) dibalas
  sebagai status HTTP dengan pesan aslinya, bukan disisipkan ke dalam teks
  analisis — galat yang menyamar sebagai temuan lebih buruk daripada galat yang
  kelihatan galat.

**Keamanan.** Semua endpoint yang mengubah data menolak permintaan lintas-asal.
Di atas itu, `POST /api/setup` dan `POST /api/leads` mewajibkan header
`x-api-key` bila `CRM_API_KEY` diisi. `POST /api/upload` sengaja tidak ikut:
endpoint itu dipanggil `ImageSlot` dari peramban, yang tidak bisa membawa kunci
tanpa membocorkannya ke setiap pengunjung — penyalahgunaan ditahan oleh batas
tipe berkas, batas ukuran 8 MB, dan pola nama slot. Kunci API tidak diwajibkan:
tanpa kunci aplikasi tetap jalan, dan `/setup` menandainya sebagai peringatan.

Aplikasi ini belum punya autentikasi pengguna sama sekali — itu memang keadaan
Fase 1. Selama belum ada, siapa pun yang bisa membuka situsnya bisa memanggil
endpoint unggah dari halamannya sendiri.

**Batas yang masih ada.** Layar Detail Lead, Pipeline, Dashboard, dan Inventory
masih membaca `lib/data.ts`; baru All Leads yang membaca Neon. Menyambungkan
sisanya berarti memodelkan tahap pipeline, unit, dan aktivitas di database —
pekerjaan Fase 2, bukan bagian dari penyambungan layanan ini.

## Catatan implementasi

- **Design system.** `app/broadsheet.css` adalah salinan verbatim dari
  `design-source/project/_ds/broadsheet-…/styles.css`; hanya `@import` Google Fonts yang dilepas —
  Source Serif 4 kini dimuat lewat `next/font` (self-hosted, tanpa permintaan ke pihak
  ketiga saat runtime). Ikon Phosphor duotone juga dipasang dari paket npm, bukan CDN.
- **Data.** Seluruhnya statis di `lib/data.ts`. Tombol aksi (Impor, Ekspor, Assign, Catat
  hasil, dsb.) menampilkan toast seperti pada prototipe — belum ada backend.
- **Siteplan & foto cluster.** Masih placeholder. Seret berkas gambar ke slot untuk
  melihat hasilnya; isian bertahan selama sesi saja (prototipe menyimpannya lewat design
  tool). Ganti dengan `src` sungguhan bila aset sudah ada.
- **Perbedaan yang disengaja.** Pada mockup, mengklik kartu Pipeline selalu membuka
  drawer — dalam mode "Halaman penuh" klik itu tidak menghasilkan apa-apa. Di sini kartu
  Pipeline mengikuti pilihan Detail Lead yang aktif.
- **Prop desain** (`startScreen`, `defaultRole`, `darkMode`, `showPhaseBadges`) menjadi
  `CONFIG` di `lib/app-state.tsx`; `startScreen` digantikan oleh rute.
