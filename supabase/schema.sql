-- Skema Database DiKOMIK untuk Supabase (PostgreSQL)
-- Jalankan file ini di Supabase SQL Editor untuk mengaktifkan backend cloud.

create extension if not exists "pgcrypto";

create table if not exists public.comics (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  title text not null,
  alt_title text,
  synopsis text not null default '',
  author text not null default 'Anonim',
  artist text not null default 'Anonim',
  category text not null check (category in ('Project', 'Mirror', 'OneShot')),
  type text not null check (type in ('Manhwa', 'Manga', 'Manhua')),
  status text not null check (status in ('Ongoing', 'Completed', 'Hiatus')),
  genres text[] not null default '{}',
  rating numeric(3, 2) not null default 8.50,
  views bigint not null default 0,
  release_year integer not null default 2026,
  featured boolean not null default false,
  cover_url text not null,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table if not exists public.chapters (
  id uuid primary key default gen_random_uuid(),
  comic_id uuid not null references public.comics(id) on delete cascade,
  slug text not null,
  chapter_number numeric(8, 2) not null,
  chapter_label text not null,
  title text not null default '',
  read_time text not null default '5 menit',
  published_at date not null default current_date,
  created_at timestamptz not null default now(),
  unique (comic_id, slug)
);

create table if not exists public.chapter_pages (
  id uuid primary key default gen_random_uuid(),
  chapter_id uuid not null references public.chapters(id) on delete cascade,
  page_number integer not null,
  image_url text not null,
  unique (chapter_id, page_number)
);

create table if not exists public.banners (
  id uuid primary key default gen_random_uuid(),
  image_url text not null,
  href text,
  alt text not null,
  badge text,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.bookmarks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  comic_id uuid not null references public.comics(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id, comic_id)
);

create table if not exists public.reading_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  comic_id uuid not null references public.comics(id) on delete cascade,
  chapter_id uuid not null references public.chapters(id) on delete cascade,
  page_index integer not null default 1,
  total_pages integer not null default 1,
  updated_at timestamptz not null default now(),
  unique (user_id, comic_id)
);

create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  comic_id uuid not null references public.comics(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  author_name text not null,
  content text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_comics_category on public.comics(category);
create index if not exists idx_comics_updated_at on public.comics(updated_at desc);
create index if not exists idx_chapters_comic_id on public.chapters(comic_id, chapter_number desc);
create index if not exists idx_chapter_pages_chapter_id on public.chapter_pages(chapter_id, page_number asc);
create index if not exists idx_comments_comic_id on public.comments(comic_id, created_at desc);

alter table public.comics enable row level security;
alter table public.chapters enable row level security;
alter table public.chapter_pages enable row level security;
alter table public.banners enable row level security;
alter table public.bookmarks enable row level security;
alter table public.reading_history enable row level security;
alter table public.comments enable row level security;

-- Publik dapat membaca katalog, chapter, halaman, banner, dan komentar
create policy "Public read comics" on public.comics for select using (true);
create policy "Public read chapters" on public.chapters for select using (true);
create policy "Public read chapter_pages" on public.chapter_pages for select using (true);
create policy "Public read banners" on public.banners for select using (is_active = true);
create policy "Public read comments" on public.comments for select using (true);

-- Pengguna terautentikasi dapat mengelola bookmark, riwayat baca, dan komentarnya sendiri
create policy "User manage bookmarks" on public.bookmarks
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "User manage reading_history" on public.reading_history
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "User insert comments" on public.comments
  for insert with check (auth.uid() = user_id or user_id is null);
