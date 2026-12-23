"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  CheckCircle2,
  Edit3,
  ExternalLink,
  FilePlus2,
  Globe,
  Image as ImageIcon,
  Inbox,
  KeyRound,
  LayoutDashboard,
  Link2,
  Lock,
  LogOut,
  MessageSquare,
  Plus,
  RefreshCw,
  Search,
  Shield,
  ShieldAlert,
  Sparkles,
  Trash2,
  Upload,
  Users,
} from "lucide-react";
import { useApp } from "@/components/Providers";
import { ALL_CATEGORIES, ALL_GENRES, ALL_STATUSES, ALL_TYPES } from "@/lib/comics";
import { slugify } from "@/lib/comics-db";
import type { ScrapedSeriesChapterItem } from "@/lib/shinigami-scraper";
import type { ComicCategory, ComicStatus, ComicType } from "@/lib/data";
import {
  ensureFreshSupabaseSession,
  getSupabaseClient,
  isJwtExpiredError,
} from "@/lib/supabase";

type AdminTab =
  | "overview"
  | "comics"
  | "chapters"
  | "comments"
  | "inbox"
  | "banners"
  | "users";

const MESSAGE_TOPIC_LABEL: Record<string, string> = {
  request: "Request Komik Baru",
  bug: "Laporan Halaman / Chapter Rusak",
  ads: "Kerja Sama & Iklan",
  dmca: "Laporan Hak Cipta",
};

interface DbComicRow {
  id: string;
  slug: string;
  title: string;
  alt_title: string | null;
  synopsis: string;
  author: string;
  artist: string;
  category: ComicCategory;
  type: ComicType;
  status: ComicStatus;
  genres: string[];
  rating: number;
  views: number;
  release_year: number;
  featured: boolean;
  cover_url: string;
  updated_at: string;
  chapters?: {
    id: string;
    slug: string;
    chapter_number: number;
    chapter_label: string;
    title: string;
    read_time: string;
    published_at: string;
    chapter_pages?: { id: string; page_number: number; image_url: string }[];
  }[];
}

interface DbCommentRow {
  id: string;
  comic_slug: string;
  chapter_slug: string | null;
  user_id: string;
  author_name: string;
  content: string;
  created_at: string;
}

interface DbBannerRow {
  id: string;
  image_url: string;
  href: string | null;
  alt: string;
  badge: string | null;
  sort_order: number;
  is_active: boolean;
}

interface DbMessageRow {
  id: string;
  name: string;
  email: string;
  topic: string;
  message: string;
  status: "unread" | "read" | "resolved";
  created_at: string;
}

interface DbProfileRow {
  id: string;
  display_name: string;
  email: string | null;
  role: "user" | "admin";
  updated_at: string;
}

const EMPTY_COMIC_FORM = {
  id: "",
  title: "",
  slug: "",
  altTitle: "",
  category: "Project" as ComicCategory,
  type: "Manhwa" as ComicType,
  status: "Ongoing" as ComicStatus,
  author: "",
  artist: "",
  featured: false,
  genres: ["Action"] as string[],
  synopsis: "",
  coverUrl: "",
};

