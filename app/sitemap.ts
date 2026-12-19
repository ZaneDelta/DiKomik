import type { MetadataRoute } from "next";
import { fetchCatalogComics } from "@/lib/comics-db";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  const staticRoutes = [
    "/home",
    "/search",
    "/library",
    "/about",
    "/dmca",
    "/privacy",
    "/contact",
  ].map((route) => ({
    url: `${siteUrl}${route}`,
    lastModified: new Date("2026-12-16"),
    changeFrequency: "daily" as const,
    priority: route === "/home" ? 1 : 0.7,
  }));

  const comics = await fetchCatalogComics();
  const comicRoutes = comics.map((comic) => ({
    url: `${siteUrl}/comic/${comic.slug}`,
    lastModified: new Date(comic.updatedAt),
    changeFrequency: "weekly" as const,
    priority: 0.8,
  }));

  return [...staticRoutes, ...comicRoutes];
}
