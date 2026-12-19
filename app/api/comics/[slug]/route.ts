import { NextResponse } from "next/server";
import { fetchComicBySlug } from "@/lib/comics-db";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

export async function GET(
  _request: Request,
  context: { params: { slug: string } }
) {
  const comic = await fetchComicBySlug(context.params.slug);
  if (!comic) {
    return NextResponse.json(
      { error: "Komik tidak ditemukan" },
      { status: 404 }
    );
  }

  return NextResponse.json({ comic });
}
