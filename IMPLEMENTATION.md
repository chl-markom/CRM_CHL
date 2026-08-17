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
| `/customer/database` | Database Customer — pembeli & keadaan transaksinya |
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
- `lib/session.ts` — cookie sesi bertanda tangan HMAC; tanpa database, agar bisa dipakai middleware Edge.
- `lib/password.ts` — hash scrypt dan pencocokannya; `lib/password-batas.ts` untuk syarat yang ikut ke peramban.
- `lib/auth.ts` — siapa yang masuk, verifikasi ulang ke tabel `users`, login/logout.
- `lib/pengguna.ts` — bentuk pengguna yang aman dibawa ke klien.
- `middleware.ts` — penolakan rute paling depan, sebelum layar mana pun dirender.
- `app/login/`, `app/akun/` — layar masuk dan ganti kata sandi sendiri.
- `app/api/` — `health`, `setup`, `leads`, `upload`, `assets`.

## Layanan

Neon, Blob, dan kunci API semuanya **opsional dan gagal-lunak**: tanpa satu pun,
setiap layar tetap tergambar memakai data placeholder Fase 1. Ini disengaja —
tidak ada layar yang boleh gagal hanya karena sebuah layanan belum tersambung
atau sedang tidak menjawab.

| Endpoint | Perilaku |
| --- | --- |
| `GET /api/health` | Menghubungi Neon dan Blob sungguhan, batas waktu 8 detik per layanan. `200` bila keduanya sehat, `503` bila tidak. Tidak pernah membocorkan nilai rahasia — hanya nama variabel dan nama host. |
| `POST /api/setup` | Membuat tabel, lalu mengisi data contoh **hanya bila tabel `leads` masih kosong**. Idempoten. Membuat tabelnya sendiri tidak lagi menjadi prasyarat: `withSchema` di `lib/db.ts` menangkap galat "relation/column does not exist", menjalankan migrasi, lalu mengulang kuerinya sekali — jadi Neon yang baru disambungkan langsung bisa dipakai menyimpan. |
| `GET /api/leads` | Dari Neon bila tersambung; selain itu jatuh kembali ke placeholder dengan `source: 'placeholder'` dan alasannya. Selalu `200`. |
| `POST /api/leads` | Menambah lead. Nomor HP diseragamkan (`+62…` dan `08…` menuju satu bentuk), skor dijepit ke 0–100, tanggal masuk ditetapkan server memakai jam Jakarta. Nomor ganda → `409` (deteksi duplikat PRD §5.1, ditegakkan lewat indeks unik). |
| `POST /api/upload` | Multipart ke Vercel Blob. Hanya tipe gambar, maksimum 8 MB. URL-nya dicatat di tabel `assets` — pencatatan itu *best effort*, unggahan yang berhasil tidak dibatalkan hanya karena database sedang mati. |
| `GET /api/assets` | Peta slot → URL, untuk memulihkan gambar yang pernah diunggah. |
| `POST /api/leads/analyze` | Analisis lead dengan OpenAI, dibalas sebagai teks mengalir (`text/plain`). |
| `GET /api/customers` | Dari Neon; jatuh kembali ke placeholder bila kosong atau tidak tersedia. Menyertakan `writable` — tabel yang masih kosong menampilkan data contoh tetapi tetap bisa diisi, kalau tidak customer pertama tidak akan pernah bisa dimasukkan. |
| `POST /api/customers` | Tambah customer; NIK ganda → `409`. |
| `PATCH /api/customers/[id]` | Ubah tahap, status KPR, jadwal follow up, catatan, terbayar, dokumen. |
| `PATCH /api/leads/[id]` | Ubah tahap, sales, skor, jadwal, catatan, arsip — tiap perubahan tercatat di riwayat. |
| `POST /api/leads/bulk` | Aksi massal: assign, ubah tahap, arsipkan. Satu pernyataan `UPDATE`. |
| `POST /api/leads/import` | Impor CSV; nomor HP ganda dilewati, bukan menggagalkan berkas. |
| `GET/POST /api/activities` | Riwayat aktivitas lead & customer. |
| `GET/POST/PATCH /api/ops` | Lima tabel kecil. Menulis ke `tasks` cukup dengan sesi apa pun; `users`, `settings`, `campaigns`, dan `automations` hanya untuk manajer. |

