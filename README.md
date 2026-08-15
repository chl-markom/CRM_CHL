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

Aplikasi dilindungi login per pengguna. Dua tingkat hak akses:

- **Manajer** — semua menu terbuka.
- **Sales** — Settings, User Management, Analytics, Marketing, Automation, dan
  layar Status layanan disembunyikan *dan* ditolak servernya. Sisanya
  (Dashboard, Leads, Sales, Inventory, Transaction, Customer, Notifications)
  terbuka seperti biasa.

Penolakannya terjadi di server — `middleware.ts` untuk rute, dan `guardSesi()`
di tiap endpoint yang mengubah data. Menyembunyikan menu dari sidebar saja
tidak menghentikan siapa pun yang mengetik alamatnya langsung, jadi tidak
diandalkan sebagai pengaman.

### Menyalakannya

1. Sambungkan Neon (`DATABASE_URL`) — akun disimpan di sana.
2. Isi `AUTH_SECRET` (`openssl rand -hex 32`). Boleh dilewati; bila kosong
   kuncinya diturunkan dari `DATABASE_URL`, tapi mengganti connection string
   nanti akan membatalkan sesi semua orang.
3. Buka **`/setup`** → **Siapkan database**. Tombol itu membuat tabel, mengisi
   data contoh, lalu memberi setiap pengguna username dan kata sandi awal.
   **Daftar akun beserta kata sandinya hanya tampil sekali di layar itu** —
   yang tersimpan di database cuma hash scrypt-nya. Catat sebelum menutup.
4. Bagikan ke masing-masing orang, lalu minta mereka menggantinya lewat menu
   akun di pojok kanan atas → **Ganti kata sandi**.

Kata sandi awalnya `chl2026` kecuali `AUTH_DEFAULT_PASSWORD` diisi. Karena
bawaan itu tertulis di sini, isilah variabelnya untuk deployment sungguhan.

Hak akses awal ditebak dari jabatan: yang mengandung *supervisor*, *manajer*,
*admin*, *direktur*, atau *owner* jadi manajer; sisanya sales. Setelah itu
kolomnya berdiri sendiri — mengubah jabatan tidak ikut mengubah hak akses.
Mengubahnya untuk sekarang lewat SQL di Neon:

```sql
update users set akses = 'manager' where username = 'supervisor';
```

### Tanpa database

Tanpa `DATABASE_URL` tidak ada akun untuk diperiksa, jadi aplikasi terbuka
tanpa login memakai data contoh Fase 1 — mode prototipe, ditandai terus terang
di topbar dan di `/setup`. **Jangan deploy ke publik dalam keadaan itu.**

## Layanan (Neon, Blob, kunci API)

Semuanya **opsional** — tanpa satu pun, aplikasi tetap jalan memakai data
placeholder Fase 1. Buka **`/setup`** untuk melihat status masing-masing;
layar itu menguji koneksi sungguhan, bukan sekadar mengecek variabel terisi.

| Layanan | Variabel | Dipakai untuk |
| --- | --- | --- |
| Neon (Postgres) | `DATABASE_URL` | Tabel `leads`, `users`, `assets` — dan yang menyalakan login |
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
