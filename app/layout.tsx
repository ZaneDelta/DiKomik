import type { Metadata, Viewport } from "next";
import { Chakra_Petch, Manrope } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/Providers";
import SiteShell from "@/components/SiteShell";

const chakraPetch = Chakra_Petch({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-display",
  display: "swap",
});

const manrope = Manrope({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-body",
  display: "swap",
});

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "DiKOMIK - Baca Komik, Manhwa, Manga & Manhua Online",
    template: "%s | DiKOMIK",
  },
  description:
    "Platform baca komik online bahasa Indonesia untuk Manhwa, Manga, dan Manhua dengan mode Webtoon, bookmark, serta riwayat baca otomatis.",
  keywords: [
    "baca komik",
    "komik online",
    "manhwa",
    "manga",
    "manhua",
    "webtoon",
    "dikomik",
  ],
  openGraph: {
    type: "website",
    locale: "id_ID",
    siteName: "DiKOMIK",
    title: "DiKOMIK - Baca Komik Online",
    description:
      "Baca Manhwa, Manga, dan Manhua terbaru dengan nyaman di DiKOMIK.",
    images: ["/favicon.svg"],
  },
  twitter: {
    card: "summary_large_image",
    title: "DiKOMIK - Baca Komik Online",
    description:
      "Platform baca komik online bahasa Indonesia dengan mode Webtoon dan Single Page.",
  },
  icons: {
    icon: "/favicon.svg",
  },
};

export const viewport: Viewport = {
  themeColor: "#060D0C",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="id"
      className={`${chakraPetch.variable} ${manrope.variable}`}
    >
      <body>
        <Providers>
          <SiteShell>{children}</SiteShell>
        </Providers>
      </body>
    </html>
  );
}
