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

export const ALL_CATEGORIES: ComicCategory[] = ["Project", "Mirror", "OneShot"];
export const ALL_TYPES: ComicType[] = ["Manhwa", "Manga", "Manhua"];
export const ALL_STATUSES: ComicStatus[] = ["Ongoing", "Completed", "Hiatus"];

export const ALL_GENRES: string[] = Array.from(
  new Set(dummyComics.flatMap((comic) => comic.genres))
).sort();

export type SortOption = "latest" | "popular" | "rating" | "title";

export interface FilterOptions {
  q?: string;
  category?: ComicCategory | "All";
  type?: ComicType | "All";
  status?: ComicStatus | "All";
  genres?: string[];
  sort?: SortOption;
}

export function getAllComics(): Comic[] {
  return dummyComics;
}

export function getBanners(): Banner[] {
  return dummyBanners;
}

export function getFeaturedComics(source: Comic[] = dummyComics): Comic[] {
  const featured = source.filter((c) => c.featured);
  return featured.length > 0 ? featured : source.slice(0, 3);
}

export function getComicBySlug(
  slug: string,
  source: Comic[] = dummyComics
): Comic | undefined {
  return source.find((comic) => comic.slug === slug || comic.id === slug);
}

export function getChapterData(
  comicSlug: string,
  chapterSlug: string,
  source: Comic[] = dummyComics
): {
  comic: Comic;
  chapter: Chapter;
  chapterIndex: number;
  prevChapter: Chapter | null;
  nextChapter: Chapter | null;
} | null {
  const comic = getComicBySlug(comicSlug, source);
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

export function getRelatedComics(
  comic: Comic,
  limit = 6,
  source: Comic[] = dummyComics
): Comic[] {
  return source
    .filter((item) => item.slug !== comic.slug)
    .map((item) => {
      const sharedGenres = item.genres.filter((g) =>
        comic.genres.includes(g)
      ).length;
      const sameCategory = item.category === comic.category ? 1 : 0;
      return { item, score: sharedGenres * 3 + sameCategory };
    })
    .sort((a, b) => b.score - a.score || b.item.rating - a.item.rating)
    .slice(0, limit)
    .map((entry) => entry.item);
}

export function filterComics(
  options: FilterOptions = {},
  source: Comic[] = dummyComics
): Comic[] {
  const {
    q = "",
    category = "All",
    type = "All",
    status = "All",
    genres = [],
    sort = "latest",
  } = options;

  const query = q.trim().toLowerCase();

  const filtered = source.filter((comic) => {
    if (category !== "All" && comic.category !== category) return false;
    if (type !== "All" && comic.type !== type) return false;
    if (status !== "All" && comic.status !== status) return false;
    if (genres.length > 0 && !genres.every((g) => comic.genres.includes(g))) {
      return false;
    }

    if (query) {
      const haystack = [
        comic.title,
        comic.altTitle,
        comic.author,
        comic.artist,
        ...comic.genres,
      ]
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(query)) return false;
    }

    return true;
  });

  const sorted = [...filtered];
  switch (sort) {
    case "popular":
      sorted.sort((a, b) => b.views - a.views);
      break;
    case "rating":
      sorted.sort((a, b) => b.rating - a.rating || b.views - a.views);
      break;
    case "title":
      sorted.sort((a, b) => a.title.localeCompare(b.title, "id"));
      break;
    case "latest":
    default:
      sorted.sort(
        (a, b) =>
          new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
      );
      break;
  }

  return sorted;
}

export function formatViews(views: number): string {
  if (views >= 1_000_000) {
    return `${(views / 1_000_000).toFixed(1)}M`;
  }
  if (views >= 1_000) {
    return `${(views / 1_000).toFixed(1)}K`;
  }
  return String(views);
}

export function formatRelativeTime(
  publishedAt: string,
  createdAt?: string
): string {
  const publishedMs = Date.parse(`${publishedAt}T00:00:00`);
  const createdMs = createdAt ? Date.parse(createdAt) : NaN;

  let targetMs = publishedMs;
  if (!Number.isNaN(createdMs)) {
    const dayDiffFromPublish = Number.isNaN(publishedMs)
      ? 0
      : Math.abs(createdMs - publishedMs) / (1000 * 60 * 60 * 24);
    if (dayDiffFromPublish <= 1.05) {
      targetMs = createdMs;
    }
  }

  if (Number.isNaN(targetMs)) {
    return publishedAt;
  }

  const diffMs = Math.max(0, Date.now() - targetMs);
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 1) return "Baru saja";
  if (mins < 60) return `${mins} menit`;

  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} jam`;

  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} hari`;
  if (days < 30) return `${Math.floor(days / 7)} minggu`;

  const months = Math.floor(days / 30);
  if (months < 12) return `${months} bulan`;

  return `${Math.floor(days / 365)} tahun`;
}
