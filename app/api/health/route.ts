import { NextResponse } from "next/server";
import { isCloudinaryServerConfigured } from "@/cloudinary";
import { fetchCatalogComics } from "@/lib/comics-db";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

export async function GET() {
  const cloudinaryConfigured = isCloudinaryServerConfigured();
  let supabaseDatabaseReachable = false;
  let supabaseHint: string | undefined;

  if (isSupabaseConfigured) {
    try {
      const client = getSupabaseClient();
      if (client) {
        const { error } = await client
          .from("profiles")
          .select("id", { count: "exact", head: true });
        if (!error) {
          supabaseDatabaseReachable = true;
        } else {
          supabaseHint =
            "Koneksi Supabase aktif, namun tabel belum dibuat. Jalankan supabase/schema.sql di SQL Editor.";
        }
      }
    } catch {
      supabaseHint = "Gagal menghubungi database Supabase.";
    }
  }

  const comics = await fetchCatalogComics();

  return NextResponse.json({
    status: "ok",
    service: "DiKOMIK",
    timestamp: new Date().toISOString(),
    totalComics: comics.length,
    integrations: {
      supabaseConfigured: isSupabaseConfigured,
      supabaseDatabaseReachable,
      supabaseHint,
      cloudinaryConfigured,
    },
  });
}
