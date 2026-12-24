import type { MetadataRoute } from "next";
import { ROUTES, absoluteUrl } from "@/lib/seo";
import { GUIDES } from "./guides/guides-data";

// Generated from the SEO route registry — a page enters the sitemap only by
// being added to ROUTES (or GUIDES) after passing the quality gates in
// docs/14 §2.9. No app/admin/api URLs, ever.
export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const pages: MetadataRoute.Sitemap = ROUTES.map((route) => ({
    url: absoluteUrl(route.path),
    lastModified: now,
    changeFrequency: route.changeFrequency,
    priority: route.priority,
    ...(route.languages
      ? {
          alternates: {
            languages: Object.fromEntries(
              Object.entries(route.languages).map(([lang, path]) => [lang, absoluteUrl(path)])
            )
          }
        }
      : {})
  }));
  const guides: MetadataRoute.Sitemap = GUIDES.map((guide) => ({
    url: absoluteUrl(`/guides/${guide.slug}`),
    lastModified: new Date(guide.dateModified),
    changeFrequency: "monthly",
    priority: 0.6
  }));
  return [...pages, ...guides];
}
