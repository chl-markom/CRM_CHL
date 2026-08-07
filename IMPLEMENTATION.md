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
- `lib/api-guard.ts` — penjaga asal-permintaan dan kunci API.
- `lib/auth.ts` — peran, kemampuan, dan cakupan data (dipakai server & layar).
- `lib/sandi.ts` — scrypt, token sesi, dan kata sandi awal.
- `lib/sesi.ts` — cookie sesi dan pembacaannya di server.
- `lib/penjaga.ts` — penjaga endpoint berdasarkan peran, plus penulisan jejak audit.
- `lib/akun.tsx` — akun yang sedang masuk, dibaca sekali untuk seluruh layar.
- `lib/sla.ts` — ambang SLA respons, hitungan menit, dan urutan giliran sales (dipakai server & layar).
- `lib/sla-engine.ts` — satu sapuan penuh: pindahkan, catat pelanggaran, bekukan.
- `lib/use-sla.ts` — notifikasi SLA, diturunkan sekali untuk lonceng dan layar Notifications.
- `app/api/` — `health`, `setup`, `leads`, `upload`, `assets`, `sla`, `auth`, `akun`.
- `vercel.json` — jadwal cron yang menjalankan mesin SLA tiap menit.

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
| `GET/POST /api/activities` | Riwayat aktivitas lead & customer. Aktivitas non-Sistem menghentikan jam SLA lead. |
| `GET /api/sla` | Ambang yang berlaku, pelanggaran per sales, siapa yang beku. |
| `POST /api/sla` | `{aksi:'jalankan'}` menyapu SLA; `{aksi:'cairkan', sales}` mencairkan akun beku. |
| `GET /api/sla?jalankan=1` | Jalur penjadwal (Vercel Cron hanya bisa GET). Ditolak bila datang dari peramban. |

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
| Topbar | Lonceng notifikasi berisi follow up terlambat, lead belum di-assign, lead baru belum dihubungi, dan lead yang lewat batas respons |
| SLA respons | Lead tak direspon 5 menit pindah ke sales berikutnya; 15 menit menjadi pelanggaran; 3 pelanggaran membekukan akun |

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

**Dua hal yang tercatat tapi belum berjalan sendiri**, dan disebutkan
terang-terangan di layarnya masing-masing: aturan **Automation** tersimpan dan
bisa dinyalakan tetapi belum ada yang menjalankannya. Menampilkannya
seolah-olah sudah aktif akan menyesatkan.

**Peran pengguna sudah bukan catatan.** Ia menentukan apa yang bisa dibuka dan
apa yang ditolak server — lihat bagian autentikasi di atas.

Satu aturan otomatis kini benar-benar berjalan, dan sengaja tidak lewat layar
Automation: **SLA respons lead** — pemindahan ke sales berikutnya dan pembekuan
akun. Ia punya penjadwalnya sendiri (`vercel.json` + pemicu dari tab yang
terbuka) dan ambangnya di layar Settings; menaruhnya di antara aturan yang belum
jalan hanya akan mengaburkan mana yang aktif dan mana yang tidak.

## Autentikasi, peran, dan jejak audit

Aplikasi ini kini punya akun. Sebelumnya siapa pun yang tahu alamatnya bisa
membuka setiap layar dan memanggil setiap endpoint; peran di User Management
hanya catatan. Sekarang peran menentukan **apa yang bisa dilakukan** dan **data
siapa yang terkirim**.

### Lima peran

Empat tingkat berurut, ditambah admin yang berdiri **di samping** tangga:

| Peran | Yang ditambahkan atas tingkat di bawahnya |
| --- | --- |
| Sales | Input data konsumen, ekspor CSV, laporan dirinya, lead miliknya |
| Supervisor | Lihat lead satu tim, assign sales, freeze & cairkan sales |
| Manager | Seluruh cluster, assign supervisor ke cluster, stok, siteplan, harga, ambang SLA, kelola akun sales & supervisor |
| CEO | Kelola akun manager, kelola akun CEO & admin, lihat jejak audit |
| **Admin** | Seluruh kemampuan — setingkat CEO — tetapi **bukan bagian hierarki penjualan** |

