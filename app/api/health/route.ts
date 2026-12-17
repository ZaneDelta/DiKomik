import { NextResponse } from "next/server";
import { getAllComics } from "@/lib/comics";
import { isSupabaseConfigured } from "@/lib/supabase";

export async function GET() {
  const cloudinaryConfigured = Boolean(
    process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME
  );

  return NextResponse.json({
    status: "ok",
    service: "DiKOMIK",
    timestamp: new Date().toISOString(),
    totalComics: getAllComics().length,
    integrations: {
      supabaseConfigured: isSupabaseConfigured,
      cloudinaryConfigured,
    },
  });
}
