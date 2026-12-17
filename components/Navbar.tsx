"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { Menu, Search, Shield, X } from "lucide-react";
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
  const { bookmarks, user, hydrated, catalogComics } = useApp();

  const [isAccountModalOpen, setAccountModalOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [showDropdown, setShowDropdown] = useState(false);
  const searchBoxRef = useRef<HTMLDivElement>(null);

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
    setMobileMenuOpen(false);
    setShowDropdown(false);
  }, [pathname]);

  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      if (
        searchBoxRef.current &&
        !searchBoxRef.current.contains(e.target as Node)
      ) {
        setShowDropdown(false);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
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
                  {link.href === "/library" && hydrated && bookmarks.length > 0 && (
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
            {user?.isAdmin && (
              <Link
                href="/admin"
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                  pathname.startsWith("/admin")
                    ? "border-accent bg-accent text-background"
                    : "border-accent/40 bg-accent/10 text-accent hover:bg-accent/20"
                }`}
              >
                <Shield className="h-3.5 w-3.5" />
                Admin
              </Link>
            )}
          </div>

          {/* Right side: searchbar + account + mobile toggle */}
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
                  onFocus={() => setShowDropdown(true)}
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

            {/* Tombol Akun */}
            <button
              onClick={() => setAccountModalOpen(true)}
              aria-label="Account"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-white transition-opacity hover:opacity-85 focus:outline-none sm:h-11 sm:w-11"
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
              {user?.isAdmin && (
                <Link
                  href="/admin"
                  className={`flex items-center gap-2 rounded-lg px-3 py-2.5 font-comic text-base ${
                    pathname.startsWith("/admin")
                      ? "bg-accent text-background"
                      : "bg-accent/10 text-accent"
                  }`}
                >
                  <Shield className="h-4 w-4" />
                  Dasbor Admin
                </Link>
              )}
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
