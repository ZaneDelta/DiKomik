import { NextRequest } from "next/server";
import { createClient } from "@supabase/supabase-js";

export async function verifyAdminRequest(request: NextRequest): Promise<{
  ok: boolean;
  status?: number;
  error?: string;
}> {
  const authHeader = request.headers.get("authorization") ?? "";
  const token = authHeader.startsWith("Bearer ")
    ? authHeader.slice(7).trim()
    : "";

  if (!token) {
    return {
      ok: false,
      status: 401,
      error: "Token autentikasi tidak ditemukan.",
    };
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
    return {
      ok: false,
      status: 401,
      error: "Sesi tidak valid atau kedaluwarsa.",
    };
  }

  if (data.user.app_metadata?.role !== "admin") {
    return {
      ok: false,
      status: 403,
      error: "Akses ditolak: hanya admin yang dapat melakukan aksi ini.",
    };
  }

  return { ok: true };
}
