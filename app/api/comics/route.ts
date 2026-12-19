import { NextRequest, NextResponse } from "next/server";
import { filterComics, type SortOption } from "@/lib/comics";
import { fetchCatalogComics } from "@/lib/comics-db";
import type { ComicCategory, ComicStatus, ComicType } from "@/lib/data";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q") ?? "";
  const category = (searchParams.get("category") ?? "All") as
    | ComicCategory
    | "All";
  const type = (searchParams.get("type") ?? "All") as ComicType | "All";
  const status = (searchParams.get("status") ?? "All") as ComicStatus | "All";
  const genreParam = searchParams.get("genre") ?? "";
  const genres = genreParam ? genreParam.split(",").filter(Boolean) : [];
  const sort = (searchParams.get("sort") ?? "latest") as SortOption;

  const page = Math.max(1, Number(searchParams.get("page") ?? 1) || 1);
  const limit = Math.min(
    50,
    Math.max(1, Number(searchParams.get("limit") ?? 12) || 12)
  );

  const catalog = await fetchCatalogComics();
  const filtered = filterComics(
    { q, category, type, status, genres, sort },
    catalog
  );
  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const items = filtered.slice((page - 1) * limit, page * limit);

  return NextResponse.json({
    page,
    limit,
    total,
    totalPages,
    items,
  });
}
