"use client";

import { useState } from "react";
import { CheckCircle2, Mail, MessageSquarePlus, Send } from "lucide-react";
import { useApp } from "@/components/Providers";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";

export default function ContactPage() {
  const { showToast } = useApp();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [topic, setTopic] = useState("request");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !message.trim()) {
      showToast("Mohon lengkapi semua kolom wajib.", "error");
      return;
    }

    setSubmitting(true);
    const client = getSupabaseClient();
    if (isSupabaseConfigured && client) {
      const { error } = await client.from("contact_messages").insert({
        name: name.trim(),
        email: email.trim(),
        topic,
        message: message.trim(),
      });
      if (error) {
        setSubmitting(false);
        showToast("Gagal mengirim pesan. Coba lagi sebentar lagi.", "error");
        return;
      }
    }
    setSubmitting(false);

    setSent(true);
    showToast("Pesan berhasil dikirim! Terima kasih atas masukannya.", "success");
    setName("");
    setEmail("");
    setMessage("");
  }

  return (
    <div className="page-content pb-14 pt-8">
      <div className="mx-auto grid max-w-4xl grid-cols-1 gap-6 md:grid-cols-12">
        <div className="rounded-2xl border border-white/10 bg-surface p-6 md:col-span-5">
          <h1 className="font-display text-2xl font-bold text-white">
            Hubungi DiKOMIK
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-white/65">
            Punya request judul komik baru, menemukan chapter rusak, atau ingin
            bekerja sama pemasangan iklan? Kirim pesan melalui formulir ini.
          </p>

          <div className="mt-6 space-y-4 text-sm">
            <div className="flex items-start gap-3">
              <Mail className="mt-0.5 h-5 w-5 shrink-0 text-accent" />
              <div>
                <p className="font-semibold text-white">Email Redaksi</p>
                <p className="text-white/60">halo@dikomik.id</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <MessageSquarePlus className="mt-0.5 h-5 w-5 shrink-0 text-accent" />
              <div>
                <p className="font-semibold text-white">Request & Lapor Bug</p>
                <p className="text-white/60">
                  Sertakan judul komik dan nomor chapter agar cepat ditangani.
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-surface p-6 md:col-span-7">
          {sent ? (
            <div className="flex h-full flex-col items-center justify-center py-10 text-center">
              <CheckCircle2 className="h-12 w-12 text-accent" />
              <h2 className="mt-4 font-display text-xl font-bold text-white">
                Pesan Terkirim!
              </h2>
              <p className="mt-1 max-w-sm text-sm text-white/65">
                Terima kasih telah menghubungi tim DiKOMIK. Kami akan meninjau
                pesanmu secepatnya.
              </p>
              <button
                type="button"
                onClick={() => setSent(false)}
                className="mt-5 rounded-lg bg-accent px-5 py-2.5 text-sm font-semibold text-background hover:opacity-90"
              >
                Kirim Pesan Lain
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-white/70">
                    Nama Lengkap *
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Nama kamu"
                    className="w-full rounded-lg border border-white/10 bg-white/5 px-3.5 py-2.5 text-sm text-white placeholder:text-white/40 focus:border-accent focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-white/70">
                    Email *
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nama@email.com"
                    className="w-full rounded-lg border border-white/10 bg-white/5 px-3.5 py-2.5 text-sm text-white placeholder:text-white/40 focus:border-accent focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-white/70">
                  Topik Pesan
                </label>
                <select
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  className="w-full rounded-lg border border-white/10 bg-background px-3.5 py-2.5 text-sm text-white focus:border-accent focus:outline-none"
                >
                  <option value="request">Request Komik Baru</option>
                  <option value="bug">Laporan Halaman / Chapter Rusak</option>
                  <option value="ads">Kerja Sama & Iklan</option>
                  <option value="dmca">Laporan Hak Cipta (DMCA)</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-white/70">
                  Pesan *
                </label>
                <textarea
                  rows={4}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Tulis detail pesanmu di sini..."
                  className="w-full rounded-lg border border-white/10 bg-white/5 px-3.5 py-2.5 text-sm text-white placeholder:text-white/40 focus:border-accent focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-accent px-5 py-2.5 text-sm font-semibold text-background hover:opacity-90 disabled:opacity-50"
              >
                <Send className="h-4 w-4" />
                {submitting ? "Mengirim..." : "Kirim Pesan"}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
