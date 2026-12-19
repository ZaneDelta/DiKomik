import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ComicReader from "@/components/ComicReader";
import { fetchChapterData } from "@/lib/comics-db";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

interface ReadChapterPageProps {
  params: {
    comicSlug: string;
    chapterSlug: string;
  };
}

export async function generateMetadata({
  params,
}: ReadChapterPageProps): Promise<Metadata> {
  const data = await fetchChapterData(params.comicSlug, params.chapterSlug);
  if (!data) {
    return { title: "Chapter Tidak Ditemukan" };
  }

  return {
    title: `${data.comic.title} - ${data.chapter.chapterLabel}`,
    description: `Baca ${data.comic.title} ${data.chapter.chapterLabel} (${data.chapter.title}) bahasa Indonesia di DiKOMIK.`,
  };
}

export default async function ReadChapterPage({
  params,
}: ReadChapterPageProps) {
  const data = await fetchChapterData(params.comicSlug, params.chapterSlug);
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
