"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, RotateCcw } from "lucide-react";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("DiKOMIK Error:", error);
  }, [error]);

  return (
    <div className="page-content flex min-h-[65vh] flex-col items-center justify-center py-16 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-500/15 text-rose-400">
        <AlertTriangle className="h-7 w-7" />
      </div>
      <h1 className="mt-4 font-display text-2xl font-bold text-white">
        Terjadi Kesalahan Tak Terduga
      </h1>
      <p className="mt-2 max-w-md text-sm text-white/60">
        Maaf, terjadi gangguan saat memuat halaman ini. Silakan coba muat ulang
        atau kembali ke beranda.
      </p>

      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <button
          type="button"
          onClick={reset}
          className="inline-flex items-center gap-2 rounded-lg bg-accent px-5 py-2.5 text-sm font-semibold text-background hover:opacity-90"
        >
          <RotateCcw className="h-4 w-4" />
          Coba Lagi
        </button>
        <Link
          href="/home"
          className="rounded-lg border border-white/15 bg-white/5 px-5 py-2.5 text-sm font-medium text-white hover:bg-white/10"
        >
          Ke Beranda
        </Link>
      </div>
    </div>
  );
}
