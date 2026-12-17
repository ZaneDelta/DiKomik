"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Bookmark,
  BookOpen,
  Check,
  Cloud,
  HardDrive,
  LogOut,
  User as UserIcon,
  X,
} from "lucide-react";
import { useApp } from "@/components/Providers";
import { isSupabaseConfigured } from "@/lib/supabase";

interface AccountModalProps {
  open: boolean;
  onClose: () => void;
}

export default function AccountModal({ open, onClose }: AccountModalProps) {
  const {
    user,
    bookmarks,
    history,
    readChapters,
    loginLocal,
    loginSupabase,
    registerSupabase,
    logout,
    updateProfileName,
  } = useApp();

  const [tab, setTab] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [editName, setEditName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (user) {
      setEditName(user.name);
    }
  }, [user]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const totalReadChapters = Object.values(readChapters).reduce(
    (acc, list) => acc + list.length,
    0
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!isSupabaseConfigured) {
      const displayName =
        name.trim() || email.split("@")[0] || "Pembaca DiKOMIK";
      loginLocal(displayName, email || "pembaca@dikomik.local");
      onClose();
      return;
    }

    if (!email.trim() || !password.trim()) {
      setError("Email dan kata sandi wajib diisi.");
      return;
    }

    setSubmitting(true);
    const result =
      tab === "login"
        ? await loginSupabase(email.trim(), password)
        : await registerSupabase(
            name.trim() || email.split("@")[0],
            email.trim(),
            password
          );
    setSubmitting(false);

    if (result.error) {
      setError(result.error);
      return;
    }
    onClose();
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Akun Pembaca"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl border border-white/10 bg-surface p-6 text-white shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent/15 text-accent">
              <UserIcon className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-semibold leading-tight">
                {user ? "Profil Pembaca" : "Akun DiKOMIK"}
              </h2>
              <p className="text-xs text-white/50">
                {isSupabaseConfigured
                  ? "Sinkronisasi Cloud Supabase Aktif"
                  : "Mode Penyimpanan Lokal Browser"}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            aria-label="Tutup modal akun"
            className="rounded-lg p-1.5 text-white/60 transition-colors hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {user ? (
          <div className="mt-5 space-y-5">
            {/* User Card */}
            <div className="flex items-center gap-3.5 rounded-xl bg-white/5 p-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-accent font-display text-xl font-bold text-background">
                {user.avatarInitial}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold text-white">{user.name}</p>
                <p className="truncate text-xs text-white/50">{user.email}</p>
                <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-accent/15 px-2 py-0.5 text-[11px] font-medium text-accent">
                  {user.mode === "supabase" ? (
                    <>
                      <Cloud className="h-3 w-3" /> Cloud Sync
                    </>
                  ) : (
                    <>
                      <HardDrive className="h-3 w-3" /> Profil Lokal
                    </>
                  )}
                </span>
              </div>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="rounded-xl bg-white/5 p-3">
                <p className="font-display text-xl font-bold text-accent">
                  {bookmarks.length}
                </p>
                <p className="mt-0.5 text-xs text-white/60">Bookmark</p>
              </div>
              <div className="rounded-xl bg-white/5 p-3">
                <p className="font-display text-xl font-bold text-white">
                  {history.length}
                </p>
                <p className="mt-0.5 text-xs text-white/60">Komik Dibaca</p>
              </div>
              <div className="rounded-xl bg-white/5 p-3">
                <p className="font-display text-xl font-bold text-white">
                  {totalReadChapters}
                </p>
                <p className="mt-0.5 text-xs text-white/60">Chapter</p>
              </div>
            </div>

            {/* Edit Name */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                updateProfileName(editName);
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                placeholder="Ubah nama tampilan..."
                className="flex-1 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white placeholder:text-white/40 focus:border-accent focus:outline-none"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-3 py-2 text-sm font-medium text-white transition-colors hover:bg-white/15"
              >
                <Check className="h-4 w-4 text-accent" />
                Simpan
              </button>
            </form>

            {/* Quick actions */}
            <div className="flex gap-3 pt-1">
              <Link
                href="/library"
                onClick={onClose}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-background transition-opacity hover:opacity-90"
              >
                <Bookmark className="h-4 w-4" />
                Buka Library
              </Link>
              <button
                onClick={() => {
                  logout();
                  onClose();
                }}
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-white/10 bg-white/5 px-4 py-2.5 text-sm font-medium text-white/80 transition-colors hover:bg-rose-500/15 hover:text-rose-300"
              >
                <LogOut className="h-4 w-4" />
                Keluar
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-5 space-y-4">
            {/* Mode info */}
            <div className="rounded-xl border border-accent/20 bg-accent/10 p-3 text-xs leading-relaxed text-white/80">
              {isSupabaseConfigured
                ? "Masuk atau daftar untuk menyinkronkan bookmark dan riwayat baca di semua perangkat."
                : "Bookmark dan riwayat bacamu tersimpan otomatis di browser ini. Masuk dengan profil lokal untuk memberi nama pada komentarmu."}
            </div>

            {isSupabaseConfigured && (
              <div className="grid grid-cols-2 gap-2 rounded-lg bg-white/5 p-1">
                <button
                  type="button"
                  onClick={() => {
                    setTab("login");
                    setError(null);
                  }}
                  className={`rounded-md py-1.5 text-sm font-medium transition-colors ${
                    tab === "login"
                      ? "bg-accent text-background"
                      : "text-white/70 hover:text-white"
                  }`}
                >
                  Masuk
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTab("register");
                    setError(null);
                  }}
                  className={`rounded-md py-1.5 text-sm font-medium transition-colors ${
                    tab === "register"
                      ? "bg-accent text-background"
                      : "text-white/70 hover:text-white"
                  }`}
                >
                  Daftar
                </button>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3">
              {(tab === "register" || !isSupabaseConfigured) && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-white/70">
                    Nama Pembaca
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Contoh: ArkaKomik"
                    className="w-full rounded-lg border border-white/10 bg-white/5 px-3.5 py-2.5 text-sm text-white placeholder:text-white/40 focus:border-accent focus:outline-none"
                  />
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-medium text-white/70">
                  Email {!isSupabaseConfigured && "(Opsional)"}
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@email.com"
                  className="w-full rounded-lg border border-white/10 bg-white/5 px-3.5 py-2.5 text-sm text-white placeholder:text-white/40 focus:border-accent focus:outline-none"
                />
              </div>

              {isSupabaseConfigured && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-white/70">
                    Kata Sandi
                  </label>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimal 6 karakter"
                    className="w-full rounded-lg border border-white/10 bg-white/5 px-3.5 py-2.5 text-sm text-white placeholder:text-white/40 focus:border-accent focus:outline-none"
                  />
                </div>
              )}

              {error && (
                <p className="rounded-lg bg-rose-500/15 px-3 py-2 text-xs text-rose-300">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-lg bg-accent py-2.5 text-sm font-semibold text-background transition-opacity hover:opacity-90 disabled:opacity-50"
              >
                {submitting
                  ? "Memproses..."
                  : isSupabaseConfigured
                  ? tab === "login"
                    ? "Masuk Sekarang"
                    : "Buat Akun"
                  : "Mulai Membaca dengan Profil"}
              </button>
            </form>

            {!isSupabaseConfigured && (
              <button
                type="button"
                onClick={() => {
                  loginLocal("Pembaca Tamu");
                  onClose();
                }}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-white/10 bg-white/5 py-2.5 text-sm font-medium text-white/80 transition-colors hover:bg-white/10"
              >
                <BookOpen className="h-4 w-4 text-accent" />
                Lanjut sebagai Pembaca Tamu
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
