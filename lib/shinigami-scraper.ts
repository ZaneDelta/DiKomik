import { slugify } from "@/lib/comics-db";

export const UUID_REGEX =
  /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

const SHINIGAMI_API_BASES = [
  "https://api.shinigami.io/v1",
  "https://api.shngm.io/v1",
];

const DEFAULT_BROWSER_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

interface ShinigamiChapterDetailResponse {
  retcode?: number;
  message?: string;
  data?: {
    chapter_id?: string;
    chapter_number?: number;
    chapter_title?: string;
    release_date?: string;
    base_url?: string;
    base_url_low?: string;
    chapter?: {
      path?: string;
      data?: string[];
    };
  };
}

interface ShinigamiChapterListItem {
  chapter_id?: string;
  chapter_number?: number;
  chapter_title?: string;
  release_date?: string;
}

interface ShinigamiChapterListResponse {
  retcode?: number;
  message?: string;
  meta?: {
    has_next?: boolean;
    next_cursor?: string | null;
  };
  data?: ShinigamiChapterListItem[];
}

interface ShinigamiMangaDetailResponse {
  retcode?: number;
  data?: {
    manga_id?: string;
    title?: string;
  };
}

export interface ScrapedSeriesChapterItem {
  chapterId: string;
  chapterUrl: string;
  chapterNumber: number;
  chapterLabel: string;
  slug: string;
  title: string;
  publishedAt: string;
}

export function isDisallowedHostname(hostname: string): boolean {
  const host = hostname.toLowerCase();
  if (
    host === "localhost" ||
    host === "::1" ||
    host === "[::1]" ||
    host.endsWith(".local") ||
    host.endsWith(".internal")
  ) {
    return true;
  }

  const ipv4Match = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!ipv4Match) return false;

  const [a, b] = [Number(ipv4Match[1]), Number(ipv4Match[2])];
  return (
    a === 10 ||
    a === 127 ||
    a === 0 ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168)
  );
}

export function validateExternalHttpUrl(
  rawUrl: string,
  emptyError: string
): { url?: URL; error?: string; status?: number } {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { error: emptyError, status: 400 };
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(trimmed);
  } catch {
    return {
      error: "Format URL tidak valid. Pastikan diawali https:// atau http://.",
      status: 400,
    };
  }

  if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
    return { error: "Hanya URL HTTP/HTTPS yang didukung.", status: 400 };
  }

  if (isDisallowedHostname(parsedUrl.hostname)) {
    return {
      error: "URL jaringan lokal atau internal tidak diizinkan.",
      status: 400,
    };
  }

  return { url: parsedUrl };
}

export function dedupePreserveOrder(urls: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of urls) {
    const clean = raw.trim().replace(/[),.;]+$/, "");
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    out.push(clean);
  }
  return out;
}

export function formatChapterLabel(num: number): string {
  if (Number.isInteger(num)) {
    return `Chapter ${String(num).padStart(2, "0")}`;
  }
  return `Chapter ${num}`;
}

export function formatChapterSlug(label: string, num: number): string {
  return slugify(label.replace(/\./g, "-")) || `chapter-${String(num).replace(/\./g, "-")}`;
}

function joinUrlParts(baseUrl: string, pathPart: string, file: string): string {
  const base = baseUrl.replace(/\/+$/, "");
  const mid = pathPart.replace(/^\/+|\/+$/g, "");
  const tail = file.replace(/^\/+/, "");
  return mid ? `${base}/${mid}/${tail}` : `${base}/${tail}`;
}

async function fetchShinigamiJson<T>(
  path: string,
  origin: string,
  timeoutMs = 10000
): Promise<T | null> {
  for (const base of SHINIGAMI_API_BASES) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(`${base}${path}`, {
        cache: "no-store",
        signal: controller.signal,
        headers: {
          "User-Agent": DEFAULT_BROWSER_UA,
          Accept: "application/json",
          Origin: origin,
          Referer: `${origin}/`,
        },
      });
      if (!res.ok) continue;
      return (await res.json()) as T;
    } catch {
      // Try next API mirror
    } finally {
      clearTimeout(timeout);
    }
  }
  return null;
}

