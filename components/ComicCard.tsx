"use client";

import Link from "next/link";
import Image from "next/image";
import { Bookmark, FileWarning, Star } from "lucide-react";
import type { Comic } from "@/lib/data";
import { formatRelativeTime } from "@/lib/comics";
import { useApp } from "@/components/Providers";

interface ComicCardProps {
  comic: Comic;
}

export default function ComicCard({ comic }: ComicCardProps) {
  const { hydrated, isBookmarked, toggleBookmark, getReadChapters } = useApp();

  const bookmarked = hydrated ? isBookmarked(comic.slug) : false;
  const readList = hydrated ? getReadChapters(comic.slug) : [];
  const latestChapters = comic.chapters.slice(0, 2);

  return (
    <div className="group flex w-full flex-col">
      {/* Cover */}
      <Link
        href={`/comic/${comic.slug}`}
        className="relative aspect-[3/4] w-full overflow-hidden rounded-lg bg-card ring-1 ring-white/10 transition-all group-hover:ring-accent/60"
      >
        {comic.coverUrl ? (
          <Image
            src={comic.coverUrl}
            alt={comic.title}
            fill
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 25vw, 17vw"
            className="object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center">
            <FileWarning
              strokeWidth={1.2}
              className="h-16 w-16 text-[#060D0C]"
            />
          </div>
        )}

        {/* Top Badges */}
        <div className="pointer-events-none absolute inset-x-2 top-2 flex items-center justify-between gap-1">
          <span className="rounded bg-black/75 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-accent backdrop-blur-sm">
            {comic.type}
          </span>
          <span className="inline-flex items-center gap-0.5 rounded bg-black/75 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300 backdrop-blur-sm">
            <Star className="h-2.5 w-2.5 fill-amber-300 text-amber-300" />
            {comic.rating.toFixed(1)}
          </span>
        </div>

        {/* Bookmark Quick Toggle */}
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            toggleBookmark(comic.slug, comic.title);
          }}
          aria-label={
            bookmarked
              ? `Hapus ${comic.title} dari Library`
              : `Simpan ${comic.title} ke Library`
          }
          className={`absolute bottom-2 right-2 flex h-8 w-8 items-center justify-center rounded-full backdrop-blur-md transition-all ${
            bookmarked
              ? "bg-accent text-background opacity-100"
              : "bg-black/70 text-white opacity-0 hover:bg-accent hover:text-background group-hover:opacity-100"
          }`}
        >
          <Bookmark className={`h-4 w-4 ${bookmarked ? "fill-current" : ""}`} />
        </button>
      </Link>

      {/* Title */}
      <Link href={`/comic/${comic.slug}`}>
        <h3 className="mt-3 line-clamp-2 min-h-[2.5rem] text-center font-body text-[14px] font-semibold leading-snug text-white transition-colors hover:text-accent sm:text-[15px]">
          {comic.title}
        </h3>
      </Link>

      {/* Chapter list */}
      <div className="mt-2.5 flex flex-col gap-1.5">
        {latestChapters.map((chapter) => {
          const isRead = readList.includes(chapter.slug);
          return (
            <Link
              key={chapter.id}
              href={`/read/${comic.slug}/${chapter.slug}`}
              className={`flex items-center justify-between rounded-md px-3 py-2 text-left transition-colors ${
                isRead
                  ? "bg-white/[0.03] text-white/45 hover:bg-white/10"
                  : "bg-white/5 text-white/90 hover:bg-accent/15 hover:text-white"
              }`}
            >
              <span className="flex items-center gap-1.5 truncate text-[12px] font-medium sm:text-[13px]">
                {isRead && (
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
                )}
                <span className="truncate">{chapter.chapterLabel}</span>
              </span>
              <span className="ml-2 shrink-0 text-[11px] text-white/45">
                {hydrated
                  ? formatRelativeTime(chapter.publishedAt, chapter.createdAt)
                  : chapter.publishedAt}
              </span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
