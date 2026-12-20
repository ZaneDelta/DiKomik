"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowUp,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Columns,
  Maximize2,
  Minimize2,
  Rows,
  Settings,
} from "lucide-react";
import CommentSection from "@/components/CommentSection";
import { useApp, type ReaderWidth } from "@/components/Providers";
import type { Chapter, Comic } from "@/lib/data";

interface ComicReaderProps {
  comic: Comic;
  chapter: Chapter;
  prevChapter: Chapter | null;
  nextChapter: Chapter | null;
}

const WIDTH_CLASS: Record<ReaderWidth, string> = {
  compact: "max-w-[680px]",
  normal: "max-w-[840px]",
  wide: "max-w-[1100px]",
  full: "max-w-full",
};

interface ReaderPanelImageProps {
  src: string;
  alt: string;
  pageNumber: number;
  eager?: boolean;
  rounded?: boolean;
}

function ReaderPanelImage({
  src,
  alt,
  pageNumber,
  eager = false,
  rounded = false,
}: ReaderPanelImageProps) {
  const imgRef = useRef<HTMLImageElement>(null);
  const [loaded, setLoaded] = useState(false);
  const [errored, setErrored] = useState(false);

  useEffect(() => {
    setLoaded(false);
    setErrored(false);
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth > 0) {
      setLoaded(true);
    }
  }, [src]);

  return (
    <div
      className={`relative w-full overflow-hidden bg-[#091211] ${
        rounded ? "rounded-lg" : ""
      } ${!loaded && !errored ? "min-h-[75vh]" : ""}`}
    >
      {!loaded && !errored && (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2 border-b border-white/[0.04] bg-white/[0.02]">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-white/15 border-t-accent" />
          <span className="text-xs font-medium text-white/40">
            Memuat halaman {pageNumber}...
          </span>
        </div>
      )}

      {errored ? (
        <div className="flex min-h-[220px] flex-col items-center justify-center gap-2.5 px-4 py-8 text-center">
          <p className="text-xs text-white/55">
            Gagal memuat gambar halaman {pageNumber}.
          </p>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setErrored(false);
              setLoaded(false);
              if (imgRef.current) {
                const sep = src.includes("?") ? "&" : "?";
                imgRef.current.src = `${src}${sep}retry=${Date.now()}`;
              }
            }}
            className="rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/10"
          >
            Muat Ulang Halaman
          </button>
        </div>
      ) : (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          ref={imgRef}
          src={src}
          alt={alt}
          loading={eager ? "eager" : "lazy"}
          decoding="async"
          onLoad={() => setLoaded(true)}
          onError={() => setErrored(true)}
          className={`block h-auto w-full select-none transition-opacity duration-200 ${
            loaded ? "opacity-100" : "opacity-0"
          } ${rounded ? "rounded-lg" : ""}`}
        />
      )}
    </div>
  );
}

