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
  chapter_slug text,
  user_id uuid not null references auth.users(id) on delete cascade,
  author_name text not null,
  content text not null check (char_length(trim(content)) between 1 and 2000),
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
  rating numeric(3, 2) not null default 5.00 check (rating >= 0 and rating <= 5),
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
create index if not exists idx_comments_comic_only
  on public.comments(comic_slug, created_at desc, id desc)
  where chapter_slug is null;
create index if not exists idx_comments_chapter_created
  on public.comments(comic_slug, chapter_slug, created_at desc, id desc)
  where chapter_slug is not null;
create index if not exists idx_comments_created_desc on public.comments(created_at desc);
create index if not exists idx_comments_user_id on public.comments(user_id);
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
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users delete own comments" on public.comments;
create policy "Users delete own comments" on public.comments
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- Katalog publik opsional
drop policy if exists "Public read comics" on public.comics;
create policy "Public read comics" on public.comics for select using (true);

drop policy if exists "Public read chapters" on public.chapters;
create policy "Public read chapters" on public.chapters for select using (true);

drop policy if exists "Public read chapter_pages" on public.chapter_pages;
create policy "Public read chapter_pages" on public.chapter_pages for select using (true);

drop policy if exists "Public read banners" on public.banners;
create policy "Public read banners" on public.banners for select using (is_active = true);

-- ============================================================================
-- 6. ADMIN ROLE, CONTACT INBOX, MODERATION & STORAGE (comic-media)
-- ============================================================================
alter table public.profiles
  add column if not exists role text not null default 'user'
  check (role in ('user', 'admin'));

drop policy if exists "Users update own profile" on public.profiles;
create policy "Users update own profile" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id)
  with check (
    (select auth.uid()) = id
    and (
      ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'
      or role = 'user'
    )
  );

drop policy if exists "Admins read all profiles" on public.profiles;
create policy "Admins read all profiles" on public.profiles
  for select to authenticated
  using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');

create table if not exists public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) > 0),
  email text not null check (char_length(trim(email)) > 0),
  topic text not null default 'request',
  message text not null check (char_length(trim(message)) > 0),
  status text not null default 'unread' check (status in ('unread', 'read', 'resolved')),
  created_at timestamptz not null default now()
);

create index if not exists idx_contact_messages_created on public.contact_messages(created_at desc);
alter table public.contact_messages enable row level security;

drop policy if exists "Anyone can submit contact messages" on public.contact_messages;
create policy "Anyone can submit contact messages" on public.contact_messages
  for insert to anon, authenticated
  with check (char_length(trim(name)) > 0 and char_length(trim(email)) > 0 and char_length(trim(message)) > 0);

drop policy if exists "Admins manage contact messages" on public.contact_messages;
create policy "Admins manage contact messages" on public.contact_messages
  for all to authenticated
  using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin')
  with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "Admins manage comics" on public.comics;
create policy "Admins manage comics" on public.comics
  for all to authenticated
  using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin')
  with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "Admins manage chapters" on public.chapters;
create policy "Admins manage chapters" on public.chapters
  for all to authenticated
  using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin')
  with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "Admins manage chapter_pages" on public.chapter_pages;
create policy "Admins manage chapter_pages" on public.chapter_pages
  for all to authenticated
  using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin')
  with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "Admins manage banners" on public.banners;
create policy "Admins manage banners" on public.banners
  for all to authenticated
  using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin')
  with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "Admins delete any comments" on public.comments;
create policy "Admins delete any comments" on public.comments
  for delete to authenticated
  using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');

create or replace function public.admin_set_user_role(target_user_id uuid, new_role text)
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if coalesce((auth.jwt() -> 'app_metadata' ->> 'role'), '') <> 'admin' then
    raise exception 'Akses ditolak: hanya admin yang dapat mengubah peran pengguna.';
  end if;

  if new_role not in ('user', 'admin') then
    raise exception 'Peran tidak valid.';
  end if;

  if target_user_id = auth.uid() and new_role <> 'admin' then
    raise exception 'Tidak dapat mencabut akses admin dari akun sendiri.';
  end if;

  update auth.users
  set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || jsonb_build_object('role', new_role)
  where id = target_user_id;

  update public.profiles
  set role = new_role, updated_at = now()
  where id = target_user_id;
end;
$$;

revoke execute on function public.admin_set_user_role(uuid, text) from public, anon;
grant execute on function public.admin_set_user_role(uuid, text) to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'comic-media',
  'comic-media',
  true,
  10485760,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/svg+xml']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public view comic-media" on storage.objects;
create policy "Public view comic-media" on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'comic-media');

drop policy if exists "Admins insert comic-media" on storage.objects;
create policy "Admins insert comic-media" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'comic-media'
    and ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'
  );

drop policy if exists "Admins update comic-media" on storage.objects;
create policy "Admins update comic-media" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'comic-media'
    and ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'
  )
  with check (
    bucket_id = 'comic-media'
    and ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'
  );

drop policy if exists "Admins delete comic-media" on storage.objects;
create policy "Admins delete comic-media" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'comic-media'
    and ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'
  );

