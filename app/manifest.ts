import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "DiKOMIK - Baca Komik Online",
    short_name: "DiKOMIK",
    description:
      "Platform baca Manhwa, Manga, dan Manhua bahasa Indonesia dengan mode Webtoon dan Single Page.",
    start_url: "/home",
    display: "standalone",
    background_color: "#060D0C",
    theme_color: "#1CBA9D",
    icons: [
      {
        src: "/favicon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
    ],
  };
}
