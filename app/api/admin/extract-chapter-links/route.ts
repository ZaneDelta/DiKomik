import { NextRequest, NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/admin-auth";
import {
  dedupePreserveOrder,
  fetchShinigamiChapterDetail,
  UUID_REGEX,
  validateExternalHttpUrl,
} from "@/lib/shinigami-scraper";

export const dynamic = "force-dynamic";

const SHINIGAMI_CDN_REGEX =
  /https:\/\/(?:cdn\.shinigami\.gg|assets\.shngm\.id)\/chapter\/[^\s"'<>\\]+/gi;

function extractImageUrlsFromHtml(html: string, pageUrl: string): string[] {
  const cdnMatches = html.match(SHINIGAMI_CDN_REGEX);
  if (cdnMatches && cdnMatches.length > 0) {
    return dedupePreserveOrder(cdnMatches);
  }

  const collected: string[] = [];
  const imgTags = html.match(/<img\b[^>]*>/gi) ?? [];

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

  const validated = validateExternalHttpUrl(
    typeof body.url === "string" ? body.url : "",
    "Masukkan URL halaman chapter terlebih dahulu."
  );
  if (!validated.url) {
    return NextResponse.json(
      { error: validated.error },
      { status: validated.status ?? 400 }
    );
  }
  const parsedUrl = validated.url;

  const chapterPathMatch = parsedUrl.pathname.match(
    /\/chapter\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i
  );
  const anyUuidMatch =
    chapterPathMatch?.[1] ??
    (/(shinigami|shngm)/i.test(parsedUrl.hostname)
      ? parsedUrl.pathname.match(UUID_REGEX)?.[0]
      : undefined);

  if (anyUuidMatch) {
    const apiResult = await fetchShinigamiChapterDetail(
      anyUuidMatch,
      parsedUrl.origin
    );
    if (apiResult) {
      return NextResponse.json({
        links: apiResult.links,
        count: apiResult.links.length,
        source: "shinigami-api",
        chapterNumber: apiResult.chapterNumber,
        chapterTitle: apiResult.chapterTitle,
        publishedAt: apiResult.publishedAt,
      });
    }
  }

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
        Accept:
          "text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8",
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
