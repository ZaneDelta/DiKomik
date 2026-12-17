import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ComicDetailClient from "@/components/ComicDetailClient";
import {
  getAllComics,
  getComicBySlug,
  getRelatedComics,
} from "@/lib/comics";

interface ComicPageProps {
  params: { slug: string };
}

export function generateStaticParams() {
  return getAllComics().map((comic) => ({ slug: comic.slug }));
}

export function generateMetadata({ params }: ComicPageProps): Metadata {
  const comic = getComicBySlug(params.slug);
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

export default function ComicDetailPage({ params }: ComicPageProps) {
  const comic = getComicBySlug(params.slug);
  if (!comic) {
    notFound();
  }

  const related = getRelatedComics(comic, 6);

  return <ComicDetailClient comic={comic} related={related} />;
}
