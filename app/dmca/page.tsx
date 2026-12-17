import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Kebijakan DMCA",
  description:
    "Informasi pelaporan hak cipta (DMCA Takedown) untuk konten di DiKOMIK.",
};

export default function DmcaPage() {
  return (
    <div className="page-content pb-14 pt-8">
      <div className="mx-auto max-w-3xl space-y-5 rounded-2xl border border-white/10 bg-surface p-6 sm:p-10">
        <h1 className="font-display text-3xl font-bold text-white">
          Kebijakan Hak Cipta (DMCA)
        </h1>
        <p className="text-sm leading-relaxed text-white/75">
          DiKOMIK menghormati hak kekayaan intelektual para kreator, penerbit,
          dan pemegang hak cipta. Apabila Anda adalah pemilik hak cipta atau
          perwakilan resmi yang menemukan materi yang melanggar hak cipta di
          situs ini, silakan ajukan pemberitahuan penghapusan (DMCA Takedown).
        </p>

        <section className="space-y-2">
          <h2 className="font-display text-lg font-semibold text-accent">
            Informasi yang Perlu Disertakan
          </h2>
          <ul className="list-disc space-y-1.5 pl-5 text-sm text-white/75">
            <li>
              Identitas pelapor dan bukti kepemilikan atau kuasa hukum dari
              pemegang hak cipta.
            </li>
            <li>
              URL spesifik halaman komik atau chapter yang dilaporkan.
            </li>
            <li>
              Alamat email aktif dan nomor kontak yang dapat dihubungi untuk
              tindak lanjut.
            </li>
            <li>
              Pernyataan itikad baik bahwa penggunaan materi tersebut tidak
              diizinkan oleh pemilik hak cipta.
            </li>
          </ul>
        </section>

        <p className="text-sm leading-relaxed text-white/75">
          Permohonan valid akan diproses maksimal dalam 2×24 jam hari kerja.
          Kirim laporan Anda melalui halaman{" "}
          <Link href="/contact" className="font-semibold text-accent underline">
            Kontak Kami
          </Link>{" "}
          atau email resmi redaksi di{" "}
          <span className="font-semibold text-white">dmca@dikomik.id</span>.
        </p>
      </div>
    </div>
  );
}