-- ============================================================================
-- 7. AUTO-CALCULATE COMIC RATING FROM READER SUBMISSIONS (DEFAULT 5.00)
-- ============================================================================
create or replace function public.recalculate_comic_rating()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_slug text;
  v_avg numeric(3, 2);
begin
  v_slug := coalesce(new.comic_slug, old.comic_slug);

  select coalesce(round(avg(score)::numeric, 2), 5.00)
  into v_avg
  from public.comic_ratings
  where comic_slug = v_slug;

  update public.comics
  set rating = v_avg
  where slug = v_slug;

  return coalesce(new, old);
end;
$$;

revoke execute on function public.recalculate_comic_rating() from public, anon, authenticated;

drop trigger if exists trg_recalculate_comic_rating on public.comic_ratings;
create trigger trg_recalculate_comic_rating
  after insert or update or delete on public.comic_ratings
  for each row execute function public.recalculate_comic_rating();

-- ============================================================================
-- 8. REAL READER TRACKING (AUTOMATICALLY COUNTS WEB USERS READING A COMIC)
-- ============================================================================
create table if not exists public.comic_readers (
  id bigint generated always as identity primary key,
  comic_slug text not null references public.comics(slug) on update cascade on delete cascade,
  reader_key text not null,
  user_id uuid references auth.users(id) on delete set null,
  first_read_at timestamptz not null default now(),
  last_read_at timestamptz not null default now(),
  unique (comic_slug, reader_key)
);

create index if not exists idx_comic_readers_user_id
  on public.comic_readers(user_id)
  where user_id is not null;

alter table public.comic_readers enable row level security;

drop policy if exists "Admins read comic_readers" on public.comic_readers;
create policy "Admins read comic_readers" on public.comic_readers
  for select to authenticated
  using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');

create or replace function public.recalculate_comic_views()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_slug text;
  v_count bigint;
begin
  v_slug := coalesce(new.comic_slug, old.comic_slug);

  select count(*)
  into v_count
  from public.comic_readers
  where comic_slug = v_slug;

  update public.comics
  set views = coalesce(v_count, 0)
  where slug = v_slug;

  return coalesce(new, old);
end;
$$;

revoke execute on function public.recalculate_comic_views() from public, anon, authenticated;

drop trigger if exists trg_recalculate_comic_views on public.comic_readers;
create trigger trg_recalculate_comic_views
  after insert or delete on public.comic_readers
  for each row execute function public.recalculate_comic_views();

create or replace function public.record_comic_read(
  p_comic_slug text,
  p_guest_token text default null
)
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  v_slug text := nullif(trim(coalesce(p_comic_slug, '')), '');
  v_uid uuid := auth.uid();
  v_guest text := nullif(trim(coalesce(p_guest_token, '')), '');
  v_reader_key text;
  v_views bigint := 0;
begin
  if v_slug is null then
    return 0;
  end if;

  if not exists (select 1 from public.comics where slug = v_slug) then
    return 0;
  end if;

  if v_guest is not null and v_guest !~ '^[A-Za-z0-9_-]{16,64}$' then
    v_guest := null;
  end if;

  if v_uid is not null then
    v_reader_key := 'user:' || v_uid::text;

    if v_guest is not null then
      if exists (
        select 1
        from public.comic_readers
        where comic_slug = v_slug and reader_key = v_reader_key
      ) then
        delete from public.comic_readers
        where comic_slug = v_slug
          and reader_key = 'guest:' || v_guest
          and user_id is null;
      else
        begin
          update public.comic_readers
          set
            reader_key = v_reader_key,
            user_id = v_uid,
            last_read_at = now()
          where comic_slug = v_slug
            and reader_key = 'guest:' || v_guest
            and user_id is null;
        exception
          when unique_violation then
            delete from public.comic_readers
            where comic_slug = v_slug
              and reader_key = 'guest:' || v_guest
              and user_id is null;
        end;
      end if;
    end if;

    insert into public.comic_readers (comic_slug, reader_key, user_id)
    values (v_slug, v_reader_key, v_uid)
    on conflict (comic_slug, reader_key) do update
    set last_read_at = now()
    where public.comic_readers.last_read_at < now() - interval '5 minutes';
  elsif v_guest is not null then
    v_reader_key := 'guest:' || v_guest;

    insert into public.comic_readers (comic_slug, reader_key, user_id)
    values (v_slug, v_reader_key, null)
    on conflict (comic_slug, reader_key) do update
    set last_read_at = now()
    where public.comic_readers.last_read_at < now() - interval '5 minutes';
  end if;

  select views into v_views from public.comics where slug = v_slug;
  return coalesce(v_views, 0);
end;
$$;

revoke execute on function public.record_comic_read(text, text) from public;
grant execute on function public.record_comic_read(text, text) to anon, authenticated;

-- ============================================================================
-- 9. REALTIME SUBSCRIPTION FOR LIVE COMMENTS
-- ============================================================================
do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'comments'
  ) then
    alter publication supabase_realtime add table public.comments;
  end if;
end $$;
