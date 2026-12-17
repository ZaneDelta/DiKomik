import { NextResponse } from "next/server";
import { getComicBySlug } from "@/lib/comics";

export async function GET(
  _request: Request,
  context: { params: { slug: string } }
) {
  const comic = getComicBySlug(context.params.slug);
  if (!comic) {
    return NextResponse.json(
      { error: "Komik tidak ditemukan" },
      { status: 404 }
    );
  }

  return NextResponse.json({ comic });
}