**Hak menumpuk ke atas dan itu dihitung, bukan ditulis ulang per peran**
(`bangunHak()` di `lib/auth.ts`). Daftar yang disalin empat kali pasti berbeda
isi setelah beberapa bulan, dan yang dibaca orang biasanya yang salah.

**Admin tidak menerima lead dan tidak dihitung dalam laporan pencapaian.** Kalau
ikut, angka penjualan tim akan bergeser setiap kali seseorang memperbaiki data
lewat akun teknis. Setiap tindakannya tercatat di `audit_log`.

**Satu pengecualian yang disengaja pada aturan menumpuk:** mengelola akun
dibatasi pada tingkat *di bawahnya*. Manager mengelola sales dan supervisor
tetapi tidak sesama manager; admin mengelola semuanya kecuali sesama admin.
Tanpa itu, seorang manager bisa menonaktifkan manager lain — dan itu bukan
hierarki, melainkan lingkaran. Aturan yang sama menjaga akun teknis tidak bisa
memperbanyak dirinya sendiri.

### Yang menjaga, dan di mana

| Lapis | Berkas | Menjawab |
| --- | --- | --- |
| Asal permintaan & kunci API | `lib/api-guard.ts` | "Dari mana permintaan ini?" |
| Sesi & peran | `lib/penjaga.ts` | "Siapa pengirimnya, dan boleh apa dia?" |

Keduanya dipakai berurutan. Penjagaan sungguhan ada di **server**;
`lib/akun.tsx` di peramban hanya menyembunyikan tombol yang tidak berhak
ditekan, dan itu bukan pembatasan akses — apa pun yang dipegang peramban bisa
diubah siapa saja yang membuka DevTools.

### Kata sandi dan sesi

- **`scrypt` bawaan Node**, bukan pustaka pihak ketiga: sudah ada di setiap
  runtime yang menjalankan aplikasi ini, dirancang khusus untuk kata sandi, dan
  tidak menambah dependensi yang harus diikuti versinya bertahun-tahun.
- **Yang dikirim ke peramban hanya token acak**; yang disimpan di `sessions`
  hanya sidik SHA-256-nya. Bocornya isi tabel sesi karena itu tidak langsung
  berarti bocornya sesi yang bisa dipakai masuk.
- **Cookie `HttpOnly`, `SameSite=Lax`, `Secure` di produksi.** Tidak ada peran,
  id, atau hak akses yang dititipkan ke peramban.
- **Mengganti kata sandi menghapus seluruh sesi** akun itu. Kata sandi yang
  diganti karena diduga bocor tidak menutup apa pun bila sesi yang telanjur
  terbuka tetap berjalan.
- **Menonaktifkan akun memutus sesinya seketika**, bukan menunggu kedaluwarsa —
  akses yang dicabut hari ini tidak boleh berlaku dua minggu lagi.
- **Kata sandi awal dibangkitkan server** dan ditampilkan **sekali** setelah akun
  dibuat. Kata sandi yang ditentukan pembuatnya cenderung dipakai ulang untuk
  semua orang yang ia buat.
- **Email dibandingkan tanpa memandang besar-kecil huruf** (indeks unik atas
  `LOWER(email)`): dua akun untuk satu orang adalah cara tercepat kehilangan
  jejak siapa melakukan apa.
- **Masuk yang gagal dijawab sama** untuk email asing dan kata sandi salah, dan
  kata sandi tetap diperiksa walau akunnya tidak ada — pesan yang berbeda, atau
  balasan yang lebih cepat, memberi tahu penebak mana alamat yang terdaftar.

### Akun pertama

Akun hanya bisa dibuat akun lain, sementara yang pertama belum punya siapa pun di
atasnya. Jalan keluarnya: `POST /api/auth {aksi:'akun-pertama'}` **hanya terbuka
selama belum ada satu pun akun berkata sandi**, dan perannya selalu CEO — bukan
pilihan pemanggil — supaya jendela sempit itu tidak bisa dipakai membuat apa pun
selain yang dibutuhkan untuk memulai. `POST /api/setup` mengikuti aturan yang
sama.

