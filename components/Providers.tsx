"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import type { User } from "@supabase/supabase-js";
import { CheckCircle2, Info, AlertCircle, X } from "lucide-react";
import { dummyBanners, dummyComics, type Banner, type Comic } from "@/lib/data";
import { fetchActiveBanners, fetchCatalogComics } from "@/lib/comics-db";
import {
  ensureFreshSupabaseSession,
  getSupabaseClient,
  isSupabaseConfigured,
  markSessionFresh,
} from "@/lib/supabase";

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
  userId?: string;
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
  id: string;
  name: string;
  email: string;
  avatarInitial: string;
  role: "user" | "admin";
  isAdmin: boolean;
}

interface ToastItem {
  id: string;
  message: string;
  type: "success" | "info" | "error";
}

interface AuthResult {
  error?: string;
  needsEmailVerification?: boolean;
}

interface AppContextValue {
  hydrated: boolean;
  authLoading: boolean;
  catalogLoading: boolean;
  syncing: boolean;
  catalogComics: Comic[];
  catalogBanners: Banner[];
  refreshCatalog: () => Promise<void>;
  bookmarks: string[];
  isBookmarked: (slug: string) => boolean;
  toggleBookmark: (slug: string, title?: string) => void;
  history: ReadingHistoryItem[];
  readChapters: Record<string, string[]>;
  getReadChapters: (comicSlug: string) => string[];
  recordReadingProgress: (item: Omit<ReadingHistoryItem, "updatedAt">) => void;
  trackComicRead: (comicSlug: string) => void;
  removeHistoryItem: (comicSlug: string) => void;
  clearHistory: () => void;
  ratings: Record<string, number>;
  rateComic: (slug: string, score: number) => void;
  comments: Record<string, CommentItem[]>;
  getComments: (comicSlug: string) => CommentItem[];
  loadComments: (comicSlug: string) => Promise<void>;
  addComment: (comicSlug: string, text: string) => Promise<boolean>;
  deleteComment: (comicSlug: string, commentId: string) => Promise<void>;
  readerSettings: ReaderSettings;
  updateReaderSettings: (partial: Partial<ReaderSettings>) => void;
  user: UserProfile | null;
  loginSupabase: (email: string, password: string) => Promise<AuthResult>;
  registerSupabase: (
    name: string,
    email: string,
    password: string
  ) => Promise<AuthResult>;
  logout: () => Promise<void>;
  updateProfileName: (name: string) => Promise<void>;
  changePassword: (newPassword: string) => Promise<{ error?: string }>;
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
  readerToken: "dikomik_reader_token",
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

function getOrCreateReaderToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const existing = localStorage.getItem(STORAGE_KEYS.readerToken);
    if (existing && /^[A-Za-z0-9_-]{16,64}$/.test(existing)) {
      return existing;
    }
    const generated =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `${Date.now().toString(36)}-${Math.random()
            .toString(36)
            .slice(2, 12)}-${Math.random().toString(36).slice(2, 12)}`;
    localStorage.setItem(STORAGE_KEYS.readerToken, generated);
    return generated;
  } catch {
    return null;
  }
}

function normalizeFiveStarScore(score: number): number {
  const num = Number(score);
  if (!Number.isFinite(num)) return 1;
  const scaled = num > 5 ? Math.round(num / 2) : Math.round(num);
  return Math.min(5, Math.max(1, scaled));
}

function normalizeRatingsMap(
  raw: Record<string, number>
): Record<string, number> {
  const normalized: Record<string, number> = {};
  for (const [slug, score] of Object.entries(raw)) {
    normalized[slug] = normalizeFiveStarScore(score);
  }
  return normalized;
}

function mapSupabaseAuthError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes("invalid login credentials")) {
    return "Email atau kata sandi salah.";
  }
  if (lower.includes("email not confirmed")) {
    return "Email belum diverifikasi. Silakan cek kotak masuk atau folder spam email kamu.";
  }
  if (lower.includes("user already registered")) {
    return "Email ini sudah terdaftar. Silakan masuk dengan kata sandi kamu.";
  }
  if (lower.includes("password should be at least")) {
    return "Kata sandi minimal harus 6 karakter.";
  }
  return message;
}