export default function ComicReader({
  comic,
  chapter,
  prevChapter,
  nextChapter,
}: ComicReaderProps) {
  const router = useRouter();
  const {
    hydrated,
    authLoading,
    isBookmarked,
    toggleBookmark,
    recordReadingProgress,
    trackComicRead,
    readerSettings,
    updateReaderSettings,
  } = useApp();

  const [uiVisible, setUiVisible] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const pageRefs = useRef<(HTMLDivElement | null)[]>([]);

  const totalPages = chapter.pages.length;
  const bookmarked = hydrated ? isBookmarked(comic.slug) : false;

  const orderedChapters = useMemo(
    () => [...comic.chapters].sort((a, b) => b.number - a.number),
    [comic.chapters]
  );

  // Record initial read & updates when page changes
  useEffect(() => {
    if (!hydrated) return;
    recordReadingProgress({
      comicSlug: comic.slug,
      chapterSlug: chapter.slug,
      chapterLabel: chapter.chapterLabel,
      pageIndex: currentPage,
      totalPages,
    });
  }, [
    hydrated,
    comic.slug,
    chapter.slug,
    chapter.chapterLabel,
    currentPage,
    totalPages,
    recordReadingProgress,
  ]);

  // Count real web reader once the user actually opens & stays on a chapter
  useEffect(() => {
    if (!hydrated || authLoading) return;
    const timer = window.setTimeout(() => {
      trackComicRead(comic.slug);
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [authLoading, comic.slug, hydrated, trackComicRead]);

  // Reset to page 1 when switching chapters
  useEffect(() => {
    setCurrentPage(1);
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  }, [chapter.slug]);

  // Track active page in Webtoon mode via IntersectionObserver
  useEffect(() => {
    if (readerSettings.mode !== "webtoon") return;
    pageRefs.current = pageRefs.current.slice(0, chapter.pages.length);

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const idx = Number(entry.target.getAttribute("data-page-index"));
            if (!Number.isNaN(idx)) {
              setCurrentPage(idx);
            }
          }
        }
      },
      { rootMargin: "-35% 0px -35% 0px", threshold: 0 }
    );

    pageRefs.current.forEach((el) => {
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, [readerSettings.mode, chapter.slug, chapter.pages.length]);

  const goPrevPageOrChapter = useCallback(() => {
    if (readerSettings.mode === "single") {
      if (currentPage > 1) {
        setCurrentPage((p) => p - 1);
        window.scrollTo({ top: 0, behavior: "smooth" });
      } else if (prevChapter) {
        router.push(`/read/${comic.slug}/${prevChapter.slug}`);
      }
    } else if (prevChapter) {
      router.push(`/read/${comic.slug}/${prevChapter.slug}`);
    }
  }, [
    comic.slug,
    currentPage,
    prevChapter,
    readerSettings.mode,
    router,
  ]);

  const goNextPageOrChapter = useCallback(() => {
    if (readerSettings.mode === "single") {
      if (currentPage < totalPages) {
        setCurrentPage((p) => p + 1);
        window.scrollTo({ top: 0, behavior: "smooth" });
      } else if (nextChapter) {
        router.push(`/read/${comic.slug}/${nextChapter.slug}`);
      }
    } else if (nextChapter) {
      router.push(`/read/${comic.slug}/${nextChapter.slug}`);
    }
  }, [
    comic.slug,
    currentPage,
    nextChapter,
    readerSettings.mode,
    router,
    totalPages,
  ]);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        setIsFullscreen(true);
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch {
      // Fullscreen may be blocked by browser policy
    }
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLSelectElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (e.key === "ArrowLeft") {
        goPrevPageOrChapter();
      } else if (e.key === "ArrowRight") {
        goNextPageOrChapter();
      } else if (e.key.toLowerCase() === "m") {
        updateReaderSettings({
          mode: readerSettings.mode === "webtoon" ? "single" : "webtoon",
        });
      } else if (e.key.toLowerCase() === "f") {
        toggleFullscreen();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    goNextPageOrChapter,
    goPrevPageOrChapter,
    readerSettings.mode,
    toggleFullscreen,
    updateReaderSettings,
  ]);

  const progressPercent = Math.round(
    (currentPage / Math.max(1, totalPages)) * 100
  );

  return (
    <div className="relative min-h-screen bg-[#040807] text-white">
      {/* Top Toolbar */}
      <header
        className={`fixed inset-x-0 top-0 z-40 border-b border-white/10 bg-surface/95 backdrop-blur-md transition-transform duration-200 ${
          uiVisible ? "translate-y-0" : "-translate-y-full"
        }`}
      >
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <Link
              href={`/comic/${comic.slug}`}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-white/80 hover:bg-white/10 hover:text-white"
              aria-label="Kembali ke detail komik"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div className="min-w-0">
              <Link
                href={`/comic/${comic.slug}`}
                className="block truncate font-display text-sm font-bold text-white hover:text-accent sm:text-base"
              >
                {comic.title}
              </Link>
              <p className="truncate text-xs text-white/55">
                {chapter.chapterLabel} — {chapter.title}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Chapter dropdown */}
            <select
              aria-label="Pilih Chapter"
              value={chapter.slug}
              onChange={(e) =>
                router.push(`/read/${comic.slug}/${e.target.value}`)
              }
              className="h-9 max-w-[140px] rounded-lg border border-white/10 bg-background px-2.5 text-xs font-medium text-white focus:border-accent focus:outline-none sm:max-w-[180px]"
            >
              {orderedChapters.map((ch) => (
                <option key={ch.id} value={ch.slug}>
                  {ch.chapterLabel}
                </option>
              ))}
            </select>

            {/* Mode quick toggle */}
            <button
              type="button"
              onClick={() =>
                updateReaderSettings({
                  mode:
                    readerSettings.mode === "webtoon" ? "single" : "webtoon",
                })
              }
              title="Ganti mode baca (M)"
              className="hidden h-9 items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 text-xs font-medium text-white/85 hover:bg-white/10 sm:inline-flex"
            >
              {readerSettings.mode === "webtoon" ? (
                <>
                  <Rows className="h-3.5 w-3.5 text-accent" />
                  Webtoon
                </>
              ) : (
                <>
                  <Columns className="h-3.5 w-3.5 text-accent" />
                  1 Halaman
                </>
              )}
            </button>

            {/* Bookmark */}
            <button
              type="button"
              onClick={() => toggleBookmark(comic.slug, comic.title)}
              aria-label="Bookmark komik"
              className={`flex h-9 w-9 items-center justify-center rounded-lg border transition-colors ${
                bookmarked
                  ? "border-accent bg-accent/15 text-accent"
                  : "border-white/10 bg-white/5 text-white/80 hover:bg-white/10"
              }`}
            >
              <Bookmark
                className={`h-4 w-4 ${bookmarked ? "fill-current" : ""}`}
              />
            </button>

            {/* Fullscreen */}
            <button
              type="button"
              onClick={toggleFullscreen}
              aria-label="Layar penuh"
              className="hidden h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-white/80 hover:bg-white/10 sm:flex"
            >
              {isFullscreen ? (
                <Minimize2 className="h-4 w-4" />
              ) : (
                <Maximize2 className="h-4 w-4" />
              )}
            </button>

            {/* Settings Toggle */}
            <button
              type="button"
              onClick={() => setSettingsOpen((v) => !v)}
              aria-label="Pengaturan pembaca"
              className={`flex h-9 w-9 items-center justify-center rounded-lg border transition-colors ${
                settingsOpen
                  ? "border-accent bg-accent/20 text-accent"
                  : "border-white/10 bg-white/5 text-white/80 hover:bg-white/10"
              }`}
            >
              <Settings className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Settings Popover */}
        {settingsOpen && (
          <div className="border-t border-white/10 bg-surface px-4 py-4">
            <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-white/60">
                  Mode Baca:
                </span>
                {(["webtoon", "single"] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => updateReaderSettings({ mode })}
                    className={`rounded-md px-3 py-1.5 text-xs font-semibold ${
                      readerSettings.mode === mode
                        ? "bg-accent text-background"
                        : "bg-white/5 text-white/75 hover:bg-white/10"
                    }`}
                  >
                    {mode === "webtoon" ? "Webtoon (Scroll)" : "Satu Halaman"}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-white/60">
                  Lebar Gambar:
                </span>
                {(
                  [
                    { key: "compact", label: "Ramping" },
                    { key: "normal", label: "Normal" },
                    { key: "wide", label: "Lebar" },
                    { key: "full", label: "Penuh" },
                  ] as const
                ).map((preset) => (
                  <button
                    key={preset.key}
                    type="button"
                    onClick={() =>
                      updateReaderSettings({ width: preset.key })
                    }
                    className={`rounded-md px-3 py-1.5 text-xs font-semibold ${
                      readerSettings.width === preset.key
                        ? "bg-accent text-background"
                        : "bg-white/5 text-white/75 hover:bg-white/10"
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </header>

      {/* Main Reader Canvas */}
      <div
        onClick={() => setUiVisible((v) => !v)}
        className={`mx-auto min-h-screen cursor-pointer px-2 pb-28 pt-20 ${
          WIDTH_CLASS[readerSettings.width]
        }`}
      >
        {readerSettings.mode === "webtoon" ? (
          <div className="flex flex-col items-center">
            {chapter.pages.map((pageSrc, idx) => (
              <div
                key={`${chapter.id}-p-${idx + 1}`}
                ref={(el) => {
                  pageRefs.current[idx] = el;
                }}
                data-page-index={idx + 1}
                className="w-full"
              >
                <ReaderPanelImage
                  src={pageSrc}
                  alt={`${comic.title} ${chapter.chapterLabel} Halaman ${idx + 1}`}
                  pageNumber={idx + 1}
                  eager={idx < 3}
                />
              </div>
            ))}
          </div>
        ) : (
          <div className="relative flex flex-col items-center">
            <ReaderPanelImage
              key={`${chapter.id}-single-${currentPage}`}
              src={chapter.pages[currentPage - 1]}
              alt={`${comic.title} ${chapter.chapterLabel} Halaman ${currentPage}`}
              pageNumber={currentPage}
              eager
              rounded
            />

            {/* Single Page Controls */}
            <div
              onClick={(e) => e.stopPropagation()}
              className="mt-5 flex items-center gap-3"
            >
              <button
                type="button"
                onClick={goPrevPageOrChapter}
                disabled={currentPage === 1 && !prevChapter}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-4 py-2 text-sm font-medium text-white hover:bg-white/10 disabled:opacity-35"
              >
                <ChevronLeft className="h-4 w-4" />
                Sebelumnya
              </button>
              <span className="text-xs font-semibold text-white/70">
                Hal. {currentPage} / {totalPages}
              </span>
              <button
                type="button"
                onClick={goNextPageOrChapter}
                disabled={currentPage === totalPages && !nextChapter}
                className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-background hover:opacity-90 disabled:opacity-35"
              >
                Berikutnya
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {/* End of Chapter Card */}
        <div
          onClick={(e) => e.stopPropagation()}
          className="mt-10 rounded-2xl border border-white/10 bg-surface p-6 text-center"
        >
          <p className="text-xs font-semibold uppercase tracking-wider text-accent">
            Akhir {chapter.chapterLabel}
          </p>
          <h2 className="mt-1 font-display text-xl font-bold text-white">
            {comic.title}
          </h2>
          <p className="mt-1 text-xs text-white/55">
            Klik area gambar kapan saja untuk menyembunyikan atau menampilkan
            panel kontrol.
          </p>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            {prevChapter && (
              <Link
                href={`/read/${comic.slug}/${prevChapter.slug}`}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-medium text-white hover:bg-white/10"
              >
                <ChevronLeft className="h-4 w-4" />
                {prevChapter.chapterLabel}
              </Link>
            )}

            <Link
              href={`/comic/${comic.slug}`}
              className="rounded-lg border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-medium text-white hover:bg-white/10"
            >
              Daftar Chapter
            </Link>

            {nextChapter && (
              <Link
                href={`/read/${comic.slug}/${nextChapter.slug}`}
                className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-5 py-2.5 text-sm font-semibold text-background hover:opacity-90"
              >
                {nextChapter.chapterLabel}
                <ChevronRight className="h-4 w-4" />
              </Link>
            )}
          </div>
        </div>

        {/* Chapter Comments */}
        <CommentSection
          comicSlug={comic.slug}
          chapterSlug={chapter.slug}
          lazyLoad
          className="mt-6 rounded-2xl border border-white/10 bg-surface p-5 sm:p-6"
        />
      </div>

      {/* Bottom Floating Toolbar */}
      <footer
        className={`fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-surface/95 backdrop-blur-md transition-transform duration-200 ${
          uiVisible ? "translate-y-0" : "translate-y-full"
        }`}
      >
        {/* Thin Progress Bar */}
        <div className="h-1 w-full bg-white/10">
          <div
            className="h-full bg-accent transition-all duration-200"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-3 sm:px-6">
          <div className="flex items-center gap-2">
            {prevChapter ? (
              <Link
                href={`/read/${comic.slug}/${prevChapter.slug}`}
                className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/10"
              >
                <ChevronLeft className="h-4 w-4" />
                <span className="hidden sm:inline">Prev Chapter</span>
              </Link>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-lg border border-white/5 bg-white/[0.02] px-3 py-1.5 text-xs text-white/30">
                <ChevronLeft className="h-4 w-4" />
                <span className="hidden sm:inline">Prev Chapter</span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-3 text-xs font-semibold text-white/80">
            <span>
              Halaman {currentPage} / {totalPages}
            </span>
            <span className="text-accent">({progressPercent}%)</span>
          </div>

          <div className="flex items-center gap-2">
            {nextChapter ? (
              <Link
                href={`/read/${comic.slug}/${nextChapter.slug}`}
                className="inline-flex items-center gap-1 rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-background hover:opacity-90"
              >
                <span className="hidden sm:inline">Next Chapter</span>
                <ChevronRight className="h-4 w-4" />
              </Link>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-lg border border-white/5 bg-white/[0.02] px-3 py-1.5 text-xs text-white/30">
                <span className="hidden sm:inline">Next Chapter</span>
                <ChevronRight className="h-4 w-4" />
              </span>
            )}

            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
              aria-label="Kembali ke atas"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-white/80 hover:bg-white/10"
            >
              <ArrowUp className="h-4 w-4" />
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
