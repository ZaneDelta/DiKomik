import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ComicDetailClient from "@/components/ComicDetailClient";
import { getRelatedComics } from "@/lib/comics";
import { fetchCatalogComics, fetchComicBySlug } from "@/lib/comics-db";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

interface ComicPageProps {
  params: { slug: string };
}

export async function generateMetadata({
  params,
}: ComicPageProps): Promise<Metadata> {
  const comic = await fetchComicBySlug(params.slug);
  if (!comic) {
    return { title: "Komik Tidak Ditemukan" };
  }

  return {
    title: comic.title,
    description: comic.synopsis,
    openGraph: {
      title: `${comic.title} | DiKOMIK`,
      description: comic.synopsis,
      images: comic.coverUrl ? [comic.coverUrl] : ["/favicon.svg"],
    },
  };
}

export default async function ComicDetailPage({ params }: ComicPageProps) {
  const [comic, allComics] = await Promise.all([
    fetchComicBySlug(params.slug),
    fetchCatalogComics(),
  ]);

  if (!comic) {
    notFound();
  }

  const related = getRelatedComics(comic, 6, allComics);

  return <ComicDetailClient comic={comic} related={related} />;
}
