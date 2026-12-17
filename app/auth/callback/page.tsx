"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { CheckCircle2, RefreshCw, AlertCircle } from "lucide-react";
import Link from "next/link";
import { getSupabaseClient } from "@/lib/supabase";
import { useApp } from "@/components/Providers";

function AuthCallbackInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { showToast } = useApp();
  const [status, setStatus] = useState<"loading" | "success" | "error">(
    "loading"
  );
  const [message, setMessage] = useState("Memverifikasi akun kamu...");

  useEffect(() => {
    const code = searchParams.get("code");
    const errDesc = searchParams.get("error_description");
    const client = getSupabaseClient();

    if (errDesc) {
      setStatus("error");
      setMessage(errDesc);
      return;
    }

    if (!client) {
      setStatus("error");
      setMessage("Layanan verifikasi akun sedang tidak tersedia.");
      return;
    }

    async function completeAuth() {
      if (code && client) {
        const { error } = await client.auth.exchangeCodeForSession(code);
        if (error) {
          setStatus("error");
          setMessage(error.message);
          return;
        }
      }
      setStatus("success");
      setMessage("Verifikasi berhasil! Mengalihkan ke Beranda...");
      showToast("Akun berhasil diverifikasi dan masuk!", "success");
      setTimeout(() => router.replace("/home"), 1200);
    }

    completeAuth();
  }, [router, searchParams, showToast]);

  return (
    <div className="page-content flex min-h-[60vh] items-center justify-center py-16">
      <div className="w-full max-w-md rounded-2xl border border-white/10 bg-surface p-8 text-center">
        {status === "loading" && (
          <RefreshCw className="mx-auto h-10 w-10 animate-spin text-accent" />
        )}
        {status === "success" && (
          <CheckCircle2 className="mx-auto h-10 w-10 text-accent" />
        )}
        {status === "error" && (
          <AlertCircle className="mx-auto h-10 w-10 text-rose-400" />
        )}

        <h1 className="mt-4 font-display text-xl font-bold text-white">
          Autentikasi DiKOMIK
        </h1>
        <p className="mt-2 text-sm text-white/70">{message}</p>

        {status === "error" && (
          <Link
            href="/home"
            className="mt-6 inline-block rounded-lg bg-accent px-5 py-2.5 text-sm font-semibold text-background hover:opacity-90"
          >
            Kembali ke Home
          </Link>
        )}
      </div>
    </div>
  );
}

export default function AuthCallbackPage() {
  return (
    <Suspense
      fallback={
        <div className="page-content py-16 text-center text-sm text-white/60">
          Memproses autentikasi...
        </div>
      }
    >
      <AuthCallbackInner />
    </Suspense>
  );
}
