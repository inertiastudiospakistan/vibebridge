import { describe, expect, it } from "vitest";
import {
  ROUTES,
  absoluteUrl,
  articleJsonLd,
  breadcrumbJsonLd,
  faqPageJsonLd,
  organizationJsonLd,
  pageMetadata,
  webApplicationJsonLd,
  webSiteJsonLd
} from "@/lib/seo";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import { GUIDES } from "@/app/guides/guides-data";

describe("SEO route registry", () => {
  it("has unique paths, titles and descriptions within length budgets", () => {
    const paths = ROUTES.map((r) => r.path);
    expect(new Set(paths).size).toBe(paths.length);
    const titles = ROUTES.map((r) => r.title);
    expect(new Set(titles).size).toBe(titles.length);
    for (const route of ROUTES) {
      expect(route.title.length, route.path).toBeLessThanOrEqual(70);
      expect(route.description.length, route.path).toBeGreaterThanOrEqual(80);
      expect(route.description.length, route.path).toBeLessThanOrEqual(180);
      expect(route.path.startsWith("/admin")).toBe(false);
      expect(route.path.startsWith("/api")).toBe(false);
    }
  });

  it("keeps marketing copy non-sexual and 18+ explicit", () => {
    const banned = /\b(hookup|sext|nude|adult chat|girls waiting)\b/i;
    for (const route of ROUTES) {
      expect(banned.test(`${route.title} ${route.description}`), route.path).toBe(false);
    }
  });
});

describe("pageMetadata", () => {
  it("builds canonical, OG, Twitter and indexable robots", () => {
    const meta = pageMetadata({ path: "/safety" });
    expect(meta.alternates?.canonical).toBe(absoluteUrl("/safety"));
    expect(meta.openGraph?.title).toContain("VibeBridge");
    expect((meta.twitter as { card?: string } | null)?.card).toBe("summary_large_image");
    expect(meta.robots).toMatchObject({ index: true, follow: true });
  });

  it("supports noindex for app surfaces and en-only hreflang alternates", () => {
    const meta = pageMetadata({ path: "/chat-rooms" });
    const languages = (meta.alternates?.languages ?? {}) as Record<string, string>;
    expect(languages["en"]).toBe(absoluteUrl("/chat-rooms"));
    expect(languages["x-default"]).toBe(absoluteUrl("/chat-rooms"));
    expect(Object.keys(languages)).not.toContain("ur-PK");
    expect(ROUTES.map((r) => r.path)).not.toContain("/pk");
    for (const p of ["/random-video-chat", "/talk-to-strangers", "/chat-rooms"]) {
      expect(ROUTES.map((r) => r.path)).toContain(p);
    }
    const noindex = pageMetadata({ path: "/chat", noindex: true });
    expect(noindex.robots).toMatchObject({ index: false, follow: false });
  });
});

describe("robots + sitemap", () => {
  it("disallows admin/api/app and declares the sitemap", () => {
    const result = robots();
    const rules = Array.isArray(result.rules) ? result.rules : [result.rules];
    const disallowed = rules.flatMap((rule) =>
      Array.isArray(rule.disallow) ? rule.disallow : rule.disallow ? [rule.disallow] : []
    );
    expect(disallowed).toContain("/admin");
    expect(disallowed).toContain("/api/");
    expect(result.sitemap).toBe(absoluteUrl("/sitemap.xml"));
  });

  it("sitemap contains every registry route + guide, nothing private", () => {
    const entries = sitemap();
    const urls = entries.map((entry) => entry.url);
    for (const route of ROUTES) expect(urls).toContain(absoluteUrl(route.path));
    for (const guide of GUIDES) expect(urls).toContain(absoluteUrl(`/guides/${guide.slug}`));
    for (const url of urls) {
      expect(url).not.toContain("/admin");
      expect(url).not.toContain("/api/");
    }
  });
});

describe("JSON-LD builders", () => {
  it("produce schema.org shapes with absolute URLs", () => {
    expect(organizationJsonLd()["@type"]).toBe("Organization");
    expect(webSiteJsonLd().inLanguage).toBe("en");
    const app = webApplicationJsonLd();
    expect(app.applicationCategory).toBe("SocialNetworkingApplication");
    expect(app.offers.every((offer) => offer.priceCurrency === "USD")).toBe(true);
  });

  it("FAQ schema mirrors the supplied Q&A exactly", () => {
    const items = [{ question: "Is it free?", answer: "Yes." }];
    const schema = faqPageJsonLd(items);
    expect(schema.mainEntity[0].name).toBe("Is it free?");
    expect(schema.mainEntity[0].acceptedAnswer.text).toBe("Yes.");
  });

  it("breadcrumb and article schemas are well-formed", () => {
    const crumbs = breadcrumbJsonLd([
      { name: "Home", path: "/" },
      { name: "Guides", path: "/guides" }
    ]);
    expect(crumbs.itemListElement[1].position).toBe(2);
    expect(crumbs.itemListElement[1].item).toBe(absoluteUrl("/guides"));
    const article = articleJsonLd({
      path: "/guides/x",
      headline: "X",
      description: "Y",
      datePublished: "2026-12-24",
      dateModified: "2026-12-24"
    });
    expect(article["@type"]).toBe("Article");
    expect(article.mainEntityOfPage).toBe(absoluteUrl("/guides/x"));
  });
});

describe("guides content", () => {
  it("ships 4 launch guides with unique slugs and real sections", () => {
    expect(GUIDES.length).toBeGreaterThanOrEqual(4);
    expect(new Set(GUIDES.map((g) => g.slug)).size).toBe(GUIDES.length);
    for (const guide of GUIDES) {
      expect(guide.sections.length).toBeGreaterThanOrEqual(3);
      expect(guide.faqs.length).toBeGreaterThanOrEqual(1);
    }
  });
});
