"use client";

import { useEffect, useRef, useState } from "react";
import { MessageSquare, Send, Trash2 } from "lucide-react";
import { useApp } from "@/components/Providers";
import { formatRelativeTime } from "@/lib/comics";
import { isSupabaseConfigured } from "@/lib/supabase";

interface CommentSectionProps {
  comicSlug: string;
  chapterSlug?: string | null;
  title?: string;
  placeholder?: string;
  className?: string;
  lazyLoad?: boolean;
}

const MAX_COMMENT_LENGTH = 2000;

export default function CommentSection({
  comicSlug,
  chapterSlug = null,
  title = "Komentar",
  placeholder,
  className = "mt-10 rounded-2xl border border-white/10 bg-surface p-5 sm:p-6",
  lazyLoad = true,
}: CommentSectionProps) {
  const {
    hydrated,
    user,
    getComments,
    hasMoreComments,
    loadComments,
    loadMoreComments,
    subscribeComments,
    addComment,
    deleteComment,
  } = useApp();

  const sectionRef = useRef<HTMLElement>(null);
  const [activated, setActivated] = useState(!lazyLoad);
  const [initialLoading, setInitialLoading] = useState(false);
  const [commentText, setCommentText] = useState("");
  const [postingComment, setPostingComment] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  useEffect(() => {
    setActivated(!lazyLoad);
  }, [comicSlug, chapterSlug, lazyLoad]);

  useEffect(() => {
    if (activated) return;
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setActivated(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setActivated(true);
          observer.disconnect();
        }
      },
      { rootMargin: "120px 0px", threshold: 0.01 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [activated]);

  useEffect(() => {
    if (!activated) return;
    let active = true;
    setInitialLoading(true);
    loadComments(comicSlug, chapterSlug).finally(() => {
      if (active) setInitialLoading(false);
    });
    const unsubscribe = subscribeComments(comicSlug, chapterSlug);
    return () => {
      active = false;
      unsubscribe();
    };
  }, [activated, comicSlug, chapterSlug, loadComments, subscribeComments]);

  const commentList = hydrated ? getComments(comicSlug, chapterSlug) : [];
  const hasMore = hydrated ? hasMoreComments(comicSlug, chapterSlug) : false;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!commentText.trim() || postingComment) return;
    setPostingComment(true);
    const ok = await addComment(comicSlug, commentText, chapterSlug);
    setPostingComment(false);
    if (ok) {
      setCommentText("");
    }
  }

  async function handleLoadMore() {
    if (loadingMore) return;
    setLoadingMore(true);
    await loadMoreComments(comicSlug, chapterSlug);
    setLoadingMore(false);
  }

  const headingTitle = title;
  const defaultPlaceholder =
    isSupabaseConfigured && !user
      ? "Masuk akun terlebih dahulu untuk mengirim komentar..."
      : chapterSlug
      ? "Tulis komentarmu tentang chapter ini..."
      : "Tulis pendapatmu tentang komik ini...";

  return (
    <section
      ref={sectionRef}
      onClick={(e) => e.stopPropagation()}
      className={className}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-display text-xl font-bold text-white">
          <MessageSquare className="h-5 w-5 text-accent" />
          <span>
            {headingTitle}
            {activated
              ? ` (${commentList.length}${hasMore ? "+" : ""})`
              : ""}
          </span>
        </h2>

        {isSupabaseConfigured && activated && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            Live
          </span>
        )}
      </div>

      <form
        onSubmit={handleSubmit}
        className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end"
      >
        <div className="flex-1">
          <textarea
            rows={2}
            maxLength={MAX_COMMENT_LENGTH}
            value={commentText}
            onFocus={() => {
              if (!activated) setActivated(true);
            }}
            onChange={(e) => setCommentText(e.target.value)}
            onKeyDown={(e) => {
              if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                e.preventDefault();
                handleSubmit(e);
              }
            }}
            placeholder={placeholder ?? defaultPlaceholder}
            className="w-full resize-y rounded-lg border border-white/10 bg-white/5 px-4 py-2.5 text-sm text-white placeholder:text-white/40 focus:border-accent focus:outline-none"
          />
          {commentText.length > 1500 && (
            <p className="mt-1 text-right text-[11px] text-white/45">
              {commentText.length} / {MAX_COMMENT_LENGTH}
            </p>
          )}
        </div>
        <button
          type="submit"
          disabled={postingComment || !commentText.trim()}
          className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-lg bg-accent px-5 text-sm font-semibold text-background transition-opacity hover:opacity-90 disabled:opacity-50"
        >
          <Send className="h-4 w-4" />
          {postingComment ? "Mengirim..." : "Kirim"}
        </button>
      </form>

      {isSupabaseConfigured && !user && (
        <p className="mt-2 text-xs text-white/50">
          Klik ikon akun di pojok kanan atas untuk masuk terlebih dahulu sebelum
          berkomentar.
        </p>
      )}

      <div className="mt-5 space-y-3">
        {!activated ? (
          <p className="text-sm text-white/45">
            Gulir ke bagian bawah untuk memuat komentar.
          </p>
        ) : initialLoading && commentList.length === 0 ? (
          <p className="text-sm text-white/45">Memuat komentar...</p>
        ) : commentList.length > 0 ? (
          commentList.map((comment) => (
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
                    {hydrated
                      ? formatRelativeTime(
                          comment.createdAt.slice(0, 10),
                          comment.createdAt
                        )
                      : ""}
                  </span>
                  {user && (comment.userId === user.id || user.isAdmin) && (
                    <button
                      type="button"
                      onClick={() =>
                        deleteComment(comicSlug, comment.id, chapterSlug)
                      }
                      aria-label="Hapus komentar"
                      className="text-white/40 transition-colors hover:text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
              <p className="mt-1.5 whitespace-pre-wrap break-words text-sm text-white/85">
                {comment.text}
              </p>
            </div>
          ))
        ) : (
          <p className="text-sm text-white/45">
            Belum ada komentar. Jadilah yang pertama berkomentar!
          </p>
        )}
      </div>

      {hasMore && (
        <div className="mt-4 text-center">
          <button
            type="button"
            onClick={handleLoadMore}
            disabled={loadingMore}
            className="rounded-lg border border-white/10 bg-white/5 px-4 py-2 text-xs font-semibold text-white/80 hover:bg-white/10 disabled:opacity-50"
          >
            {loadingMore ? "Memuat..." : "Muat komentar lebih lama"}
          </button>
        </div>
      )}
    </section>
  );
}
