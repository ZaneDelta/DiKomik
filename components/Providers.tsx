"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { CheckCircle2, Info, AlertCircle, X } from "lucide-react";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";

export interface ReadingHistoryItem {
  comicSlug: string;
  chapterSlug: string;
  chapterLabel: string;
  pageIndex: number;
  totalPages: number;
  updatedAt: string;
}

export interface CommentItem {
  id: string;
  author: string;
  text: string;
  createdAt: string;
}

export type ReaderMode = "webtoon" | "single";
export type ReaderWidth = "compact" | "normal" | "wide" | "full";

export interface ReaderSettings {
  mode: ReaderMode;
  width: ReaderWidth;
}

export interface UserProfile {
  name: string;
  email: string;
  avatarInitial: string;
  mode: "local" | "supabase";
}

interface ToastItem {
  id: string;
  message: string;
  type: "success" | "info" | "error";
}

interface AppContextValue {
  hydrated: boolean;
  bookmarks: string[];
  isBookmarked: (slug: string) => boolean;
  toggleBookmark: (slug: string, title?: string) => void;
  history: ReadingHistoryItem[];
  readChapters: Record<string, string[]>;
  getReadChapters: (comicSlug: string) => string[];
  recordReadingProgress: (item: Omit<ReadingHistoryItem, "updatedAt">) => void;
  removeHistoryItem: (comicSlug: string) => void;
  clearHistory: () => void;
  ratings: Record<string, number>;
  rateComic: (slug: string, score: number) => void;
  comments: Record<string, CommentItem[]>;
  getComments: (comicSlug: string) => CommentItem[];
  addComment: (comicSlug: string, text: string) => boolean;
  readerSettings: ReaderSettings;
  updateReaderSettings: (partial: Partial<ReaderSettings>) => void;
  user: UserProfile | null;
  loginLocal: (name: string, email?: string) => void;
  loginSupabase: (
    email: string,
    password: string
  ) => Promise<{ error?: string }>;
  registerSupabase: (
    name: string,
    email: string,
    password: string
  ) => Promise<{ error?: string }>;
  logout: () => Promise<void>;
  updateProfileName: (name: string) => void;
  exportLibraryData: () => string;
  importLibraryData: (rawJson: string) => boolean;
  showToast: (message: string, type?: ToastItem["type"]) => void;
}

const STORAGE_KEYS = {
  bookmarks: "dikomik_bookmarks",
  history: "dikomik_history",
  readChapters: "dikomik_read_chapters",
  ratings: "dikomik_ratings",
  comments: "dikomik_comments",
  reader: "dikomik_reader_settings",
  user: "dikomik_user",
};

const DEFAULT_READER_SETTINGS: ReaderSettings = {
  mode: "webtoon",
  width: "normal",
};

const DEFAULT_COMMENTS: Record<string, CommentItem[]> = {
  "bayangan-pedang-nirwana": [
    {
      id: "seed-c1",
      author: "RizkyPratama",
      text: "Art tebasan pedangnya di chapter terbaru keren banget! Ditunggu update selanjutnya min.",
      createdAt: "2026-12-15T14:20:00.000Z",
    },
    {
      id: "seed-c2",
      author: "NanaReader",
      text: "Akhirnya misteri menara kelima mulai kebuka pelan-pelan.",
      createdAt: "2026-12-16T08:45:00.000Z",
    },
  ],
};

const AppContext = createContext<AppContextValue | undefined>(undefined);

function safeParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function Providers({ children }: { children: React.ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  const [bookmarks, setBookmarks] = useState<string[]>([]);
  const [history, setHistory] = useState<ReadingHistoryItem[]>([]);
  const [readChapters, setReadChapters] = useState<Record<string, string[]>>(
    {}
  );
  const [ratings, setRatings] = useState<Record<string, number>>({});
  const [comments, setComments] =
    useState<Record<string, CommentItem[]>>(DEFAULT_COMMENTS);
  const [readerSettings, setReaderSettings] = useState<ReaderSettings>(
    DEFAULT_READER_SETTINGS
  );
  const [user, setUser] = useState<UserProfile | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const showToast = useCallback(
    (message: string, type: ToastItem["type"] = "success") => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, 3200);
    },
    []
  );

  // Hydrate state from localStorage and optional Supabase session
  useEffect(() => {
    setBookmarks(safeParse(localStorage.getItem(STORAGE_KEYS.bookmarks), []));
    setHistory(safeParse(localStorage.getItem(STORAGE_KEYS.history), []));
    setReadChapters(
      safeParse(localStorage.getItem(STORAGE_KEYS.readChapters), {})
    );
    setRatings(safeParse(localStorage.getItem(STORAGE_KEYS.ratings), {}));
    setComments(
      safeParse(localStorage.getItem(STORAGE_KEYS.comments), DEFAULT_COMMENTS)
    );
    setReaderSettings(
      safeParse(
        localStorage.getItem(STORAGE_KEYS.reader),
        DEFAULT_READER_SETTINGS
      )
    );
    setUser(safeParse(localStorage.getItem(STORAGE_KEYS.user), null));

    const client = getSupabaseClient();
    if (isSupabaseConfigured && client) {
      client.auth.getUser().then(({ data }) => {
        if (data.user) {
          const displayName =
            (data.user.user_metadata?.name as string | undefined) ||
            data.user.email?.split("@")[0] ||
            "Pembaca";
          setUser({
            name: displayName,
            email: data.user.email ?? "",
            avatarInitial: displayName.slice(0, 1).toUpperCase(),
            mode: "supabase",
          });
        }
      });
    }

    setHydrated(true);
  }, []);

  const persist = useCallback((key: string, value: unknown) => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Ignore quota errors in private mode
    }
  }, []);

  const isBookmarked = useCallback(
    (slug: string) => bookmarks.includes(slug),
    [bookmarks]
  );

  const toggleBookmark = useCallback(
    (slug: string, title?: string) => {
      setBookmarks((prev) => {
        const exists = prev.includes(slug);
        const next = exists ? prev.filter((s) => s !== slug) : [slug, ...prev];
        persist(STORAGE_KEYS.bookmarks, next);
        showToast(
          exists
            ? `${title ?? "Komik"} dihapus dari Library`
            : `${title ?? "Komik"} disimpan ke Library`,
          exists ? "info" : "success"
        );
        return next;
      });
    },
    [persist, showToast]
  );

  const getReadChapters = useCallback(
    (comicSlug: string) => readChapters[comicSlug] ?? [],
    [readChapters]
  );

  const recordReadingProgress = useCallback(
    (item: Omit<ReadingHistoryItem, "updatedAt">) => {
      const updatedItem: ReadingHistoryItem = {
        ...item,
        updatedAt: new Date().toISOString(),
      };

      setHistory((prev) => {
        const filtered = prev.filter((h) => h.comicSlug !== item.comicSlug);
        const next = [updatedItem, ...filtered].slice(0, 60);
        persist(STORAGE_KEYS.history, next);
        return next;
      });

      setReadChapters((prev) => {
        const existing = prev[item.comicSlug] ?? [];
        if (existing.includes(item.chapterSlug)) return prev;
        const next = {
          ...prev,
          [item.comicSlug]: [...existing, item.chapterSlug],
        };
        persist(STORAGE_KEYS.readChapters, next);
        return next;
      });
    },
    [persist]
  );

  const removeHistoryItem = useCallback(
    (comicSlug: string) => {
      setHistory((prev) => {
        const next = prev.filter((h) => h.comicSlug !== comicSlug);
        persist(STORAGE_KEYS.history, next);
        return next;
      });
      showToast("Riwayat komik dihapus", "info");
    },
    [persist, showToast]
  );

  const clearHistory = useCallback(() => {
    setHistory([]);
    persist(STORAGE_KEYS.history, []);
    showToast("Semua riwayat baca dibersihkan", "info");
  }, [persist, showToast]);

  const rateComic = useCallback(
    (slug: string, score: number) => {
      const clamped = Math.min(10, Math.max(1, score));
      setRatings((prev) => {
        const next = { ...prev, [slug]: clamped };
        persist(STORAGE_KEYS.ratings, next);
        return next;
      });
      showToast(`Rating ${clamped}/10 tersimpan`, "success");
    },
    [persist, showToast]
  );

  const getComments = useCallback(
    (comicSlug: string) => comments[comicSlug] ?? [],
    [comments]
  );

  const addComment = useCallback(
    (comicSlug: string, text: string) => {
      const trimmed = text.trim();
      if (!trimmed) return false;
      const author = user?.name || "Pembaca Tamu";
      const newComment: CommentItem = {
        id: `c-${Date.now()}`,
        author,
        text: trimmed,
        createdAt: new Date().toISOString(),
      };
      setComments((prev) => {
        const existing = prev[comicSlug] ?? [];
        const next = { ...prev, [comicSlug]: [newComment, ...existing] };
        persist(STORAGE_KEYS.comments, next);
        return next;
      });
      showToast("Komentar berhasil dikirim", "success");
      return true;
    },
    [persist, showToast, user]
  );

  const updateReaderSettings = useCallback(
    (partial: Partial<ReaderSettings>) => {
      setReaderSettings((prev) => {
        const next = { ...prev, ...partial };
        persist(STORAGE_KEYS.reader, next);
        return next;
      });
    },
    [persist]
  );

  const loginLocal = useCallback(
    (name: string, email = "pembaca@dikomik.local") => {
      const cleanName = name.trim() || "Pembaca DiKOMIK";
      const profile: UserProfile = {
        name: cleanName,
        email: email.trim() || "pembaca@dikomik.local",
        avatarInitial: cleanName.slice(0, 1).toUpperCase(),
        mode: "local",
      };
      setUser(profile);
      persist(STORAGE_KEYS.user, profile);
      showToast(`Selamat datang, ${cleanName}!`, "success");
    },
    [persist, showToast]
  );

  const loginSupabase = useCallback(
    async (email: string, password: string) => {
      const client = getSupabaseClient();
      if (!client) {
        return { error: "Supabase belum dikonfigurasi." };
      }
      const { data, error } = await client.auth.signInWithPassword({
        email,
        password,
      });
      if (error || !data.user) {
        return { error: error?.message ?? "Gagal masuk ke akun." };
      }
      const name =
        (data.user.user_metadata?.name as string | undefined) ||
        email.split("@")[0];
      const profile: UserProfile = {
        name,
        email: data.user.email ?? email,
        avatarInitial: name.slice(0, 1).toUpperCase(),
        mode: "supabase",
      };
      setUser(profile);
      persist(STORAGE_KEYS.user, profile);
      showToast(`Berhasil masuk sebagai ${name}`, "success");
      return {};
    },
    [persist, showToast]
  );

  const registerSupabase = useCallback(
    async (name: string, email: string, password: string) => {
      const client = getSupabaseClient();
      if (!client) {
        return { error: "Supabase belum dikonfigurasi." };
      }
      const { data, error } = await client.auth.signUp({
        email,
        password,
        options: { data: { name } },
      });
      if (error) {
        return { error: error.message };
      }
      if (data.user) {
        const profile: UserProfile = {
          name,
          email,
          avatarInitial: name.slice(0, 1).toUpperCase(),
          mode: "supabase",
        };
        setUser(profile);
        persist(STORAGE_KEYS.user, profile);
      }
      showToast("Akun berhasil dibuat!", "success");
      return {};
    },
    [persist, showToast]
  );

  const logout = useCallback(async () => {
    const client = getSupabaseClient();
    if (user?.mode === "supabase" && client) {
      await client.auth.signOut();
    }
    setUser(null);
    localStorage.removeItem(STORAGE_KEYS.user);
    showToast("Kamu telah keluar dari akun", "info");
  }, [showToast, user]);

  const updateProfileName = useCallback(
    (name: string) => {
      const clean = name.trim();
      if (!clean || !user) return;
      const updated: UserProfile = {
        ...user,
        name: clean,
        avatarInitial: clean.slice(0, 1).toUpperCase(),
      };
      setUser(updated);
      persist(STORAGE_KEYS.user, updated);
      showToast("Nama profil diperbarui", "success");
    },
    [persist, showToast, user]
  );

  const exportLibraryData = useCallback(() => {
    return JSON.stringify(
      {
        version: 1,
        exportedAt: new Date().toISOString(),
        bookmarks,
        history,
        readChapters,
        ratings,
      },
      null,
      2
    );
  }, [bookmarks, history, ratings, readChapters]);

  const importLibraryData = useCallback(
    (rawJson: string) => {
      try {
        const parsed = JSON.parse(rawJson) as {
          bookmarks?: string[];
          history?: ReadingHistoryItem[];
          readChapters?: Record<string, string[]>;
          ratings?: Record<string, number>;
        };
        if (Array.isArray(parsed.bookmarks)) {
          setBookmarks(parsed.bookmarks);
          persist(STORAGE_KEYS.bookmarks, parsed.bookmarks);
        }
        if (Array.isArray(parsed.history)) {
          setHistory(parsed.history);
          persist(STORAGE_KEYS.history, parsed.history);
        }
        if (parsed.readChapters && typeof parsed.readChapters === "object") {
          setReadChapters(parsed.readChapters);
          persist(STORAGE_KEYS.readChapters, parsed.readChapters);
        }
        if (parsed.ratings && typeof parsed.ratings === "object") {
          setRatings(parsed.ratings);
          persist(STORAGE_KEYS.ratings, parsed.ratings);
        }
        showToast("Data library berhasil dipulihkan", "success");
        return true;
      } catch {
        showToast("Format file backup tidak valid", "error");
        return false;
      }
    },
    [persist, showToast]
  );

  return (
    <AppContext.Provider
      value={{
        hydrated,
        bookmarks,
        isBookmarked,
        toggleBookmark,
        history,
        readChapters,
        getReadChapters,
        recordReadingProgress,
        removeHistoryItem,
        clearHistory,
        ratings,
        rateComic,
        comments,
        getComments,
        addComment,
        readerSettings,
        updateReaderSettings,
        user,
        loginLocal,
        loginSupabase,
        registerSupabase,
        logout,
        updateProfileName,
        exportLibraryData,
        importLibraryData,
        showToast,
      }}
    >
      {children}

      {/* Toast Container */}
      <div
        aria-live="polite"
        className="pointer-events-none fixed bottom-5 right-5 z-[70] flex max-w-sm flex-col gap-2"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className="pointer-events-auto flex items-center gap-2.5 rounded-lg border border-white/15 bg-surface/95 px-4 py-3 text-sm text-white shadow-xl backdrop-blur-md"
          >
            {toast.type === "success" && (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-accent" />
            )}
            {toast.type === "info" && (
              <Info className="h-4 w-4 shrink-0 text-sky-400" />
            )}
            {toast.type === "error" && (
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
            )}
            <span className="flex-1">{toast.message}</span>
            <button
              onClick={() =>
                setToasts((prev) => prev.filter((item) => item.id !== toast.id))
              }
              className="text-white/40 hover:text-white"
              aria-label="Tutup notifikasi"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>
    </AppContext.Provider>
  );
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error("useApp harus digunakan di dalam Providers");
  }
  return ctx;
}