Data contoh dari "Siapkan database" dibuat **tanpa kata sandi**, jadi tidak satu
pun bisa dipakai masuk: akun contoh berkata sandi yang bisa ditebak jauh lebih
berbahaya daripada daftar pengguna yang masih kosong.

### Migrasi peran lama

Nilai `peran` lama diseragamkan ke kunci baru; yang tidak dikenali jatuh ke
**peran terendah**. Satu hal disengaja dan penting: label lama `Admin` — milik
baris "Admin Penjualan", staf back office — **tidak** dipetakan ke `admin`
teknis. Meloloskannya akan mengubah satu staf administrasi menjadi pemegang
kewenangan setingkat CEO pada saat migrasi berjalan, tanpa seorang pun
memutuskannya.

### Mode peragaan

Tanpa `DATABASE_URL` tidak ada tempat menyimpan akun, jadi tidak ada yang bisa
masuk. Aplikasi tetap berjalan seperti Fase 1 — seluruh layar memakai data
contoh — dan penjagaan peran ikut istirahat karena tidak ada data sungguhan yang
bisa dirugikan. Begitu `DATABASE_URL` terisi, keadaan itu berakhir: sejak saat
itu setiap endpoint menuntut sesi yang sah.

Bila database **terisi tetapi tidak menjawab**, jawabannya "belum masuk", bukan
"sudah masuk" — dan layar masuk menyebut databasenya tidak terhubung alih-alih
menawarkan pembuatan akun pertama, karena akunnya mungkin sudah ada dan hanya
tidak terbaca dari sana.

### Endpoint

| Endpoint | Menuntut |
| --- | --- |
| `GET /api/auth` | — (menjawab siapa yang masuk) |
| `POST /api/auth` | masuk · keluar · ganti sandi · akun pertama |
| `GET/POST/PATCH /api/akun` | wewenang atas peran sasaran; menaikkan peran menuntut wewenang atas peran **lama dan barunya** |
| `POST /api/leads`, `/api/leads/import` | `input_konsumen` |
| `PATCH /api/leads/[id]` | `assign_lead` bila memindahkan sales, selain itu cukup sesi |
| `POST /api/leads/bulk` | `assign_lead` |
| `PATCH /api/inventory` | `input_stok` |
| `POST/PATCH /api/customers` | `input_konsumen` |
| `POST /api/upload` | `kelola_siteplan` |
| `/api/ops?tabel=settings\|automations` | `ubah_sla` |
| `POST /api/sla {cairkan}` | `freeze_sales` |
| `POST /api/setup` | `input_stok`, kecuali saat belum ada akun sama sekali |

`?tabel=users` **dihapus dari `/api/ops`**. Endpoint itu dulu menerima perubahan
kolom `peran` dari siapa pun yang bisa memanggilnya; selama belum ada
autentikasi hal itu tidak berarti apa-apa, tetapi begitu peran menentukan
kewenangan, endpoint yang membiarkan siapa saja menuliskan `peran = 'ceo'`
adalah seluruh hierarkinya sekaligus.

### Jejak audit

`audit_log` mencatat masuk, gagal masuk, keluar, pembuatan dan perubahan akun,
reset kata sandi, perubahan pengaturan, dan pencairan pembekuan. Nama serta peran
pelakunya **disalin apa adanya**, bukan hanya `user_id`: akun bisa dihapus, dan
riwayat yang berubah menjadi "—" saat pelakunya dihapus adalah riwayat yang gagal
pada satu-satunya saat ia dibutuhkan. Pencatatannya *best effort* — pekerjaan
utamanya sudah tersimpan, dan menggagalkan permintaan yang berhasil hanya karena
barisnya gagal ditulis akan melaporkan kegagalan atas pekerjaan yang selesai.

### Yang belum dikerjakan

Peran sudah menentukan **apa yang boleh dilakukan**. Yang belum: **cakupan data**
— sales masih menerima seluruh lead dari `GET /api/leads`, bukan hanya miliknya.
`cakupanLead()` di `lib/auth.ts` sudah menyatakan aturannya (`sendiri` / `tim` /
`semua`); yang belum adalah kueri yang menyaring menurut aturan itu. Itu langkah
berikutnya, dan disebut di sini supaya tidak dikira sudah selesai.

