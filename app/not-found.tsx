import Link from "next/link";
import { Compass, Home } from "lucide-react";

export default function NotFound() {
  return (
    <div className="page-content flex min-h-[65vh] flex-col items-center justify-center py-16 text-center">
      <p className="font-display text-6xl font-bold text-accent sm:text-7xl">
        404
      </p>
      <h1 className="mt-3 font-display text-2xl font-bold text-white sm:text-3xl">
        Halaman Tidak Ditemukan
      </h1>
      <p className="mt-2 max-w-md text-sm text-white/60">
        Komik atau chapter yang kamu cari mungkin sudah dipindahkan atau URL
        yang dimasukkan tidak valid.
      </p>

      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link
          href="/home"
          className="inline-flex items-center gap-2 rounded-lg bg-accent px-5 py-2.5 text-sm font-semibold text-background hover:opacity-90"
        >
          <Home className="h-4 w-4" />
          Kembali ke Home
        </Link>
        <Link
          href="/search"
          className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-white/5 px-5 py-2.5 text-sm font-medium text-white hover:bg-white/10"
        >
          <Compass className="h-4 w-4 text-accent" />
          Jelajahi Komik
        </Link>
      </div>
    </div>
  );
}
