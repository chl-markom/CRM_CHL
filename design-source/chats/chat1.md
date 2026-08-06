# UI mockups needed

_Started 2026-08-06 03:22 UTC_

---

## User

Make UI mockups for

## Assistant

I'll read the PRD first.

_[tool: read_file]_

_[tool: run_script]_

_[tool: read_file]_

_[tool: list_files]_

_[tool: questions_v2]_

## User

Questions answered:
- scope: Fase 1 saja: Dashboard, All Leads, Pipeline, Lead Assignment, Follow Up, Cluster/Unit, Availability
- device: Desktop + mobile berpasangan untuk layar sales (Leads, Follow Up, Availability)
- role: Tampilkan 2 role berbeda pada Dashboard
- fidelity: Hi-fi + interaksi kunci (drag kanban, klik kavling, buka drawer)
- variations: Pipeline (kanban vs list bertahap), Detail Lead (drawer vs halaman penuh), Dashboard (susunan KPI & funnel)
- data: Pakai placeholder netral (Cluster A, Unit A1)
- siteplan: Placeholder + overlay status di atasnya
- darkmode: Ya, sertakan contoh mode gelap 1–2 layar
- empty_states: Modal approval diskon, Empty state, Loading / skeleton, Toast & notifikasi, Cukup happy path, Error + Coba lagi
- copy_tone: Formal-profesional (Anda, istilah baku)
- badge_lang: Terjemahkan sebisanya ke Indonesia

## Assistant

_[tool: read_file]_

_[tool: read_file]_

Now building. Starting with the shell, notes, and Dashboard.

_[tool: dc_write]_

_[tool: dc_html_str_replace]_

_[tool: copy_starter_component]_

_[tool: dc_html_str_replace]_

_[tool: dc_html_str_replace]_

_[tool: dc_js_str_replace]_

_[tool: dc_js_str_replace]_

_[tool: dc_js_str_replace]_

_[tool: show_html]_

_[tool: show_html]_

_[tool: multi_screenshot]_

_[tool: run_script]_

_[tool: dc_js_str_replace]_

_[tool: dc_js_str_replace]_

_[tool: dc_js_str_replace]_

_[tool: dc_js_str_replace]_

_[tool: dc_html_str_replace]_

_[tool: dc_set_props]_

_[tool: ready_for_verification]_

Prototipe Fase 1 siap — 8 layar dalam satu aplikasi berjalan, gaya Broadsheet.

- **Mulai di halaman Catatan** (asumsi + pemetaan warna status, karena PRD minta hijau/emas tapi design system pakai sian/magenta — silakan koreksi kalau mau saya paksa ke hijau zaitun).
- **Alternatif bisa ditukar langsung di layarnya:** susunan Dashboard (Ringkas / Fokus funnel), Pipeline (Kanban / Daftar bertahap), Detail Lead (Panel samping / Halaman penuh).
- **Interaksi nyata:** tarik kartu antar kolom pipeline, klik kavling di siteplan, drawer lead, modal approval diskon, toast, mode gelap, tukar peran Sales ↔ Supervisor lewat avatar.
- **Siteplan & foto cluster** masih placeholder — bisa Anda drag-drop gambar aslinya ke sana.
- Menu Fase 2/3 tetap di sidebar (ditandai F2/F3) dan mengarah ke layar "belum digambar".

Berikutnya bisa: layar HP diperbanyak (Appointment, Tasks), atau lanjut Fase 2 mulai dari Booking → SPK.

