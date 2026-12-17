import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import {
  configureCloudinary,
  extractCloudinaryPublicId,
  getCloudinaryServerConfig,
  isCloudinaryServerConfigured,
} from "@/cloudinary";

export const dynamic = "force-dynamic";

async function verifyAdminRequest(request: NextRequest): Promise<{
  ok: boolean;
  status?: number;
  error?: string;
}> {
  const authHeader = request.headers.get("authorization") ?? "";
  const token = authHeader.startsWith("Bearer ")
    ? authHeader.slice(7).trim()
    : "";

  if (!token) {
    return { ok: false, status: 401, error: "Token autentikasi tidak ditemukan." };
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
  const supabaseKey =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    "";

  if (!supabaseUrl || !supabaseKey) {
    return { ok: false, status: 503, error: "Supabase belum dikonfigurasi." };
  }

  const client = createClient(supabaseUrl, supabaseKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data, error } = await client.auth.getUser(token);
  if (error || !data.user) {
    return { ok: false, status: 401, error: "Sesi tidak valid atau kedaluwarsa." };
  }

  if (data.user.app_metadata?.role !== "admin") {
    return {
      ok: false,
      status: 403,
      error: "Akses ditolak: hanya admin yang dapat mengunggah halaman komik.",
    };
  }

  return { ok: true };
}

function sanitizeFolder(raw: unknown): string {
  const base = typeof raw === "string" ? raw.trim() : "";
  const cleaned = base
    .replace(/[^a-zA-Z0-9/_-]/g, "")
    .replace(/\/+/g, "/")
    .replace(/^\/|\/$/g, "");

  if (cleaned.startsWith("dikomik/chapters/")) {
    return cleaned;
  }
  return "dikomik/chapters/general";
}

export async function GET(request: NextRequest) {
  const auth = await verifyAdminRequest(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { cloudName } = getCloudinaryServerConfig();
  return NextResponse.json({
    configured: isCloudinaryServerConfigured(),
    cloudName: isCloudinaryServerConfigured() ? cloudName : null,
  });
}

export async function POST(request: NextRequest) {
  const auth = await verifyAdminRequest(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  if (!isCloudinaryServerConfigured()) {
    return NextResponse.json(
      {
        error:
          "Cloudinary belum dikonfigurasi di server. Tambahkan CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, dan CLOUDINARY_API_SECRET di Environment Variables Vercel.",
      },
      { status: 503 }
    );
  }

  let body: { folder?: string } = {};
  try {
    body = (await request.json()) as { folder?: string };
  } catch {
    body = {};
  }

  const folder = sanitizeFolder(body.folder);
  const timestamp = Math.floor(Date.now() / 1000);
  const { cloudName, apiKey, apiSecret } = getCloudinaryServerConfig();
  const cld = configureCloudinary();

  const signature = cld.utils.api_sign_request(
    { folder, timestamp },
    apiSecret
  );

  return NextResponse.json({
    cloudName,
    apiKey,
    timestamp,
    signature,
    folder,
  });
}

export async function DELETE(request: NextRequest) {
  const auth = await verifyAdminRequest(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  if (!isCloudinaryServerConfigured()) {
    return NextResponse.json({ deleted: 0 });
  }

  let body: { urls?: string[] } = {};
  try {
    body = (await request.json()) as { urls?: string[] };
  } catch {
    return NextResponse.json({ deleted: 0 });
  }

  const urls = Array.isArray(body.urls) ? body.urls : [];
  const publicIds = urls
    .map((u) => extractCloudinaryPublicId(u))
    .filter((id): id is string => Boolean(id && id.startsWith("dikomik/")));

  if (publicIds.length === 0) {
    return NextResponse.json({ deleted: 0 });
  }

  try {
    const cld = configureCloudinary();
    await cld.api.delete_resources(publicIds, { resource_type: "image" });
    return NextResponse.json({ deleted: publicIds.length });
  } catch {
    return NextResponse.json({ deleted: 0 });
  }
}
