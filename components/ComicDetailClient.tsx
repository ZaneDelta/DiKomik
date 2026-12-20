"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowUpDown,
  Bookmark,
  BookOpen,
  Edit3,
  Eye,
  MessageSquare,
  Play,
  Search,
  Send,
  Share2,
  Star,
  Trash2,
  UserCheck,
} from "lucide-react";
import ComicCard from "@/components/ComicCard";
import { useApp } from "@/components/Providers";
import { formatRelativeTime, formatViews } from "@/lib/comics";
import { isSupabaseConfigured } from "@/lib/supabase";
import type { Comic } from "@/lib/data";

interface ComicDetailClientProps {
  comic: Comic;
  related: Comic[];
}

export default function ComicDetailClient({
  comic,
  related,
}: ComicDetailClientProps) {
  const {
    hydrated,
    user,
    catalogComics,
    isBookmarked,
    toggleBookmark,
    history,
    getReadChapters,
    ratings,
    rateComic,
    getComments,
    loadComments,
    addComment,
    deleteComment,
    showToast,
  } = useApp();

  const [chapterQuery, setChapterQuery] = useState("");
  const [sortDesc, setSortDesc] = useState(true);
  const [commentText, setCommentText] = useState("");
  const [postingComment, setPostingComment] = useState(false);
  const [hoverRating, setHoverRating] = useState<number | null>(null);

  useEffect(() => {
    loadComments(comic.slug);
  }, [comic.slug, loadComments]);

  const bookmarked = hydrated ? isBookmarked(comic.slug) : false;
  const readList = hydrated ? getReadChapters(comic.slug) : [];
  const lastHistory = hydrated
    ? history.find((h) => h.comicSlug === comic.slug)
    : undefined;
  const userRating = hydrated ? ratings[comic.slug] : undefined;
  const comicComments = hydrated ? getComments(comic.slug) : [];
  const liveComic = catalogComics.find((c) => c.slug === comic.slug);
  const displayRating = liveComic ? liveComic.rating : comic.rating;
  const displayViews = liveComic ? liveComic.views : comic.views;

  const firstChapter = useMemo(() => {
    const sorted = [...comic.chapters].sort((a, b) => a.number - b.number);
    return sorted[0];
  }, [comic.chapters]);

  const filteredChapters = useMemo(() => {
    const q = chapterQuery.trim().toLowerCase();
    const list = comic.chapters.filter((ch) => {
      if (!q) return true;
      return (
        ch.chapterLabel.toLowerCase().includes(q) ||
        ch.title.toLowerCase().includes(q) ||
        String(ch.number).includes(q)
      );
    });
    return [...list].sort((a, b) =>
      sortDesc ? b.number - a.number : a.number - b.number
    );
  }, [chapterQuery, comic.chapters, sortDesc]);

  async function handleShare() {
    const url = typeof window !== "undefined" ? window.location.href : "";
    try {
      await navigator.clipboard.writeText(url);
      showToast("Tautan komik disalin ke clipboard", "success");
    } catch {
      showToast("Salin tautan dari bilah alamat browser", "info");
    }
  }

  async function handleCommentSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!commentText.trim() || postingComment) return;
    setPostingComment(true);
    const ok = await addComment(comic.slug, commentText);
    setPostingComment(false);
    if (ok) {
      setCommentText("");
    }
  }

  const primaryReadHref = lastHistory
    ? `/read/${comic.slug}/${lastHistory.chapterSlug}`
    : firstChapter
    ? `/read/${comic.slug}/${firstChapter.slug}`
    : "#";

  const primaryReadLabel = lastHistory
    ? `Lanjutkan ${lastHistory.chapterLabel}`
    : firstChapter
    ? `Mulai Baca (${firstChapter.chapterLabel})`
    : "Belum Ada Chapter";

  return (
    <div className="page-content pb-14 pt-6 sm:pt-8">
      {/* Breadcrumb */}
      <nav
        aria-label="Breadcrumb"
        className="mb-5 flex flex-wrap items-center gap-2 text-xs text-white/50"
      >
        <Link href="/home" className="hover:text-accent">
          Home
        </Link>
        <span>/</span>
        <Link
          href={`/search?category=${comic.category}`}
          className="hover:text-accent"
        >
          {comic.category}
        </Link>
        <span>/</span>
        <span className="truncate text-white/85">{comic.title}</span>
      </nav>

      {/* Hero Section */}
      <section className="relative overflow-hidden rounded-2xl border border-white/10 bg-surface p-5 sm:p-8">
        <div className="flex flex-col gap-6 md:flex-row md:gap-8">
          {/* Cover */}
          <div className="relative mx-auto aspect-[3/4] w-48 shrink-0 overflow-hidden rounded-xl shadow-2xl ring-1 ring-white/15 sm:w-56 md:mx-0">
            {comic.coverUrl && (
              <Image
                src={comic.coverUrl}
                alt={comic.title}
                fill
                priority
                sizes="224px"
                className="object-cover"
              />
            )}
          </div>

          {/* Meta & Synopsis */}
          <div className="flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-accent px-2.5 py-1 text-xs font-bold uppercase text-background">
                {comic.type}
              </span>
              <span className="rounded-md bg-white/10 px-2.5 py-1 text-xs font-semibold text-white/85">
                {comic.category}
              </span>
              <span
                className={`rounded-md px-2.5 py-1 text-xs font-semibold ${
                  comic.status === "Ongoing"
                    ? "bg-emerald-500/20 text-emerald-300"
                    : comic.status === "Completed"
                    ? "bg-sky-500/20 text-sky-300"
                    : "bg-amber-500/20 text-amber-300"
                }`}
              >
                {comic.status}
              </span>
            </div>

            <h1 className="mt-3 font-display text-2xl font-bold text-white sm:text-4xl">
              {comic.title}
            </h1>
            <p className="mt-1 text-sm text-white/50">{comic.altTitle}</p>

            {/* Quick Metrics */}
            <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-white/80">
              <span className="inline-flex items-center gap-1.5 font-semibold text-amber-300">
                <Star className="h-4 w-4 fill-amber-300" />
                {displayRating.toFixed(1)} / 5
              </span>
              <span className="inline-flex items-center gap-1.5 text-white/70">
                <Eye className="h-4 w-4 text-accent" />
                {formatViews(displayViews)} pembaca
              </span>
              <span className="inline-flex items-center gap-1.5 text-white/70">
                <BookOpen className="h-4 w-4 text-accent" />
                {comic.chapters.length} Chapter
              </span>
            </div>

            {/* Credits */}
            <div className="mt-4 grid grid-cols-1 gap-2 rounded-xl bg-white/[0.04] p-3.5 text-xs sm:grid-cols-2">
              <div className="flex items-center gap-2 text-white/75">
                <UserCheck className="h-4 w-4 text-accent" />
                <span className="text-white/50">Author:</span>
                <span className="font-semibold text-white">{comic.author}</span>
              </div>
              <div className="flex items-center gap-2 text-white/75">
                <UserCheck className="h-4 w-4 text-accent" />
                <span className="text-white/50">Artist:</span>
                <span className="font-semibold text-white">{comic.artist}</span>
              </div>
            </div>

            {/* Synopsis */}
            <p className="mt-4 text-sm leading-relaxed text-white/80">
              {comic.synopsis}
            </p>

            {/* Genres */}
            <div className="mt-4 flex flex-wrap gap-2">
              {comic.genres.map((genre) => (
                <Link
                  key={genre}
                  href={`/search?genre=${encodeURIComponent(genre)}`}
                  className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-medium text-white/80 transition-colors hover:border-accent/50 hover:bg-accent/15 hover:text-accent"
                >
                  {genre}
                </Link>
              ))}
            </div>

            {/* CTAs + User Rating */}
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Link
                href={primaryReadHref}
                className="inline-flex items-center gap-2 rounded-lg bg-accent px-5 py-3 text-sm font-semibold text-background transition-opacity hover:opacity-90"
              >
                <Play className="h-4 w-4 fill-current" />
                {primaryReadLabel}
              </Link>

              <button
                type="button"
                onClick={() => toggleBookmark(comic.slug, comic.title)}
                className={`inline-flex items-center gap-2 rounded-lg border px-4 py-3 text-sm font-semibold transition-colors ${
                  bookmarked
                    ? "border-accent bg-accent/15 text-accent"
                    : "border-white/15 bg-white/5 text-white hover:bg-white/10"
                }`}
              >
                <Bookmark
                  className={`h-4 w-4 ${bookmarked ? "fill-current" : ""}`}
                />
                {bookmarked ? "Tersimpan di Library" : "Simpan ke Library"}
              </button>

              <button
                type="button"
                onClick={handleShare}
                className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-white/5 px-4 py-3 text-sm font-medium text-white/85 transition-colors hover:bg-white/10"
              >
                <Share2 className="h-4 w-4" />
                Bagikan
              </button>

              {user?.isAdmin && (
                <Link
                  href={`/admin?edit=${encodeURIComponent(comic.slug)}`}
                  className="inline-flex items-center gap-2 rounded-lg border border-amber-400/40 bg-amber-400/15 px-4 py-3 text-sm font-semibold text-amber-200 transition-colors hover:bg-amber-400/25"
                >
                  <Edit3 className="h-4 w-4" />
                  Edit Komik
                </Link>
              )}
            </div>

            {/* User Rating Bar (1-5 Bintang) */}
            <div className="mt-5 flex flex-wrap items-center gap-2.5 text-xs text-white/60">
              <span>Nilai komik ini:</span>
              <div
                className="flex items-center gap-1"
                onMouseLeave={() => setHoverRating(null)}
              >
                {[1, 2, 3, 4, 5].map((star) => {
                  const preview = hoverRating ?? userRating ?? 0;
                  const filled = star <= preview;
                  return (
                    <button
                      key={star}
                      type="button"
                      onMouseEnter={() => setHoverRating(star)}
                      onClick={() => rateComic(comic.slug, star)}
                      aria-label={`Beri ${star} bintang`}
                      className="rounded p-1 transition-transform hover:scale-110 focus:outline-none"
                    >
                      <Star
                        className={`h-5 w-5 transition-colors ${
                          filled
                            ? "fill-amber-400 text-amber-400"
                            : "text-white/30 hover:text-amber-300"
                        }`}
                      />
                    </button>
                  );
                })}
              </div>
              {userRating && (
                <span className="font-medium text-amber-300">
                  Nilai kamu: {userRating} / 5
                </span>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Chapter List */}
      <section className="mt-10 rounded-2xl border border-white/10 bg-surface p-5 sm:p-6">
        <div className="flex flex-col justify-between gap-4 border-b border-white/10 pb-4 sm:flex-row sm:items-center">
          <h2 className="font-display text-xl font-bold text-white">
            Daftar Chapter ({comic.chapters.length})
          </h2>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 sm:w-56">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-white/40" />
              <input
                type="text"
                value={chapterQuery}
                onChange={(e) => setChapterQuery(e.target.value)}
                placeholder="Cari chapter..."
                className="h-9 w-full rounded-lg border border-white/10 bg-white/5 pl-8 pr-3 text-xs text-white placeholder:text-white/40 focus:border-accent focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={() => setSortDesc((v) => !v)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 text-xs font-medium text-white/80 hover:bg-white/10"
            >
              <ArrowUpDown className="h-3.5 w-3.5 text-accent" />
              {sortDesc ? "Terbaru" : "Terlama"}
            </button>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {filteredChapters.map((chapter) => {
            const isRead = readList.includes(chapter.slug);
            return (
              <Link
                key={chapter.id}
                href={`/read/${comic.slug}/${chapter.slug}`}
                className={`flex items-center justify-between rounded-xl border px-4 py-3 transition-colors ${
                  isRead
                    ? "border-white/5 bg-white/[0.02] text-white/50 hover:border-accent/40 hover:bg-white/5"
                    : "border-white/10 bg-white/5 text-white hover:border-accent/60 hover:bg-accent/10"
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold">{chapter.chapterLabel}</span>
                    {isRead && (
                      <span className="rounded bg-accent/20 px-1.5 py-0.5 text-[10px] font-semibold text-accent">
                        Sudah Dibaca
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 truncate text-xs text-white/50">
                    {chapter.title ? `${chapter.title} • ` : ""}
                    {hydrated
                      ? formatRelativeTime(
                          chapter.publishedAt,
                          chapter.createdAt
                        )
                      : chapter.publishedAt}
                  </p>
                </div>
              </Link>
            );
          })}

          {filteredChapters.length === 0 && (
            <p className="col-span-full py-6 text-center text-sm text-white/50">
              {comic.chapters.length === 0 || !chapterQuery.trim()
                ? "Belum ada chapter yang tersedia untuk komik ini."
                : `Chapter tidak ditemukan untuk \u201c${chapterQuery}\u201d.`}
            </p>
          )}
        </div>
      </section>

      {/* Comments */}
      <section className="mt-10 rounded-2xl border border-white/10 bg-surface p-5 sm:p-6">
        <h2 className="flex items-center gap-2 font-display text-xl font-bold text-white">
          <MessageSquare className="h-5 w-5 text-accent" />
          Komentar Pembaca ({comicComments.length})
        </h2>

        <form onSubmit={handleCommentSubmit} className="mt-4 flex flex-col gap-3 sm:flex-row">
          <input
            type="text"
            value={commentText}
            onChange={(e) => setCommentText(e.target.value)}
            placeholder={
              isSupabaseConfigured && !user
                ? "Masuk akun terlebih dahulu untuk mengirim komentar..."
                : "Tulis pendapatmu tentang komik ini..."
            }
            className="flex-1 rounded-lg border border-white/10 bg-white/5 px-4 py-2.5 text-sm text-white placeholder:text-white/40 focus:border-accent focus:outline-none"
          />
          <button
            type="submit"
            disabled={postingComment}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-accent px-5 py-2.5 text-sm font-semibold text-background transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            <Send className="h-4 w-4" />
            {postingComment ? "Mengirim..." : "Kirim"}
          </button>
        </form>

        {isSupabaseConfigured && !user && (
          <p className="mt-2 text-xs text-white/50">
            Klik ikon akun di pojok kanan atas untuk masuk terlebih dahulu
            sebelum berkomentar.
          </p>
        )}

        <div className="mt-5 space-y-3">
          {comicComments.length > 0 ? (
            comicComments.map((comment) => (
              <div
                key={comment.id}
                className="rounded-xl border border-white/5 bg-white/[0.03] p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-accent">
                    {comment.author}
                  </span>
                  <div className="flex items-center gap-2.5">
                    <span className="text-[11px] text-white/40">
                      {new Date(comment.createdAt).toLocaleDateString("id-ID", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}
                    </span>
                    {user && (comment.userId === user.id || user.isAdmin) && (
                      <button
                        type="button"
                        onClick={() => deleteComment(comic.slug, comment.id)}
                        aria-label="Hapus komentar"
                        className="text-white/40 transition-colors hover:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
                <p className="mt-1.5 text-sm text-white/85">{comment.text}</p>
              </div>
            ))
          ) : (
            <p className="text-sm text-white/45">
              Belum ada komentar. Jadilah yang pertama berkomentar!
            </p>
          )}
        </div>
      </section>

      {/* Related Comics */}
      {related.length > 0 && (
        <section className="mt-12">
          <h2 className="mb-5 font-display text-xl font-bold text-white">
            Komik Serupa yang Mungkin Kamu Suka
          </h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-6 md:grid-cols-4 lg:grid-cols-6">
            {related.map((item) => (
              <ComicCard key={item.id} comic={item} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