Sejak autentikasi ada, endpoint yang mengubah data memakai `guardSesi()` dan
bukan lagi `guard()` yang sinkron: yang pertama tahu *siapa* pemanggilnya, yang
kedua hanya tahu permintaannya datang dari mana. `GET` tidak memasang penjaga
sendiri — middleware sudah menolak `/api/*` tanpa sesi sebelum route-nya
dijalankan, kecuali `/api/health` yang memang dipakai pemantauan dari luar.

## Tombol yang bekerja

Sebelumnya hampir setiap tombol hanya memunculkan toast. Yang kini benar-benar
bekerja:

| Layar | Bekerja |
| --- | --- |
| All Leads | Cari, lima penyaring, pilih baris, assign/ubah tahap/arsip massal, tambah lead, impor CSV, ekspor CSV, paginasi |
| Pipeline | Seret kartu → tahap lead tersimpan dan tercatat di riwayat |
| Lead Assignment | Kolam & beban dihitung dari lead; assign per pilihan; bagi otomatis ke sales paling ringan |
| Follow Up | Dikelompokkan dari tanggal jadwal; WhatsApp & telepon jadi tautan; catat hasil sekaligus menjadwalkan ulang |
| Detail Lead & panel samping | WhatsApp/telepon nyata, riwayat dari database, simpan catatan |
| Konversi ke Booking | Membuat customer dari lead, menautkan `lead_id`, memindahkan lead ke Booking, menandai diskon lewat batas |
| Database Customer | Cari, saring, ubah tahap/KPR/jadwal/dokumen, tambah customer, ekspor CSV |
| Topbar | Lonceng notifikasi berisi follow up terlambat, lead belum di-assign, lead baru belum dihubungi |

**Notifikasi diturunkan, bukan disimpan.** Semua yang perlu diberitahukan sudah
terbaca dari lead. Tabel notifikasi terpisah hanya akan menyimpan salinan yang
bisa basi, dan notifikasi basi lebih buruk daripada tidak ada notifikasi.

**Lead diambil sekali di app-state**, bukan per layar. All Leads, Pipeline,
Assignment, Follow Up, dan panel detail memandang kumpulan yang sama; kalau
masing-masing mengambil sendiri, satu layar bisa menampilkan tahap yang sudah
usang sementara layar sebelah sudah memperbaruinya.

**Yang masih berupa peraga.** Layar `/mobile` adalah pajangan tiga layar HP, dan
`/states` memang contoh pola Empty/Loading/Error; keduanya sengaja tetap peraga.

## Seluruh 33 menu

Setiap rute di sidebar kini punya layarnya sendiri — tidak ada lagi "Layar ini
belum digambar". Sebagian besar tidak memerlukan tabel baru: mereka sudut
pandang lain atas lead, customer, dan aktivitas yang sudah tersimpan.

| Butuh tabel baru | Turunan dari data yang sudah ada |
| --- | --- |
| Inventory (`clusters`, `unit_types`, `units`) | Transaction ×5 — `customers` disaring menurut tahap |
| Tasks & Appointment (`tasks`) | Analytics ×4 — funnel, laporan sales, revenue, forecast |
| User Management (`users`) | Customer Documents & Payments — dari `customers` |
| Settings (`settings`) | Customer Communication & Sales Activities — dari `activities` |
| Campaign (`campaigns`) | Marketing ×3 — dari `leads.sumber` |
| Automation (`automations`) | Lead Scoring, Notifications |

**Inventaris tidak menyimpan angka ringkasan.** Jumlah tersedia/booked/terjual
dihitung dari `units` setiap kali dibutuhkan. Menyimpannya juga di baris cluster
berarti menunggu keduanya berbeda, dan yang salah biasanya yang ditampilkan.

**Unit menyimpan harganya sendiri**, tidak mewarisi dari tipe: harga per kavling
berbeda menurut posisi (hook, sudut, hadap taman). Mengubah harga tipe secara
massal hanya menurun ke kavling yang **belum dibeli** — menulis ulang harga unit
yang sudah booked atau terjual berarti mengubah nilai transaksi yang sudah
disepakati.

**Tugas dan janji temu satu tabel**, dibedakan kolom `jenis`. Kolomnya identik;
memisahkannya berarti dua tabel kembar yang harus diubah bersamaan.