export async function fetchShinigamiChapterDetail(
  chapterId: string,
  origin: string
) {
  const json = await fetchShinigamiJson<ShinigamiChapterDetailResponse>(
    `/chapter/detail/${chapterId}`,
    origin
  );

  if (!json || json.retcode !== 0 || !json.data?.chapter?.data?.length) {
    return null;
  }

  const baseUrl =
    json.data.base_url ||
    json.data.base_url_low ||
    "https://cdn.shinigami.gg";
  const chapterPath = json.data.chapter.path ?? "";
  const files = json.data.chapter.data;

  const links = dedupePreserveOrder(
    files.map((file) =>
      file.startsWith("http") ? file : joinUrlParts(baseUrl, chapterPath, file)
    )
  );

  if (links.length === 0) return null;

  return {
    links,
    chapterNumber:
      typeof json.data.chapter_number === "number"
        ? json.data.chapter_number
        : undefined,
    chapterTitle: json.data.chapter_title?.trim() || undefined,
    publishedAt: json.data.release_date?.slice(0, 10) || undefined,
  };
}

export async function fetchShinigamiSeries(
  mangaId: string,
  origin: string
): Promise<{
  seriesTitle?: string;
  chapters: ScrapedSeriesChapterItem[];
} | null> {
  const [detailJson, firstPageJson] = await Promise.all([
    fetchShinigamiJson<ShinigamiMangaDetailResponse>(
      `/manga/detail/${mangaId}`,
      origin
    ),
    fetchShinigamiJson<ShinigamiChapterListResponse>(
      `/chapter/${mangaId}/list?limit=2000&sort_by=chapter_number&sort_order=asc`,
      origin
    ),
  ]);

  if (
    !firstPageJson ||
    firstPageJson.retcode !== 0 ||
    !Array.isArray(firstPageJson.data)
  ) {
    return null;
  }

  const rawItems: ShinigamiChapterListItem[] = [...firstPageJson.data];
  let cursor = firstPageJson.meta?.has_next
    ? firstPageJson.meta.next_cursor ?? null
    : null;
  let guard = 0;

  while (cursor && guard < 10) {
    guard += 1;
    const nextJson = await fetchShinigamiJson<ShinigamiChapterListResponse>(
      `/chapter/${mangaId}/list?limit=2000&sort_by=chapter_number&sort_order=asc&cursor=${encodeURIComponent(
        cursor
      )}`,
      origin
    );
    if (!nextJson || nextJson.retcode !== 0 || !Array.isArray(nextJson.data)) {
      break;
    }
    rawItems.push(...nextJson.data);
    cursor = nextJson.meta?.has_next ? nextJson.meta.next_cursor ?? null : null;
  }

  const today = new Date().toISOString().slice(0, 10);
  const seenIds = new Set<string>();
  const chapters: ScrapedSeriesChapterItem[] = [];

  for (const item of rawItems) {
    const chapterId = item.chapter_id?.trim();
    const num = Number(item.chapter_number);
    if (!chapterId || seenIds.has(chapterId) || !Number.isFinite(num) || num < 0) {
      continue;
    }
    seenIds.add(chapterId);

    const chapterLabel = formatChapterLabel(num);
    const slug = formatChapterSlug(chapterLabel, num);
    const publishedAt = item.release_date?.slice(0, 10) || today;

    chapters.push({
      chapterId,
      chapterUrl: `${origin}/chapter/${chapterId}`,
      chapterNumber: num,
      chapterLabel,
      slug,
      title: item.chapter_title?.trim() || "",
      publishedAt,
    });
  }

  chapters.sort((a, b) => a.chapterNumber - b.chapterNumber);

  return {
    seriesTitle: detailJson?.data?.title?.trim() || undefined,
    chapters,
  };
}