export default function AdminDashboard() {
  const searchParams = useSearchParams();
  const {
    user,
    authLoading,
    refreshCatalog,
    loginSupabase,
    logout,
    changePassword,
    showToast,
  } = useApp();

  // Admin Login Gate State
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginBusy, setLoginBusy] = useState(false);

  // Dashboard Navigation & Data
  const [tab, setTab] = useState<AdminTab>("overview");
  const [loadingData, setLoadingData] = useState(false);
  const [dbComics, setDbComics] = useState<DbComicRow[]>([]);
  const [dbComments, setDbComments] = useState<DbCommentRow[]>([]);
  const [dbBanners, setDbBanners] = useState<DbBannerRow[]>([]);
  const [dbMessages, setDbMessages] = useState<DbMessageRow[]>([]);
  const [dbProfiles, setDbProfiles] = useState<DbProfileRow[]>([]);

  // Comic Form State
  const [comicForm, setComicForm] = useState(EMPTY_COMIC_FORM);
  const [slugTouched, setSlugTouched] = useState(false);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverPreviewUrl, setCoverPreviewUrl] = useState<string>("");
  const [customGenre, setCustomGenre] = useState("");
  const [savingComic, setSavingComic] = useState(false);
  const [comicSearch, setComicSearch] = useState("");
  const [comicCategoryFilter, setComicCategoryFilter] = useState<
    ComicCategory | "All"
  >("All");
  const [selectedComicIds, setSelectedComicIds] = useState<string[]>([]);
  const [bulkDeletingComics, setBulkDeletingComics] = useState(false);
  const [handledEditParam, setHandledEditParam] = useState<string | null>(null);

  // Chapter Form State
  const [selectedComicId, setSelectedComicId] = useState("");
  const [editingChapterId, setEditingChapterId] = useState("");
  const [chapterNumber, setChapterNumber] = useState("1");
  const [chapterLabel, setChapterLabel] = useState("Chapter 01");
  const [chapterTitle, setChapterTitle] = useState("");
  const [chapterDate, setChapterDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [existingPageUrls, setExistingPageUrls] = useState<string[]>([]);
  const [chapterInputMode, setChapterInputMode] = useState<
    "upload" | "auto-link" | "scrape-series"
  >("upload");
  const [chapterSourceUrl, setChapterSourceUrl] = useState("");
  const [extractingLinks, setExtractingLinks] = useState(false);
  const [seriesSourceUrl, setSeriesSourceUrl] = useState("");
  const [checkingSeries, setCheckingSeries] = useState(false);
  const [seriesPreview, setSeriesPreview] = useState<{
    seriesTitle?: string;
    totalRemote: number;
    chapters: ScrapedSeriesChapterItem[];
  } | null>(null);
  const [syncingSeries, setSyncingSeries] = useState(false);
  const [seriesSyncProgress, setSeriesSyncProgress] = useState<{
    done: number;
    total: number;
    added: number;
    failed: number;
    currentLabel: string;
  } | null>(null);
  const cancelSeriesSyncRef = useRef(false);
  const [pageFiles, setPageFiles] = useState<File[]>([]);
  const [pageUrlsText, setPageUrlsText] = useState("");
  const [savingChapter, setSavingChapter] = useState(false);
  const [chapterUploadProgress, setChapterUploadProgress] = useState("");
  const [cloudinaryStatus, setCloudinaryStatus] = useState<{
    checked: boolean;
    configured: boolean;
    cloudName: string | null;
  }>({ checked: false, configured: false, cloudName: null });

  // Comments Search & Bulk Selection
  const [commentQuery, setCommentQuery] = useState("");
  const [selectedCommentIds, setSelectedCommentIds] = useState<string[]>([]);
  const [bulkDeletingComments, setBulkDeletingComments] = useState(false);

  // Inbox Admin Filters & Bulk Selection
  const [inboxTopicFilter, setInboxTopicFilter] = useState<string>("all");
  const [inboxStatusFilter, setInboxStatusFilter] = useState<string>("all");
  const [inboxQuery, setInboxQuery] = useState("");
  const [selectedMessageIds, setSelectedMessageIds] = useState<string[]>([]);
  const [bulkDeletingMessages, setBulkDeletingMessages] = useState(false);

  // Banner Form
  const [bannerAlt, setBannerAlt] = useState("");
  const [bannerHref, setBannerHref] = useState("");
  const [bannerBadge, setBannerBadge] = useState("Sponsor");
  const [bannerImageUrl, setBannerImageUrl] = useState("");
  const [bannerFile, setBannerFile] = useState<File | null>(null);
  const [savingBanner, setSavingBanner] = useState(false);

  // Security Password Form
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);

  const loadAllAdminData = useCallback(async () => {
    const client = getSupabaseClient();
    if (!client || !user?.isAdmin) return;

    setLoadingData(true);
    try {
      await ensureFreshSupabaseSession(client);

      const [comicsRes, commentsRes, bannersRes, messagesRes, profilesRes] =
        await Promise.all([
          client
            .from("comics")
            .select(
              "id, slug, title, alt_title, synopsis, author, artist, category, type, status, genres, rating, views, release_year, featured, cover_url, updated_at, chapters(id, slug, chapter_number, chapter_label, title, read_time, published_at, chapter_pages(id, page_number, image_url))"
            )
            .order("updated_at", { ascending: false }),
          client
            .from("comments")
            .select(
              "id, comic_slug, chapter_slug, user_id, author_name, content, created_at"
            )
            .order("created_at", { ascending: false })
            .limit(100),
          client
            .from("banners")
            .select("id, image_url, href, alt, badge, sort_order, is_active")
            .order("sort_order", { ascending: true })
            .order("created_at", { ascending: false }),
          client
            .from("contact_messages")
            .select("id, name, email, topic, message, status, created_at")
            .order("created_at", { ascending: false })
            .limit(100),
          client
            .from("profiles")
            .select("id, display_name, email, role, updated_at")
            .order("updated_at", { ascending: false }),
        ]);

      if (!comicsRes.error && comicsRes.data) {
        const list = comicsRes.data as unknown as DbComicRow[];
        setDbComics(list);
        if (!selectedComicId && list.length > 0) {
          setSelectedComicId(list[0].id);
        }
      }
      if (!commentsRes.error && commentsRes.data) {
        setDbComments(commentsRes.data as DbCommentRow[]);
      }
      if (!bannersRes.error && bannersRes.data) {
        setDbBanners(bannersRes.data as DbBannerRow[]);
      }
      if (!messagesRes.error && messagesRes.data) {
        setDbMessages(messagesRes.data as DbMessageRow[]);
      }
      if (!profilesRes.error && profilesRes.data) {
        setDbProfiles(profilesRes.data as DbProfileRow[]);
      }

      // Check Cloudinary status for chapter page storage
      let accessToken = await ensureFreshSupabaseSession(client);
      if (accessToken) {
        let cldRes = await fetch("/api/admin/cloudinary-sign", {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        if (cldRes.status === 401) {
          accessToken = await ensureFreshSupabaseSession(client, true);
          if (accessToken) {
            cldRes = await fetch("/api/admin/cloudinary-sign", {
              headers: { Authorization: `Bearer ${accessToken}` },
            });
          }
        }
        if (cldRes.ok) {
          const info = (await cldRes.json()) as {
            configured: boolean;
            cloudName: string | null;
          };
          setCloudinaryStatus({
            checked: true,
            configured: info.configured,
            cloudName: info.cloudName,
          });
        }
      }
    } finally {
      setLoadingData(false);
    }
  }, [selectedComicId, user?.isAdmin]);

  useEffect(() => {
    if (user?.isAdmin) {
      loadAllAdminData();
    }
  }, [loadAllAdminData, user?.isAdmin]);

  // Live preview URL for newly picked cover file
  useEffect(() => {
    if (!coverFile) {
      setCoverPreviewUrl("");
      return;
    }
    const url = URL.createObjectURL(coverFile);
    setCoverPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [coverFile]);

  // Open edit form automatically if navigated via /admin?edit=<slug>
  useEffect(() => {
    const editSlug = searchParams.get("edit");
    if (!editSlug || editSlug === handledEditParam || dbComics.length === 0) {
      return;
    }
    const found = dbComics.find((c) => c.slug === editSlug);
    if (found) {
      setComicForm({
        id: found.id,
        title: found.title,
        slug: found.slug,
        altTitle: found.alt_title ?? "",
        category: found.category,
        type: found.type,
        status: found.status,
        author: found.author,
        artist: found.artist,
        featured: found.featured,
        genres: found.genres ?? [],
        synopsis: found.synopsis ?? "",
        coverUrl: found.cover_url ?? "",
      });
      setSlugTouched(true);
      setCoverFile(null);
      setTab("comics");
      setHandledEditParam(editSlug);
    }
  }, [dbComics, handledEditParam, searchParams]);

  async function uploadToStorage(file: File, folder: string): Promise<string> {
    const client = getSupabaseClient();
    if (!client) throw new Error("Klien penyimpanan tidak tersedia.");

    const token = await ensureFreshSupabaseSession(client);
    if (!token) {
      throw new Error(
        "Sesi admin sudah kedaluwarsa. Silakan keluar lalu masuk kembali."
      );
    }

    const ext = file.name.split(".").pop()?.toLowerCase() || "png";
    const safeName = `${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 8)}.${ext}`;
    const objectPath = `${folder}/${safeName}`;

    let { error } = await client.storage
      .from("comic-media")
      .upload(objectPath, file, {
        cacheControl: "3600",
        upsert: true,
        contentType: file.type || undefined,
      });

    if (error && isJwtExpiredError(error)) {
      const refreshedToken = await ensureFreshSupabaseSession(client, true);
      if (!refreshedToken) {
        throw new Error(
          "Sesi admin sudah kedaluwarsa. Silakan keluar lalu masuk kembali."
        );
      }
      const retry = await client.storage
        .from("comic-media")
        .upload(objectPath, file, {
          cacheControl: "3600",
          upsert: true,
          contentType: file.type || undefined,
        });
      error = retry.error;
    }

    if (error) {
      if (isJwtExpiredError(error)) {
        throw new Error(
          "Sesi admin kedaluwarsa atau jam perangkat tidak sinkron. Silakan sinkronkan jam perangkat lalu masuk ulang."
        );
      }
      throw new Error(`Gagal mengunggah gambar: ${error.message}`);
    }

    const { data } = client.storage
      .from("comic-media")
      .getPublicUrl(objectPath);
    return data.publicUrl;
  }

  async function uploadChapterPageToCloudinary(
    file: File,
    comicSlug: string,
    chapterSlug: string
  ): Promise<string> {
    const client = getSupabaseClient();
    if (!client) throw new Error("Sesi admin tidak tersedia.");

    let accessToken = await ensureFreshSupabaseSession(client);
    if (!accessToken) {
      throw new Error("Sesi admin kedaluwarsa. Silakan masuk ulang.");
    }

    const folder = `dikomik/chapters/${comicSlug}/${chapterSlug}`;
    let signRes = await fetch("/api/admin/cloudinary-sign", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({ folder }),
    });

    if (signRes.status === 401) {
      accessToken = await ensureFreshSupabaseSession(client, true);
      if (!accessToken) {
        throw new Error("Sesi admin kedaluwarsa. Silakan keluar lalu masuk ulang.");
      }
      signRes = await fetch("/api/admin/cloudinary-sign", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ folder }),
      });
    }

    const signData = (await signRes.json()) as {
      cloudName?: string;
      apiKey?: string;
      timestamp?: number;
      signature?: string;
      folder?: string;
      error?: string;
    };

    if (!signRes.ok || !signData.cloudName || !signData.signature) {
      throw new Error(
        signData.error ??
          "Cloudinary belum dikonfigurasi. Tambahkan CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, dan CLOUDINARY_API_SECRET di Vercel."
      );
    }

    const formData = new FormData();
    formData.append("file", file);
    formData.append("api_key", signData.apiKey ?? "");
    formData.append("timestamp", String(signData.timestamp ?? ""));
    formData.append("signature", signData.signature);
    formData.append("folder", signData.folder ?? folder);

    const uploadRes = await fetch(
      `https://api.cloudinary.com/v1_1/${signData.cloudName}/image/upload`,
      {
        method: "POST",
        body: formData,
      }
    );

    const uploaded = (await uploadRes.json()) as {
      secure_url?: string;
      error?: { message?: string };
    };

    if (!uploadRes.ok || !uploaded.secure_url) {
      throw new Error(
        uploaded.error?.message
          ? `Cloudinary error: ${uploaded.error.message}`
          : "Gagal mengunggah halaman komik ke Cloudinary."
      );
    }

    // Apply automatic WebP/AVIF & quality compression for fast reader loading
    return uploaded.secure_url.includes("/image/upload/f_auto")
      ? uploaded.secure_url
      : uploaded.secure_url.replace(
          "/image/upload/",
          "/image/upload/f_auto,q_auto/"
        );
  }

  async function handleAdminLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoginError(null);
    setLoginBusy(true);
    const res = await loginSupabase(loginEmail, loginPassword);
    setLoginBusy(false);
    if (res.error) {
      setLoginError(res.error);
    }
  }

  async function handleSaveComic(e: React.FormEvent) {
    e.preventDefault();
    const client = getSupabaseClient();
    if (!client) return;

    const cleanTitle = comicForm.title.trim();
    const cleanSlug = slugify(comicForm.slug || cleanTitle);
    if (!cleanTitle || !cleanSlug) {
      showToast("Judul dan slug komik wajib diisi.", "error");
      return;
    }

    setSavingComic(true);
    try {
      const freshToken = await ensureFreshSupabaseSession(client);
      if (!freshToken) {
        throw new Error(
          "Sesi admin sudah kedaluwarsa. Silakan keluar lalu masuk kembali."
        );
      }

      let finalCoverUrl = comicForm.coverUrl.trim();
      if (coverFile) {
        finalCoverUrl = await uploadToStorage(coverFile, `covers/${cleanSlug}`);
      }
      if (!finalCoverUrl) {
        finalCoverUrl = "/comics/covers/bayangan-pedang-nirwana.svg";
      }

      const basePayload = {
        slug: cleanSlug,
        title: cleanTitle,
        alt_title: comicForm.altTitle.trim() || cleanTitle,
        synopsis: comicForm.synopsis.trim(),
        author: comicForm.author.trim() || "Anonim",
        artist: comicForm.artist.trim() || "Anonim",
        category: comicForm.category,
        type: comicForm.type,
        status: comicForm.status,
        genres: comicForm.genres.length > 0 ? comicForm.genres : ["Action"],
        featured: comicForm.featured,
        cover_url: finalCoverUrl,
        updated_at: new Date().toISOString(),
      };

      if (comicForm.id) {
        const { error } = await client
          .from("comics")
          .update(basePayload)
          .eq("id", comicForm.id);
        if (error) throw new Error(error.message);
        showToast("Komik berhasil diperbarui!", "success");
      } else {
        const { data, error } = await client
          .from("comics")
          .insert({
            ...basePayload,
            rating: 5.0,
            views: 0,
            release_year: new Date().getFullYear(),
          })
          .select("id")
          .single();
        if (error) throw new Error(error.message);
        if (data?.id) setSelectedComicId(data.id as string);
        showToast("Komik baru berhasil diunggah & tayang!", "success");
      }

      setComicForm(EMPTY_COMIC_FORM);
      setSlugTouched(false);
      setCoverFile(null);
      await Promise.all([loadAllAdminData(), refreshCatalog()]);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Gagal menyimpan komik.",
        "error"
      );
    } finally {
      setSavingComic(false);
    }
  }

  async function cleanupCloudinaryUrls(urls: string[]) {
    const cloudinaryUrls = urls.filter((u) =>
      u.includes("res.cloudinary.com/")
    );
    if (cloudinaryUrls.length === 0) return;

    const client = getSupabaseClient();
    if (!client) return;
    const { data: sessionData } = await client.auth.getSession();
    const accessToken = sessionData.session?.access_token;
    if (!accessToken) return;

    fetch("/api/admin/cloudinary-sign", {
      method: "DELETE",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({ urls: cloudinaryUrls }),
    }).catch(() => {});
  }

  async function handleDeleteComic(comic: DbComicRow) {
    if (
      !window.confirm(
        `Hapus komik "${comic.title}" beserta seluruh chapter-nya?`
      )
    ) {
      return;
    }
    const client = getSupabaseClient();
    if (!client) return;

    const pageUrls = (comic.chapters ?? []).flatMap((ch) =>
      (ch.chapter_pages ?? []).map((p) => p.image_url)
    );

    const { error } = await client.from("comics").delete().eq("id", comic.id);
    if (error) {
      showToast(`Gagal menghapus komik: ${error.message}`, "error");
      return;
    }

    await cleanupCloudinaryUrls(pageUrls);
    setSelectedComicIds((prev) => prev.filter((id) => id !== comic.id));
    if (comicForm.id === comic.id) {
      setComicForm(EMPTY_COMIC_FORM);
      setSlugTouched(false);
    }
    showToast(`Komik "${comic.title}" dihapus`, "info");
    if (selectedComicId === comic.id) setSelectedComicId("");
    await Promise.all([loadAllAdminData(), refreshCatalog()]);
  }

  function toggleSelectComic(comicId: string) {
    setSelectedComicIds((prev) =>
      prev.includes(comicId)
        ? prev.filter((id) => id !== comicId)
        : [...prev, comicId]
    );
  }

  function toggleSelectAllVisibleComics() {
    const visibleIds = filteredDbComics.map((c) => c.id);
    const allSelected =
      visibleIds.length > 0 &&
      visibleIds.every((id) => selectedComicIds.includes(id));

    if (allSelected) {
      setSelectedComicIds((prev) =>
        prev.filter((id) => !visibleIds.includes(id))
      );
    } else {
      setSelectedComicIds((prev) =>
        Array.from(new Set([...prev, ...visibleIds]))
      );
    }
  }

  async function handleBulkDeleteComics() {
    if (selectedComicIds.length === 0) return;
    if (
      !window.confirm(
        `Hapus ${selectedComicIds.length} komik terpilih beserta seluruh chapter dan halamannya?`
      )
    ) {
      return;
    }

    const client = getSupabaseClient();
    if (!client) return;

    setBulkDeletingComics(true);
    try {
      const targetComics = dbComics.filter((c) =>
        selectedComicIds.includes(c.id)
      );
      const pageUrls = targetComics.flatMap((comic) =>
        (comic.chapters ?? []).flatMap((ch) =>
          (ch.chapter_pages ?? []).map((p) => p.image_url)
        )
      );

      const { error } = await client
        .from("comics")
        .delete()
        .in("id", selectedComicIds);
      if (error) throw new Error(error.message);

      await cleanupCloudinaryUrls(pageUrls);

      const count = selectedComicIds.length;
      if (selectedComicIds.includes(comicForm.id)) {
        setComicForm(EMPTY_COMIC_FORM);
        setSlugTouched(false);
      }
      if (selectedComicIds.includes(selectedComicId)) {
        setSelectedComicId("");
      }
      setSelectedComicIds([]);
      showToast(`${count} komik berhasil dihapus`, "info");
      await Promise.all([loadAllAdminData(), refreshCatalog()]);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Gagal menghapus komik terpilih.",
        "error"
      );
    } finally {
      setBulkDeletingComics(false);
    }
  }

  function startEditComic(comic: DbComicRow) {
    setComicForm({
      id: comic.id,
      title: comic.title,
      slug: comic.slug,
      altTitle: comic.alt_title ?? "",
      category: comic.category,
      type: comic.type,
      status: comic.status,
      author: comic.author,
      artist: comic.artist,
      featured: comic.featured,
      genres: comic.genres ?? [],
      synopsis: comic.synopsis ?? "",
      coverUrl: comic.cover_url ?? "",
    });
    setSlugTouched(true);
    setCoverFile(null);
    setTab("comics");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function resetChapterForm(nextNum = 1) {
    setEditingChapterId("");
    setChapterNumber(String(nextNum));
    setChapterLabel(`Chapter ${String(nextNum).padStart(2, "0")}`);
    setChapterTitle("");
    setChapterDate(new Date().toISOString().slice(0, 10));
    setExistingPageUrls([]);
    setChapterSourceUrl("");
    setPageFiles([]);
    setPageUrlsText("");
  }

  function startEditChapter(
    ch: NonNullable<DbComicRow["chapters"]>[number]
  ) {
    setEditingChapterId(ch.id);
    if (chapterInputMode === "scrape-series") {
      setChapterInputMode("upload");
    }
    setChapterNumber(String(ch.chapter_number));
    setChapterLabel(ch.chapter_label);
    setChapterTitle(ch.title || "");
    setChapterDate(ch.published_at || new Date().toISOString().slice(0, 10));
    const sortedPages = [...(ch.chapter_pages ?? [])]
      .sort((a, b) => a.page_number - b.page_number)
      .map((p) => p.image_url);
    setExistingPageUrls(sortedPages);
    setChapterSourceUrl("");
    setPageFiles([]);
    setPageUrlsText("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function postAdminApiJson<T>(
    path: string,
    payload: Record<string, unknown>
  ): Promise<{ ok: boolean; data: T }> {
    const client = getSupabaseClient();
    if (!client) {
      throw new Error("Sesi admin tidak tersedia.");
    }

    let accessToken = await ensureFreshSupabaseSession(client);
    if (!accessToken) {
      throw new Error("Sesi admin kedaluwarsa. Silakan masuk ulang.");
    }

    let res = await fetch(path, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify(payload),
    });

    if (res.status === 401) {
      accessToken = await ensureFreshSupabaseSession(client, true);
      if (!accessToken) {
        throw new Error(
          "Sesi admin kedaluwarsa. Silakan keluar lalu masuk ulang."
        );
      }
      res = await fetch(path, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify(payload),
      });
    }

    const data = (await res.json()) as T;
    return { ok: res.ok, data };
  }

  async function handleExtractChapterLinks(rawUrl?: string) {
    const targetUrl = (rawUrl ?? chapterSourceUrl).trim();
    if (!targetUrl) {
      showToast("Masukkan link halaman chapter terlebih dahulu.", "error");
      return;
    }

    setExtractingLinks(true);
    try {
      const { ok, data } = await postAdminApiJson<{
        links?: string[];
        count?: number;
        chapterNumber?: number;
        chapterTitle?: string;
        publishedAt?: string;
        error?: string;
      }>("/api/admin/extract-chapter-links", { url: targetUrl });

      if (!ok || !data.links || data.links.length === 0) {
        throw new Error(
          data.error ?? "Gagal mengambil link gambar dari halaman tersebut."
        );
      }

      setPageUrlsText(data.links.join("\n"));

      if (
        !editingChapterId &&
        typeof data.chapterNumber === "number" &&
        data.chapterNumber >= 0
      ) {
        setChapterNumber(String(data.chapterNumber));
        setChapterLabel(
          Number.isInteger(data.chapterNumber)
            ? `Chapter ${String(data.chapterNumber).padStart(2, "0")}`
            : `Chapter ${data.chapterNumber}`
        );
      }
      if (!editingChapterId && data.chapterTitle) {
        setChapterTitle(data.chapterTitle);
      }
      if (!editingChapterId && data.publishedAt) {
        setChapterDate(data.publishedAt);
      }

      showToast(
        `Berhasil mengambil ${data.links.length} link gambar halaman!`,
        "success"
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Gagal mengambil link gambar chapter.",
        "error"
      );
    } finally {
      setExtractingLinks(false);
    }
  }

  async function handleCheckSeries(rawUrl?: string) {
    const targetUrl = (rawUrl ?? seriesSourceUrl).trim();
    if (!targetUrl) {
      showToast("Masukkan link halaman series terlebih dahulu.", "error");
      return;
    }

    setCheckingSeries(true);
    setSeriesSyncProgress(null);
    try {
      const { ok, data } = await postAdminApiJson<{
        seriesTitle?: string;
        total?: number;
        chapters?: ScrapedSeriesChapterItem[];
        error?: string;
      }>("/api/admin/extract-series-chapters", { url: targetUrl });

      if (!ok || !data.chapters || data.chapters.length === 0) {
        throw new Error(
          data.error ?? "Gagal mengambil daftar chapter dari series tersebut."
        );
      }

      setSeriesPreview({
        seriesTitle: data.seriesTitle,
        totalRemote: data.total ?? data.chapters.length,
        chapters: data.chapters,
      });

      const existingNums = new Set(
        (selectedComic?.chapters ?? []).map((ch) => Number(ch.chapter_number))
      );
      const existingSlugs = new Set(
        (selectedComic?.chapters ?? []).map((ch) => ch.slug)
      );
      const missingCount = data.chapters.filter(
        (ch) => !existingNums.has(ch.chapterNumber) && !existingSlugs.has(ch.slug)
      ).length;

      showToast(
        missingCount > 0
          ? `Ditemukan ${data.chapters.length} chapter (${missingCount} belum ada di web)`
          : `Semua ${data.chapters.length} chapter sudah ada di web!`,
        missingCount > 0 ? "success" : "info"
      );
    } catch (err) {
      setSeriesPreview(null);
      showToast(
        err instanceof Error ? err.message : "Gagal memeriksa daftar chapter.",
        "error"
      );
    } finally {
      setCheckingSeries(false);
    }
  }

  async function handleSyncSeriesChapters() {
    const client = getSupabaseClient();
    const targetComic = dbComics.find((c) => c.id === selectedComicId);
    if (!client || !targetComic) {
      showToast("Pilih komik terlebih dahulu.", "error");
      return;
    }

    if (!seriesPreview || missingSeriesChapters.length === 0) {
      showToast("Tidak ada chapter baru yang perlu diambil.", "info");
      return;
    }

    const queue = [...missingSeriesChapters];
    const total = queue.length;
    cancelSeriesSyncRef.current = false;
    setSyncingSeries(true);
    setSeriesSyncProgress({
      done: 0,
      total,
      added: 0,
      failed: 0,
      currentLabel: queue[0]?.chapterLabel ?? "",
    });

    let done = 0;
    let added = 0;
    let failed = 0;
    let cursor = 0;

    try {
      await ensureFreshSupabaseSession(client);

      const worker = async () => {
        while (true) {
          if (cancelSeriesSyncRef.current) return;
          const idx = cursor++;
          if (idx >= total) return;

          const item = queue[idx];
          if (idx > 0 && idx % 20 === 0) {
            await ensureFreshSupabaseSession(client);
          }

          setSeriesSyncProgress({
            done,
            total,
            added,
            failed,
            currentLabel: item.chapterLabel,
          });

          try {
            const { ok, data } = await postAdminApiJson<{
              links?: string[];
              chapterTitle?: string;
              publishedAt?: string;
              error?: string;
            }>("/api/admin/extract-chapter-links", { url: item.chapterUrl });

            if (!ok || !data.links || data.links.length === 0) {
              failed += 1;
            } else {
              const { data: chapterRow, error: chErr } = await client
                .from("chapters")
                .insert({
                  comic_id: targetComic.id,
                  slug: item.slug,
                  chapter_number: item.chapterNumber,
                  chapter_label: item.chapterLabel,
                  title: item.title || data.chapterTitle || "",
                  published_at: data.publishedAt || item.publishedAt,
                })
                .select("id")
                .single();

              if (chErr || !chapterRow) {
                failed += 1;
              } else {
                const pageRows = data.links.map((imageUrl, pageIdx) => ({
                  chapter_id: chapterRow.id as string,
                  page_number: pageIdx + 1,
                  image_url: imageUrl,
                }));

                const { error: pagesErr } = await client
                  .from("chapter_pages")
                  .insert(pageRows);

                if (pagesErr) {
                  await client
                    .from("chapters")
                    .delete()
                    .eq("id", chapterRow.id as string);
                  failed += 1;
                } else {
                  added += 1;
                }
              }
            }
          } catch {
            failed += 1;
          } finally {
            done += 1;
            setSeriesSyncProgress({
              done,
              total,
              added,
              failed,
              currentLabel: item.chapterLabel,
            });
          }
        }
      };

      const concurrency = Math.min(3, total);
      await Promise.all(Array.from({ length: concurrency }, () => worker()));

      if (added > 0) {
        await client
          .from("comics")
          .update({ updated_at: new Date().toISOString() })
          .eq("id", targetComic.id);
        await Promise.all([loadAllAdminData(), refreshCatalog()]);
      }

      if (cancelSeriesSyncRef.current) {
        showToast(
          `Dihentikan. ${added} chapter berhasil ditambahkan sebelum berhenti.`,
          "info"
        );
      } else if (failed === 0) {
        showToast(
          `Selesai! ${added} chapter baru berhasil diambil & dipublikasikan.`,
          "success"
        );
      } else {
        showToast(
          `Selesai: ${added} chapter masuk, ${failed} chapter gagal diambil.`,
          added > 0 ? "info" : "error"
        );
      }
    } finally {
      setSyncingSeries(false);
    }
  }

  function moveExistingPage(index: number, direction: -1 | 1) {
    setExistingPageUrls((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(index, 1);
      copy.splice(target, 0, moved);
      return copy;
    });
  }

  async function handleAddChapter(e: React.FormEvent) {
    e.preventDefault();
    const client = getSupabaseClient();
    const targetComic = dbComics.find((c) => c.id === selectedComicId);
    if (!client || !targetComic) {
      showToast("Pilih komik terlebih dahulu.", "error");
      return;
    }

    const num = Number(chapterNumber);
    if (!Number.isFinite(num) || num <= 0) {
      showToast("Nomor chapter harus angka lebih dari 0.", "error");
      return;
    }

    const label =
      chapterLabel.trim() || `Chapter ${String(num).padStart(2, "0")}`;
    const chSlug =
      slugify(label.replace(/\./g, "-")) ||
      `chapter-${String(num).replace(/\./g, "-")}`;

    const manualUrls = pageUrlsText
      .split(/\r?\n/)
      .map((u) => u.trim())
      .filter(Boolean);

    if (
      existingPageUrls.length === 0 &&
      pageFiles.length === 0 &&
      manualUrls.length === 0
    ) {
      showToast(
        "Unggah minimal 1 gambar halaman atau masukkan URL halaman.",
        "error"
      );
      return;
    }

    setSavingChapter(true);
    setChapterUploadProgress("");
    try {
      const freshToken = await ensureFreshSupabaseSession(client);
      if (!freshToken) {
        throw new Error(
          "Sesi admin sudah kedaluwarsa. Silakan keluar lalu masuk kembali."
        );
      }

      const uploadedUrls: string[] = [];
      for (let i = 0; i < pageFiles.length; i++) {
        setChapterUploadProgress(
          `Mengunggah halaman ${i + 1} / ${pageFiles.length} ke Cloudinary...`
        );
        const url = await uploadChapterPageToCloudinary(
          pageFiles[i],
          targetComic.slug,
          chSlug
        );
        uploadedUrls.push(url);
      }
      setChapterUploadProgress("Menyimpan metadata chapter ke Supabase...");

      const allPages = [...existingPageUrls, ...uploadedUrls, ...manualUrls];
      let savedChapterId = editingChapterId;

      if (editingChapterId) {
        const { error: updErr } = await client
          .from("chapters")
          .update({
            slug: chSlug,
            chapter_number: num,
            chapter_label: label,
            title: chapterTitle.trim(),
            published_at: chapterDate || new Date().toISOString().slice(0, 10),
          })
          .eq("id", editingChapterId);
        if (updErr) throw new Error(updErr.message);

        const { error: delPagesErr } = await client
          .from("chapter_pages")
          .delete()
          .eq("chapter_id", editingChapterId);
        if (delPagesErr) throw new Error(delPagesErr.message);
      } else {
        const { data: chapterRow, error: chErr } = await client
          .from("chapters")
          .insert({
            comic_id: targetComic.id,
            slug: chSlug,
            chapter_number: num,
            chapter_label: label,
            title: chapterTitle.trim(),
            published_at: chapterDate || new Date().toISOString().slice(0, 10),
          })
          .select("id")
          .single();

        if (chErr || !chapterRow) {
          throw new Error(chErr?.message ?? "Gagal membuat chapter.");
        }
        savedChapterId = chapterRow.id as string;
      }

      const pageRows = allPages.map((imageUrl, idx) => ({
        chapter_id: savedChapterId,
        page_number: idx + 1,
        image_url: imageUrl,
      }));

      const { error: pagesErr } = await client
        .from("chapter_pages")
        .insert(pageRows);
      if (pagesErr) {
        throw new Error(pagesErr.message);
      }

      await client
        .from("comics")
        .update({ updated_at: new Date().toISOString() })
        .eq("id", targetComic.id);

      const nextNum = Math.floor(num) + 1;
      showToast(
        editingChapterId
          ? `${label} (${allPages.length} halaman) berhasil diperbarui!`
          : `${label} (${allPages.length} halaman) berhasil diunggah!`,
        "success"
      );
      resetChapterForm(nextNum);
      await Promise.all([loadAllAdminData(), refreshCatalog()]);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Gagal menyimpan chapter.",
        "error"
      );
    } finally {
      setSavingChapter(false);
      setChapterUploadProgress("");
    }
  }

  async function handleDeleteChapter(
    chapterId: string,
    label: string,
    pageUrls: string[] = []
  ) {
    if (!window.confirm(`Hapus ${label}?`)) return;
    const client = getSupabaseClient();
    if (!client) return;

    const { error } = await client
      .from("chapters")
      .delete()
      .eq("id", chapterId);
    if (error) {
      showToast(`Gagal menghapus chapter: ${error.message}`, "error");
      return;
    }

    // Clean up Cloudinary page files in the background if any belong to Cloudinary
    const cloudinaryUrls = pageUrls.filter((u) =>
      u.includes("res.cloudinary.com/")
    );
    if (cloudinaryUrls.length > 0) {
      const { data: sessionData } = await client.auth.getSession();
      const accessToken = sessionData.session?.access_token;
      if (accessToken) {
        fetch("/api/admin/cloudinary-sign", {
          method: "DELETE",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify({ urls: cloudinaryUrls }),
        }).catch(() => {});
      }
    }

    showToast(`${label} dihapus`, "info");
    await Promise.all([loadAllAdminData(), refreshCatalog()]);
  }

  async function handleDeleteComment(commentId: string) {
    const client = getSupabaseClient();
    if (!client) return;

    const { error } = await client
      .from("comments")
      .delete()
      .eq("id", commentId);
    if (error) {
      showToast(`Gagal menghapus komentar: ${error.message}`, "error");
      return;
    }

    setDbComments((prev) => prev.filter((c) => c.id !== commentId));
    setSelectedCommentIds((prev) => prev.filter((id) => id !== commentId));
    showToast("Komentar berhasil dihapus", "info");
  }

  function toggleSelectComment(commentId: string) {
    setSelectedCommentIds((prev) =>
      prev.includes(commentId)
        ? prev.filter((id) => id !== commentId)
        : [...prev, commentId]
    );
  }

  function toggleSelectAllVisibleComments() {
    const visibleIds = filteredComments.map((c) => c.id);
    const allSelected =
      visibleIds.length > 0 &&
      visibleIds.every((id) => selectedCommentIds.includes(id));

    if (allSelected) {
      setSelectedCommentIds((prev) =>
        prev.filter((id) => !visibleIds.includes(id))
      );
    } else {
      setSelectedCommentIds((prev) =>
        Array.from(new Set([...prev, ...visibleIds]))
      );
    }
  }

  async function handleBulkDeleteComments() {
    if (selectedCommentIds.length === 0) return;
    if (!window.confirm(`Hapus ${selectedCommentIds.length} komentar terpilih?`)) {
      return;
    }
    const client = getSupabaseClient();
    if (!client) return;

    setBulkDeletingComments(true);
    const { error } = await client
      .from("comments")
      .delete()
      .in("id", selectedCommentIds);
    setBulkDeletingComments(false);

    if (error) {
      showToast(`Gagal menghapus komentar: ${error.message}`, "error");
      return;
    }

    const count = selectedCommentIds.length;
    setDbComments((prev) =>
      prev.filter((c) => !selectedCommentIds.includes(c.id))
    );
    setSelectedCommentIds([]);
    showToast(`${count} komentar berhasil dihapus`, "info");
  }

  async function handleAddBanner(e: React.FormEvent) {
    e.preventDefault();
    const client = getSupabaseClient();
    if (!client) return;

    if (!bannerAlt.trim()) {
      showToast("Judul / keterangan banner wajib diisi.", "error");
      return;
    }

    setSavingBanner(true);
    try {
      const freshToken = await ensureFreshSupabaseSession(client);
      if (!freshToken) {
        throw new Error(
          "Sesi admin sudah kedaluwarsa. Silakan keluar lalu masuk kembali."
        );
      }

      let url = bannerImageUrl.trim();
      if (bannerFile) {
        url = await uploadToStorage(bannerFile, "banners");
      }
      if (!url) {
        throw new Error("Pilih gambar banner atau masukkan URL gambar.");
      }

      const { error } = await client.from("banners").insert({
        image_url: url,
        href: bannerHref.trim() || null,
        alt: bannerAlt.trim(),
        badge: bannerBadge.trim() || null,
        sort_order: dbBanners.length,
        is_active: true,
      });

      if (error) throw new Error(error.message);

      setBannerAlt("");
      setBannerHref("");
      setBannerBadge("Sponsor");
      setBannerImageUrl("");
      setBannerFile(null);
      showToast("Banner baru ditambahkan!", "success");
      await Promise.all([loadAllAdminData(), refreshCatalog()]);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Gagal menambah banner.",
        "error"
      );
    } finally {
      setSavingBanner(false);
    }
  }

  async function handleToggleBanner(banner: DbBannerRow) {
    const client = getSupabaseClient();
    if (!client) return;
    const { error } = await client
      .from("banners")
      .update({ is_active: !banner.is_active })
      .eq("id", banner.id);
    if (error) {
      showToast("Gagal memperbarui status banner.", "error");
      return;
    }
    await Promise.all([loadAllAdminData(), refreshCatalog()]);
  }

  async function handleDeleteBanner(bannerId: string) {
    const client = getSupabaseClient();
    if (!client) return;
    const { error } = await client.from("banners").delete().eq("id", bannerId);
    if (error) {
      showToast("Gagal menghapus banner.", "error");
      return;
    }
    showToast("Banner dihapus", "info");
    await Promise.all([loadAllAdminData(), refreshCatalog()]);
  }

  async function handleUpdateMessageStatus(
    msgId: string,
    status: "unread" | "read" | "resolved"
  ) {
    const client = getSupabaseClient();
    if (!client) return;
    const { error } = await client
      .from("contact_messages")
      .update({ status })
      .eq("id", msgId);
    if (error) {
      showToast("Gagal memperbarui status pesan.", "error");
      return;
    }
    setDbMessages((prev) =>
      prev.map((m) => (m.id === msgId ? { ...m, status } : m))
    );
  }

  async function handleDeleteMessage(msgId: string) {
    const client = getSupabaseClient();
    if (!client) return;
    const { error } = await client
      .from("contact_messages")
      .delete()
      .eq("id", msgId);
    if (error) {
      showToast("Gagal menghapus pesan.", "error");
      return;
    }
    setDbMessages((prev) => prev.filter((m) => m.id !== msgId));
    setSelectedMessageIds((prev) => prev.filter((id) => id !== msgId));
    showToast("Pesan dihapus", "info");
  }

  function toggleSelectMessage(msgId: string) {
    setSelectedMessageIds((prev) =>
      prev.includes(msgId)
        ? prev.filter((id) => id !== msgId)
        : [...prev, msgId]
    );
  }

  function toggleSelectAllVisibleMessages() {
    const visibleIds = filteredMessages.map((m) => m.id);
    const allSelected =
      visibleIds.length > 0 &&
      visibleIds.every((id) => selectedMessageIds.includes(id));

    if (allSelected) {
      setSelectedMessageIds((prev) =>
        prev.filter((id) => !visibleIds.includes(id))
      );
    } else {
      setSelectedMessageIds((prev) =>
        Array.from(new Set([...prev, ...visibleIds]))
      );
    }
  }

  async function handleBulkDeleteMessages() {
    if (selectedMessageIds.length === 0) return;
    if (!window.confirm(`Hapus ${selectedMessageIds.length} pesan terpilih?`)) {
      return;
    }
    const client = getSupabaseClient();
    if (!client) return;

    setBulkDeletingMessages(true);
    const { error } = await client
      .from("contact_messages")
      .delete()
      .in("id", selectedMessageIds);
    setBulkDeletingMessages(false);

    if (error) {
      showToast(`Gagal menghapus pesan: ${error.message}`, "error");
      return;
    }

    const count = selectedMessageIds.length;
    setDbMessages((prev) =>
      prev.filter((m) => !selectedMessageIds.includes(m.id))
    );
    setSelectedMessageIds([]);
    showToast(`${count} pesan berhasil dihapus`, "info");
  }

  async function handleMarkAllMessagesRead() {
    const unreadIds = dbMessages
      .filter((m) => m.status === "unread")
      .map((m) => m.id);
    if (unreadIds.length === 0) return;

    const client = getSupabaseClient();
    if (!client) return;

    const { error } = await client
      .from("contact_messages")
      .update({ status: "read" })
      .in("id", unreadIds);

    if (error) {
      showToast("Gagal menandai pesan sebagai dibaca.", "error");
      return;
    }

    setDbMessages((prev) =>
      prev.map((m) => (m.status === "unread" ? { ...m, status: "read" } : m))
    );
    showToast("Semua pesan ditandai sudah dibaca", "success");
  }

  async function handleSetUserRole(
    profile: DbProfileRow,
    nextRole: "admin" | "user"
  ) {
    if (
      !window.confirm(
        `Ubah peran "${profile.display_name}" (${profile.email ?? "-"}) menjadi ${nextRole.toUpperCase()}?`
      )
    ) {
      return;
    }
    const client = getSupabaseClient();
    if (!client) return;

    const { error } = await client.rpc("admin_set_user_role", {
      target_user_id: profile.id,
      new_role: nextRole,
    });

    if (error) {
      showToast(error.message, "error");
      return;
    }

    showToast(
      `Peran ${profile.display_name} diubah menjadi ${nextRole}`,
      "success"
    );
    await loadAllAdminData();
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    if (newPassword.length < 6) {
      showToast("Kata sandi minimal 6 karakter.", "error");
      return;
    }
    if (newPassword !== confirmPassword) {
      showToast("Konfirmasi kata sandi tidak cocok.", "error");
      return;
    }

    setSavingPassword(true);
    const res = await changePassword(newPassword);
    setSavingPassword(false);
    if (res.error) {
      showToast(res.error, "error");
      return;
    }
    setNewPassword("");
    setConfirmPassword("");
  }

  function movePageFile(index: number, direction: -1 | 1) {
    setPageFiles((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(index, 1);
      copy.splice(target, 0, moved);
      return copy;
    });
  }

  const totalDbChapters = useMemo(
    () => dbComics.reduce((acc, c) => acc + (c.chapters?.length ?? 0), 0),
    [dbComics]
  );

  const unreadMessagesCount = useMemo(
    () => dbMessages.filter((m) => m.status === "unread").length,
    [dbMessages]
  );

  const selectedComic = useMemo(
    () => dbComics.find((c) => c.id === selectedComicId),
    [dbComics, selectedComicId]
  );

  const missingSeriesChapters = useMemo(() => {
    if (!seriesPreview) return [];
    const existingNums = new Set(
      (selectedComic?.chapters ?? []).map((ch) => Number(ch.chapter_number))
    );
    const existingSlugs = new Set(
      (selectedComic?.chapters ?? []).map((ch) => ch.slug)
    );
    return seriesPreview.chapters.filter(
      (ch) => !existingNums.has(ch.chapterNumber) && !existingSlugs.has(ch.slug)
    );
  }, [selectedComic, seriesPreview]);

  const filteredDbComics = useMemo(() => {
    const q = comicSearch.trim().toLowerCase();
    return dbComics.filter((c) => {
      if (
        comicCategoryFilter !== "All" &&
        c.category !== comicCategoryFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        c.title.toLowerCase().includes(q) ||
        c.slug.toLowerCase().includes(q) ||
        c.author.toLowerCase().includes(q)
      );
    });
  }, [comicCategoryFilter, comicSearch, dbComics]);

  const availableGenres = useMemo(
    () => Array.from(new Set([...ALL_GENRES, ...comicForm.genres])).sort(),
    [comicForm.genres]
  );

  const filteredComments = useMemo(() => {
    const q = commentQuery.trim().toLowerCase();
    if (!q) return dbComments;
    return dbComments.filter(
      (c) =>
        c.author_name.toLowerCase().includes(q) ||
        c.content.toLowerCase().includes(q) ||
        c.comic_slug.toLowerCase().includes(q) ||
        (c.chapter_slug ?? "").toLowerCase().includes(q)
    );
  }, [commentQuery, dbComments]);

  const filteredMessages = useMemo(() => {
    const q = inboxQuery.trim().toLowerCase();
    return dbMessages.filter((m) => {
      if (inboxTopicFilter !== "all" && m.topic !== inboxTopicFilter) {
        return false;
      }
      if (inboxStatusFilter !== "all" && m.status !== inboxStatusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        m.message.toLowerCase().includes(q) ||
        (MESSAGE_TOPIC_LABEL[m.topic] ?? m.topic).toLowerCase().includes(q)
      );
    });
  }, [dbMessages, inboxQuery, inboxStatusFilter, inboxTopicFilter]);

  // 1. Loading State
  if (authLoading) {
    return (
      <div className="page-content flex min-h-[65vh] items-center justify-center">
        <div className="flex items-center gap-2.5 text-sm text-white/65">
          <RefreshCw className="h-5 w-5 animate-spin text-accent" />
          Memeriksa akses admin...
        </div>
      </div>
    );
  }

  // 2. Dedicated Admin Login Screen (when logged out)
  if (!user) {
    return (
      <div className="page-content flex min-h-[70vh] items-center justify-center py-12">
        <div className="w-full max-w-md rounded-2xl border border-white/10 bg-surface p-7 shadow-2xl">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent/15 text-accent">
              <Shield className="h-6 w-6" />
            </div>
            <div>
              <h1 className="font-display text-xl font-bold text-white">
                Masuk Dasbor Admin
              </h1>
              <p className="text-xs text-white/55">
                Khusus pengelola DiKOMIK untuk upload komik & moderasi
              </p>
            </div>
          </div>

          <form onSubmit={handleAdminLogin} className="mt-6 space-y-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-white/70">
                Email Admin
              </label>
              <input
                type="email"
                required
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder="admin@dikomik.id"
                className="w-full rounded-lg border border-white/10 bg-white/5 px-3.5 py-2.5 text-sm text-white placeholder:text-white/40 focus:border-accent focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-white/70">
                Kata Sandi
              </label>
              <input
                type="password"
                required
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-lg border border-white/10 bg-white/5 px-3.5 py-2.5 text-sm text-white placeholder:text-white/40 focus:border-accent focus:outline-none"
              />
            </div>

            {loginError && (
              <p className="rounded-lg bg-rose-500/15 px-3 py-2 text-xs text-rose-300">
                {loginError}
              </p>
            )}

            <button
              type="submit"
              disabled={loginBusy}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-accent py-2.5 text-sm font-semibold text-background hover:opacity-90 disabled:opacity-50"
            >
              <Lock className="h-4 w-4" />
              {loginBusy ? "Memproses..." : "Masuk sebagai Admin"}
            </button>
          </form>
        </div>
      </div>
    );
  }

  // 3. Access Denied Screen (logged in as non-admin user)
  if (!user.isAdmin) {
    return (
      <div className="page-content flex min-h-[70vh] items-center justify-center py-12">
        <div className="w-full max-w-md rounded-2xl border border-rose-500/25 bg-surface p-8 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-500/15 text-rose-400">
            <ShieldAlert className="h-7 w-7" />
          </div>
          <h1 className="mt-4 font-display text-2xl font-bold text-white">
            Akses Khusus Admin
          </h1>
          <p className="mt-2 text-sm text-white/65">
            Akun <span className="font-semibold text-white">{user.email}</span>{" "}
            tidak memiliki hak akses pengelola. Silakan masuk menggunakan akun
            admin.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              href="/home"
              className="rounded-lg bg-accent px-5 py-2.5 text-sm font-semibold text-background hover:opacity-90"
            >
              Kembali ke Beranda
            </Link>
            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-medium text-white hover:bg-white/10"
            >
              <LogOut className="h-4 w-4" />
              Ganti Akun
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 4. Full Admin Dashboard
  const NAV_TABS: {
    id: AdminTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }[] = [
    { id: "overview", label: "Ringkasan", icon: LayoutDashboard },
    { id: "comics", label: "Upload & Komik", icon: BookOpen, badge: dbComics.length },
    { id: "chapters", label: "Upload Chapter", icon: FilePlus2, badge: totalDbChapters },
    { id: "comments", label: "Moderasi Komentar", icon: MessageSquare, badge: dbComments.length },
    { id: "inbox", label: "Inbox Admin", icon: Inbox, badge: unreadMessagesCount || dbMessages.length || undefined },
    { id: "banners", label: "Banner", icon: ImageIcon, badge: dbBanners.length || undefined },
    { id: "users", label: "Pengguna & Akun", icon: Users, badge: dbProfiles.length },
  ];

  return (
    <div className="page-content pb-16 pt-8">
      {/* Top Bar */}
      <div className="flex flex-col justify-between gap-4 border-b border-white/10 pb-6 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3.5">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-accent/15 text-accent ring-1 ring-accent/30">
            <Shield className="h-6 w-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-display text-2xl font-bold text-white sm:text-3xl">
                Dasbor Admin DiKOMIK
              </h1>
              <span className="rounded-full bg-amber-400/20 px-2.5 py-0.5 text-[11px] font-bold uppercase text-amber-300">
                Admin
              </span>
            </div>
            <p className="text-xs text-white/55">
              Masuk sebagai {user.name} ({user.email})
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={loadAllAdminData}
            disabled={loadingData}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/10 disabled:opacity-50"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 text-accent ${
                loadingData ? "animate-spin" : ""
              }`}
            />
            Muat Ulang Data
          </button>
          <Link
            href="/home"
            className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3.5 py-2 text-xs font-semibold text-background hover:opacity-90"
          >
            Lihat Situs Live
            <ExternalLink className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="mt-6 flex flex-wrap gap-2">
        {NAV_TABS.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors ${
                active
                  ? "bg-accent text-background"
                  : "border border-white/10 bg-surface text-white/75 hover:bg-white/10 hover:text-white"
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{item.label}</span>
              {item.badge !== undefined && (
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[11px] font-bold ${
                    active
                      ? "bg-background/20 text-background"
                      : "bg-white/10 text-white/70"
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* TAB 1: OVERVIEW */}
      {tab === "overview" && (
        <div className="mt-8 space-y-8">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
            <div className="rounded-xl border border-white/10 bg-surface p-5">
              <p className="text-xs text-white/55">Total Komik Tayang</p>
              <p className="mt-1 font-display text-3xl font-bold text-accent">
                {dbComics.length}
              </p>
              <p className="mt-1 text-[11px] text-white/45">
                {dbComics.length > 0
                  ? "Aktif di katalog live"
                  : "Belum ada komik"}
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-surface p-5">
              <p className="text-xs text-white/55">Chapter Upload</p>
              <p className="mt-1 font-display text-3xl font-bold text-white">
                {totalDbChapters}
              </p>
              <p className="mt-1 text-[11px] text-white/45">
                Tersimpan di server
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-surface p-5">
              <p className="text-xs text-white/55">Total Komentar</p>
              <p className="mt-1 font-display text-3xl font-bold text-white">
                {dbComments.length}
              </p>
              <p className="mt-1 text-[11px] text-white/45">Siap dimoderasi</p>
            </div>
            <div className="rounded-xl border border-white/10 bg-surface p-5">
              <p className="text-xs text-white/55">Pesan Belum Dibaca</p>
              <p className="mt-1 font-display text-3xl font-bold text-amber-300">
                {unreadMessagesCount}
              </p>
              <p className="mt-1 text-[11px] text-white/45">
                Dari {dbMessages.length} total pesan
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-surface p-5">
              <p className="text-xs text-white/55">Pengguna Terdaftar</p>
              <p className="mt-1 font-display text-3xl font-bold text-white">
                {dbProfiles.length}
              </p>
              <p className="mt-1 text-[11px] text-white/45">
                Termasuk akun admin
              </p>
            </div>
          </div>

          {/* Storage Split Status */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-accent/25 bg-accent/5 p-4">
              <p className="text-xs font-bold uppercase tracking-wider text-accent">
                Database Utama • Supabase
              </p>
              <p className="mt-1 text-xs text-white/75">
                Menyimpan akun pengguna, bookmark, riwayat baca, rating,
                komentar, metadata komik/chapter, sampul, dan banner.
              </p>
            </div>
            <div
              className={`rounded-xl border p-4 ${
                cloudinaryStatus.configured
                  ? "border-emerald-400/30 bg-emerald-400/5"
                  : "border-amber-400/30 bg-amber-400/10"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <p
                  className={`text-xs font-bold uppercase tracking-wider ${
                    cloudinaryStatus.configured
                      ? "text-emerald-300"
                      : "text-amber-300"
                  }`}
                >
                  Penyimpanan Halaman Komik • Cloudinary
                </p>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                    cloudinaryStatus.configured
                      ? "bg-emerald-400/20 text-emerald-200"
                      : "bg-amber-400/20 text-amber-200"
                  }`}
                >
                  {cloudinaryStatus.checked
                    ? cloudinaryStatus.configured
                      ? `Aktif (${cloudinaryStatus.cloudName})`
                      : "Perlu Env Vercel"
                    : "Memeriksa..."}
                </span>
              </div>
              <p className="mt-1 text-xs text-white/75">
                {cloudinaryStatus.configured
                  ? "Semua file gambar halaman chapter otomatis diunggah langsung ke Cloudinary CDN dengan optimasi WebP/AVIF."
                  : "Pasang CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, dan CLOUDINARY_API_SECRET di Environment Variables Vercel lalu redeploy."}
              </p>
            </div>
          </div>

          {/* Quick Actions */}
          <div className="rounded-2xl border border-white/10 bg-surface p-6">
            <h2 className="font-display text-lg font-bold text-white">
              Aksi Cepat
            </h2>
            <div className="mt-4 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => {
                  setComicForm(EMPTY_COMIC_FORM);
                  setSlugTouched(false);
                  setTab("comics");
                }}
                className="inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-background hover:opacity-90"
              >
                <Plus className="h-4 w-4" />
                Upload Komik Baru
              </button>
              <button
                type="button"
                onClick={() => setTab("chapters")}
                className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-medium text-white hover:bg-white/10"
              >
                <FilePlus2 className="h-4 w-4 text-accent" />
                Tambah Chapter
              </button>
              <button
                type="button"
                onClick={() => setTab("comments")}
                className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-medium text-white hover:bg-white/10"
              >
                <MessageSquare className="h-4 w-4 text-accent" />
                Moderasi Komentar
              </button>
              <button
                type="button"
                onClick={() => setTab("inbox")}
                className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-medium text-white hover:bg-white/10"
              >
                <Inbox className="h-4 w-4 text-accent" />
                Buka Inbox Admin
                {unreadMessagesCount > 0 && (
                  <span className="rounded-full bg-amber-400/20 px-2 py-0.5 text-[11px] font-bold text-amber-300">
                    {unreadMessagesCount}
                  </span>
                )}
              </button>
            </div>
          </div>

          {/* Recent Comments & Messages */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-white/10 bg-surface p-6">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-bold text-white">
                  Komentar Terbaru
                </h2>
                <button
                  type="button"
                  onClick={() => setTab("comments")}
                  className="text-xs font-semibold text-accent hover:underline"
                >
                  Lihat semua →
                </button>
              </div>
              <div className="mt-4 space-y-3">
                {dbComments.slice(0, 4).map((c) => (
                  <div
                    key={c.id}
                    className="flex items-start justify-between gap-3 rounded-xl bg-white/[0.03] p-3"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-accent">
                        {c.author_name}{" "}
                        <span className="font-normal text-white/45">
                          pada {c.comic_slug}
                          {c.chapter_slug ? ` (${c.chapter_slug})` : ""}
                        </span>
                      </p>
                      <p className="mt-1 line-clamp-2 text-xs text-white/80">
                        {c.content}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteComment(c.id)}
                      aria-label="Hapus komentar"
                      className="shrink-0 rounded p-1.5 text-white/40 hover:bg-rose-500/15 hover:text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
                {dbComments.length === 0 && (
                  <p className="text-xs text-white/50">Belum ada komentar.</p>
                )}
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-surface p-6">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-bold text-white">
                  Request & Pesan Masuk
                </h2>
                <button
                  type="button"
                  onClick={() => setTab("inbox")}
                  className="text-xs font-semibold text-accent hover:underline"
                >
                  Buka Kotak Masuk →
                </button>
              </div>
              <div className="mt-4 space-y-3">
                {dbMessages.slice(0, 4).map((m) => (
                  <div
                    key={m.id}
                    className="rounded-xl bg-white/[0.03] p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-white">
                        {m.name}{" "}
                        <span className="font-normal text-accent">
                          • {MESSAGE_TOPIC_LABEL[m.topic] ?? m.topic}
                        </span>
                      </p>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                          m.status === "unread"
                            ? "bg-amber-400/20 text-amber-300"
                            : m.status === "resolved"
                            ? "bg-emerald-400/20 text-emerald-300"
                            : "bg-white/10 text-white/60"
                        }`}
                      >
                        {m.status}
                      </span>
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs text-white/70">
                      {m.message}
                    </p>
                  </div>
                ))}
                {dbMessages.length === 0 && (
                  <p className="text-xs text-white/50">
                    Belum ada pesan masuk dari halaman Kontak.
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: UPLOAD & MANAGE COMICS */}
      {tab === "comics" && (
        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Form */}
          <form
            onSubmit={handleSaveComic}
            className="space-y-4 rounded-2xl border border-white/10 bg-surface p-6 lg:col-span-5"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-white">
                {comicForm.id ? "Edit Komik" : "Upload Komik Baru"}
              </h2>
              {comicForm.id && (
                <button
                  type="button"
                  onClick={() => {
                    setComicForm(EMPTY_COMIC_FORM);
                    setSlugTouched(false);
                    setCoverFile(null);
                  }}
                  className="text-xs font-semibold text-accent hover:underline"
                >
                  Batal Edit
                </button>
              )}
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-white/70">
                Judul Komik *
              </label>
              <input
                type="text"
                required
                value={comicForm.title}
                onChange={(e) => {
                  const val = e.target.value;
                  setComicForm((prev) => ({
                    ...prev,
                    title: val,
                    slug: slugTouched ? prev.slug : slugify(val),
                  }));
                }}
                placeholder="Contoh: Pendekar Pedang Langit"
                className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white focus:border-accent focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-white/70">
                  Slug URL *
                </label>
                <input
                  type="text"
                  required
                  value={comicForm.slug}
                  onChange={(e) => {
                    setSlugTouched(true);
                    setComicForm((prev) => ({
                      ...prev,
                      slug: slugify(e.target.value),
                    }));
                  }}
                  placeholder="pendekar-pedang-langit"
                  className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white focus:border-accent focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-white/70">
                  Judul Alternatif
                </label>
                <input
                  type="text"
                  value={comicForm.altTitle}
                  onChange={(e) =>
                    setComicForm((prev) => ({
                      ...prev,
                      altTitle: e.target.value,
                    }))
                  }
                  placeholder="Sky Sword Warrior"
                  className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white focus:border-accent focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-white/70">
                  Kategori
                </label>
                <select
                  value={comicForm.category}
                  onChange={(e) =>
                    setComicForm((prev) => ({
                      ...prev,
                      category: e.target.value as ComicCategory,
                    }))
                  }
                  className="w-full rounded-lg border border-white/10 bg-background px-2.5 py-2 text-xs text-white focus:border-accent focus:outline-none"
                >
                  {ALL_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-white/70">
                  Tipe
                </label>
                <select
                  value={comicForm.type}
                  onChange={(e) =>
                    setComicForm((prev) => ({
                      ...prev,
                      type: e.target.value as ComicType,
                    }))
                  }
                  className="w-full rounded-lg border border-white/10 bg-background px-2.5 py-2 text-xs text-white focus:border-accent focus:outline-none"
                >
                  {ALL_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-white/70">
                  Status
                </label>
                <select
                  value={comicForm.status}
                  onChange={(e) =>
                    setComicForm((prev) => ({
                      ...prev,
                      status: e.target.value as ComicStatus,
                    }))
                  }
                  className="w-full rounded-lg border border-white/10 bg-background px-2.5 py-2 text-xs text-white focus:border-accent focus:outline-none"
                >
                  {ALL_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-white/70">
                  Author
                </label>
                <input
                  type="text"
                  value={comicForm.author}
                  onChange={(e) =>
                    setComicForm((prev) => ({
                      ...prev,
                      author: e.target.value,
                    }))
                  }
                  placeholder="Nama penulis"
                  className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white focus:border-accent focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-white/70">
                  Artist
                </label>
                <input
                  type="text"
                  value={comicForm.artist}
                  onChange={(e) =>
                    setComicForm((prev) => ({
                      ...prev,
                      artist: e.target.value,
                    }))
                  }
                  placeholder="Nama ilustrator"
                  className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white focus:border-accent focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-3.5 py-2.5 text-xs font-medium text-white hover:bg-white/10">
                <input
                  type="checkbox"
                  checked={comicForm.featured}
                  onChange={(e) =>
                    setComicForm((prev) => ({
                      ...prev,
                      featured: e.target.checked,
                    }))
                  }
                  className="accent-accent"
                />
                Pilihan Editor
              </label>
            </div>

            {/* Genres */}
            <div>
              <label className="mb-1.5 block text-xs font-medium text-white/70">
                Genre
              </label>
              <div className="flex flex-wrap gap-1.5">
                {availableGenres.map((g) => {
                  const active = comicForm.genres.includes(g);
                  return (
                    <button
                      key={g}
                      type="button"
                      onClick={() =>
                        setComicForm((prev) => ({
                          ...prev,
                          genres: active
                            ? prev.genres.filter((item) => item !== g)
                            : [...prev.genres, g],
                        }))
                      }
                      className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
                        active
                          ? "bg-accent text-background"
                          : "bg-white/5 text-white/70 hover:bg-white/15"
                      }`}
                    >
                      {g}
                    </button>
                  );
                })}
              </div>
              <div className="mt-2 flex gap-2">
                <input
                  type="text"
                  value={customGenre}
                  onChange={(e) => setCustomGenre(e.target.value)}
                  placeholder="Tambah genre lain (mis. Isekai)..."
                  className="flex-1 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-white placeholder:text-white/40 focus:border-accent focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    const g = customGenre.trim();
                    if (!g) return;
                    if (!comicForm.genres.includes(g)) {
                      setComicForm((prev) => ({
                        ...prev,
                        genres: [...prev.genres, g],
                      }));
                    }
                    setCustomGenre("");
                  }}
                  className="rounded-lg bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/15"
                >
                  + Tambah
                </button>
              </div>
            </div>

            {/* Cover Upload or URL + Live Preview */}
            <div className="space-y-2.5 rounded-xl border border-white/10 bg-white/[0.03] p-3.5">
              <label className="block text-xs font-semibold text-white">
                Sampul / Cover Komik (Upload File atau URL)
              </label>
              <div className="flex items-start gap-3">
                {(coverPreviewUrl || comicForm.coverUrl) && (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={coverPreviewUrl || comicForm.coverUrl}
                    alt="Preview sampul"
                    className="h-24 w-[72px] shrink-0 rounded-md border border-white/15 object-cover"
                  />
                )}
                <div className="min-w-0 flex-1 space-y-2">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => setCoverFile(e.target.files?.[0] ?? null)}
                    className="block w-full text-xs text-white/70 file:mr-3 file:rounded-md file:border-0 file:bg-accent file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-background"
                  />
                  {coverFile && (
                    <p className="truncate text-[11px] text-accent">
                      Sampul baru siap diunggah: {coverFile.name}
                    </p>
                  )}
                  <input
                    type="text"
                    value={comicForm.coverUrl}
                    onChange={(e) =>
                      setComicForm((prev) => ({
                        ...prev,
                        coverUrl: e.target.value,
                      }))
                    }
                    placeholder="Atau tempel URL cover https://..."
                    className="w-full rounded-lg border border-white/10 bg-background px-3 py-2 text-xs text-white placeholder:text-white/40 focus:border-accent focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-white/70">
                Sinopsis
              </label>
              <textarea
                rows={3}
                value={comicForm.synopsis}
                onChange={(e) =>
                  setComicForm((prev) => ({
                    ...prev,
                    synopsis: e.target.value,
                  }))
                }
                placeholder="Tulis ringkasan cerita komik..."
                className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white focus:border-accent focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={savingComic}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-accent py-2.5 text-sm font-semibold text-background hover:opacity-90 disabled:opacity-50"
            >
              <Upload className="h-4 w-4" />
              {savingComic
                ? "Menyimpan..."
                : comicForm.id
                ? "Simpan Perubahan Komik"
                : "Upload & Publikasikan Komik"}
            </button>
          </form>

          {/* All Comics List (Editable) */}
          <div className="rounded-2xl border border-white/10 bg-surface p-6 lg:col-span-7">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <h2 className="font-display text-lg font-bold text-white">
                Semua Komik ({filteredDbComics.length} / {dbComics.length})
              </h2>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Filter kategori"
                  value={comicCategoryFilter}
                  onChange={(e) =>
                    setComicCategoryFilter(
                      e.target.value as ComicCategory | "All"
                    )
                  }
                  className="h-9 rounded-lg border border-white/10 bg-background px-2.5 text-xs text-white focus:border-accent focus:outline-none"
                >
                  <option value="All">Semua Kategori</option>
                  {ALL_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <div className="relative sm:w-52">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-white/40" />
                  <input
                    type="text"
                    value={comicSearch}
                    onChange={(e) => setComicSearch(e.target.value)}
                    placeholder="Cari judul atau author..."
                    className="h-9 w-full rounded-lg border border-white/10 bg-white/5 pl-8 pr-3 text-xs text-white placeholder:text-white/40 focus:border-accent focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Multi-select Bulk Delete Bar */}
            {filteredDbComics.length > 0 && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5">
                <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-white/80">
                  <input
                    type="checkbox"
                    checked={
                      filteredDbComics.length > 0 &&
                      filteredDbComics.every((c) =>
                        selectedComicIds.includes(c.id)
                      )
                    }
                    onChange={toggleSelectAllVisibleComics}
                    className="h-4 w-4 cursor-pointer accent-accent"
                  />
                  <span>Pilih Semua ({filteredDbComics.length})</span>
                </label>

                {selectedComicIds.length > 0 && (
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-accent/15 px-2.5 py-0.5 text-[11px] font-semibold text-accent">
                      {selectedComicIds.length} dipilih
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedComicIds([])}
                      className="rounded-lg bg-white/5 px-2.5 py-1 text-xs text-white/70 hover:bg-white/10 hover:text-white"
                    >
                      Batal
                    </button>
                    <button
                      type="button"
                      onClick={handleBulkDeleteComics}
                      disabled={bulkDeletingComics}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/20 px-3 py-1 text-xs font-semibold text-rose-200 hover:bg-rose-500/30 disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      {bulkDeletingComics
                        ? "Menghapus..."
                        : `Hapus Terpilih (${selectedComicIds.length})`}
                    </button>
                  </div>
                )}
              </div>
            )}

            <div className="mt-3 max-h-[820px] space-y-3 overflow-y-auto pr-1">
              {filteredDbComics.map((comic) => {
                const isEditing = comicForm.id === comic.id;
                const isSelected = selectedComicIds.includes(comic.id);
                return (
                <div
                  key={comic.id}
                  className={`flex flex-col justify-between gap-3 rounded-xl border p-3.5 transition-colors sm:flex-row sm:items-center ${
                    isEditing
                      ? "border-accent bg-accent/10"
                      : isSelected
                      ? "border-rose-400/50 bg-rose-500/10"
                      : "border-white/10 bg-white/[0.03]"
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => toggleSelectComic(comic.id)}
                      aria-label={`Pilih ${comic.title}`}
                      className="h-4 w-4 shrink-0 cursor-pointer accent-accent"
                    />
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={comic.cover_url}
                      alt={comic.title}
                      className="h-16 w-12 shrink-0 rounded object-cover"
                    />
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-white">
                        {comic.title}
                      </p>
                      <p className="text-xs text-white/55">
                        {comic.category} • {comic.type} • {comic.status} •{" "}
                        {comic.chapters?.length ?? 0} chapter •{" "}
                        {Number(comic.views) || 0} pembaca
                      </p>
                      <p className="truncate text-[11px] text-accent">
                        /comic/{comic.slug}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedComicId(comic.id);
                        setTab("chapters");
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-accent/15 px-2.5 py-1.5 text-xs font-semibold text-accent hover:bg-accent/25"
                    >
                      <FilePlus2 className="h-3.5 w-3.5" />
                      Chapter
                    </button>
                    <button
                      type="button"
                      onClick={() => startEditComic(comic)}
                      className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-white/15"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      Edit
                    </button>
                    <Link
                      href={`/comic/${comic.slug}`}
                      className="inline-flex items-center justify-center rounded-lg bg-white/5 p-1.5 text-white/70 hover:bg-white/10 hover:text-white"
                      aria-label="Lihat komik"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleDeleteComic(comic)}
                      className="inline-flex items-center justify-center rounded-lg bg-rose-500/10 p-1.5 text-rose-300 hover:bg-rose-500/20"
                      aria-label="Hapus komik"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                );
              })}

              {filteredDbComics.length === 0 && (
                <div className="rounded-xl border border-dashed border-white/15 py-12 text-center text-xs text-white/55">
                  Belum ada komik yang diunggah lewat dasbor admin. Gunakan
                  formulir di sebelah kiri untuk mengunggah komik pertama!
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: UPLOAD & MANAGE CHAPTERS */}
      {tab === "chapters" && (
        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
          <form
            onSubmit={handleAddChapter}
            className="space-y-4 rounded-2xl border border-white/10 bg-surface p-6 lg:col-span-6"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-white">
                {editingChapterId ? "Edit Chapter" : "Upload Chapter Baru"}
              </h2>
              {editingChapterId && (
                <button
                  type="button"
                  onClick={() => resetChapterForm(1)}
                  className="text-xs font-semibold text-accent hover:underline"
                >
                  Batal Edit
                </button>
              )}
            </div>

            {dbComics.length === 0 ? (
              <div className="rounded-xl border border-amber-400/25 bg-amber-400/10 p-4 text-xs text-amber-100">
                Upload minimal 1 komik di tab{" "}
                <button
                  type="button"
                  onClick={() => setTab("comics")}
                  className="font-bold text-amber-300 underline"
                >
                  Upload & Komik
                </button>{" "}
                terlebih dahulu sebelum menambah chapter.
              </div>
            ) : (
              <>
                <div>
                  <label className="mb-1 block text-xs font-medium text-white/70">
                    Pilih Komik *
                  </label>
                  <select
                    value={selectedComicId}
                    onChange={(e) => {
                      setSelectedComicId(e.target.value);
                      resetChapterForm(1);
                    }}
                    disabled={syncingSeries}
                    className="w-full rounded-lg border border-white/10 bg-background px-3 py-2.5 text-sm text-white focus:border-accent focus:outline-none disabled:opacity-50"
                  >
                    {dbComics.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title} ({c.chapters?.length ?? 0} chapter)
                      </option>
                    ))}
                  </select>
                </div>

                {!editingChapterId && (
                  <div className="flex flex-wrap items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] p-2">
                    <button
                      type="button"
                      disabled={syncingSeries}
                      onClick={() => setChapterInputMode("upload")}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors disabled:opacity-50 ${
                        chapterInputMode === "upload"
                          ? "bg-accent text-background"
                          : "bg-white/5 text-white/70 hover:bg-white/10 hover:text-white"
                      }`}
                    >
                      <Upload className="h-3.5 w-3.5" />
                      Upload File
                    </button>
                    <button
                      type="button"
                      disabled={syncingSeries}
                      onClick={() => setChapterInputMode("auto-link")}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors disabled:opacity-50 ${
                        chapterInputMode === "auto-link"
                          ? "bg-accent text-background"
                          : "bg-white/5 text-white/70 hover:bg-white/10 hover:text-white"
                      }`}
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      Auto Ambil 1 Chapter
                    </button>
                    <button
                      type="button"
                      disabled={syncingSeries}
                      onClick={() => setChapterInputMode("scrape-series")}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors disabled:opacity-50 ${
                        chapterInputMode === "scrape-series"
                          ? "bg-accent text-background"
                          : "bg-white/5 text-white/70 hover:bg-white/10 hover:text-white"
                      }`}
                    >
                      <Globe className="h-3.5 w-3.5" />
                      Scrape 1 Series
                    </button>
                  </div>
                )}

                {!editingChapterId && chapterInputMode === "scrape-series" ? (
                  <div className="space-y-4 rounded-xl border border-white/10 bg-white/[0.03] p-4">
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-white">
                        Tempel Link Halaman Series (ambil semua chapter yang belum
                        ada di DiKOMIK)
                      </label>
                      <div className="flex flex-col gap-2 sm:flex-row">
                        <div className="relative flex-1">
                          <Link2 className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-white/40" />
                          <input
                            type="url"
                            value={seriesSourceUrl}
                            disabled={syncingSeries}
                            onChange={(e) => setSeriesSourceUrl(e.target.value)}
                            onPaste={(e) => {
                              const pasted = e.clipboardData
                                .getData("text")
                                .trim();
                              if (/^https?:\/\//i.test(pasted)) {
                                setSeriesSourceUrl(pasted);
                                setTimeout(() => {
                                  handleCheckSeries(pasted);
                                }, 50);
                              }
                            }}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                handleCheckSeries();
                              }
                            }}
                            placeholder="https://s2.shinigami.mx/series/..."
                            className="w-full rounded-lg border border-white/10 bg-background py-2 pl-8 pr-3 text-xs text-white placeholder:text-white/35 focus:border-accent focus:outline-none disabled:opacity-50"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => handleCheckSeries()}
                          disabled={checkingSeries || syncingSeries}
                          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-background hover:opacity-90 disabled:opacity-50"
                        >
                          <Globe className="h-3.5 w-3.5" />
                          {checkingSeries ? "Memeriksa..." : "Cek Series"}
                        </button>
                      </div>
                      <p className="mt-1.5 text-[11px] text-white/50">
                        Sistem otomatis membandingkan nomor chapter dari sumber dengan
                        chapter yang sudah tayang pada komik{" "}
                        <span className="font-semibold text-white/80">
                          {selectedComic?.title}
                        </span>
                        , lalu hanya mengunggah chapter yang belum ada.
                      </p>
                    </div>

                    {seriesPreview && (
                      <div className="space-y-3 rounded-xl border border-white/10 bg-black/25 p-3.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <p className="text-xs font-semibold text-white">
                              {seriesPreview.seriesTitle || "Daftar Chapter Sumber"}
                            </p>
                            <p className="text-[11px] text-white/55">
                              Total di sumber: {seriesPreview.totalRemote} • Sudah ada:{" "}
                              {seriesPreview.totalRemote -
                                missingSeriesChapters.length}{" "}
                              •{" "}
                              <span className="font-semibold text-accent">
                                Belum ada: {missingSeriesChapters.length} chapter
                              </span>
                            </p>
                          </div>
                        </div>

                        {missingSeriesChapters.length > 0 ? (
                          <>
                            <div className="max-h-36 overflow-y-auto rounded-lg border border-white/10 bg-background/60 p-2">
                              <div className="flex flex-wrap gap-1.5">
                                {missingSeriesChapters.slice(0, 60).map((ch) => (
                                  <span
                                    key={ch.chapterId}
                                    className="rounded-md bg-white/5 px-2 py-0.5 text-[11px] text-white/80"
                                  >
                                    {ch.chapterLabel}
                                  </span>
                                ))}
                                {missingSeriesChapters.length > 60 && (
                                  <span className="rounded-md bg-accent/15 px-2 py-0.5 text-[11px] font-semibold text-accent">
                                    +{missingSeriesChapters.length - 60} chapter lainnya
                                  </span>
                                )}
                              </div>
                            </div>

                            {seriesSyncProgress && (
                              <div className="space-y-1.5">
                                <div className="flex items-center justify-between text-[11px] text-white/75">
                                  <span>
                                    Memproses{" "}
                                    <span className="font-semibold text-accent">
                                      {seriesSyncProgress.currentLabel}
                                    </span>{" "}
                                    ({seriesSyncProgress.done} /{" "}
                                    {seriesSyncProgress.total})
                                  </span>
                                  <span>
                                    +{seriesSyncProgress.added} masuk
                                    {seriesSyncProgress.failed > 0
                                      ? ` • ${seriesSyncProgress.failed} gagal`
                                      : ""}
                                  </span>
                                </div>
                                <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                                  <div
                                    className="h-full bg-accent transition-all duration-200"
                                    style={{
                                      width: `${Math.round(
                                        (seriesSyncProgress.done /
                                          Math.max(1, seriesSyncProgress.total)) *
                                          100
                                      )}%`,
                                    }}
                                  />
                                </div>
                              </div>
                            )}

                            <div className="flex flex-wrap gap-2">
                              <button
                                type="button"
                                onClick={handleSyncSeriesChapters}
                                disabled={syncingSeries}
                                className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-accent py-2.5 text-sm font-semibold text-background hover:opacity-90 disabled:opacity-50"
                              >
                                <Sparkles className="h-4 w-4" />
                                {syncingSeries
                                  ? `Mengambil Chapter (${seriesSyncProgress?.done ?? 0}/${seriesSyncProgress?.total ?? missingSeriesChapters.length})...`
                                  : `Ambil & Publikasikan ${missingSeriesChapters.length} Chapter Baru`}
                              </button>
                              {syncingSeries && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    cancelSeriesSyncRef.current = true;
                                  }}
                                  className="rounded-lg border border-rose-500/40 bg-rose-500/15 px-4 py-2.5 text-xs font-semibold text-rose-200 hover:bg-rose-500/25"
                                >
                                  Hentikan
                                </button>
                              )}
                            </div>
                          </>
                        ) : (
                          <p className="rounded-lg bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
                            Semua chapter dari series ini sudah tayang di DiKOMIK!
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                ) : (
                  <>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-white/70">
                      Nomor Chapter *
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      min="0.5"
                      required
                      value={chapterNumber}
                      onChange={(e) => {
                        setChapterNumber(e.target.value);
                        if (e.target.value) {
                          setChapterLabel(
                            `Chapter ${String(e.target.value).padStart(2, "0")}`
                          );
                        }
                      }}
                      className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white focus:border-accent focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-white/70">
                      Label Chapter *
                    </label>
                    <input
                      type="text"
                      required
                      value={chapterLabel}
                      onChange={(e) => setChapterLabel(e.target.value)}
                      placeholder="Chapter 01"
                      className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white focus:border-accent focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-white/70">
                      Judul Chapter
                    </label>
                    <input
                      type="text"
                      value={chapterTitle}
                      onChange={(e) => setChapterTitle(e.target.value)}
                      placeholder="Awal Mula"
                      className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white focus:border-accent focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-white/70">
                      Tanggal Rilis
                    </label>
                    <input
                      type="date"
                      value={chapterDate}
                      onChange={(e) => setChapterDate(e.target.value)}
                      className="w-full rounded-lg border border-white/10 bg-background px-3 py-2 text-sm text-white focus:border-accent focus:outline-none"
                    />
                  </div>
                </div>

                {/* Multi-file uploader & existing pages */}
                <div className="space-y-3 rounded-xl border border-white/10 bg-white/[0.03] p-4">
                  {existingPageUrls.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="text-xs font-semibold text-accent">
                        Halaman Saat Ini ({existingPageUrls.length} halaman):
                      </p>
                      <div className="max-h-48 space-y-1.5 overflow-y-auto pr-1">
                        {existingPageUrls.map((url, idx) => (
                          <div
                            key={`${url}-${idx}`}
                            className="flex items-center justify-between gap-2 rounded-lg bg-black/30 px-3 py-1.5 text-xs"
                          >
                            <span className="truncate text-white/85">
                              {idx + 1}. {url}
                            </span>
                            <div className="flex shrink-0 items-center gap-1">
                              <button
                                type="button"
                                onClick={() => moveExistingPage(idx, -1)}
                                disabled={idx === 0}
                                className="rounded p-1 text-white/60 hover:bg-white/10 disabled:opacity-30"
                                aria-label="Geser halaman naik"
                              >
                                <ArrowUp className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => moveExistingPage(idx, 1)}
                                disabled={idx === existingPageUrls.length - 1}
                                className="rounded p-1 text-white/60 hover:bg-white/10 disabled:opacity-30"
                                aria-label="Geser halaman turun"
                              >
                                <ArrowDown className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setExistingPageUrls((prev) =>
                                    prev.filter((_, i) => i !== idx)
                                  )
                                }
                                className="rounded p-1 text-rose-300 hover:bg-rose-500/15"
                                aria-label="Hapus halaman"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {chapterInputMode === "auto-link" ? (
                    <div className="space-y-2.5">
                      <label className="block text-xs font-semibold text-white">
                        Tempel Link Halaman Chapter (otomatis tarik semua link gambar)
                      </label>
                      <div className="flex flex-col gap-2 sm:flex-row">
                        <div className="relative flex-1">
                          <Link2 className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-white/40" />
                          <input
                            type="url"
                            value={chapterSourceUrl}
                            onChange={(e) => setChapterSourceUrl(e.target.value)}
                            onPaste={(e) => {
                              const pasted = e.clipboardData
                                .getData("text")
                                .trim();
                              if (/^https?:\/\//i.test(pasted)) {
                                setChapterSourceUrl(pasted);
                                setTimeout(() => {
                                  handleExtractChapterLinks(pasted);
                                }, 50);
                              }
                            }}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                handleExtractChapterLinks();
                              }
                            }}
                            placeholder="https://s1.shinigami.mx/chapter/..."
                            className="w-full rounded-lg border border-white/10 bg-background py-2 pl-8 pr-3 text-xs text-white placeholder:text-white/35 focus:border-accent focus:outline-none"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => handleExtractChapterLinks()}
                          disabled={extractingLinks}
                          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-accent px-3.5 py-2 text-xs font-semibold text-background hover:opacity-90 disabled:opacity-50"
                        >
                          <Sparkles className="h-3.5 w-3.5" />
                          {extractingLinks ? "Mengambil..." : "Ambil Link"}
                        </button>
                      </div>
                      <p className="text-[11px] text-white/50">
                        Tempel link chapter lalu link gambar halaman otomatis masuk ke
                        kotak URL di bawah (tanpa perlu jalankan script manual).
                      </p>
                    </div>
                  ) : (
                    <>
                      <label className="block text-xs font-semibold text-white">
                        {editingChapterId
                          ? "Tambah Gambar Halaman Baru ke Cloudinary (opsional)"
                          : "Upload Gambar Halaman ke Cloudinary (bisa pilih banyak file sekaligus)"}
                      </label>
                      {cloudinaryStatus.checked && !cloudinaryStatus.configured && (
                        <p className="rounded-lg border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-[11px] text-amber-200">
                          Cloudinary belum terhubung di Vercel. Tambahkan{" "}
                          <code>CLOUDINARY_CLOUD_NAME</code>,{" "}
                          <code>CLOUDINARY_API_KEY</code>, dan{" "}
                          <code>CLOUDINARY_API_SECRET</code> di Environment
                          Variables Vercel (atau tempel URL gambar di kotak bawah).
                        </p>
                      )}
                      <input
                        type="file"
                        multiple
                        accept="image/*"
                        onChange={(e) => {
                          const files = Array.from(e.target.files ?? []).sort(
                            (a, b) =>
                              a.name.localeCompare(b.name, undefined, {
                                numeric: true,
                              })
                          );
                          setPageFiles((prev) => [...prev, ...files]);
                        }}
                        className="block w-full text-xs text-white/70 file:mr-3 file:rounded-md file:border-0 file:bg-accent file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-background"
                      />

                      {pageFiles.length > 0 && (
                        <div className="max-h-48 space-y-1.5 overflow-y-auto pr-1">
                          {pageFiles.map((file, idx) => (
                            <div
                              key={`${file.name}-${idx}`}
                              className="flex items-center justify-between gap-2 rounded-lg bg-black/30 px-3 py-1.5 text-xs"
                            >
                              <span className="truncate text-white/85">
                                {idx + 1}. {file.name}
                              </span>
                              <div className="flex shrink-0 items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => movePageFile(idx, -1)}
                                  disabled={idx === 0}
                                  className="rounded p-1 text-white/60 hover:bg-white/10 disabled:opacity-30"
                                  aria-label="Geser naik"
                                >
                                  <ArrowUp className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => movePageFile(idx, 1)}
                                  disabled={idx === pageFiles.length - 1}
                                  className="rounded p-1 text-white/60 hover:bg-white/10 disabled:opacity-30"
                                  aria-label="Geser turun"
                                >
                                  <ArrowDown className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setPageFiles((prev) =>
                                      prev.filter((_, i) => i !== idx)
                                    )
                                  }
                                  className="rounded p-1 text-rose-300 hover:bg-rose-500/15"
                                  aria-label="Hapus file"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </>
                  )}

                  <div>
                    <div className="mb-1 flex items-center justify-between gap-2">
                      <label className="block text-[11px] text-white/55">
                        {chapterInputMode === "auto-link"
                          ? "Hasil URL gambar halaman (satu URL per baris):"
                          : "Atau tempel URL gambar halaman (satu URL per baris):"}
                      </label>
                      {pageUrlsText.trim() && (
                        <div className="flex items-center gap-2 text-[11px]">
                          <span className="font-semibold text-accent">
                            {
                              pageUrlsText
                                .split(/\r?\n/)
                                .filter((u) => u.trim()).length
                            }{" "}
                            URL siap
                          </span>
                          <button
                            type="button"
                            onClick={() => setPageUrlsText("")}
                            className="text-white/45 hover:text-rose-300"
                          >
                            Bersihkan
                          </button>
                        </div>
                      )}
                    </div>
                    <textarea
                      rows={4}
                      value={pageUrlsText}
                      onChange={(e) => setPageUrlsText(e.target.value)}
                      placeholder={"https://.../hal-1.jpg\nhttps://.../hal-2.jpg"}
                      className="w-full rounded-lg border border-white/10 bg-background px-3 py-2 text-xs text-white placeholder:text-white/35 focus:border-accent focus:outline-none"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={savingChapter}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-accent py-2.5 text-sm font-semibold text-background hover:opacity-90 disabled:opacity-50"
                >
                  <Upload className="h-4 w-4" />
                  {savingChapter
                    ? chapterUploadProgress || "Mengunggah Halaman & Menyimpan..."
                    : editingChapterId
                    ? "Simpan Perubahan Chapter"
                    : "Publikasikan Chapter"}
                </button>
                  </>
                )}
              </>
            )}
          </form>

          {/* Existing chapters of selected comic */}
          <div className="rounded-2xl border border-white/10 bg-surface p-6 lg:col-span-6">
            <h2 className="font-display text-lg font-bold text-white">
              Daftar Chapter{" "}
              {selectedComic ? `— ${selectedComic.title}` : ""}
            </h2>

            <div className="mt-4 space-y-2.5">
              {selectedComic &&
              selectedComic.chapters &&
              selectedComic.chapters.length > 0 ? (
                [...selectedComic.chapters]
                  .sort((a, b) => b.chapter_number - a.chapter_number)
                  .map((ch) => (
                    <div
                      key={ch.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-white">
                          {ch.chapter_label}{" "}
                          {ch.title && (
                            <span className="font-normal text-white/55">
                              — {ch.title}
                            </span>
                          )}
                        </p>
                        <p className="text-xs text-white/50">
                          {ch.chapter_pages?.length ?? 0} halaman •{" "}
                          {ch.published_at}
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => startEditChapter(ch)}
                          className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-white/15"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          Edit
                        </button>
                        <Link
                          href={`/read/${selectedComic.slug}/${ch.slug}`}
                          className="rounded-lg bg-accent/15 px-3 py-1.5 text-xs font-semibold text-accent hover:bg-accent/25"
                        >
                          Baca
                        </Link>
                        <button
                          type="button"
                          onClick={() =>
                            handleDeleteChapter(
                              ch.id,
                              ch.chapter_label,
                              (ch.chapter_pages ?? []).map((p) => p.image_url)
                            )
                          }
                          aria-label="Hapus chapter"
                          className="rounded-lg bg-rose-500/10 p-1.5 text-rose-300 hover:bg-rose-500/20"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
              ) : (
                <p className="py-10 text-center text-xs text-white/50">
                  Belum ada chapter pada komik ini.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: COMMENTS MODERATION */}
      {tab === "comments" && (
        <div className="mt-8 rounded-2xl border border-white/10 bg-surface p-6">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h2 className="font-display text-lg font-bold text-white">
                Moderasi Komentar Pembaca ({dbComments.length})
              </h2>
              <p className="text-xs text-white/55">
                Hapus komentar spam atau tidak pantas secara instan dari seluruh
                halaman komik.
              </p>
            </div>
            <div className="relative sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-white/40" />
              <input
                type="text"
                value={commentQuery}
                onChange={(e) => setCommentQuery(e.target.value)}
                placeholder="Cari penulis, komik, atau isi..."
                className="h-9 w-full rounded-lg border border-white/10 bg-white/5 pl-8 pr-3 text-xs text-white placeholder:text-white/40 focus:border-accent focus:outline-none"
              />
            </div>
          </div>

          {filteredComments.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5">
              <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-white/80">
                <input
                  type="checkbox"
                  checked={
                    filteredComments.length > 0 &&
                    filteredComments.every((c) =>
                      selectedCommentIds.includes(c.id)
                    )
                  }
                  onChange={toggleSelectAllVisibleComments}
                  className="h-4 w-4 cursor-pointer accent-accent"
                />
                <span>Pilih Semua ({filteredComments.length})</span>
              </label>

              {selectedCommentIds.length > 0 && (
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-accent/15 px-2.5 py-0.5 text-[11px] font-semibold text-accent">
                    {selectedCommentIds.length} dipilih
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedCommentIds([])}
                    className="rounded-lg bg-white/5 px-2.5 py-1 text-xs text-white/70 hover:bg-white/10 hover:text-white"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    onClick={handleBulkDeleteComments}
                    disabled={bulkDeletingComments}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/20 px-3 py-1 text-xs font-semibold text-rose-200 hover:bg-rose-500/30 disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    {bulkDeletingComments
                      ? "Menghapus..."
                      : `Hapus Terpilih (${selectedCommentIds.length})`}
                  </button>
                </div>
              )}
            </div>
          )}

          <div className="mt-4 space-y-3">
            {filteredComments.map((c) => {
              const isSelected = selectedCommentIds.includes(c.id);
              return (
              <div
                key={c.id}
                className={`flex flex-col justify-between gap-3 rounded-xl border p-4 sm:flex-row sm:items-start ${
                  isSelected
                    ? "border-rose-400/50 bg-rose-500/10"
                    : "border-white/10 bg-white/[0.03]"
                }`}
              >
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  <input
                    type="checkbox"
                    checked={isSelected}
                    onChange={() => toggleSelectComment(c.id)}
                    aria-label={`Pilih komentar ${c.author_name}`}
                    className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-accent"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-semibold text-accent">
                        {c.author_name}
                      </span>
                      <span className="text-white/35">•</span>
                      <Link
                        href={
                          c.chapter_slug
                            ? `/read/${c.comic_slug}/${c.chapter_slug}`
                            : `/comic/${c.comic_slug}`
                        }
                        className="text-white/70 underline hover:text-accent"
                      >
                        {c.chapter_slug
                          ? `/read/${c.comic_slug}/${c.chapter_slug}`
                          : `/comic/${c.comic_slug}`}
                      </Link>
                      <span className="text-white/35">•</span>
                      <span className="text-white/45">
                        {new Date(c.created_at).toLocaleString("id-ID", {
                          dateStyle: "medium",
                          timeStyle: "short",
                        })}
                      </span>
                    </div>
                    <p className="mt-2 text-sm text-white/85">{c.content}</p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleDeleteComment(c.id)}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-300 hover:bg-rose-500/20"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Hapus
                </button>
              </div>
              );
            })}

            {filteredComments.length === 0 && (
              <p className="py-12 text-center text-sm text-white/50">
                Tidak ada komentar yang ditemukan.
              </p>
            )}
          </div>
        </div>
      )}

      {/* TAB 5: DEDICATED INBOX ADMIN */}
      {tab === "inbox" && (
        <div className="mt-8 rounded-2xl border border-white/10 bg-surface p-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h2 className="flex items-center gap-2 font-display text-xl font-bold text-white">
                <Inbox className="h-5 w-5 text-accent" />
                Inbox Admin ({filteredMessages.length} / {dbMessages.length})
              </h2>
              <p className="mt-0.5 text-xs text-white/55">
                Semua request komik baru, laporan halaman/chapter rusak, dan
                pesan kerja sama dari halaman Kontak masuk ke sini.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {unreadMessagesCount > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAllMessagesRead}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-accent/40 bg-accent/10 px-3 py-2 text-xs font-semibold text-accent hover:bg-accent/20"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Tandai Semua Dibaca
                </button>
              )}
              <select
                aria-label="Filter topik pesan"
                value={inboxTopicFilter}
                onChange={(e) => setInboxTopicFilter(e.target.value)}
                className="h-9 rounded-lg border border-white/10 bg-background px-2.5 text-xs text-white focus:border-accent focus:outline-none"
              >
                <option value="all">Semua Topik</option>
                <option value="request">Request Komik Baru</option>
                <option value="bug">Laporan Halaman / Chapter Rusak</option>
                <option value="ads">Kerja Sama & Iklan</option>
              </select>
              <select
                aria-label="Filter status pesan"
                value={inboxStatusFilter}
                onChange={(e) => setInboxStatusFilter(e.target.value)}
                className="h-9 rounded-lg border border-white/10 bg-background px-2.5 text-xs text-white focus:border-accent focus:outline-none"
              >
                <option value="all">Semua Status</option>
                <option value="unread">Belum Dibaca</option>
                <option value="read">Dibaca</option>
                <option value="resolved">Selesai</option>
              </select>
              <div className="relative sm:w-52">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-white/40" />
                <input
                  type="text"
                  value={inboxQuery}
                  onChange={(e) => setInboxQuery(e.target.value)}
                  placeholder="Cari pesan..."
                  className="h-9 w-full rounded-lg border border-white/10 bg-white/5 pl-8 pr-3 text-xs text-white placeholder:text-white/40 focus:border-accent focus:outline-none"
                />
              </div>
            </div>
          </div>

          {filteredMessages.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5">
              <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-white/80">
                <input
                  type="checkbox"
                  checked={
                    filteredMessages.length > 0 &&
                    filteredMessages.every((m) =>
                      selectedMessageIds.includes(m.id)
                    )
                  }
                  onChange={toggleSelectAllVisibleMessages}
                  className="h-4 w-4 cursor-pointer accent-accent"
                />
                <span>Pilih Semua ({filteredMessages.length})</span>
              </label>

              {selectedMessageIds.length > 0 && (
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-accent/15 px-2.5 py-0.5 text-[11px] font-semibold text-accent">
                    {selectedMessageIds.length} dipilih
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedMessageIds([])}
                    className="rounded-lg bg-white/5 px-2.5 py-1 text-xs text-white/70 hover:bg-white/10 hover:text-white"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    onClick={handleBulkDeleteMessages}
                    disabled={bulkDeletingMessages}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/20 px-3 py-1 text-xs font-semibold text-rose-200 hover:bg-rose-500/30 disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    {bulkDeletingMessages
                      ? "Menghapus..."
                      : `Hapus Terpilih (${selectedMessageIds.length})`}
                  </button>
                </div>
              )}
            </div>
          )}

          <div className="mt-4 space-y-3">
            {filteredMessages.map((msg) => {
              const isSelected = selectedMessageIds.includes(msg.id);
              const showEmail = msg.email && msg.email !== "-";
              return (
                <div
                  key={msg.id}
                  className={`rounded-xl border p-4 transition-colors ${
                    isSelected
                      ? "border-rose-400/50 bg-rose-500/10"
                      : msg.status === "unread"
                      ? "border-accent/35 bg-accent/[0.06]"
                      : "border-white/10 bg-white/[0.03]"
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex min-w-0 flex-1 items-start gap-3">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleSelectMessage(msg.id)}
                        aria-label={`Pilih pesan dari ${msg.name}`}
                        className="mt-1 h-4 w-4 shrink-0 cursor-pointer accent-accent"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-md bg-accent/15 px-2 py-0.5 text-[11px] font-semibold text-accent">
                            {MESSAGE_TOPIC_LABEL[msg.topic] ?? msg.topic}
                          </span>
                          <span className="text-sm font-semibold text-white">
                            {msg.name}
                          </span>
                          {showEmail && (
                            <span className="text-xs text-white/50">
                              &lt;{msg.email}&gt;
                            </span>
                          )}
                          <span className="text-[11px] text-white/45">
                            •{" "}
                            {new Date(msg.created_at).toLocaleString("id-ID", {
                              dateStyle: "medium",
                              timeStyle: "short",
                            })}
                          </span>
                        </div>
                        <p className="mt-2.5 whitespace-pre-wrap text-sm leading-relaxed text-white/85">
                          {msg.message}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <select
                        value={msg.status}
                        onChange={(e) =>
                          handleUpdateMessageStatus(
                            msg.id,
                            e.target.value as "unread" | "read" | "resolved"
                          )
                        }
                        className="rounded-md border border-white/10 bg-background px-2.5 py-1.5 text-xs text-white focus:border-accent focus:outline-none"
                      >
                        <option value="unread">Belum Dibaca</option>
                        <option value="read">Dibaca</option>
                        <option value="resolved">Selesai</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => handleDeleteMessage(msg.id)}
                        aria-label="Hapus pesan"
                        className="rounded-md bg-rose-500/10 p-1.5 text-rose-300 hover:bg-rose-500/20"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}

            {filteredMessages.length === 0 && (
              <p className="py-12 text-center text-sm text-white/50">
                Belum ada pesan yang sesuai dengan filter saat ini.
              </p>
            )}
          </div>
        </div>
      )}

      {/* TAB 6: BANNERS MANAGER */}
      {tab === "banners" && (
        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="space-y-4 rounded-2xl border border-white/10 bg-surface p-6 lg:col-span-5">
            <h2 className="flex items-center gap-2 font-display text-lg font-bold text-white">
              <ImageIcon className="h-5 w-5 text-accent" />
              Tambah Banner Beranda
            </h2>

            <form onSubmit={handleAddBanner} className="space-y-3">
              <input
                type="text"
                required
                value={bannerAlt}
                onChange={(e) => setBannerAlt(e.target.value)}
                placeholder="Keterangan banner (mis. Promo Partner)"
                className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs text-white focus:border-accent focus:outline-none"
              />
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={bannerHref}
                  onChange={(e) => setBannerHref(e.target.value)}
                  placeholder="Link tujuan (/about / https://...)"
                  className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs text-white focus:border-accent focus:outline-none"
                />
                <input
                  type="text"
                  value={bannerBadge}
                  onChange={(e) => setBannerBadge(e.target.value)}
                  placeholder="Label badge (Sponsor)"
                  className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs text-white focus:border-accent focus:outline-none"
                />
              </div>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => setBannerFile(e.target.files?.[0] ?? null)}
                className="block w-full text-xs text-white/70 file:mr-3 file:rounded-md file:border-0 file:bg-accent file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-background"
              />
              <input
                type="text"
                value={bannerImageUrl}
                onChange={(e) => setBannerImageUrl(e.target.value)}
                placeholder="Atau URL gambar banner..."
                className="w-full rounded-lg border border-white/10 bg-background px-3 py-2 text-xs text-white focus:border-accent focus:outline-none"
              />
              <button
                type="submit"
                disabled={savingBanner}
                className="w-full rounded-lg bg-accent py-2.5 text-xs font-semibold text-background hover:opacity-90 disabled:opacity-50"
              >
                {savingBanner ? "Mengunggah..." : "Tambah Banner"}
              </button>
            </form>
          </div>

          <div className="rounded-2xl border border-white/10 bg-surface p-6 lg:col-span-7">
            <h2 className="font-display text-lg font-bold text-white">
              Daftar Banner ({dbBanners.length})
            </h2>
            <div className="mt-4 space-y-2.5">
              {dbBanners.map((b) => (
                <div
                  key={b.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-3"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={b.image_url}
                      alt={b.alt}
                      className="h-12 w-20 shrink-0 rounded object-cover"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-white">
                        {b.alt}
                      </p>
                      <p className="text-xs text-white/45">
                        {b.is_active ? "Aktif" : "Nonaktif"}
                        {b.href ? ` • ${b.href}` : ""}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleToggleBanner(b)}
                      className="rounded-md bg-white/10 px-2.5 py-1.5 text-xs text-white hover:bg-white/15"
                    >
                      {b.is_active ? "Matikan" : "Aktifkan"}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteBanner(b.id)}
                      aria-label="Hapus banner"
                      className="rounded-md bg-rose-500/10 p-1.5 text-rose-300 hover:bg-rose-500/20"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
              {dbBanners.length === 0 && (
                <p className="py-10 text-center text-xs text-white/45">
                  Saat ini beranda memakai 2 banner bawaan. Tambahkan banner di
                  sebelah kiri untuk menggantinya secara dinamis.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 6: USERS & ADMIN SECURITY */}
      {tab === "users" && (
        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="rounded-2xl border border-white/10 bg-surface p-6 lg:col-span-7">
            <h2 className="flex items-center gap-2 font-display text-lg font-bold text-white">
              <Users className="h-5 w-5 text-accent" />
              Daftar Pengguna ({dbProfiles.length})
            </h2>
            <p className="mt-1 text-xs text-white/55">
              Kamu dapat mempromosikan akun email pribadimu menjadi admin agar
              bisa mengelola DiKOMIK kapan saja.
            </p>

            <div className="mt-4 space-y-2.5">
              {dbProfiles.map((p) => {
                const isSelf = p.id === user.id;
                return (
                  <div
                    key={p.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-sm font-semibold text-white">
                          {p.display_name}
                        </p>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                            p.role === "admin"
                              ? "bg-amber-400/20 text-amber-300"
                              : "bg-white/10 text-white/60"
                          }`}
                        >
                          {p.role}
                        </span>
                        {isSelf && (
                          <span className="text-[11px] text-accent">
                            (Kamu)
                          </span>
                        )}
                      </div>
                      <p className="truncate text-xs text-white/50">
                        {p.email ?? "-"}
                      </p>
                    </div>

                    {!isSelf && (
                      <button
                        type="button"
                        onClick={() =>
                          handleSetUserRole(
                            p,
                            p.role === "admin" ? "user" : "admin"
                          )
                        }
                        className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                          p.role === "admin"
                            ? "border border-rose-500/30 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20"
                            : "bg-accent/15 text-accent hover:bg-accent/25"
                        }`}
                      >
                        {p.role === "admin"
                          ? "Cabut Admin"
                          : "Jadikan Admin"}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Change Admin Password */}
          <form
            onSubmit={handleChangePassword}
            className="h-fit space-y-4 rounded-2xl border border-white/10 bg-surface p-6 lg:col-span-5"
          >
            <h2 className="flex items-center gap-2 font-display text-lg font-bold text-white">
              <KeyRound className="h-5 w-5 text-accent" />
              Ganti Kata Sandi Admin
            </h2>
            <p className="text-xs text-white/55">
              Demi keamanan, disarankan segera mengganti kata sandi bawaan akun
              admin setelah pertama kali masuk.
            </p>

            <div>
              <label className="mb-1 block text-xs font-medium text-white/70">
                Kata Sandi Baru
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimal 6 karakter"
                className="w-full rounded-lg border border-white/10 bg-white/5 px-3.5 py-2.5 text-sm text-white focus:border-accent focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-white/70">
                Ulangi Kata Sandi Baru
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Ketik ulang kata sandi baru"
                className="w-full rounded-lg border border-white/10 bg-white/5 px-3.5 py-2.5 text-sm text-white focus:border-accent focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={savingPassword}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-accent py-2.5 text-sm font-semibold text-background hover:opacity-90 disabled:opacity-50"
            >
              <CheckCircle2 className="h-4 w-4" />
              {savingPassword ? "Menyimpan..." : "Simpan Kata Sandi Baru"}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
