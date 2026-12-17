import type { Metadata } from "next";
import Link from "next/link";
import { BookOpen, Layers, ShieldCheck, Zap } from "lucide-react";

export const metadata: Metadata = {
  title: "Tentang DiKOMIK",
  description:
    "Mengenal DiKOMIK, platform baca Manhwa, Manga, dan Manhua online berbahasa Indonesia.",
};

export default function AboutPage() {
  return (
    <div className="page-content pb-14 pt-8">
      <div className="mx-auto max-w-4xl rounded-2xl border border-white/10 bg-surface p-6 sm:p-10">
        <span className="inline-block rounded-full bg-accent/15 px-3 py-1 text-xs font-semibold text-accent">
          Tentang Kami
        </span>
        <h1 className="mt-3 font-display text-3xl font-bold text-white sm:text-4xl">
          Baca Komik Nyaman Tanpa Gangguan di DiKOMIK
        </h1>
        <p className="mt-4 leading-relaxed text-white/75">
          DiKOMIK hadir sebagai platform baca komik online modern untuk
          komunitas pembaca Manhwa, Manga, dan Manhua berbahasa Indonesia.
          Dirancang dengan tampilan gelap yang ramah mata, navigasi cepat, dan
          dukungan penuh untuk perangkat seluler maupun desktop.
        </p>

        <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-white/10 bg-white/[0.03] p-5">
            <Zap className="h-6 w-6 text-accent" />
            <h2 className="mt-3 font-display text-lg font-semibold text-white">
              Cepat & Responsif
            </h2>
            <p className="mt-1.5 text-sm text-white/65">
              Pemuatan halaman bertahap serta mode Webtoon dan Satu Halaman yang
              dapat disesuaikan lebarnya.
            </p>
          </div>
          <div className="rounded-xl border border-white/10 bg-white/[0.03] p-5">
            <BookOpen className="h-6 w-6 text-accent" />
            <h2 className="mt-3 font-display text-lg font-semibold text-white">
              Bookmark & Riwayat Otomatis
            </h2>
            <p className="mt-1.5 text-sm text-white/65">
              Progres halaman terakhir tersimpan otomatis sehingga kamu bisa
              melanjutkan baca kapan saja.
            </p>
          </div>
          <div className="rounded-xl border border-white/10 bg-white/[0.03] p-5">
            <Layers className="h-6 w-6 text-accent" />
            <h2 className="mt-3 font-display text-lg font-semibold text-white">
              Katalog Terkurasi
            </h2>
            <p className="mt-1.5 text-sm text-white/65">
              Tersedia kategori Project, Mirror, dan OneShot dengan pencarian
              berbasis genre, tipe, dan status.
            </p>
          </div>
          <div className="rounded-xl border border-white/10 bg-white/[0.03] p-5">
            <ShieldCheck className="h-6 w-6 text-accent" />
            <h2 className="mt-3 font-display text-lg font-semibold text-white">
              Tersimpan Aman di Akunmu
            </h2>
            <p className="mt-1.5 text-sm text-white/65">
              Daftar favorit dan riwayat bacamu tersimpan otomatis di akun agar
              tetap aman meski berganti perangkat.
            </p>
          </div>
        </div>

        <div className="mt-8 flex flex-wrap gap-3">
          <Link
            href="/home"
            className="rounded-lg bg-accent px-5 py-2.5 text-sm font-semibold text-background hover:opacity-90"
          >
            Mulai Membaca
          </Link>
          <Link
            href="/contact"
            className="rounded-lg border border-white/15 bg-white/5 px-5 py-2.5 text-sm font-medium text-white hover:bg-white/10"
          >
            Hubungi Tim DiKOMIK
          </Link>
        </div>
      </div>
    </div>
  );
}