## SLA respons: pemindahan lead & pembekuan akun

Tiga aturan yang saling menyambung, dan urutannya penting:

| Menit | Yang terjadi |
| --- | --- |
| **5** | Lead yang belum direspon pemiliknya **dipindahkan ke sales berikutnya**, dan sales yang melewatkannya **mendapat notifikasi**. |
| **15** | Bila sales itu tetap tidak menyentuh lead tersebut, kelalaiannya naik menjadi **pelanggaran** yang tercatat. |
| **3 pelanggaran** | Akun sales **dibekukan** — berhenti menerima lead sampai supervisor mencairkannya. |

**Kenapa dua ambang, bukan satu.** Memindahkan lead pada menit ke-5 adalah
tindakan untuk *konsumen*: ia sedang menunggu, dan lima menit sudah lama.
Membekukan akun adalah tindakan terhadap *sales*, dan itu tidak pantas
dijatuhkan karena satu telepon terlambat lima menit. Jarak sepuluh menit di
antaranya adalah kesempatan: sales yang tetap menghubungi konsumennya setelah
leadnya berpindah **tidak** mendapat pelanggaran — yang membebaskannya adalah
aktivitas atas lead itu atas namanya sendiri.

**Angkanya bisa diubah kapan saja, tanpa deploy.** Lima, lima belas, dan tiga
adalah keputusan bisnis, dan keputusan bisnis berubah. Ketiganya — beserta
saklar nyala/mati dan batas putaran — dibaca dari tabel `settings` **setiap kali
mesin berjalan** dan diubah dari layar **Settings**; nilai baru berlaku pada
pemeriksaan berikutnya, paling lama satu menit kemudian, termasuk atas lead yang
jamnya sedang berjalan. Nilai yang cacat (nol, negatif, bukan angka) diabaikan
dan diganti bawaannya — satu salah ketik tidak boleh mematikan aturan tanpa ada
yang menyadarinya. Ambang pembekuan juga tidak bisa disetel lebih cepat daripada
ambang pemindahan, karena pelanggaran yang tercatat sebelum leadnya berpindah
membuat angka di layar berhenti punya arti.

| Kunci `settings` | Bawaan | Arti |
| --- | --- | --- |
| `sla_aktif` | `ya` | Saklar utama. `tidak` menghentikan pemindahan dan pencatatan pelanggaran. |
| `sla_respons_menit` | `5` | Menit tanpa respons sebelum lead pindah. |
| `sla_beku_menit` | `15` | Menit tanpa respons sebelum kelalaian menjadi pelanggaran. |
| `sla_beku_strike` | `3` | Pelanggaran aktif yang membekukan akun. |
| `sla_maks_putaran` | `1` | Putaran penuh daftar sales sebelum lead dikembalikan ke kolam. |

**Jam responsnya milik pemilik sekarang, bukan milik lead.** `assigned_at`
dicatat saat lead menjadi milik seorang sales — bukan saat lead masuk — dan
setiap pemindahan memutar ulang jamnya sekaligus mengosongkan `responded_at`.
Mewariskan respons pendahulunya akan membuat pemilik baru kebal SLA.

**"Sales berikutnya", bukan "sales paling ringan".** Lead yang sudah menunggu
lima menit tidak boleh menunggu lagi sementara sistem menimbang beban.
Gilirannya melingkar menurut daftar `users` yang aktif berperan Sales Executive
— jadi daftar giliran mengikuti siapa yang benar-benar bekerja hari ini, bukan
senarai tetap di kode. Akun beku dan nonaktif dilewati: memberi lead kepada
akun beku berarti membekukannya untuk apa-apa.

**Lead tidak berputar selamanya.** Setelah satu putaran penuh tanpa direspon
siapa pun, lead dikembalikan ke kolam Lead Assignment dan jamnya berhenti —
keputusannya diserahkan kepada supervisor, satu-satunya yang bisa
menyelesaikannya. Bila *semua* sales sedang beku, lead ditahan di tempat dan
dilaporkan sebagai "tertahan", bukan dipindahkan kepada akun yang tidak akan
menjawabnya.

