import { NextResponse } from "next/server";
import { getAllComics } from "@/lib/comics";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export async function GET() {
  const cloudinaryConfigured = Boolean(
    process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME
  );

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

  return NextResponse.json({
    status: "ok",
    service: "DiKOMIK",
    timestamp: new Date().toISOString(),
    totalComics: getAllComics().length,
    integrations: {
      supabaseConfigured: isSupabaseConfigured,
      supabaseDatabaseReachable,
      supabaseHint,
      cloudinaryConfigured,
    },
  });
}
