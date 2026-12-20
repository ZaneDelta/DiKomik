import { NextRequest, NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/admin-auth";

export const dynamic = "force-dynamic";

const UUID_REGEX =
  /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

const SHINIGAMI_CDN_REGEX =
  /https:\/\/(?:cdn\.shinigami\.gg|assets\.shngm\.id)\/chapter\/[^\s"'<>\\]+/gi;

interface ShinigamiChapterDetailResponse {
  retcode?: number;
  message?: string;
  data?: {
    chapter_id?: string;
    chapter_number?: number;
    chapter_title?: string;
    base_url?: string;
    base_url_low?: string;
    chapter?: {
      path?: string;
      data?: string[];
    };
  };
}

function isDisallowedHostname(hostname: string): boolean {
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

function dedupePreserveOrder(urls: string[]): string[] {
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

function joinUrlParts(baseUrl: string, pathPart: string, file: string): string {
  const base = baseUrl.replace(/\/+$/, "");
  const mid = pathPart.replace(/^\/+|\/+$/g, "");
  const tail = file.replace(/^\/+/, "");
  return mid ? `${base}/${mid}/${tail}` : `${base}/${tail}`;
}

async function fetchShinigamiApi(chapterId: string, origin: string) {
  const endpoints = [
    `https://api.shinigami.io/v1/chapter/detail/${chapterId}`,
    `https://api.shngm.io/v1/chapter/detail/${chapterId}`,
  ];

  for (const endpoint of endpoints) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    try {
      const res = await fetch(endpoint, {
        cache: "no-store",
        signal: controller.signal,
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
          Accept: "application/json",
          Origin: origin,
          Referer: `${origin}/`,
        },
      });

      if (!res.ok) continue;
      const json = (await res.json()) as ShinigamiChapterDetailResponse;
      if (json.retcode !== 0 || !json.data?.chapter?.data?.length) continue;

      const baseUrl =
        json.data.base_url ||
        json.data.base_url_low ||
        "https://cdn.shinigami.gg";
      const chapterPath = json.data.chapter.path ?? "";
      const files = json.data.chapter.data;

      const links = dedupePreserveOrder(
        files.map((file) =>
          file.startsWith("http")
            ? file
            : joinUrlParts(baseUrl, chapterPath, file)
        )
      );

      if (links.length > 0) {
        return {
          links,
          chapterNumber:
            typeof json.data.chapter_number === "number"
              ? json.data.chapter_number
              : undefined,
          chapterTitle: json.data.chapter_title?.trim() || undefined,
        };
      }
    } catch {
      // Try next endpoint
    } finally {
      clearTimeout(timeout);
    }
  }

  return null;
}

function extractImageUrlsFromHtml(html: string, pageUrl: string): string[] {
  // 1. Exact Shinigami CDN match (matches code.py pattern)
  const cdnMatches = html.match(SHINIGAMI_CDN_REGEX);
  if (cdnMatches && cdnMatches.length > 0) {
    return dedupePreserveOrder(cdnMatches);
  }

  // 2. Priority <img> attributes used by comic reader engines
  const collected: string[] = [];
  const imgTagRegex = /<img\b[^>]*>/gi;
  const imgTags = html.match(imgTagRegex) ?? [];

  const toAbsolute = (src: string): string | null => {
    const cleaned = src.trim();
    if (!cleaned || cleaned.startsWith("data:")) return null;
    try {
      const resolved = new URL(cleaned, pageUrl);
      if (resolved.protocol !== "http:" && resolved.protocol !== "https:") {
        return null;
      }
      return resolved.href;
    } catch {
      return null;
    }
  };

  for (const tag of imgTags) {
    const isChapterImg =
      /data-chapter-image\s*=\s*["']?true["']?/i.test(tag) ||
      /wp-manga-chapter-img|ts-main-image|chapter-img|reader-img/i.test(tag);

    if (!isChapterImg) continue;

    const attrMatch = tag.match(
      /(?:data-src|data-lazy-src|data-original|src)\s*=\s*["']([^"']+)["']/i
    );
    if (attrMatch?.[1]) {
      const abs = toAbsolute(attrMatch[1]);
      if (abs) collected.push(abs);
    }
  }

  if (collected.length > 0) {
    return dedupePreserveOrder(collected);
  }

  // 3. Fallback: image URLs pointing to a /chapter/ or /manga/ image path
  const genericMatches =
    html.match(
      /https?:\/\/[^\s"'<>\\]+\/(?:chapter|chapters|komik|manga)\/[^\s"'<>\\]+\.(?:jpg|jpeg|png|webp)(?:\?[^\s"'<>\\]*)?/gi
    ) ?? [];

  return dedupePreserveOrder(genericMatches);
}

export async function POST(request: NextRequest) {
  const auth = await verifyAdminRequest(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  let body: { url?: string } = {};
  try {
    body = (await request.json()) as { url?: string };
  } catch {
    body = {};
  }

  const rawUrl = typeof body.url === "string" ? body.url.trim() : "";
  if (!rawUrl) {
    return NextResponse.json(
      { error: "Masukkan URL halaman chapter terlebih dahulu." },
      { status: 400 }
    );
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(rawUrl);
  } catch {
    return NextResponse.json(
      { error: "Format URL tidak valid. Pastikan diawali https:// atau http://." },
      { status: 400 }
    );
  }

  if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
    return NextResponse.json(
      { error: "Hanya URL HTTP/HTTPS yang didukung." },
      { status: 400 }
    );
  }

  if (isDisallowedHostname(parsedUrl.hostname)) {
    return NextResponse.json(
      { error: "URL jaringan lokal atau internal tidak diizinkan." },
      { status: 400 }
    );
  }

  // 1. Try Shinigami API directly when URL has a chapter UUID
  const chapterPathMatch = parsedUrl.pathname.match(
    /\/chapter\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i
  );
  const anyUuidMatch =
    chapterPathMatch?.[1] ??
    (/(shinigami|shngm)/i.test(parsedUrl.hostname)
      ? parsedUrl.pathname.match(UUID_REGEX)?.[0]
      : undefined);

  if (anyUuidMatch) {
    const apiResult = await fetchShinigamiApi(anyUuidMatch, parsedUrl.origin);
    if (apiResult) {
      return NextResponse.json({
        links: apiResult.links,
        count: apiResult.links.length,
        source: "shinigami-api",
        chapterNumber: apiResult.chapterNumber,
        chapterTitle: apiResult.chapterTitle,
      });
    }
  }

  // 2. Fallback: fetch the target HTML page and extract image URLs
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const pageRes = await fetch(parsedUrl.href, {
      cache: "no-store",
      redirect: "follow",
      signal: controller.signal,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8",
      },
    });

    if (!pageRes.ok) {
      return NextResponse.json(
        {
          error: `Gagal membuka halaman sumber (HTTP ${pageRes.status}). Coba periksa ulang link chapter-nya.`,
        },
        { status: 422 }
      );
    }

    const html = await pageRes.text();
    const links = extractImageUrlsFromHtml(html, pageRes.url || parsedUrl.href);

    if (links.length === 0) {
      return NextResponse.json(
        {
          error:
            "Tidak ada link gambar chapter yang ditemukan dari URL tersebut. Pastikan link mengarah langsung ke halaman baca chapter.",
        },
        { status: 422 }
      );
    }

    return NextResponse.json({
      links,
      count: links.length,
      source: "html-extract",
    });
  } catch (err) {
    const message =
      err instanceof Error && err.name === "AbortError"
        ? "Permintaan timeout saat mengambil halaman sumber."
        : "Gagal mengambil data dari URL tersebut.";
    return NextResponse.json({ error: message }, { status: 502 });
  } finally {
    clearTimeout(timeout);
  }
}
