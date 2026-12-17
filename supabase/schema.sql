-- Skema Database DiKOMIK untuk Supabase (PostgreSQL)
-- Jalankan seluruh script ini di Supabase SQL Editor (Dashboard -> SQL Editor -> New Query).
-- Script bersifat idempoten (aman dijalankan ulang).

create extension if not exists "pgcrypto";

-- ============================================================================
-- 1. PROFIL PENGGUNA (terhubung ke auth.users)
-- ============================================================================
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null,
  email text,
  updated_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name, email)
  values (
    new.id,
    coalesce(
      nullif(trim(new.raw_user_meta_data ->> 'name'), ''),
      split_part(coalesce(new.email, 'pembaca'), '@', 1),
      'Pembaca'
    ),
    new.email
  )
  on conflict (id) do update
  set
    email = excluded.email,
    updated_at = now();
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============================================================================
-- 2. BOOKMARK, RIWAYAT BACA, CHAPTER TERBACA, RATING & KOMENTAR
-- ============================================================================
create table if not exists public.user_bookmarks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  comic_slug text not null,
  created_at timestamptz not null default now(),
  unique (user_id, comic_slug)
);

create table if not exists public.reading_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  comic_slug text not null,
  chapter_slug text not null,
  chapter_label text not null,
  page_index integer not null default 1,
  total_pages integer not null default 1,
  updated_at timestamptz not null default now(),
  unique (user_id, comic_slug)
);

create table if not exists public.read_chapters (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  comic_slug text not null,
  chapter_slug text not null,
  read_at timestamptz not null default now(),
  unique (user_id, comic_slug, chapter_slug)
);

create table if not exists public.comic_ratings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  comic_slug text not null,
  score integer not null check (score between 1 and 5),
  updated_at timestamptz not null default now(),
  unique (user_id, comic_slug)
);

create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  comic_slug text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  author_name text not null,
  content text not null check (char_length(trim(content)) > 0),
  created_at timestamptz not null default now()
);

-- ============================================================================
-- 3. TABEL KATALOG OPSIONAL (untuk ekspansi CMS di masa mendatang)
-- ============================================================================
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
  rating numeric(3, 2) not null default 4.50 check (rating >= 0 and rating <= 5),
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

-- ============================================================================
-- 4. INDEXES
-- ============================================================================
create index if not exists idx_user_bookmarks_user_slug on public.user_bookmarks(user_id, comic_slug);
create index if not exists idx_reading_history_user_updated on public.reading_history(user_id, updated_at desc);
create index if not exists idx_read_chapters_user_slug on public.read_chapters(user_id, comic_slug);
create index if not exists idx_comic_ratings_user_slug on public.comic_ratings(user_id, comic_slug);
create index if not exists idx_comments_slug_created on public.comments(comic_slug, created_at desc);
create index if not exists idx_comics_category on public.comics(category);
create index if not exists idx_chapters_comic_id on public.chapters(comic_id, chapter_number desc);

-- ============================================================================
-- 5. ROW LEVEL SECURITY (RLS)
-- ============================================================================
alter table public.profiles enable row level security;
alter table public.user_bookmarks enable row level security;
alter table public.reading_history enable row level security;
alter table public.read_chapters enable row level security;
alter table public.comic_ratings enable row level security;
alter table public.comments enable row level security;
alter table public.comics enable row level security;
alter table public.chapters enable row level security;
alter table public.chapter_pages enable row level security;
alter table public.banners enable row level security;

-- Profiles
drop policy if exists "Users read own profile" on public.profiles;
create policy "Users read own profile" on public.profiles
  for select using (auth.uid() = id);

drop policy if exists "Users insert own profile" on public.profiles;
create policy "Users insert own profile" on public.profiles
  for insert with check (auth.uid() = id);

drop policy if exists "Users update own profile" on public.profiles;
create policy "Users update own profile" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);

-- User Bookmarks
drop policy if exists "Users manage own bookmarks" on public.user_bookmarks;
create policy "Users manage own bookmarks" on public.user_bookmarks
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Reading History
drop policy if exists "Users manage own reading_history" on public.reading_history;
create policy "Users manage own reading_history" on public.reading_history
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Read Chapters
drop policy if exists "Users manage own read_chapters" on public.read_chapters;
create policy "Users manage own read_chapters" on public.read_chapters
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Comic Ratings
drop policy if exists "Users manage own comic_ratings" on public.comic_ratings;
create policy "Users manage own comic_ratings" on public.comic_ratings
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Comments
drop policy if exists "Public read comments" on public.comments;
create policy "Public read comments" on public.comments
  for select using (true);

drop policy if exists "Authenticated users insert own comments" on public.comments;
create policy "Authenticated users insert own comments" on public.comments
  for insert with check (auth.uid() = user_id);

drop policy if exists "Users delete own comments" on public.comments;
create policy "Users delete own comments" on public.comments
  for delete using (auth.uid() = user_id);

-- Katalog publik opsional
drop policy if exists "Public read comics" on public.comics;
create policy "Public read comics" on public.comics for select using (true);

drop policy if exists "Public read chapters" on public.chapters;
create policy "Public read chapters" on public.chapters for select using (true);

drop policy if exists "Public read chapter_pages" on public.chapter_pages;
create policy "Public read chapter_pages" on public.chapter_pages for select using (true);

drop policy if exists "Public read banners" on public.banners;
create policy "Public read banners" on public.banners for select using (is_active = true);