**Pengaturan sebagai pasangan kunci–nilai**, bukan satu baris berkolom banyak —
menambah pengaturan baru tidak boleh butuh migrasi skema. Daftar pengaturan yang
dikenali ditulis di layar, bukan di database: pengaturan tanpa layar yang
membacanya hanya melahirkan baris yatim.

**Lima tabel kecil berbagi satu endpoint** (`/api/ops?tabel=…`). Semuanya
berbentuk sama — daftar baris sederhana tanpa relasi rumit — dan lima berkas
route yang isinya identik hanya menggandakan tempat yang harus diperbaiki saat
validasinya berubah. Kolom yang boleh ditulis dibatasi daftar putih per tabel.

**Satu hal yang tercatat tapi belum berjalan sendiri**, dan disebutkan
terang-terangan di layarnya: aturan **Automation** tersimpan dan bisa dinyalakan
tetapi belum ada penjadwal yang menjalankannya. Menampilkannya seolah-olah sudah
aktif akan menyesatkan.

**Peran pengguna** dulu ada di daftar yang sama; sekarang tidak lagi. Kolom
`akses` di tabel `users` benar-benar ditegakkan — lihat bagian Autentikasi di
bawah. Yang tersisa sebagai catatan hanyalah kolom `peran` (jabatan yang
tercetak), dan itu memang bukan hak akses.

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
Di atas itu, permintaan yang datang **tanpa** header `Origin` — skrip, curl,
integrasi lain — wajib membawa `x-api-key` bila `CRM_API_KEY` diisi.

Permintaan dari halaman aplikasi sendiri dikecualikan, dan itu keputusan yang
disengaja: peramban tidak punya tempat aman untuk memegang kunci tersebut, apa
pun yang dikirim ke sana bisa dibaca siapa saja yang membuka DevTools. Aturan
sebelumnya mewajibkannya di semua tempat, dan akibatnya setiap tombol simpan
mati dengan 401 begitu `CRM_API_KEY` diisi — form "Tambah lead" termasuk. Sama
alasannya `POST /api/upload` sejak awal hanya memeriksa asal-permintaan;
penyalahgunaan di sana ditahan batas tipe berkas, batas ukuran 8 MB, dan pola
nama slot.

Batasnya disebut apa adanya: `Origin` bisa dipalsukan klien non-peramban, jadi
pemeriksaan asal menahan pemakaian tak sengaja dan pemindaian otomatis, bukan
penyerang yang menyusun permintaannya sendiri. Yang menjawab kebutuhan itu
adalah autentikasi pengguna — dan itu sekarang ada.

## Autentikasi

Aplikasi ini dulu tidak punya autentikasi sama sekali; siapa pun yang bisa
membuka situsnya bisa memanggil endpoint mana pun dari halamannya sendiri.
Sekarang ada login per pengguna dengan dua tingkat hak akses, **manajer** dan
**sales**, dan penolakannya terjadi di server — **tapi bawaannya mati**, dan
menyalakannya adalah keputusan tersendiri.

### Kenapa saklarnya eksplisit

Versi pertama mengikat autentikasi pada keberadaan `DATABASE_URL`. Alasannya
terdengar rapi: akun hidup di Postgres, jadi tanpa Postgres tidak ada yang bisa
diperiksa. Akibatnya fatal, dan baru kelihatan saat dijalankan berurutan —

1. Sambungkan Neon supaya data bisa tersimpan.
2. Login ikut menyala, karena `DATABASE_URL` sekarang terisi.
3. Belum ada satu pun akun. Semua orang dilempar ke `/login`.
4. Layar login menyuruh membuka `/setup` untuk membuat akun.
5. `/setup` ada di daftar rute manajer — di balik login.

Terkunci di luar, tanpa jalan masuk, akibat menyambungkan database. Menyambung
database dan menyalakan autentikasi adalah dua keputusan yang berbeda, dan
menggabungkannya membuat yang kedua terjadi tanpa diminta.

Sekarang `AUTH_AKTIF` yang menentukan, dan pembuatan akun punya tombolnya
sendiri di `/setup` — terpisah dari "Siapkan database". Urutannya jadi tidak
bisa salah: buat akun selagi aplikasi masih terbuka, catat kata sandinya, baru
nyalakan saklarnya. Saklar yang menyala tanpa database tetap diabaikan, karena
login tanpa tempat menyimpan akun juga tidak akan pernah bisa dilewati.

