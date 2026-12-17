"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  Bookmark,
  Clock,
  Download,
  Play,
  Trash2,
  Upload,
} from "lucide-react";
import ComicCard from "@/components/ComicCard";
import { useApp } from "@/components/Providers";
import { getComicBySlug } from "@/lib/comics";

export default function LibraryPage() {
  const {
    hydrated,
    catalogComics,
    bookmarks,
    history,
    removeHistoryItem,
    clearHistory,
    exportLibraryData,
    importLibraryData,
    showToast,
  } = useApp();

  const [tab, setTab] = useState<"bookmarks" | "history">("bookmarks");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const bookmarkedComics = useMemo(() => {
    if (!hydrated) return [];
    return bookmarks
      .map((slug) => getComicBySlug(slug, catalogComics))
      .filter((c): c is NonNullable<typeof c> => Boolean(c));
  }, [bookmarks, catalogComics, hydrated]);

  const historyEntries = useMemo(() => {
    if (!hydrated) return [];
    return history
      .map((item) => {
        const comic = getComicBySlug(item.comicSlug, catalogComics);
        return comic ? { ...item, comic } : null;
      })
      .filter((entry): entry is NonNullable<typeof entry> => Boolean(entry));
  }, [catalogComics, history, hydrated]);

  function handleExport() {
    const json = exportLibraryData();
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `dikomik-library-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("Backup library berhasil diunduh", "success");
  }

  function handleImport(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        importLibraryData(reader.result);
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  }

  return (
    <div className="page-content pb-12 pt-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-white/10 pb-6 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold text-white sm:text-3xl">
            Library Saya
          </h1>
          <p className="mt-1 text-sm text-white/60">
            Kelola daftar bookmark dan riwayat baca komikmu di satu tempat.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-white/10"
          >
            <Download className="h-3.5 w-3.5 text-accent" />
            Export Backup
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-white/10"
          >
            <Upload className="h-3.5 w-3.5 text-accent" />
            Import Backup
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            onChange={handleImport}
            className="hidden"
          />
        </div>
      </div>

      {/* Tabs */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setTab("bookmarks")}
            className={`inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold transition-colors ${
              tab === "bookmarks"
                ? "bg-accent text-background"
                : "bg-white/5 text-white/75 hover:bg-white/10"
            }`}
          >
            <Bookmark className="h-4 w-4" />
            Bookmark ({bookmarkedComics.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("history")}
            className={`inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold transition-colors ${
              tab === "history"
                ? "bg-accent text-background"
                : "bg-white/5 text-white/75 hover:bg-white/10"
            }`}
          >
            <Clock className="h-4 w-4" />
            Riwayat Baca ({historyEntries.length})
          </button>
        </div>

        {tab === "history" && historyEntries.length > 0 && (
          <button
            type="button"
            onClick={clearHistory}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-xs font-semibold text-rose-300 transition-colors hover:bg-rose-500/20"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Bersihkan Semua Riwayat
          </button>
        )}
      </div>

      {/* Content */}
      {!hydrated ? (
        <div className="mt-10 text-sm text-white/50">
          Memuat library dari penyimpanan browser...
        </div>
      ) : tab === "bookmarks" ? (
        bookmarkedComics.length > 0 ? (
          <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-6 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
            {bookmarkedComics.map((comic) => (
              <ComicCard key={comic.id} comic={comic} />
            ))}
          </div>
        ) : (
          <div className="mt-10 flex flex-col items-center justify-center rounded-2xl border border-dashed border-white/15 bg-surface/60 px-6 py-16 text-center">
            <Bookmark className="h-10 w-10 text-white/30" />
            <h2 className="mt-4 font-display text-lg font-semibold text-white">
              Belum ada komik tersimpan
            </h2>
            <p className="mt-1 max-w-md text-sm text-white/55">
              Klik ikon bookmark pada kartu komik atau di halaman detail komik
              untuk menyimpannya ke Library pribadimu.
            </p>
            <Link
              href="/home"
              className="mt-5 rounded-lg bg-accent px-5 py-2.5 text-sm font-semibold text-background hover:opacity-90"
            >
              Jelajahi Katalog
            </Link>
          </div>
        )
      ) : historyEntries.length > 0 ? (
        <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-2">
          {historyEntries.map((entry) => {
            const pct = Math.min(
              100,
              Math.round(
                (entry.pageIndex / Math.max(1, entry.totalPages)) * 100
              )
            );
            return (
              <div
                key={entry.comicSlug}
                className="flex items-center gap-4 rounded-xl border border-white/10 bg-surface p-4"
              >
                <Link
                  href={`/comic/${entry.comicSlug}`}
                  className="relative h-24 w-[72px] shrink-0 overflow-hidden rounded-lg bg-white/5"
                >
                  {entry.comic.coverUrl && (
                    <Image
                      src={entry.comic.coverUrl}
                      alt={entry.comic.title}
                      fill
                      sizes="72px"
                      className="object-cover"
                    />
                  )}
                </Link>

                <div className="min-w-0 flex-1">
                  <Link
                    href={`/comic/${entry.comicSlug}`}
                    className="block truncate font-semibold text-white hover:text-accent"
                  >
                    {entry.comic.title}
                  </Link>
                  <p className="mt-1 text-xs text-accent">
                    Terakhir dibaca: {entry.chapterLabel} (Hal. {entry.pageIndex}
                    /{entry.totalPages})
                  </p>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full bg-accent"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <p className="mt-1.5 text-[11px] text-white/40">
                    Diperbarui{" "}
                    {new Date(entry.updatedAt).toLocaleString("id-ID", {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                  </p>
                </div>

                <div className="flex flex-col gap-2">
                  <Link
                    href={`/read/${entry.comicSlug}/${entry.chapterSlug}`}
                    className="inline-flex items-center gap-1 rounded-lg bg-accent px-3 py-2 text-xs font-semibold text-background hover:opacity-90"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    Lanjut
                  </Link>
                  <button
                    type="button"
                    onClick={() => removeHistoryItem(entry.comicSlug)}
                    aria-label="Hapus riwayat"
                    className="inline-flex items-center justify-center rounded-lg border border-white/10 bg-white/5 p-2 text-white/55 hover:bg-rose-500/15 hover:text-rose-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="mt-10 flex flex-col items-center justify-center rounded-2xl border border-dashed border-white/15 bg-surface/60 px-6 py-16 text-center">
          <Clock className="h-10 w-10 text-white/30" />
          <h2 className="mt-4 font-display text-lg font-semibold text-white">
            Riwayat baca masih kosong
          </h2>
          <p className="mt-1 max-w-md text-sm text-white/55">
            Setiap chapter yang kamu buka akan tercatat otomatis di sini
            supaya kamu bisa melanjutkan kapan saja.
          </p>
          <Link
            href="/search"
            className="mt-5 rounded-lg bg-accent px-5 py-2.5 text-sm font-semibold text-background hover:opacity-90"
          >
            Mulai Membaca
          </Link>
        </div>
      )}
    </div>
  );
}
