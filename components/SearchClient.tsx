"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { RotateCcw, Search, SlidersHorizontal, X } from "lucide-react";
import ComicCard from "@/components/ComicCard";
import { useApp } from "@/components/Providers";
import {
  ALL_CATEGORIES,
  ALL_GENRES,
  ALL_STATUSES,
  ALL_TYPES,
  filterComics,
  type SortOption,
} from "@/lib/comics";
import type { ComicCategory, ComicStatus, ComicType } from "@/lib/data";

const PER_PAGE = 12;

export default function SearchClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { catalogComics } = useApp();

  const [query, setQuery] = useState(searchParams.get("q") ?? "");
  const [category, setCategory] = useState<ComicCategory | "All">(
    (searchParams.get("category") as ComicCategory | null) || "All"
  );
  const [type, setType] = useState<ComicType | "All">(
    (searchParams.get("type") as ComicType | null) || "All"
  );
  const [status, setStatus] = useState<ComicStatus | "All">(
    (searchParams.get("status") as ComicStatus | null) || "All"
  );
  const [selectedGenres, setSelectedGenres] = useState<string[]>(() => {
    const g = searchParams.get("genre");
    return g ? g.split(",").filter(Boolean) : [];
  });
  const [sort, setSort] = useState<SortOption>(
    (searchParams.get("sort") as SortOption | null) || "latest"
  );
  const [page, setPage] = useState(1);

  // Sync if URL query changes externally (e.g. clicking navbar search or genre pill)
  useEffect(() => {
    setQuery(searchParams.get("q") ?? "");
    setCategory(
      (searchParams.get("category") as ComicCategory | null) || "All"
    );
    setType((searchParams.get("type") as ComicType | null) || "All");
    setStatus((searchParams.get("status") as ComicStatus | null) || "All");
    const g = searchParams.get("genre");
    setSelectedGenres(g ? g.split(",").filter(Boolean) : []);
    setSort((searchParams.get("sort") as SortOption | null) || "latest");
    setPage(1);
  }, [searchParams]);

  function syncUrl(next: {
    q?: string;
    category?: ComicCategory | "All";
    type?: ComicType | "All";
    status?: ComicStatus | "All";
    genres?: string[];
    sort?: SortOption;
  }) {
    const params = new URLSearchParams();
    const qVal = (next.q ?? query).trim();
    const catVal = next.category ?? category;
    const typeVal = next.type ?? type;
    const statusVal = next.status ?? status;
    const genresVal = next.genres ?? selectedGenres;
    const sortVal = next.sort ?? sort;

    if (qVal) params.set("q", qVal);
    if (catVal !== "All") params.set("category", catVal);
    if (typeVal !== "All") params.set("type", typeVal);
    if (statusVal !== "All") params.set("status", statusVal);
    if (genresVal.length > 0) params.set("genre", genresVal.join(","));
    if (sortVal !== "latest") params.set("sort", sortVal);

    const qs = params.toString();
    router.replace(qs ? `/search?${qs}` : "/search", { scroll: false });
  }

  const results = useMemo(
    () =>
      filterComics(
        {
          q: query,
          category,
          type,
          status,
          genres: selectedGenres,
          sort,
        },
        catalogComics
      ),
    [catalogComics, query, category, type, status, selectedGenres, sort]
  );

  const totalPages = Math.max(1, Math.ceil(results.length / PER_PAGE));
  const safePage = Math.min(page, totalPages);
  const visible = results.slice(
    (safePage - 1) * PER_PAGE,
    safePage * PER_PAGE
  );

  const hasActiveFilter =
    query.trim() !== "" ||
    category !== "All" ||
    type !== "All" ||
    status !== "All" ||
    selectedGenres.length > 0 ||
    sort !== "latest";

  function toggleGenre(genre: string) {
    const next = selectedGenres.includes(genre)
      ? selectedGenres.filter((g) => g !== genre)
      : [...selectedGenres, genre];
    setSelectedGenres(next);
    setPage(1);
    syncUrl({ genres: next });
  }

  function resetAll() {
    setQuery("");
    setCategory("All");
    setType("All");
    setStatus("All");
    setSelectedGenres([]);
    setSort("latest");
    setPage(1);
    router.replace("/search", { scroll: false });
  }

  return (
    <div className="page-content pb-12 pt-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-2xl font-bold text-white sm:text-3xl">
            Cari & Jelajahi Komik
          </h1>
          <p className="mt-1 text-sm text-white/60">
            Temukan Manhwa, Manga, dan Manhua berdasarkan judul, kreator, atau
            genre favoritmu.
          </p>
        </div>
        <p className="text-sm font-medium text-accent">
          {results.length} komik ditemukan
        </p>
      </div>

      {/* Filter Panel */}
      <div className="mt-6 rounded-2xl border border-white/10 bg-surface p-4 sm:p-6">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          {/* Search Input */}
          <div className="relative md:col-span-5">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40" />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                const val = e.target.value;
                setQuery(val);
                setPage(1);
                syncUrl({ q: val });
              }}
              placeholder="Cari judul, judul alternatif, atau author..."
              className="h-11 w-full rounded-lg border border-white/10 bg-white/5 pl-10 pr-9 text-sm text-white placeholder:text-white/40 focus:border-accent focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setPage(1);
                  syncUrl({ q: "" });
                }}
                aria-label="Hapus kata kunci"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-white/40 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Category */}
          <select
            aria-label="Filter Kategori"
            value={category}
            onChange={(e) => {
              const val = e.target.value as ComicCategory | "All";
              setCategory(val);
              setPage(1);
              syncUrl({ category: val });
            }}
            className="h-11 rounded-lg border border-white/10 bg-background px-3 text-sm text-white focus:border-accent focus:outline-none md:col-span-2"
          >
            <option value="All">Semua Kategori</option>
            {ALL_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          {/* Type */}
          <select
            aria-label="Filter Tipe"
            value={type}
            onChange={(e) => {
              const val = e.target.value as ComicType | "All";
              setType(val);
              setPage(1);
              syncUrl({ type: val });
            }}
            className="h-11 rounded-lg border border-white/10 bg-background px-3 text-sm text-white focus:border-accent focus:outline-none md:col-span-2"
          >
            <option value="All">Semua Tipe</option>
            {ALL_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>

          {/* Status */}
          <select
            aria-label="Filter Status"
            value={status}
            onChange={(e) => {
              const val = e.target.value as ComicStatus | "All";
              setStatus(val);
              setPage(1);
              syncUrl({ status: val });
            }}
            className="h-11 rounded-lg border border-white/10 bg-background px-3 text-sm text-white focus:border-accent focus:outline-none md:col-span-1"
          >
            <option value="All">Status</option>
            {ALL_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          {/* Sort */}
          <select
            aria-label="Urutkan"
            value={sort}
            onChange={(e) => {
              const val = e.target.value as SortOption;
              setSort(val);
              setPage(1);
              syncUrl({ sort: val });
            }}
            className="h-11 rounded-lg border border-white/10 bg-background px-3 text-sm text-white focus:border-accent focus:outline-none md:col-span-2"
          >
            <option value="latest">Terbaru</option>
            <option value="popular">Terpopuler</option>
            <option value="rating">Rating Tertinggi</option>
            <option value="title">Judul (A–Z)</option>
          </select>
        </div>

        {/* Genres */}
        <div className="mt-4 border-t border-white/10 pt-4">
          <div className="mb-2.5 flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-white/60">
              <SlidersHorizontal className="h-3.5 w-3.5 text-accent" />
              Filter Genre
            </span>
            {hasActiveFilter && (
              <button
                type="button"
                onClick={resetAll}
                className="inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Filter
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            {ALL_GENRES.map((genre) => {
              const active = selectedGenres.includes(genre);
              return (
                <button
                  key={genre}
                  type="button"
                  onClick={() => toggleGenre(genre)}
                  className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                    active
                      ? "bg-accent text-background"
                      : "bg-white/5 text-white/75 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  {genre}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Results Grid */}
      {visible.length > 0 ? (
        <>
          <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-6 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
            {visible.map((comic) => (
              <ComicCard key={comic.id} comic={comic} />
            ))}
          </div>

          {totalPages > 1 && (
            <div className="mt-12 flex items-center justify-center gap-2">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={safePage === 1}
                className="flex h-9 w-9 items-center justify-center rounded-md border border-accent text-accent hover:bg-accent/10 disabled:opacity-35"
                aria-label="Halaman sebelumnya"
              >
                ‹
              </button>
              {Array.from({ length: totalPages }).map((_, i) => {
                const p = i + 1;
                return (
                  <button
                    key={p}
                    onClick={() => setPage(p)}
                    className={`flex h-9 w-9 items-center justify-center rounded-md text-sm font-medium ${
                      p === safePage
                        ? "bg-accent text-background"
                        : "bg-white/5 text-white/70 hover:bg-white/10"
                    }`}
                  >
                    {p}
                  </button>
                );
              })}
              <button
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={safePage === totalPages}
                className="flex h-9 w-9 items-center justify-center rounded-md border border-accent text-accent hover:bg-accent/10 disabled:opacity-35"
                aria-label="Halaman berikutnya"
              >
                ›
              </button>
            </div>
          )}
        </>
      ) : (
        <div className="mt-12 flex flex-col items-center justify-center rounded-2xl border border-dashed border-white/15 bg-surface/60 px-6 py-16 text-center">
          <Search className="h-10 w-10 text-white/30" />
          <h2 className="mt-4 font-display text-lg font-semibold text-white">
            Komik tidak ditemukan
          </h2>
          <p className="mt-1 max-w-md text-sm text-white/55">
            Tidak ada judul yang cocok dengan kombinasi filter saat ini. Coba
            ubah kata kunci atau hapus sebagian genre.
          </p>
          <button
            type="button"
            onClick={resetAll}
            className="mt-5 rounded-lg bg-accent px-5 py-2.5 text-sm font-semibold text-background hover:opacity-90"
          >
            Tampilkan Semua Komik
          </button>
        </div>
      )}
    </div>
  );
}
