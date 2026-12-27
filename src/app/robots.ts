import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/seo";

// Crawl budget goes to marketing/content pages. App, admin and API surfaces
// are disallowed here AND noindexed in metadata where they can be linked.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/admin", "/api/", "/chat$", "/chat/", "/account", "/auth/", "/not-available"]
      }
    ],
    sitemap: absoluteUrl("/sitemap.xml")
  };
}
