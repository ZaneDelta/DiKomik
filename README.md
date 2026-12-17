# DiKOMIK — Platform Baca Komik Online

DiKOMIK adalah aplikasi web pembaca komik (Manhwa, Manga, dan Manhua) berbahasa Indonesia yang dibangun dengan **Next.js 14 App Router**, **TypeScript**, dan **Tailwind CSS**, serta siap dihubungkan dengan **Supabase** & **Cloudinary**.

## Fitur Utama

- **Beranda Interaktif (`/home`)**: Banner sponsor, Pilihan Editor (*Featured Spotlight*), strip *Lanjutkan Membaca*, filter kategori (`Project`, `Mirror`, `OneShot`), pengurutan (`Terbaru`, `Terpopuler`, `Rating Tertinggi`, `Judul`), serta pagination penuh.
- **Pencarian & Filter Lanjutan (`/search`)**: Live autocomplete di Navbar, pencarian judul/kreator, filter kategori, tipe (`Manhwa`/`Manga`/`Manhua`), status (`Ongoing`/`Completed`/`Hiatus`), multi-genre chips, dan sinkronisasi URL query.
- **Halaman Detail Komik (`/comic/[slug]`)**: Sinopsis, metadata lengkap, genre klik-langsung, rating pengguna, daftar chapter dengan pencarian & pengurutan, indikator chapter sudah dibaca, komentar pembaca, dan rekomendasi komik serupa.
- **Pembaca Chapter Lengkap (`/read/[comicSlug]/[chapterSlug]`)**:
  - Mode **Webtoon** (scroll vertikal) dan **Satu Halaman** (`Single Page`).
  - Pilihan lebar tampilan (`Ramping`, `Normal`, `Lebar`, `Penuh`).
  - Toolbar auto-toggle (klik area gambar), pemilih chapter, layar penuh, pelacakan halaman otomatis, dan shortcut keyboard (`←`/`→`, `M` ganti mode, `F` layar penuh).
- **Library & Akun (`/library`)**: Bookmark, riwayat baca dengan progress bar, ekspor/impor backup JSON, serta modal akun pembaca (mendukung mode lokal browser maupun autentikasi cloud Supabase).
- **Halaman Informasi & API**: `/about`, `/dmca`, `/privacy`, `/contact`, `/api/health`, `/api/comics`, `/api/comics/[slug]`, `sitemap.xml`, `robots.txt`, dan `manifest.webmanifest`.

## Menjalankan Secara Lokal

```bash
npm install
npm run dev
```

Buka `http://localhost:3000` di browser (otomatis diarahkan ke `/home`).

## Environment Variables (Opsional)

Salin `.env.local.example` menjadi `.env.local` bila ingin mengaktifkan backend cloud:

- `NEXT_PUBLIC_SITE_URL`: URL produksi situs (mis. `https://dikomik.id`).
- `NEXT_PUBLIC_SUPABASE_URL` & `NEXT_PUBLIC_SUPABASE_ANON_KEY`: Integrasi auth & database Supabase (jalankan `supabase/schema.sql` di Supabase SQL Editor).
- `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`: CDN gambar Cloudinary.

Tanpa `.env.local`, DiKOMIK tetap berjalan penuh menggunakan 30 katalog komik lokal dan penyimpanan browser (`localStorage`).

## Build Produksi

```bash
npx tsc --noEmit
npm run lint
npm run build
npm run start
```
