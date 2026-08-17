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

## Login & hak akses

**Bawaannya login mati.** Menyambungkan Neon cukup untuk membuat aplikasi
tersimpan datanya — form jalan, tombol simpan jalan, tidak ada yang terkunci.
Login adalah langkah terpisah yang dinyalakan kalau memang sudah mau dipakai.

Kalau dinyalakan, ada dua tingkat hak akses:

- **Manajer** — semua menu terbuka.
- **Sales** — Settings, User Management, Analytics, Marketing, Automation, dan
  layar Status layanan disembunyikan *dan* ditolak servernya. Sisanya
  (Dashboard, Leads, Sales, Inventory, Transaction, Customer, Notifications)
  terbuka seperti biasa.

Penolakannya terjadi di server — `middleware.ts` untuk rute, dan `guardSesi()`
di tiap endpoint yang mengubah data. Menyembunyikan menu dari sidebar saja
tidak menghentikan siapa pun yang mengetik alamatnya langsung, jadi tidak
diandalkan sebagai pengaman.

### Menyalakannya — urutannya tidak boleh dibalik

1. Sambungkan Neon (`DATABASE_URL`), **biarkan `AUTH_AKTIF` kosong**.
2. Isi `AUTH_SECRET` (`openssl rand -hex 32`). Boleh dilewati; bila kosong
   kuncinya diturunkan dari `DATABASE_URL`, tapi mengganti connection string
   nanti akan membatalkan sesi semua orang.
3. Buka **`/setup`** → **Siapkan database** (tabel + data contoh).
4. Buka **`/setup`** → **Buat akun login**. Ini yang memberi setiap pengguna
   username dan kata sandi awal. **Daftarnya hanya tampil sekali di layar
   itu** — yang tersimpan di database cuma hash scrypt-nya. Catat dulu.
5. Baru isi `AUTH_AKTIF=1` dan **deploy ulang**.
6. Bagikan ke masing-masing orang, lalu minta mereka menggantinya lewat menu
   akun di pojok kanan atas → **Ganti kata sandi**.

Menyalakan saklarnya sebelum langkah 4 akan mengunci semua orang di luar:
layar login meminta kredensial yang belum pernah dibuat, dan `/setup` sendiri
ada di balik login. Jalan keluarnya cuma mengosongkan `AUTH_AKTIF` lagi lalu
deploy ulang — merepotkan, dan itulah kenapa pembuatan akun dipisahkan jadi
tombolnya sendiri alih-alih ikut menumpang di "Siapkan database".

Kata sandi awalnya `chl2026` kecuali `AUTH_DEFAULT_PASSWORD` diisi. Karena
bawaan itu tertulis di sini, isilah variabelnya untuk deployment sungguhan.

Hak akses awal ditebak dari jabatan: yang mengandung *supervisor*, *manajer*,
*admin*, *direktur*, atau *owner* jadi manajer; sisanya sales. Setelah itu
kolomnya berdiri sendiri — mengubah jabatan tidak ikut mengubah hak akses.
Mengubahnya untuk sekarang lewat SQL di Neon:

```sql
update users set akses = 'manager' where username = 'supervisor';
```

### Selama login masih mati

Semua layar terbuka dan semua tombol simpan bekerja — itu memang keadaan yang
dituju supaya aplikasi bisa dipakai lebih dulu. Konsekuensinya jujur disebut:
siapa pun yang tahu alamatnya bisa membuka dan mengubah data. Aman untuk
dipakai internal sementara; nyalakan login sebelum alamatnya beredar luas.

## Layanan (Neon, Blob, kunci API)

Semuanya **opsional** — tanpa satu pun, aplikasi tetap jalan memakai data
placeholder Fase 1. Buka **`/setup`** untuk melihat status masing-masing;
layar itu menguji koneksi sungguhan, bukan sekadar mengecek variabel terisi.

| Layanan | Variabel | Dipakai untuk |
| --- | --- | --- |
| Neon (Postgres) | `DATABASE_URL` | Tabel `leads`, `users`, `assets` |
| Autentikasi | `AUTH_AKTIF` | Saklar login. Kosong = mati (bawaan) |
| Autentikasi | `AUTH_SECRET` | Tanda tangan cookie sesi (opsional, lihat di atas) |
| Autentikasi | `AUTH_DEFAULT_PASSWORD` | Kata sandi awal akun yang dibuat seed |
| Vercel Blob | `BLOB_READ_WRITE_TOKEN` | Gambar siteplan & foto cluster |
| OpenAI | `OPENAI_API_KEY` | Tombol “Analisis dengan AI” di All Leads |
| Kunci API | `CRM_API_KEY` | Akses untuk pemanggil dari luar aplikasi |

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
tidak punya tempat aman untuk menyimpan kunci itu, dan di sana cookie sesi yang
menjaganya. Sebaliknya, permintaan yang membawa kunci ini lolos tanpa sesi dan
diperlakukan setara manajer — perlakukan kuncinya seperti kata sandi manajer.

## Dokumentasi

Detail arsitektur, peta layar, dan catatan implementasi ada di
[`IMPLEMENTATION.md`](./IMPLEMENTATION.md).

## Tumpukan teknologi

- Next.js 15 (App Router) + React 19
- TypeScript
- Design system Broadsheet (`app/broadsheet.css`)
- Ikon Phosphor duotone
