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
