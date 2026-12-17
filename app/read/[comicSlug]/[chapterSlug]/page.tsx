import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ComicReader from "@/components/ComicReader";
import { getAllComics, getChapterData } from "@/lib/comics";

interface ReadChapterPageProps {
  params: {
    comicSlug: string;
    chapterSlug: string;
  };
}

export function generateStaticParams() {
  return getAllComics().flatMap((comic) =>
    comic.chapters.map((chapter) => ({
      comicSlug: comic.slug,
      chapterSlug: chapter.slug,
    }))
  );
}

export function generateMetadata({ params }: ReadChapterPageProps): Metadata {
  const data = getChapterData(params.comicSlug, params.chapterSlug);
  if (!data) {
    return { title: "Chapter Tidak Ditemukan" };
  }

  return {
    title: `${data.comic.title} - ${data.chapter.chapterLabel}`,
    description: `Baca ${data.comic.title} ${data.chapter.chapterLabel} (${data.chapter.title}) bahasa Indonesia di DiKOMIK.`,
  };
}

export default function ReadChapterPage({ params }: ReadChapterPageProps) {
  const data = getChapterData(params.comicSlug, params.chapterSlug);
  if (!data) {
    notFound();
  }

  return (
    <ComicReader
      comic={data.comic}
      chapter={data.chapter}
      prevChapter={data.prevChapter}
      nextChapter={data.nextChapter}
    />
  );
}