function toUserProfile(authUser: User, overrideName?: string): UserProfile {
  const name =
    overrideName?.trim() ||
    (authUser.user_metadata?.name as string | undefined)?.trim() ||
    authUser.email?.split("@")[0] ||
    "Pembaca";
  const isAdmin = authUser.app_metadata?.role === "admin";
  return {
    id: authUser.id,
    name,
    email: authUser.email ?? "",
    avatarInitial: name.slice(0, 1).toUpperCase(),
    role: isAdmin ? "admin" : "user",
    isAdmin,
  };
}

export function Providers({ children }: { children: React.ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  const [authLoading, setAuthLoading] = useState(isSupabaseConfigured);
  const [catalogLoading, setCatalogLoading] = useState(isSupabaseConfigured);
  const [syncing, setSyncing] = useState(false);
  const [catalogComics, setCatalogComics] = useState<Comic[]>(
    isSupabaseConfigured ? [] : dummyComics
  );
  const [catalogBanners, setCatalogBanners] = useState<Banner[]>(dummyBanners);

  const [bookmarks, setBookmarks] = useState<string[]>([]);
  const [history, setHistory] = useState<ReadingHistoryItem[]>([]);
  const [readChapters, setReadChapters] = useState<Record<string, string[]>>(
    {}
  );
  const [ratings, setRatings] = useState<Record<string, number>>({});
  const [comments, setComments] = useState<Record<string, CommentItem[]>>(
    isSupabaseConfigured ? {} : DEFAULT_COMMENTS
  );
  const [readerSettings, setReaderSettings] = useState<ReaderSettings>(
    DEFAULT_READER_SETTINGS
  );
  const [user, setUser] = useState<UserProfile | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const trackedReadsRef = useRef<Set<string>>(new Set());

  const persist = useCallback((key: string, value: unknown) => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Ignore quota errors in private mode
    }
  }, []);

  const refreshCatalog = useCallback(async () => {
    try {
      const [comics, banners] = await Promise.all([
        fetchCatalogComics(),
        fetchActiveBanners(),
      ]);
      setCatalogComics(comics);
      setCatalogBanners(banners);
    } finally {
      setCatalogLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshCatalog();
  }, [refreshCatalog]);

  const showToast = useCallback(
    (message: string, type: ToastItem["type"] = "success") => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, 3400);
    },
    []
  );

  const syncUserDataFromSupabase = useCallback(
    async (authUser: User) => {
      const client = getSupabaseClient();
      if (!client) return;

      setSyncing(true);
      try {
        // Push local anonymous bookmarks/history once if any exist before pulling canonical DB rows
        const localBookmarks = safeParse<string[]>(
          localStorage.getItem(STORAGE_KEYS.bookmarks),
          []
        );
        const localHistory = safeParse<ReadingHistoryItem[]>(
          localStorage.getItem(STORAGE_KEYS.history),
          []
        );

        if (localBookmarks.length > 0) {
          await client.from("user_bookmarks").upsert(
            localBookmarks.map((slug) => ({
              user_id: authUser.id,
              comic_slug: slug,
            })),
            { onConflict: "user_id,comic_slug", ignoreDuplicates: true }
          );
        }

        if (localHistory.length > 0) {
          await client.from("reading_history").upsert(
            localHistory.map((item) => ({
              user_id: authUser.id,
              comic_slug: item.comicSlug,
              chapter_slug: item.chapterSlug,
              chapter_label: item.chapterLabel,
              page_index: item.pageIndex,
              total_pages: item.totalPages,
              updated_at: item.updatedAt,
            })),
            { onConflict: "user_id,comic_slug", ignoreDuplicates: true }
          );
        }

        const [
          profileRes,
          bookmarksRes,
          historyRes,
          readRes,
          ratingsRes,
        ] = await Promise.all([
          client
            .from("profiles")
            .select("display_name")
            .eq("id", authUser.id)
            .maybeSingle(),
          client
            .from("user_bookmarks")
            .select("comic_slug")
            .eq("user_id", authUser.id)
            .order("created_at", { ascending: false }),
          client
            .from("reading_history")
            .select(
              "comic_slug, chapter_slug, chapter_label, page_index, total_pages, updated_at"
            )
            .eq("user_id", authUser.id)
            .order("updated_at", { ascending: false })
            .limit(60),
          client
            .from("read_chapters")
            .select("comic_slug, chapter_slug")
            .eq("user_id", authUser.id),
          client
            .from("comic_ratings")
            .select("comic_slug, score")
            .eq("user_id", authUser.id),
        ]);

        const profileName =
          (profileRes.data?.display_name as string | undefined) || undefined;
        setUser(toUserProfile(authUser, profileName));

        if (!bookmarksRes.error && bookmarksRes.data) {
          const nextBookmarks = bookmarksRes.data.map(
            (r) => r.comic_slug as string
          );
          setBookmarks(nextBookmarks);
          persist(STORAGE_KEYS.bookmarks, nextBookmarks);
        }

        if (!historyRes.error && historyRes.data) {
          const nextHistory: ReadingHistoryItem[] = historyRes.data.map(
            (r) => ({
              comicSlug: r.comic_slug as string,
              chapterSlug: r.chapter_slug as string,
              chapterLabel: r.chapter_label as string,
              pageIndex: Number(r.page_index) || 1,
              totalPages: Number(r.total_pages) || 1,
              updatedAt: r.updated_at as string,
            })
          );
          setHistory(nextHistory);
          persist(STORAGE_KEYS.history, nextHistory);
        }

        if (!readRes.error && readRes.data) {
          const nextRead: Record<string, string[]> = {};
          for (const row of readRes.data) {
            const cSlug = row.comic_slug as string;
            const chSlug = row.chapter_slug as string;
            if (!nextRead[cSlug]) nextRead[cSlug] = [];
            if (!nextRead[cSlug].includes(chSlug)) nextRead[cSlug].push(chSlug);
          }
          setReadChapters(nextRead);
          persist(STORAGE_KEYS.readChapters, nextRead);
        }

        if (!ratingsRes.error && ratingsRes.data) {
          const nextRatings: Record<string, number> = {};
          for (const row of ratingsRes.data) {
            nextRatings[row.comic_slug as string] = normalizeFiveStarScore(
              Number(row.score)
            );
          }
          setRatings(nextRatings);
          persist(STORAGE_KEYS.ratings, nextRatings);
        }
      } catch {
        // Keep local cache if schema isn't migrated yet
      } finally {
        setSyncing(false);
      }
    },
    [persist]
  );

  // Hydrate state from localStorage + restore & subscribe to Supabase Auth session
  useEffect(() => {
    setBookmarks(safeParse(localStorage.getItem(STORAGE_KEYS.bookmarks), []));
    setHistory(safeParse(localStorage.getItem(STORAGE_KEYS.history), []));
    setReadChapters(
      safeParse(localStorage.getItem(STORAGE_KEYS.readChapters), {})
    );
    setRatings(
      normalizeRatingsMap(
        safeParse<Record<string, number>>(
          localStorage.getItem(STORAGE_KEYS.ratings),
          {}
        )
      )
    );
    setComments(
      safeParse(
        localStorage.getItem(STORAGE_KEYS.comments),
        isSupabaseConfigured ? {} : DEFAULT_COMMENTS
      )
    );
    setReaderSettings(
      safeParse(
        localStorage.getItem(STORAGE_KEYS.reader),
        DEFAULT_READER_SETTINGS
      )
    );
    setHydrated(true);

    const client = getSupabaseClient();
    if (!isSupabaseConfigured || !client) {
      setAuthLoading(false);
      return;
    }

    let active = true;

    client.auth.getSession().then(async ({ data }) => {
      if (!active) return;
      let sessionUser = data.session?.user ?? null;
      if (sessionUser) {
        await ensureFreshSupabaseSession(client);
        const { data: refreshed } = await client.auth.getSession();
        if (!active) return;
        sessionUser = refreshed.session?.user ?? sessionUser;
        setUser(toUserProfile(sessionUser));
        syncUserDataFromSupabase(sessionUser);
      } else {
        setUser(null);
      }
      setAuthLoading(false);
    });

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        ensureFreshSupabaseSession(client).catch(() => {});
      }
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);

    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      const sessionUser = session?.user ?? null;
      if (sessionUser) {
        if (event === "SIGNED_IN" || event === "TOKEN_REFRESHED") {
          markSessionFresh();
        }
        setUser(toUserProfile(sessionUser));
        if (event !== "TOKEN_REFRESHED") {
          syncUserDataFromSupabase(sessionUser);
        }
      } else {
        setUser(null);
      }
    });

    return () => {
      active = false;
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      subscription.unsubscribe();
    };
  }, [syncUserDataFromSupabase]);

  const isBookmarked = useCallback(
    (slug: string) => bookmarks.includes(slug),
    [bookmarks]
  );

  const toggleBookmark = useCallback(
    (slug: string, title?: string) => {
      const exists = bookmarks.includes(slug);
      const next = exists
        ? bookmarks.filter((s) => s !== slug)
        : [slug, ...bookmarks];
      setBookmarks(next);
      persist(STORAGE_KEYS.bookmarks, next);

      const client = getSupabaseClient();
      if (user && client) {
        const op = exists
          ? client
              .from("user_bookmarks")
              .delete()
              .eq("user_id", user.id)
              .eq("comic_slug", slug)
          : client.from("user_bookmarks").upsert(
              { user_id: user.id, comic_slug: slug },
              { onConflict: "user_id,comic_slug" }
            );
        op.then(({ error }) => {
          if (error) {
            showToast("Gagal menyimpan bookmark. Coba lagi ya.", "error");
          }
        });
      }

      showToast(
        exists
          ? `${title ?? "Komik"} dihapus dari Library`
          : `${title ?? "Komik"} disimpan ke Library`,
        exists ? "info" : "success"
      );
    },
    [bookmarks, persist, showToast, user]
  );

  const getReadChapters = useCallback(
    (comicSlug: string) => readChapters[comicSlug] ?? [],
    [readChapters]
  );

  const recordReadingProgress = useCallback(
    (item: Omit<ReadingHistoryItem, "updatedAt">) => {
      const nowIso = new Date().toISOString();
      const updatedItem: ReadingHistoryItem = {
        ...item,
        updatedAt: nowIso,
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

      const client = getSupabaseClient();
      if (user && client) {
        client
          .from("reading_history")
          .upsert(
            {
              user_id: user.id,
              comic_slug: item.comicSlug,
              chapter_slug: item.chapterSlug,
              chapter_label: item.chapterLabel,
              page_index: item.pageIndex,
              total_pages: item.totalPages,
              updated_at: nowIso,
            },
            { onConflict: "user_id,comic_slug" }
          )
          .then(() => {});

        client
          .from("read_chapters")
          .upsert(
            {
              user_id: user.id,
              comic_slug: item.comicSlug,
              chapter_slug: item.chapterSlug,
              read_at: nowIso,
            },
            { onConflict: "user_id,comic_slug,chapter_slug" }
          )
          .then(() => {});
      }
    },
    [persist, user]
  );

  const trackComicRead = useCallback(
    (comicSlug: string) => {
      if (!comicSlug) return;
      const client = getSupabaseClient();
      if (!isSupabaseConfigured || !client) return;

      const dedupeKey = `${user?.id ?? "guest"}:${comicSlug}`;
      if (trackedReadsRef.current.has(dedupeKey)) return;
      trackedReadsRef.current.add(dedupeKey);

      const guestToken = getOrCreateReaderToken();
      if (!user && !guestToken) {
        trackedReadsRef.current.delete(dedupeKey);
        return;
      }

      client
        .rpc("record_comic_read", {
          p_comic_slug: comicSlug,
          p_guest_token: guestToken,
        })
        .then(({ data, error }) => {
          if (error) {
            trackedReadsRef.current.delete(dedupeKey);
            return;
          }
          const nextViews = Number(data);
          if (Number.isFinite(nextViews) && nextViews >= 0) {
            setCatalogComics((prev) =>
              prev.map((c) =>
                c.slug === comicSlug ? { ...c, views: nextViews } : c
              )
            );
          }
        });
    },
    [user]
  );

  const removeHistoryItem = useCallback(
    (comicSlug: string) => {
      setHistory((prev) => {
        const next = prev.filter((h) => h.comicSlug !== comicSlug);
        persist(STORAGE_KEYS.history, next);
        return next;
      });

      const client = getSupabaseClient();
      if (user && client) {
        client
          .from("reading_history")
          .delete()
          .eq("user_id", user.id)
          .eq("comic_slug", comicSlug)
          .then(() => {});
      }

      showToast("Riwayat komik dihapus", "info");
    },
    [persist, showToast, user]
  );

  const clearHistory = useCallback(() => {
    setHistory([]);
    persist(STORAGE_KEYS.history, []);

    const client = getSupabaseClient();
    if (user && client) {
      client
        .from("reading_history")
        .delete()
        .eq("user_id", user.id)
        .then(() => {});
    }

    showToast("Semua riwayat baca dibersihkan", "info");
  }, [persist, showToast, user]);

  const rateComic = useCallback(
    (slug: string, score: number) => {
      const clamped = normalizeFiveStarScore(score);
      setRatings((prev) => {
        const next = { ...prev, [slug]: clamped };
        persist(STORAGE_KEYS.ratings, next);
        return next;
      });

      const client = getSupabaseClient();
      if (user && client) {
        client
          .from("comic_ratings")
          .upsert(
            {
              user_id: user.id,
              comic_slug: slug,
              score: clamped,
              updated_at: new Date().toISOString(),
            },
            { onConflict: "user_id,comic_slug" }
          )
          .then(({ error }) => {
            if (error) {
              showToast("Gagal menyimpan penilaian. Coba lagi ya.", "error");
            } else {
              refreshCatalog();
            }
          });
      }

      showToast(`Rating ${clamped}/5 bintang tersimpan`, "success");
    },
    [persist, refreshCatalog, showToast, user]
  );

  const getComments = useCallback(
    (comicSlug: string) => comments[comicSlug] ?? [],
    [comments]
  );

  const loadComments = useCallback(async (comicSlug: string) => {
    const client = getSupabaseClient();
    if (!isSupabaseConfigured || !client) return;

    const { data, error } = await client
      .from("comments")
      .select("id, user_id, author_name, content, created_at")
      .eq("comic_slug", comicSlug)
      .order("created_at", { ascending: false })
      .limit(50);

    if (!error && data) {
      const mapped: CommentItem[] = data.map((row) => ({
        id: row.id as string,
        userId: row.user_id as string,
        author: row.author_name as string,
        text: row.content as string,
        createdAt: row.created_at as string,
      }));
      setComments((prev) => ({
        ...prev,
        [comicSlug]: mapped,
      }));
    }
  }, []);

  const addComment = useCallback(
    async (comicSlug: string, text: string) => {
      const trimmed = text.trim();
      if (!trimmed) return false;

      const client = getSupabaseClient();
      if (isSupabaseConfigured && client) {
        if (!user) {
          showToast(
            "Silakan masuk ke akun terlebih dahulu untuk mengirim komentar.",
            "info"
          );
          return false;
        }

        const { data, error } = await client
          .from("comments")
          .insert({
            comic_slug: comicSlug,
            user_id: user.id,
            author_name: user.name,
            content: trimmed,
          })
          .select("id, user_id, author_name, content, created_at")
          .single();

        if (error || !data) {
          showToast(
            "Gagal mengirim komentar. Coba lagi sebentar lagi.",
            "error"
          );
          return false;
        }

        const created: CommentItem = {
          id: data.id as string,
          userId: data.user_id as string,
          author: data.author_name as string,
          text: data.content as string,
          createdAt: data.created_at as string,
        };

        setComments((prev) => ({
          ...prev,
          [comicSlug]: [created, ...(prev[comicSlug] ?? [])],
        }));
        showToast("Komentar berhasil dikirim", "success");
        return true;
      }

      const fallbackComment: CommentItem = {
        id: `c-${Date.now()}`,
        author: user?.name || "Pembaca",
        text: trimmed,
        createdAt: new Date().toISOString(),
      };
      setComments((prev) => {
        const next = {
          ...prev,
          [comicSlug]: [fallbackComment, ...(prev[comicSlug] ?? [])],
        };
        persist(STORAGE_KEYS.comments, next);
        return next;
      });
      showToast("Komentar berhasil dikirim", "success");
      return true;
    },
    [persist, showToast, user]
  );

  const deleteComment = useCallback(
    async (comicSlug: string, commentId: string) => {
      const client = getSupabaseClient();
      if (user && client) {
        let query = client.from("comments").delete().eq("id", commentId);
        if (!user.isAdmin) {
          query = query.eq("user_id", user.id);
        }
        const { error } = await query;

        if (error) {
          showToast("Gagal menghapus komentar.", "error");
          return;
        }
      }

      setComments((prev) => ({
        ...prev,
        [comicSlug]: (prev[comicSlug] ?? []).filter((c) => c.id !== commentId),
      }));
      showToast("Komentar dihapus", "info");
    },
    [showToast, user]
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

  const loginSupabase = useCallback(
    async (email: string, password: string): Promise<AuthResult> => {
      const client = getSupabaseClient();
      if (!client) {
        return {
          error: "Layanan akun sedang tidak tersedia saat ini.",
        };
      }

      const { data, error } = await client.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error || !data.user) {
        return {
          error: mapSupabaseAuthError(error?.message ?? "Gagal masuk ke akun."),
        };
      }

      const profile = toUserProfile(data.user);
      setUser(profile);
      await syncUserDataFromSupabase(data.user);
      showToast(`Berhasil masuk sebagai ${profile.name}`, "success");
      return {};
    },
    [showToast, syncUserDataFromSupabase]
  );

  const registerSupabase = useCallback(
    async (
      name: string,
      email: string,
      password: string
    ): Promise<AuthResult> => {
      const client = getSupabaseClient();
      if (!client) {
        return {
          error: "Layanan akun sedang tidak tersedia saat ini.",
        };
      }

      const cleanName = name.trim() || email.split("@")[0] || "Pembaca";
      const redirectUrl =
        typeof window !== "undefined"
          ? `${window.location.origin}/auth/callback`
          : undefined;

      const { data, error } = await client.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: { name: cleanName },
          emailRedirectTo: redirectUrl,
        },
      });

      if (error) {
        return { error: mapSupabaseAuthError(error.message) };
      }

      if (data.user && !data.session) {
        showToast(
          "Akun dibuat! Cek email kamu untuk tautan verifikasi.",
          "info"
        );
        return { needsEmailVerification: true };
      }

      if (data.user && data.session) {
        await client.from("profiles").upsert({
          id: data.user.id,
          display_name: cleanName,
          email: data.user.email ?? email.trim(),
          updated_at: new Date().toISOString(),
        });
        setUser(toUserProfile(data.user, cleanName));
        await syncUserDataFromSupabase(data.user);
      }

      showToast("Akun berhasil dibuat! Selamat membaca.", "success");
      return {};
    },
    [showToast, syncUserDataFromSupabase]
  );

  const logout = useCallback(async () => {
    const client = getSupabaseClient();
    if (client) {
      await client.auth.signOut();
    }
    setUser(null);
    showToast("Kamu telah keluar dari akun", "info");
  }, [showToast]);

  const updateProfileName = useCallback(
    async (name: string) => {
      const clean = name.trim();
      const client = getSupabaseClient();
      if (!clean || !user) return;

      if (client) {
        const [{ error: authErr }, { error: dbErr }] = await Promise.all([
          client.auth.updateUser({ data: { name: clean } }),
          client.from("profiles").upsert({
            id: user.id,
            display_name: clean,
            email: user.email,
            updated_at: new Date().toISOString(),
          }),
        ]);

        if (authErr || dbErr) {
          showToast("Gagal memperbarui nama profil. Coba lagi ya.", "error");
          return;
        }
      }

      setUser({
        ...user,
        name: clean,
        avatarInitial: clean.slice(0, 1).toUpperCase(),
      });
      showToast("Nama profil berhasil diperbarui", "success");
    },
    [showToast, user]
  );

  const changePassword = useCallback(
    async (newPassword: string) => {
      if (newPassword.length < 6) {
        return { error: "Kata sandi minimal 6 karakter." };
      }
      const client = getSupabaseClient();
      if (!client) {
        return { error: "Layanan akun sedang tidak tersedia." };
      }
      const { error } = await client.auth.updateUser({
        password: newPassword,
      });
      if (error) {
        return { error: mapSupabaseAuthError(error.message) };
      }
      showToast("Kata sandi berhasil diperbarui", "success");
      return {};
    },
    [showToast]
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
          const normalized = normalizeRatingsMap(parsed.ratings);
          setRatings(normalized);
          persist(STORAGE_KEYS.ratings, normalized);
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
        authLoading,
        catalogLoading,
        syncing,
        catalogComics,
        catalogBanners,
        refreshCatalog,
        bookmarks,
        isBookmarked,
        toggleBookmark,
        history,
        readChapters,
        getReadChapters,
        recordReadingProgress,
        trackComicRead,
        removeHistoryItem,
        clearHistory,
        ratings,
        rateComic,
        comments,
        getComments,
        loadComments,
        addComment,
        deleteComment,
        readerSettings,
        updateReaderSettings,
        user,
        loginSupabase,
        registerSupabase,
        logout,
        updateProfileName,
        changePassword,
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