**Beku diturunkan, tidak disimpan.** Tidak ada kolom `beku` di tabel pengguna:
keadaannya adalah jumlah pelanggaran yang belum dimaafkan, dihitung saat
dibutuhkan. Menyimpannya di dua tempat berarti menunggu keduanya berbeda.
Mencairkan berarti **memaafkan**, bukan menghapus — barisnya tetap tersimpan
supaya polanya masih terbaca bulan depan. Pembekuan juga ditegakkan di sisi
server, bukan hanya dengan menonaktifkan tombol: `PATCH /api/leads/[id]` dan
`POST /api/leads/bulk` membalas `409` bila tujuannya akun beku.

**Yang disimpan hanya satu tabel**, `sla_pelanggaran`, dan alasannya tunggal:
memindahkan lead memutar ulang jam pada barisnya, jadi bukti bahwa sales
sebelumnya melewatkan batas waktu akan lenyap begitu lead berpindah. Selebihnya
tetap diturunkan. Kunci unik `(sales, lead_id, giliran)` membuat sapuan yang
berjalan berulang kali tidak menumpuk pelanggaran atas kelalaian yang sama.

**Notifikasi** muncul di lonceng topbar dan layar Notifications, diturunkan dari
lead yang sama — bukan tabel notifikasi tersendiri. Sebagai sales yang tampil
hanya lead miliknya sendiri (peringatan hanya berguna bagi yang bisa
menindaklanjutinya) berikut peringatan dini dua menit sebelum lead berpindah;
sebagai supervisor, seluruh tim beserta status pembekuannya. Hitungan menitnya
berdenyut sendiri tiap setengah menit — angka yang membeku sampai halaman dimuat
ulang lebih menyesatkan daripada tidak ada angka.

**Siapa yang menjalankannya.** Aplikasi ini tidak punya penjadwal sendiri, jadi
mesinnya dipicu dua arah: `vercel.json` menyuruh Vercel Cron memanggil
`/api/sla?jalankan=1` tiap menit, dan setiap tab yang terbuka menyapu tiap satu
menit selama tabnya terlihat. Keduanya memanggil mesin yang sama, dan mesin itu
**idempoten** — kunci unik pada tabel pelanggaran dan syarat `sales = pemilik
lama` pada setiap pemindahan membuat dua pemicu yang bertemu pada detik yang
sama tidak memindahkan lead dua kali. Batasnya disebut apa adanya: bila tidak
ada tab terbuka dan cron tidak jalan (paket Hobby hanya sekali sehari), tidak
ada yang bergerak — sapuan berikutnya tetap menemukan seluruh lead yang
tertunda, hanya terlambat, tidak hilang.

**Yang menghentikan jam** adalah aktivitas non-Sistem atas lead: tombol
WhatsApp, tombol telepon, "Catat hasil", catatan di timeline, perpindahan tahap
melewati "Baru", atau `PATCH {direspon:true}`. Semuanya mencatat `oleh` — mesin
membaca kolom itu untuk memutuskan sales mana yang benar-benar menghubungi
konsumennya, dan baris bertanda `Sistem` adalah tulisan mesin itu sendiri, jadi
ia tidak membebaskan siapa pun.

**Layarnya sengaja tidak baru.** Menu di sidebar dikunci PRD v2.0 §4, jadi
mekanisme ini menumpang pada layar yang sudah ada dan memang tempatnya: jam
respons yang sedang berjalan dan beban/pembekuan sales di **Lead Assignment**,
status beku dan tombol cairkan di **User Management**, ambangnya di
**Settings**, peringatannya di **Notifications** dan lonceng topbar.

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
kunci API menahan pemakaian tak sengaja dan pemindaian otomatis, bukan
penyerang yang menyusun permintaannya sendiri. Yang menjawab kebutuhan itu
adalah autentikasi pengguna, yang belum ada.

Sejak autentikasi dipasang, keadaan itu berubah: unggahan menuntut sesi dengan
kemampuan `kelola_siteplan`, dan endpoint yang mengubah data menuntut sesi yang
sah. Kunci API tetap ada untuk pemanggil di luar peramban — skrip, cron,
integrasi lain — yang memang tidak punya sesi.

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
