import { NextRequest, NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/admin-auth";
import {
  fetchShinigamiSeries,
  formatChapterLabel,
  formatChapterSlug,
  type ScrapedSeriesChapterItem,
  UUID_REGEX,
  validateExternalHttpUrl,
} from "@/lib/shinigami-scraper";

export const dynamic = "force-dynamic";

function extractSeriesChaptersFromHtml(
  html: string,
  pageUrl: string
): ScrapedSeriesChapterItem[] {
  const today = new Date().toISOString().slice(0, 10);
  const byNum = new Map<number, ScrapedSeriesChapterItem>();
  const anchorRegex = /<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;

  let match: RegExpExecArray | null;
  while ((match = anchorRegex.exec(html)) !== null) {
    const href = match[1]?.trim();
    const text = match[2]?.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    if (!href) continue;

    let absUrl: string;
    try {
      const resolved = new URL(href, pageUrl);
      if (resolved.protocol !== "http:" && resolved.protocol !== "https:") {
        continue;
      }
      absUrl = resolved.href;
    } catch {
      continue;
    }

    const numMatch =
      absUrl.match(/chapter[-_/ ](\d+(?:\.\d+)?)/i) ??
      text?.match(/(?:chapter|ch\.?)\s*(\d+(?:\.\d+)?)/i);
    if (!numMatch?.[1]) continue;

    const num = Number(numMatch[1]);
    if (!Number.isFinite(num) || num < 0 || byNum.has(num)) continue;

    const label = formatChapterLabel(num);
    byNum.set(num, {
      chapterId: `${num}`,
      chapterUrl: absUrl,
      chapterNumber: num,
      chapterLabel: label,
      slug: formatChapterSlug(label, num),
      title: "",
      publishedAt: today,
    });
  }

  return Array.from(byNum.values()).sort(
    (a, b) => a.chapterNumber - b.chapterNumber
  );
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
    "Masukkan URL halaman series terlebih dahulu."
  );
  if (!validated.url) {
    return NextResponse.json(
      { error: validated.error },
      { status: validated.status ?? 400 }
    );
  }
  const parsedUrl = validated.url;

  const seriesPathMatch = parsedUrl.pathname.match(
    /\/(?:series|manga|comic)\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i
  );
  const mangaId =
    seriesPathMatch?.[1] ??
    (/(shinigami|shngm)/i.test(parsedUrl.hostname)
      ? parsedUrl.pathname.match(UUID_REGEX)?.[0]
      : undefined);

  if (mangaId) {
    const series = await fetchShinigamiSeries(mangaId, parsedUrl.origin);
    if (series && series.chapters.length > 0) {
      return NextResponse.json({
        seriesTitle: series.seriesTitle,
        mangaId,
        total: series.chapters.length,
        chapters: series.chapters,
        source: "shinigami-api",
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
          error: `Gagal membuka halaman series (HTTP ${pageRes.status}).`,
        },
        { status: 422 }
      );
    }

    const html = await pageRes.text();
    const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
    const chapters = extractSeriesChaptersFromHtml(
      html,
      pageRes.url || parsedUrl.href
    );

    if (chapters.length === 0) {
      return NextResponse.json(
        {
          error:
            "Tidak ada daftar chapter yang ditemukan dari link series tersebut. Untuk Shinigami, gunakan link /series/<id>.",
        },
        { status: 422 }
      );
    }

    return NextResponse.json({
      seriesTitle: titleMatch?.[1]?.trim() || undefined,
      total: chapters.length,
      chapters,
      source: "html-extract",
    });
  } catch (err) {
    const message =
      err instanceof Error && err.name === "AbortError"
        ? "Permintaan timeout saat mengambil daftar chapter series."
        : "Gagal mengambil daftar chapter dari URL series tersebut.";
    return NextResponse.json({ error: message }, { status: 502 });
  } finally {
    clearTimeout(timeout);
  }
}
