"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowRight,
  Bookmark,
  Check,
  Clock,
  HelpCircle,
  LogIn,
  LogOut,
  Menu,
  MessageCircle,
  Pencil,
  Search,
  Shield,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import logoBanner from "@/components/Assets/banner.jpg";
import AccountModal from "@/components/AccountModal";
import { useApp } from "@/components/Providers";

const NAV_LINKS = [
  { label: "Home", href: "/home" },
  { label: "Search", href: "/search" },
  { label: "Library", href: "/library" },
];

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const {
    bookmarks,
    history,
    readChapters,
    user,
    hydrated,
    catalogComics,
    logout,
    updateProfileName,
  } = useApp();

  const [isAccountModalOpen, setAccountModalOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState("");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [showDropdown, setShowDropdown] = useState(false);

  const searchBoxRef = useRef<HTMLDivElement>(null);
  const profileBoxRef = useRef<HTMLDivElement>(null);

  const totalReadChapters = useMemo(
    () =>
      Object.values(readChapters).reduce((acc, list) => acc + list.length, 0),
    [readChapters]
  );

  const suggestions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return catalogComics
      .filter(
        (c) =>
          c.title.toLowerCase().includes(q) ||
          c.altTitle.toLowerCase().includes(q) ||
          c.genres.some((g) => g.toLowerCase().includes(q))
      )
      .slice(0, 5);
  }, [catalogComics, query]);

  useEffect(() => {
    if (user) {
      setNameDraft(user.name);
    }
  }, [user]);

  useEffect(() => {
    setMobileMenuOpen(false);
    setShowDropdown(false);
    setProfileMenuOpen(false);
    setEditingName(false);
  }, [pathname]);

  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      const target = e.target as Node;
      if (searchBoxRef.current && !searchBoxRef.current.contains(target)) {
        setShowDropdown(false);
      }
      if (profileBoxRef.current && !profileBoxRef.current.contains(target)) {
        setProfileMenuOpen(false);
        setEditingName(false);
      }
    }
    function handleEscape(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setShowDropdown(false);
        setProfileMenuOpen(false);
        setEditingName(false);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    window.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      window.removeEventListener("keydown", handleEscape);
    };
  }, []);

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = query.trim();
    setShowDropdown(false);
    setMobileMenuOpen(false);
    router.push(
      trimmed ? `/search?q=${encodeURIComponent(trimmed)}` : "/search"
    );
  }

  return (
    <>
      <nav className="sticky top-0 z-40 w-full border-b border-white/5 bg-background/90 backdrop-blur-md">
        <div className="flex h-16 items-center justify-between gap-4 px-4 sm:px-6 lg:h-[88px] lg:px-page-pad">
          {/* Logo Banner */}
          <Link
            href="/home"
            className="flex h-11 w-[148px] shrink-0 items-center overflow-hidden rounded-md sm:h-[52px] sm:w-[180px]"
          >
            <Image
              src={logoBanner}
              alt="DiKOMIK Logo Banner"
              width={200}
              height={60}
              className="h-full w-full object-contain"
              priority
            />
          </Link>

          {/* Center nav (Desktop) */}
          <div className="hidden items-center gap-10 md:flex">
            {NAV_LINKS.map((link) => {
              const isActive = pathname.startsWith(link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className="relative flex items-center gap-1.5 pb-2 font-comic text-base font-normal text-white transition-opacity hover:opacity-100"
                  style={{ opacity: isActive ? 1 : 0.78 }}
                >
                  <span>{link.label}</span>
                  {link.href === "/library" &&
                    hydrated &&
                    bookmarks.length > 0 && (
                      <span className="rounded-full bg-accent/20 px-1.5 py-0.5 font-body text-[11px] font-semibold text-accent">
                        {bookmarks.length}
                      </span>
                    )}
                  {isActive && (
                    <span className="absolute -bottom-0.5 left-1/2 h-[2px] w-20 -translate-x-1/2 rounded-full bg-accent" />
                  )}
                </Link>
              );
            })}
          </div>

          {/* Right side: searchbar + profile dropdown + mobile toggle */}
          <div className="flex items-center gap-2.5 sm:gap-3">
            {/* Desktop Searchbar */}
            <div ref={searchBoxRef} className="relative hidden md:block">
              <form
                onSubmit={handleSearchSubmit}
                className="flex h-11 w-[240px] items-center justify-between rounded-md border border-white/10 bg-white/5 px-3.5 transition-colors focus-within:border-accent lg:w-[280px]"
              >
                <input
                  type="text"
                  value={query}
                  onFocus={() => {
                    setShowDropdown(true);
                    setProfileMenuOpen(false);
                  }}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setShowDropdown(true);
                  }}
                  placeholder="Cari komik atau genre..."
                  className="w-full bg-transparent font-body text-sm text-white placeholder:text-white/40 focus:outline-none"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery("")}
                    aria-label="Hapus pencarian"
                    className="mr-1.5 text-white/40 hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
                <button
                  type="submit"
                  aria-label="Cari"
                  className="text-white/60 transition-colors hover:text-accent"
                >
                  <Search className="h-4 w-4 shrink-0" />
                </button>
              </form>

              {/* Autocomplete Popover */}
              {showDropdown && query.trim().length > 0 && (
                <div className="absolute right-0 mt-2 w-[320px] overflow-hidden rounded-xl border border-white/10 bg-surface shadow-2xl">
                  {suggestions.length > 0 ? (
                    <div className="divide-y divide-white/5">
                      {suggestions.map((comic) => (
                        <Link
                          key={comic.slug}
                          href={`/comic/${comic.slug}`}
                          onClick={() => setShowDropdown(false)}
                          className="flex items-center gap-3 p-2.5 transition-colors hover:bg-white/5"
                        >
                          <div className="relative h-12 w-9 shrink-0 overflow-hidden rounded bg-white/5">
                            {comic.coverUrl && (
                              <Image
                                src={comic.coverUrl}
                                alt={comic.title}
                                fill
                                sizes="36px"
                                className="object-cover"
                              />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium text-white">
                              {comic.title}
                            </p>
                            <p className="truncate text-xs text-white/50">
                              {comic.type} • {comic.chapters[0]?.chapterLabel}
                            </p>
                          </div>
                        </Link>
                      ))}
                      <button
                        type="button"
                        onClick={handleSearchSubmit}
                        className="w-full bg-white/5 py-2 text-center text-xs font-semibold text-accent hover:bg-white/10"
                      >
                        Lihat semua hasil untuk &ldquo;{query.trim()}&rdquo;
                      </button>
                    </div>
                  ) : (
                    <p className="p-4 text-center text-xs text-white/50">
                      Tidak ditemukan komik untuk &ldquo;{query.trim()}&rdquo;
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Profile Button + Anchored Dropdown Popover */}
            <div ref={profileBoxRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileMenuOpen((v) => !v);
                  setShowDropdown(false);
                }}
                aria-label="Menu Profil"
                aria-expanded={profileMenuOpen}
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white transition-all focus:outline-none sm:h-11 sm:w-11 ${
                  profileMenuOpen
                    ? "ring-2 ring-accent/70"
                    : "hover:opacity-85"
                }`}
              >
                {user ? (
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-accent font-display text-sm font-bold text-background">
                    {user.avatarInitial}
                  </span>
                ) : (
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 24 24"
                    className="h-9 w-9 sm:h-10 sm:w-10"
                  >
                    <path d="M0 0h24v24H0z" fill="none" />
                    <path
                      fill="currentColor"
                      d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10s10-4.48 10-10S17.52 2 12 2m0 4c1.93 0 3.5 1.57 3.5 3.5S13.93 13 12 13s-3.5-1.57-3.5-3.5S10.07 6 12 6m0 14c-2.03 0-4.43-.82-6.14-2.88a9.95 9.95 0 0 1 12.28 0C16.43 19.18 14.03 20 12 20"
                    />
                  </svg>
                )}
              </button>

              {profileMenuOpen && (
                <div className="absolute right-0 mt-3 w-[285px] rounded-2xl border border-white/10 bg-surface p-4 text-white shadow-2xl ring-1 ring-black/40 sm:w-[300px]">
                  {user ? (
                    <div>
                      {/* Logged-in Header */}
                      <div className="flex items-center gap-3 pb-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent font-display text-base font-bold text-background">
                          {user.avatarInitial}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <p className="truncate text-sm font-bold text-white">
                              {user.name}
                            </p>
                            {user.isAdmin && (
                              <span className="rounded bg-amber-400/20 px-1.5 py-0.5 text-[10px] font-bold uppercase text-amber-300">
                                Admin
                              </span>
                            )}
                          </div>
                          <p className="truncate text-xs text-white/50">
                            {user.email}
                          </p>
                        </div>
                      </div>

                      {/* Mini Stats */}
                      <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-white/[0.04] p-2 text-center">
                        <div>
                          <p className="font-display text-sm font-bold text-accent">
                            {bookmarks.length}
                          </p>
                          <p className="text-[10px] text-white/50">Bookmark</p>
                        </div>
                        <div>
                          <p className="font-display text-sm font-bold text-white">
                            {history.length}
                          </p>
                          <p className="text-[10px] text-white/50">Dibaca</p>
                        </div>
                        <div>
                          <p className="font-display text-sm font-bold text-white">
                            {totalReadChapters}
                          </p>
                          <p className="text-[10px] text-white/50">Chapter</p>
                        </div>
                      </div>

                      {/* Admin Highlight CTA (Admin Only) */}
                      {user.isAdmin && (
                        <Link
                          href="/admin"
                          onClick={() => setProfileMenuOpen(false)}
                          className="mt-3 flex w-full items-center justify-between rounded-xl bg-accent px-4 py-3 text-sm font-bold text-background transition-opacity hover:opacity-90"
                        >
                          <span className="inline-flex items-center gap-2.5">
                            <Shield className="h-4 w-4" />
                            Dasbor Admin
                          </span>
                          <ArrowRight className="h-4 w-4" />
                        </Link>
                      )}

                      {/* Inline Edit Name */}
                      {editingName && (
                        <form
                          onSubmit={async (e) => {
                            e.preventDefault();
                            await updateProfileName(nameDraft);
                            setEditingName(false);
                          }}
                          className="mt-3 flex gap-1.5"
                        >
                          <input
                            type="text"
                            value={nameDraft}
                            onChange={(e) => setNameDraft(e.target.value)}
                            placeholder="Nama baru..."
                            className="min-w-0 flex-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs text-white focus:border-accent focus:outline-none"
                          />
                          <button
                            type="submit"
                            className="inline-flex items-center gap-1 rounded-lg bg-accent px-2.5 py-1.5 text-xs font-semibold text-background hover:opacity-90"
                          >
                            <Check className="h-3.5 w-3.5" />
                            Simpan
                          </button>
                        </form>
                      )}

                      {/* Menu Items */}
                      <div className="mt-3 space-y-0.5">
                        <Link
                          href="/library"
                          onClick={() => setProfileMenuOpen(false)}
                          className="flex items-center justify-between rounded-xl px-3 py-2.5 text-sm text-white/85 transition-colors hover:bg-white/5 hover:text-white"
                        >
                          <span className="inline-flex items-center gap-3">
                            <Bookmark className="h-4 w-4 text-white/60" />
                            Library Saya
                          </span>
                          {bookmarks.length > 0 && (
                            <span className="rounded-full bg-accent/20 px-2 py-0.5 text-[11px] font-semibold text-accent">
                              {bookmarks.length}
                            </span>
                          )}
                        </Link>

                        <button
                          type="button"
                          onClick={() => setEditingName((v) => !v)}
                          className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm text-white/85 transition-colors hover:bg-white/5 hover:text-white"
                        >
                          <Pencil className="h-4 w-4 text-white/60" />
                          Ubah Nama Profil
                        </button>

                        <Link
                          href="/about"
                          onClick={() => setProfileMenuOpen(false)}
                          className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-white/85 transition-colors hover:bg-white/5 hover:text-white"
                        >
                          <HelpCircle className="h-4 w-4 text-white/60" />
                          Tentang DiKOMIK
                        </Link>

                        <Link
                          href="/contact"
                          onClick={() => setProfileMenuOpen(false)}
                          className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-white/85 transition-colors hover:bg-white/5 hover:text-white"
                        >
                          <MessageCircle className="h-4 w-4 text-white/60" />
                          Bantuan & Kontak
                        </Link>

                        <div className="my-1.5 border-t border-white/10" />

                        <button
                          type="button"
                          onClick={async () => {
                            await logout();
                            setProfileMenuOpen(false);
                          }}
                          className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm text-rose-300 transition-colors hover:bg-rose-500/15"
                        >
                          <LogOut className="h-4 w-4" />
                          Keluar
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div>
                      {/* Logged-out Popover */}
                      <p className="font-display text-base font-bold text-white">
                        Kamu belum masuk
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-white/55">
                        Masuk atau daftar akun untuk menyimpan daftar favoritmu.
                      </p>

                      <button
                        type="button"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          setAccountModalOpen(true);
                        }}
                        className="mt-4 flex w-full items-center justify-between rounded-xl bg-accent px-4 py-3 text-sm font-bold text-background transition-opacity hover:opacity-90"
                      >
                        <span className="inline-flex items-center gap-2.5">
                          <LogIn className="h-4 w-4" />
                          Masuk
                        </span>
                        <ArrowRight className="h-4 w-4" />
                      </button>

                      <div className="mt-3 space-y-0.5">
                        <Link
                          href="/library"
                          onClick={() => setProfileMenuOpen(false)}
                          className="flex items-center justify-between rounded-xl px-3 py-2.5 text-sm text-white/85 transition-colors hover:bg-white/5 hover:text-white"
                        >
                          <span className="inline-flex items-center gap-3">
                            <Bookmark className="h-4 w-4 text-white/60" />
                            Library
                          </span>
                          {hydrated && bookmarks.length > 0 && (
                            <span className="rounded-full bg-accent/20 px-2 py-0.5 text-[11px] font-semibold text-accent">
                              {bookmarks.length}
                            </span>
                          )}
                        </Link>

                        <Link
                          href="/library"
                          onClick={() => setProfileMenuOpen(false)}
                          className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-white/85 transition-colors hover:bg-white/5 hover:text-white"
                        >
                          <Clock className="h-4 w-4 text-white/60" />
                          Riwayat Baca
                        </Link>

                        <Link
                          href="/about"
                          onClick={() => setProfileMenuOpen(false)}
                          className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-white/85 transition-colors hover:bg-white/5 hover:text-white"
                        >
                          <HelpCircle className="h-4 w-4 text-white/60" />
                          Tentang DiKOMIK
                        </Link>

                        <Link
                          href="/contact"
                          onClick={() => setProfileMenuOpen(false)}
                          className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-white/85 transition-colors hover:bg-white/5 hover:text-white"
                        >
                          <MessageCircle className="h-4 w-4 text-white/60" />
                          Bantuan & Kontak
                        </Link>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Mobile menu toggle */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle Menu"
              className="flex h-10 w-10 items-center justify-center rounded-md border border-white/10 bg-white/5 text-white md:hidden"
            >
              {mobileMenuOpen ? (
                <X className="h-5 w-5" />
              ) : (
                <Menu className="h-5 w-5" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="border-t border-white/10 bg-surface px-4 py-4 md:hidden">
            <form
              onSubmit={handleSearchSubmit}
              className="mb-3 flex h-11 items-center justify-between rounded-md border border-white/10 bg-white/5 px-3.5"
            >
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari komik..."
                className="w-full bg-transparent text-sm text-white placeholder:text-white/40 focus:outline-none"
              />
              <button type="submit" aria-label="Cari">
                <Search className="h-4 w-4 text-white/60" />
              </button>
            </form>

            <div className="flex flex-col gap-1">
              {NAV_LINKS.map((link) => {
                const isActive = pathname.startsWith(link.href);
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    className={`flex items-center justify-between rounded-lg px-3 py-2.5 font-comic text-base ${
                      isActive
                        ? "bg-accent/15 text-accent"
                        : "text-white/80 hover:bg-white/5"
                    }`}
                  >
                    <span>{link.label}</span>
                    {link.href === "/library" &&
                      hydrated &&
                      bookmarks.length > 0 && (
                        <span className="rounded-full bg-accent px-2 py-0.5 font-body text-xs font-semibold text-background">
                          {bookmarks.length}
                        </span>
                      )}
                  </Link>
                );
              })}
            </div>
          </div>
        )}
      </nav>

      <AccountModal
        open={isAccountModalOpen}
        onClose={() => setAccountModalOpen(false)}
      />
    </>
  );
}
