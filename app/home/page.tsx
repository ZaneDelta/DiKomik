"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { BookOpen, ChevronRight, Flame, Play, Star } from "lucide-react";
import ComicCard from "@/components/ComicCard";
import { useApp } from "@/components/Providers";
import {
  ALL_CATEGORIES,
  filterComics,
  formatViews,
  getComicBySlug,
  getFeaturedComics,
  type SortOption,
} from "@/lib/comics";
import type { ComicCategory } from "@/lib/data";

const COMICS_PER_PAGE = 12;
type HomeTabCategory = "All" | ComicCategory;
const HOME_CATEGORIES: HomeTabCategory[] = ["All", ...ALL_CATEGORIES];

export default function HomePage() {
  const { hydrated, catalogLoading, history, catalogComics, catalogBanners } =
    useApp();

  const [activeCategory, setActiveCategory] = useState<HomeTabCategory>("All");
  const [sortBy, setSortBy] = useState<SortOption>("latest");
  const [currentPage, setCurrentPage] = useState(1);
  const [featuredIndex, setFeaturedIndex] = useState(0);

  const allComics = catalogComics;
  const banners = catalogBanners;
  const featuredList = useMemo(
    () => getFeaturedComics(allComics),
    [allComics]
  );
  const activeFeatured = featuredList[featuredIndex] ?? featuredList[0];

  const categoryCounts = useMemo(() => {
    const counts: Record<HomeTabCategory, number> = {
      All: allComics.filter(
        (c) => c.category === "Project" || c.category === "Mirror"
      ).length,
      Project: 0,
      Mirror: 0,
      OneShot: 0,
    };
    for (const cat of ALL_CATEGORIES) {
      counts[cat] = allComics.filter((c) => c.category === cat).length;
    }
    return counts;
  }, [allComics]);

  const filteredComics = useMemo(() => {
    const source =
      activeCategory === "All"
        ? allComics.filter(
            (c) => c.category === "Project" || c.category === "Mirror"
          )
        : allComics;
    return filterComics(
      {
        category: activeCategory === "All" ? "All" : activeCategory,
        sort: sortBy,
      },
      source
    );
  }, [activeCategory, allComics, sortBy]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredComics.length / COMICS_PER_PAGE)
  );
  const safePage = Math.min(currentPage, totalPages);
  const visibleComics = filteredComics.slice(
    (safePage - 1) * COMICS_PER_PAGE,
    safePage * COMICS_PER_PAGE
  );

  const continueReadingItems = useMemo(() => {
    if (!hydrated) return [];
    return history
      .map((item) => {
        const comic = getComicBySlug(item.comicSlug, allComics);
        return comic ? { ...item, comic } : null;
      })
      .filter((entry): entry is NonNullable<typeof entry> => entry !== null)
      .slice(0, 6);
  }, [allComics, history, hydrated]);

  return (
    <div className="page-content pb-8 pt-6 sm:pt-8">
      {/* Ad Banners */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-6">
        {banners.map((banner) => {
          const card = (
            <div className="group relative h-[110px] w-full overflow-hidden rounded-lg bg-white/5 ring-1 ring-white/10 sm:h-[130px]">
              <Image
                src={banner.imageUrl}
                alt={banner.alt}
                fill
                className="object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                sizes="(max-width: 768px) 100vw, 50vw"
              />
              {banner.badge && (
                <span className="absolute right-2.5 top-2 rounded bg-black/70 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white/80 backdrop-blur-sm">
                  {banner.badge}
                </span>
              )}
            </div>
          );

          return banner.href ? (
            <Link key={banner.id} href={banner.href}>
              {card}
            </Link>
          ) : (
            <div key={banner.id}>{card}</div>
          );
        })}
      </div>

      {/* Featured Spotlight */}
      {activeFeatured && (
        <section className="mt-8 overflow-hidden rounded-2xl border border-white/10 bg-surface">
          <div className="relative flex flex-col gap-6 p-5 sm:p-7 lg:flex-row lg:items-center">
            {/* Cover */}
            <Link
              href={`/comic/${activeFeatured.slug}`}
              className="relative mx-auto aspect-[3/4] w-40 shrink-0 overflow-hidden rounded-xl shadow-2xl ring-1 ring-white/15 sm:w-44 lg:mx-0"
            >
              {activeFeatured.coverUrl && (
                <Image
                  src={activeFeatured.coverUrl}
                  alt={activeFeatured.title}
                  fill
                  sizes="176px"
                  className="object-cover"
                />
              )}
            </Link>

            {/* Info */}
            <div className="flex-1 text-center lg:text-left">
              <div className="flex flex-wrap items-center justify-center gap-2 lg:justify-start">
                <span className="inline-flex items-center gap-1 rounded-full bg-accent/15 px-3 py-1 text-xs font-semibold text-accent">
                  <Flame className="h-3.5 w-3.5" /> Pilihan Editor
                </span>
                <span className="rounded-full bg-white/10 px-2.5 py-1 text-xs font-medium text-white/80">
                  {activeFeatured.type}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/15 px-2.5 py-1 text-xs font-semibold text-amber-300">
                  <Star className="h-3 w-3 fill-amber-300" />
                  {activeFeatured.rating.toFixed(1)}
                </span>
                <span className="text-xs text-white/50">
                  {formatViews(activeFeatured.views)} pembaca
                </span>
              </div>

              <h1 className="mt-3 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
                {activeFeatured.title}
              </h1>

              <p className="mt-2 line-clamp-2 max-w-2xl text-sm leading-relaxed text-white/70 lg:line-clamp-3">
                {activeFeatured.synopsis}
              </p>

              <div className="mt-3 flex flex-wrap justify-center gap-2 lg:justify-start">
                {activeFeatured.genres.map((genre) => (
                  <Link
                    key={genre}
                    href={`/search?genre=${encodeURIComponent(genre)}`}
                    className="rounded-md bg-white/5 px-2.5 py-1 text-xs font-medium text-white/75 transition-colors hover:bg-accent/20 hover:text-accent"
                  >
                    {genre}
                  </Link>
                ))}
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-center gap-3 lg:justify-start">
                {activeFeatured.chapters[0] && (
                  <Link
                    href={`/read/${activeFeatured.slug}/${activeFeatured.chapters[0].slug}`}
                    className="inline-flex items-center gap-2 rounded-lg bg-accent px-5 py-2.5 text-sm font-semibold text-background transition-opacity hover:opacity-90"
                  >
                    <Play className="h-4 w-4 fill-current" />
                    Baca {activeFeatured.chapters[0].chapterLabel}
                  </Link>
                )}
                <Link
                  href={`/comic/${activeFeatured.slug}`}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-white/10"
                >
                  Lihat Detail
                  <ChevronRight className="h-4 w-4" />
                </Link>
              </div>
            </div>

            {/* Switcher dots */}
            <div className="flex items-center justify-center gap-2 lg:flex-col">
              {featuredList.map((item, idx) => (
                <button
                  key={item.slug}
                  type="button"
                  onClick={() => setFeaturedIndex(idx)}
                  aria-label={`Tampilkan ${item.title}`}
                  className={`h-2.5 rounded-full transition-all ${
                    idx === featuredIndex
                      ? "w-7 bg-accent lg:h-7 lg:w-2.5"
                      : "w-2.5 bg-white/20 hover:bg-white/40"
                  }`}
                />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Continue Reading Strip */}
      {continueReadingItems.length > 0 && (
        <section className="mt-10">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-white sm:text-xl">
              <BookOpen className="h-5 w-5 text-accent" />
              Lanjutkan Membaca
            </h2>
            <Link
              href="/library"
              className="text-xs font-semibold text-accent hover:underline"
            >
              Semua Riwayat →
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {continueReadingItems.map((entry) => {
              const progressPct = Math.min(
                100,
                Math.round(
                  (entry.pageIndex / Math.max(1, entry.totalPages)) * 100
                )
              );
              return (
                <Link
                  key={entry.comicSlug}
                  href={`/read/${entry.comicSlug}/${entry.chapterSlug}`}
                  className="flex items-center gap-3.5 rounded-xl border border-white/10 bg-surface p-3 transition-colors hover:border-accent/50 hover:bg-white/5"
                >
                  <div className="relative h-16 w-12 shrink-0 overflow-hidden rounded-md bg-white/5">
                    {entry.comic.coverUrl && (
                      <Image
                        src={entry.comic.coverUrl}
                        alt={entry.comic.title}
                        fill
                        sizes="48px"
                        className="object-cover"
                      />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-white">
                      {entry.comic.title}
                    </p>
                    <p className="mt-0.5 text-xs text-accent">
                      {entry.chapterLabel} • Hal. {entry.pageIndex}/
                      {entry.totalPages}
                    </p>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                      <div
                        className="h-full rounded-full bg-accent"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* Category tabs + Sort */}
      <div className="mt-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
          {HOME_CATEGORIES.map((category) => {
            const isActive = category === activeCategory;
            return (
              <button
                key={category}
                onClick={() => {
                  setActiveCategory(category);
                  setCurrentPage(1);
                }}
                className={`inline-flex items-center gap-2 rounded-md px-5 py-2.5 font-body text-sm font-semibold transition-colors ${
                  isActive
                    ? "bg-accent text-background"
                    : "bg-white/5 text-white/75 hover:bg-white/10 hover:text-white"
                }`}
              >
                <span>{category}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[11px] ${
                    isActive
                      ? "bg-background/20 text-background"
                      : "bg-white/10 text-white/60"
                  }`}
                >
                  {categoryCounts[category]}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="home-sort" className="text-xs text-white/50">
            Urutkan:
          </label>
          <select
            id="home-sort"
            value={sortBy}
            onChange={(e) => {
              setSortBy(e.target.value as SortOption);
              setCurrentPage(1);
            }}
            className="rounded-md border border-white/10 bg-surface px-3 py-2 text-sm text-white focus:border-accent focus:outline-none"
          >
            <option value="latest">Terbaru</option>
            <option value="popular">Terpopuler</option>
            <option value="rating">Rating Tertinggi</option>
            <option value="title">Judul (A–Z)</option>
          </select>
        </div>
      </div>

      {/* Comic grid */}
      {catalogLoading && allComics.length === 0 ? (
        <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-6 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="animate-pulse">
              <div className="aspect-[3/4] w-full rounded-lg bg-white/5" />
              <div className="mx-auto mt-3 h-4 w-3/4 rounded bg-white/5" />
              <div className="mt-2.5 h-8 w-full rounded bg-white/5" />
            </div>
          ))}
        </div>
      ) : visibleComics.length > 0 ? (
        <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-6 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
          {visibleComics.map((comic) => (
            <ComicCard key={comic.id} comic={comic} />
          ))}
        </div>
      ) : (
        <div className="mt-8 flex flex-col items-center justify-center rounded-2xl border border-dashed border-white/15 bg-surface/60 px-6 py-16 text-center">
          <BookOpen className="h-10 w-10 text-white/30" />
          <h2 className="mt-4 font-display text-lg font-semibold text-white">
            {allComics.length === 0
              ? "Belum ada komik yang tayang"
              : activeCategory === "All"
              ? "Belum ada komik Project atau Mirror"
              : `Belum ada komik di kategori ${activeCategory}`}
          </h2>
          <p className="mt-1 max-w-md text-sm text-white/55">
            {allComics.length === 0
              ? "Koleksi komik terbaru sedang disiapkan. Nantikan pembaruan dari tim DiKOMIK segera!"
              : "Coba pilih kategori lain di atas atau cek kembali nanti."}
          </p>
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="mt-12 flex items-center justify-center gap-2">
          <button
            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            disabled={safePage === 1}
            className="flex h-9 w-9 items-center justify-center rounded-md border border-accent text-accent transition-colors hover:bg-accent/10 disabled:cursor-not-allowed disabled:opacity-35"
            aria-label="Halaman sebelumnya"
          >
            ‹
          </button>

          {Array.from({ length: totalPages }).map((_, i) => {
            const page = i + 1;
            const isActive = page === safePage;
            return (
              <button
                key={page}
                onClick={() => setCurrentPage(page)}
                className={`flex h-9 w-9 items-center justify-center rounded-md font-body text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-accent text-background"
                    : "bg-white/5 text-white/70 hover:bg-white/10"
                }`}
              >
                {page}
              </button>
            );
          })}

          <button
            onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
            disabled={safePage === totalPages}
            className="flex h-9 w-9 items-center justify-center rounded-md border border-accent text-accent transition-colors hover:bg-accent/10 disabled:cursor-not-allowed disabled:opacity-35"
            aria-label="Halaman berikutnya"
          >
            ›
          </button>
        </div>
      )}
    </div>
  );
}
