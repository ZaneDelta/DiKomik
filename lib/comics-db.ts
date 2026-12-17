import {
  dummyBanners,
  dummyComics,
  type Banner,
  type Chapter,
  type Comic,
  type ComicCategory,
  type ComicStatus,
  type ComicType,
} from "@/lib/data";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";

interface DbChapterPage {
  page_number: number;
  image_url: string;
}

interface DbChapter {
  id: string;
  slug: string;
  chapter_number: number | string;
  chapter_label: string;
  title: string;
  read_time: string;
  published_at: string;
  chapter_pages?: DbChapterPage[];
}

interface DbComic {
  id: string;
  slug: string;
  title: string;
  alt_title: string | null;
  synopsis: string;
  author: string;
  artist: string;
  category: ComicCategory;
  type: ComicType;
  status: ComicStatus;
  genres: string[] | null;
  rating: number | string;
  views: number | string;
  release_year: number;
  featured: boolean;
  cover_url: string;
  updated_at: string;
  chapters?: DbChapter[];
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

function mapDbComic(row: DbComic): Comic {
  const chapters: Chapter[] = (row.chapters ?? [])
    .map((ch) => {
      const sortedPages = [...(ch.chapter_pages ?? [])]
        .sort((a, b) => a.page_number - b.page_number)
        .map((p) => p.image_url);

      return {
        id: ch.id,
        slug: ch.slug,
        number: Number(ch.chapter_number) || 1,
        chapterLabel: ch.chapter_label,
        title: ch.title || "",
        readTime: ch.read_time || "5 menit",
        publishedAt: ch.published_at || new Date().toISOString().slice(0, 10),
        pages: sortedPages,
      };
    })
    .sort((a, b) => b.number - a.number);

  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    altTitle: row.alt_title || row.title,
    synopsis: row.synopsis || "",
    author: row.author || "Anonim",
    artist: row.artist || "Anonim",
    category: row.category,
    type: row.type,
    status: row.status,
    genres: Array.isArray(row.genres) ? row.genres : [],
    rating: Math.min(5, Math.max(0, Number(row.rating) || 4.5)),
    views: Number(row.views) || 0,
    releaseYear: Number(row.release_year) || 2026,
    updatedAt: (row.updated_at || new Date().toISOString()).slice(0, 10),
    featured: Boolean(row.featured),
    coverUrl: row.cover_url || null,
    chapters,
  };
}

export async function fetchCatalogComics(): Promise<Comic[]> {
  const client = getSupabaseClient();
  if (!isSupabaseConfigured || !client) {
    return dummyComics;
  }

  try {
    const { data, error } = await client
      .from("comics")
      .select(
        "id, slug, title, alt_title, synopsis, author, artist, category, type, status, genres, rating, views, release_year, featured, cover_url, updated_at, chapters(id, slug, chapter_number, chapter_label, title, read_time, published_at, chapter_pages(page_number, image_url))"
      )
      .order("updated_at", { ascending: false });

    if (error || !data || data.length === 0) {
      return dummyComics;
    }

    return (data as unknown as DbComic[]).map(mapDbComic);
  } catch {
    return dummyComics;
  }
}

export async function fetchComicBySlug(
  slug: string
): Promise<Comic | undefined> {
  const client = getSupabaseClient();
  if (isSupabaseConfigured && client) {
    try {
      const { data, error } = await client
        .from("comics")
        .select(
          "id, slug, title, alt_title, synopsis, author, artist, category, type, status, genres, rating, views, release_year, featured, cover_url, updated_at, chapters(id, slug, chapter_number, chapter_label, title, read_time, published_at, chapter_pages(page_number, image_url))"
        )
        .eq("slug", slug)
        .maybeSingle();

      if (!error && data) {
        return mapDbComic(data as unknown as DbComic);
      }

      if (!error && !data) {
        const { count } = await client
          .from("comics")
          .select("id", { count: "exact", head: true });
        if ((count ?? 0) > 0) {
          return undefined;
        }
      }
    } catch {
      // Fallback to built-in catalog below
    }
  }

  return dummyComics.find((comic) => comic.slug === slug || comic.id === slug);
}

export async function fetchChapterData(
  comicSlug: string,
  chapterSlug: string
): Promise<{
  comic: Comic;
  chapter: Chapter;
  chapterIndex: number;
  prevChapter: Chapter | null;
  nextChapter: Chapter | null;
} | null> {
  const comic = await fetchComicBySlug(comicSlug);
  if (!comic) return null;

  const ordered = [...comic.chapters].sort((a, b) => a.number - b.number);
  const idx = ordered.findIndex(
    (ch) => ch.slug === chapterSlug || ch.id === chapterSlug
  );
  if (idx === -1) return null;

  return {
    comic,
    chapter: ordered[idx],
    chapterIndex: idx,
    prevChapter: idx > 0 ? ordered[idx - 1] : null,
    nextChapter: idx < ordered.length - 1 ? ordered[idx + 1] : null,
  };
}

export async function fetchActiveBanners(): Promise<Banner[]> {
  const client = getSupabaseClient();
  if (!isSupabaseConfigured || !client) {
    return dummyBanners;
  }

  try {
    const { data, error } = await client
      .from("banners")
      .select("id, image_url, href, alt, badge")
      .eq("is_active", true)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: false });

    if (error || !data || data.length === 0) {
      return dummyBanners;
    }

    return data.map((row) => ({
      id: row.id as string,
      imageUrl: row.image_url as string,
      href: (row.href as string | null) || undefined,
      alt: row.alt as string,
      badge: (row.badge as string | null) || undefined,
    }));
  } catch {
    return dummyBanners;
  }
}