### Empat lapis, masing-masing menjawab pertanyaan yang berbeda

| Berkas | Pertanyaannya | Runtime |
| --- | --- | --- |
| `lib/session.ts` | Apakah cookie ini kami yang terbitkan, dan belum kedaluwarsa? | Node + Edge |
| `lib/password.ts` | Apakah kata sandi ini cocok dengan hash yang tersimpan? | Node |
| `middleware.ts` | Boleh diteruskan, atau dialihkan ke `/login`? | Edge |
| `lib/auth.ts` | Apakah orangnya masih ada, masih aktif, dan masih berhak? | Node |
| `lib/env.ts` | Apakah login ditegakkan sama sekali? (`AUTH_AKTIF`) | Node + Edge |

Pembagian itu bukan gaya-gayaan. Middleware berjalan sebelum satu pun layar
dirender, di runtime Edge yang tidak bisa memuat driver Postgres — jadi ia hanya
memeriksa tanda tangan cookie, tanpa kueri. Konsekuensinya cookie milik akun
yang baru saja dinonaktifkan akan lolos di sana; yang menghentikannya adalah
`lib/auth.ts`, yang membaca ulang baris `users` di setiap layar dan endpoint.
Cookie adalah klaim dari satu titik waktu, baris database adalah keadaan
sekarang, dan yang kedua selalu menang.

### Pilihan yang perlu dijelaskan

- **HMAC lewat Web Crypto, bukan `node:crypto`.** Hanya `crypto.subtle` yang ada
  di kedua runtime. Cookie yang ditandatangani server action (Node) karenanya
  terverifikasi apa adanya di middleware (Edge).
- **scrypt untuk kata sandi**, dengan parameter (`N`, `r`, `p`) ikut tertulis di
  dalam tiap hash. Suatu saat `N` perlu dinaikkan; kalau parameternya hanya ada
  di kode, menaikkannya membuat semua kata sandi lama gagal diverifikasi
  sekaligus — tanpa jalan kembali, karena kata sandi aslinya memang tidak
  tersimpan.
- **Peran ikut dibawa di dalam cookie** supaya middleware bisa menyaring rute
  tanpa kueri, tapi tidak pernah jadi kata terakhir; setiap layar membacanya
  ulang dari database.
- **`akses` terpisah dari `peran`.** Yang pertama ditegakkan, yang kedua jabatan
  yang tercetak di User Management. Menyatukannya berarti tiap kali seseorang
  perlu melihat laporan, jabatannya ikut berubah — dan jabatan itu dibaca
  manusia lain.
- **Menu yang tidak boleh dibuka tidak digambar sama sekali**, dan rutenya
  ditolak. Menyembunyikan tanpa menolak hanya memindahkan menu dari mata ke
  bilah alamat; `RUTE_MANAJER` di `lib/nav.ts` adalah satu-satunya daftar, dan
  sidebar maupun middleware membacanya.
- **Seluruh halaman dirender per-permintaan** (`dynamic = 'force-dynamic'` di
  layout akar). Tanpa itu, halaman yang tidak menyentuh `cookies()` ikut
  terprerender saat build — lengkap dengan menu manajer di dalamnya — lalu
  disajikan apa adanya kepada seorang sales.
- **Kunci API tetap jadi jalan masuk tanpa sesi.** Middleware menolak `/api/*`
  tanpa cookie, jadi tanpa pengecualian ini menyalakan login akan mematikan
  setiap skrip dan cron yang selama ini memakai `CRM_API_KEY`. Kuncinya berlaku
  setara manajer, dan harus diperlakukan begitu.

### Selama saklarnya mati

Semua layar terbuka dan semua tombol simpan bekerja, persis seperti sebelum
autentikasi ada. Itu keadaan yang dituju: aplikasi harus bisa dipakai lebih
dulu, dan janji "tidak ada layar yang gagal hanya karena sebuah layanan belum
tersambung" tidak dicabut oleh autentikasi. Keadaannya disebut apa adanya di
topbar dan di `/setup`, lengkap dengan langkah menyalakannya.

