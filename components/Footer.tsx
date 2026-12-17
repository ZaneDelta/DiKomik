import Image from "next/image";
import Link from "next/link";
import logoBanner from "@/components/Assets/banner.jpg";

export default function Footer() {
  return (
    <footer className="mt-16 border-t border-white/10 py-8">
      <div className="flex flex-col items-center justify-between gap-6 md:flex-row">
        {/* Logo + Tagline */}
        <div className="flex flex-col items-center gap-2 md:items-start">
          <Link
            href="/home"
            className="h-[52px] w-[180px] overflow-hidden rounded-md"
          >
            <Image
              src={logoBanner}
              alt="DiKOMIK Logo Banner"
              width={200}
              height={60}
              className="h-full w-full object-contain"
            />
          </Link>
          <p className="max-w-xs text-center font-body text-xs text-white/50 md:text-left">
            Platform baca Manhwa, Manga, dan Manhua bahasa Indonesia yang cepat,
            nyaman, dan responsif.
          </p>
        </div>

        {/* Navigation Links */}
        <div className="flex flex-wrap items-center justify-center gap-x-8 gap-y-3 text-sm">
          <div className="flex items-center gap-5">
            <Link
              href="/home"
              className="text-white/70 transition-colors hover:text-accent"
            >
              Home
            </Link>
            <Link
              href="/search"
              className="text-white/70 transition-colors hover:text-accent"
            >
              Search
            </Link>
            <Link
              href="/library"
              className="text-white/70 transition-colors hover:text-accent"
            >
              Library
            </Link>
          </div>
          <span className="hidden h-4 w-px bg-white/15 sm:inline-block" />
          <div className="flex items-center gap-5">
            <Link
              href="/about"
              className="text-white/70 transition-colors hover:text-accent"
            >
              Tentang
            </Link>
            <Link
              href="/dmca"
              className="text-white/70 transition-colors hover:text-accent"
            >
              DMCA
            </Link>
            <Link
              href="/privacy"
              className="text-white/70 transition-colors hover:text-accent"
            >
              Privasi
            </Link>
            <Link
              href="/contact"
              className="text-white/70 transition-colors hover:text-accent"
            >
              Kontak
            </Link>
          </div>
        </div>
      </div>

      <p className="mt-6 text-center font-body text-xs text-white/40">
        © 2026 DiKOMIK. All Rights Reserved.
      </p>
    </footer>
  );
}
