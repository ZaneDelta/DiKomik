import type { Metadata } from "next";
import { Suspense } from "react";
import SearchClient from "@/components/SearchClient";

export const metadata: Metadata = {
  title: "Cari & Filter Komik",
  description:
    "Cari komik berdasarkan judul, kategori Project/Mirror/OneShot, tipe Manhwa/Manga/Manhua, dan genre di DiKOMIK.",
};

export default function SearchPage() {
  return (
    <Suspense
      fallback={
        <div className="page-content py-12 text-sm text-white/60">
          Memuat halaman pencarian...
        </div>
      }
    >
      <SearchClient />
    </Suspense>
  );
}