Konsekuensinya tidak disembunyikan: dalam keadaan itu siapa pun yang tahu
alamatnya bisa membuka dan mengubah data. Yang menahan hanya pemeriksaan
asal-permintaan, yang mencegah situs lain memanggilnya — bukan orangnya.

### Yang belum dikerjakan

Menambah pengguna beserta kredensialnya, mereset kata sandi orang lain, dan
mengubah hak akses seseorang belum ada layarnya — untuk sekarang lewat SQL di
Neon. Yang sudah bisa: `/setup` membuat akun awal untuk semua pengguna
sekaligus, dan setiap orang mengganti kata sandinya sendiri di `/akun`.

## Database Customer

Customer adalah lead yang sudah membeli. Perjalanannya dimulai di booking dan
berakhir di serah terima kunci, jadi bentuk datanya berbeda dari lead: lead
dinilai dari seberapa mungkin ia membeli, customer dicatat dari sejauh mana
transaksinya berjalan dan berkas apa yang masih kurang.

Kolomnya dipilih untuk melayani dua pekerjaan nyata, dan kolom yang tidak
melayani salah satunya sengaja tidak dipasang:

| Kelompok | Kolom | Untuk siapa |
| --- | --- | --- |
| Identitas | `nama`, `nik`, `npwp`, `alamat` | Admin — bahan SPK dan akad |
| Kontak | `hp`, `email`, `kontak_darurat` | Sales — sebelum menelepon |
| Kemampuan bayar | `pekerjaan`, `perusahaan`, `penghasilan_bulanan` | Penentu lolos KPR |
| Unit | `cluster`, `unit`, `tipe_unit`, `harga` | Keduanya |
| Pembayaran | `metode_bayar`, `bank_kpr`, `status_kpr`, `dp`, `terbayar` | Admin — tagihan & pelunasan |
| Perjalanan | `tahap`, `tanggal_booking`, `tanggal_akad` | Supervisor — posisi transaksi |
| Tindak lanjut | `sales`, `followup_berikutnya`, `catatan` | Sales — siapa dihubungi kapan |
| Administrasi | `dokumen` (JSONB) | Admin — berkas yang menahan akad |

**Tahap transaksi** berbeda dari tahap pipeline lead: pipeline berhenti di
"Closing (Akad)", perjalanan customer justru dimulai dari booking —
Booking → SPK → Pengajuan KPR → Akad → Serah terima, dengan Batal sebagai
jalan keluar.

**`status_kpr` berdiri sendiri**, tidak dilebur ke `tahap`. KPR ditolak adalah
penyebab batal nomor satu di penjualan rumah, dan supervisor perlu melihatnya
tanpa membuka satu per satu.

**NIK unik lewat indeks parsial**, bukan `UNIQUE` biasa: nomor KTP adalah
identitas sungguhan seorang pembeli dan tidak boleh ganda, tetapi customer yang
NIK-nya belum terkumpul tetap harus bisa disimpan. Nomor HP sengaja *tidak*
dibuat unik — pasangan suami-istri lazim memakai satu nomor.

**Daftar dokumen dikunci di kode**, isinya disimpan sebagai JSONB. Admin butuh
senarai yang sama untuk setiap customer supaya bisa melihat sekilas mana yang
kurang; kalau daftarnya lepas di database, tiap baris akan punya bentuk sendiri.

**Urutan bawaan layar adalah jadwal follow up** — paling terlambat di atas, yang
belum dijadwalkan di bawah. Itu bukan selera: layar ini dibuka untuk menjawab
"siapa yang harus saya hubungi sekarang".

`PATCH /api/customers/[id]` hanya menerima kolom yang berubah dalam pekerjaan
sehari-hari: tahap, status KPR, jadwal follow up, catatan, jumlah terbayar, dan
centang dokumen. Mengoreksi NIK atau nilai transaksi adalah pekerjaan lain yang
pantas punya jejak auditnya sendiri, dan tidak lewat jalur ini.

**Batas yang masih ada.** Layar Detail Lead, Pipeline, Dashboard, dan Inventory
masih membaca `lib/data.ts`; baru All Leads dan Database Customer yang membaca
Neon. Customer belum tersambung ke lead asalnya — kolom `lead_id` sudah ada dan
sudah ber-FK, tapi belum ada alur "ubah lead ini jadi customer" yang mengisinya. Menyambungkan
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
