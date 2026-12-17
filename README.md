# DiKOMIK — Platform Baca Komik Online

DiKOMIK adalah aplikasi web pembaca komik (Manhwa, Manga, dan Manhua) berbahasa Indonesia yang dibangun dengan **Next.js 14 App Router**, **TypeScript**, dan **Tailwind CSS**, serta terhubung dengan **Supabase Auth + PostgreSQL** untuk deployment **Vercel**.

## Fitur Utama

- **Beranda Interaktif (`/home`)**: Banner sponsor, Pilihan Editor (*Featured Spotlight*), strip *Lanjutkan Membaca*, filter kategori (`Project`, `Mirror`, `OneShot`), pengurutan (`Terbaru`, `Terpopuler`, `Rating Tertinggi`, `Judul`), serta pagination penuh.
- **Pencarian & Filter Lanjutan (`/search`)**: Live autocomplete di Navbar, pencarian judul/kreator, filter kategori, tipe (`Manhwa`/`Manga`/`Manhua`), status (`Ongoing`/`Completed`/`Hiatus`), multi-genre chips, dan sinkronisasi URL query.
- **Halaman Detail Komik (`/comic/[slug]`)**: Sinopsis, metadata lengkap, genre klik-langsung, rating pengguna, daftar chapter dengan pencarian & pengurutan, indikator chapter sudah dibaca, komentar pembaca (tersimpan di Supabase), dan rekomendasi komik serupa.
- **Pembaca Chapter Lengkap (`/read/[comicSlug]/[chapterSlug]`)**:
  - Mode **Webtoon** (scroll vertikal) dan **Satu Halaman** (`Single Page`).
  - Pilihan lebar tampilan (`Ramping`, `Normal`, `Lebar`, `Penuh`).
  - Toolbar auto-toggle (klik area gambar), pemilih chapter, layar penuh, pelacakan halaman otomatis, dan shortcut keyboard (`←`/`→`, `M` ganti mode, `F` layar penuh).
- **Library & Akun Supabase (`/library` & `/auth/callback`)**: Autentikasi Masuk/Daftar dengan Supabase Auth, sinkronisasi otomatis bookmark, riwayat baca, chapter terbaca, rating, komentar, serta Export/Import backup JSON.
- **Halaman Informasi & API**: `/about`, `/dmca`, `/privacy`, `/contact`, `/api/health`, `/api/comics`, `/api/comics/[slug]`, `sitemap.xml`, `robots.txt`, dan `manifest.webmanifest`.

## Arsitektur Penyimpanan Terpisah (Supabase + Cloudinary)

- **Supabase (PostgreSQL + Auth + Storage `comic-media`)**: menyimpan akun pengguna, bookmark, riwayat baca, rating, komentar, pesan kontak, metadata komik/chapter, sampul, dan banner.
- **Cloudinary (`dikomik/chapters/<comic-slug>/<chapter-slug>`)**: menyimpan khusus seluruh **file gambar halaman komik** menggunakan **signed direct upload** dari `/admin` (aman, melewati batas payload 4.5 MB serverless Vercel, serta otomatis terkompresi `f_auto,q_auto` WebP/AVIF).

### Environment Variables Cloudinary di Vercel

Tambahkan variabel berikut di **Vercel Project → Settings → Environment Variables** lalu **Redeploy**:

- `CLOUDINARY_CLOUD_NAME`
- `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME` (isi sama dengan `CLOUDINARY_CLOUD_NAME`)
- `CLOUDINARY_API_KEY`
- `CLOUDINARY_API_SECRET` (pilih tipe **Secret** / Sensitive)

## Menghubungkan Supabase di Vercel

1. **Buat Project Supabase** di [supabase.com](https://supabase.com) atau hubungkan langsung melalui **Vercel Marketplace → Supabase Integration**.
2. **Jalankan Skema Database**: Buka **Supabase Dashboard → SQL Editor → New Query**, salin seluruh isi [`supabase/schema.sql`](supabase/schema.sql), lalu klik **Run**.
   Ini akan membuat tabel `profiles`, `user_bookmarks`, `reading_history`, `read_chapters`, `comic_ratings`, `comments` lengkap dengan trigger profil & Row Level Security (RLS).
3. **Atur Environment Variables di Vercel** (**Vercel Project → Settings → Environment Variables**):
   - `NEXT_PUBLIC_SUPABASE_URL` = Project URL Supabase kamu
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = Anon / Publishable Key Supabase kamu (atau `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` otomatis dari integrasi Vercel)
   - `NEXT_PUBLIC_SITE_URL` = URL domain Vercel kamu (mis. `https://dikomik.vercel.app`)
   Lalu lakukan **Redeploy** agar variabel terbaca oleh build Next.js.
4. **Atur Redirect URL di Supabase**: Di **Supabase → Authentication → URL Configuration**, tambahkan `https://<domain-vercel-kamu>/auth/callback` ke daftar **Redirect URLs** dan perbarui **Site URL**.

## Menjalankan Secara Lokal

```bash
npm install
npm run dev
```

Salin `.env.local.example` ke `.env.local` dan isi kredensial Supabase sebelum menguji login/sinkronisasi database secara lokal.

## Build Produksi

```bash
npx tsc --noEmit
npm run lint
npm run build
npm run start
```
