import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Kebijakan Privasi",
  description:
    "Penjelasan mengenai data yang disimpan dan privasi pengguna di DiKOMIK.",
};

export default function PrivacyPage() {
  return (
    <div className="page-content pb-14 pt-8">
      <div className="mx-auto max-w-3xl space-y-5 rounded-2xl border border-white/10 bg-surface p-6 sm:p-10">
        <h1 className="font-display text-3xl font-bold text-white">
          Kebijakan Privasi
        </h1>
        <p className="text-sm leading-relaxed text-white/75">
          Privasi pembaca adalah prioritas kami. DiKOMIK dirancang agar dapat
          digunakan langsung tanpa mewajibkan pendaftaran akun.
        </p>

        <section className="space-y-2">
          <h2 className="font-display text-lg font-semibold text-accent">
            1. Penyimpanan Lokal Browser (Local Storage)
          </h2>
          <p className="text-sm leading-relaxed text-white/75">
            Daftar bookmark, riwayat baca, preferensi lebar/mode reader, rating,
            dan komentar lokal disimpan secara langsung di browser perangkat
            Anda. Anda dapat mengekspor atau menghapus data tersebut kapan saja
            melalui halaman Library.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-lg font-semibold text-accent">
            2. Akun & Autentikasi Opsional
          </h2>
          <p className="text-sm leading-relaxed text-white/75">
            Apabila fitur sinkronisasi cloud diaktifkan melalui Supabase, alamat
            email dan nama tampilan hanya digunakan untuk autentikasi dan
            menyinkronkan bookmark antar perangkat. Kami tidak menjual atau
            membagikan data pribadi kepada pihak ketiga.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-lg font-semibold text-accent">
            3. Perubahan Kebijakan
          </h2>
          <p className="text-sm leading-relaxed text-white/75">
            Pembaruan kebijakan privasi akan ditampilkan di halaman ini dengan
            tanggal berlaku terbaru. Terakhir diperbarui: Desember 2026.
          </p>
        </section>
      </div>
    </div>
  );
}
