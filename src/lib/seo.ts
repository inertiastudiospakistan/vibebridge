import type { Metadata } from "next";

// Single source of truth for SEO: metadata, canonicals, hreflang, robots,
// sitemap registry and JSON-LD builders. Every indexable route gets its
// metadata from pageMetadata() — no hand-rolled tags per page (docs/14 §2.2).
// Copy rule: marketing text stays non-sexual and safety-led. No adult-rating
// meta (SafeSearch would filter every page), no fake counters, 18+ stated
// plainly in copy and enforced by the age gate in the app.

export const SITE_NAME = "VibeBridge";

export function siteUrl(): string {
  const raw = process.env.NEXT_PUBLIC_APP_URL || "https://vibebridge.app";
  return raw.replace(/\/+$/, "");
}

export function absoluteUrl(path: string): string {
  return `${siteUrl()}${path.startsWith("/") ? path : `/${path}`}`;
}

export interface RouteEntry {
  path: string;
  title: string;
  description: string;
  priority: number;
  changeFrequency: "daily" | "weekly" | "monthly";
  /** hreflang alternates for this route, e.g. { "ur-PK": "/pk" } */
  languages?: Record<string, string>;
}

// Indexable route registry — sitemap.ts is generated from this list only.
// App/admin/api routes are deliberately absent (robots-disallowed + noindex).
export const ROUTES: RouteEntry[] = [
  {
    path: "/",
    title: "Talk to Strangers Online — Free Random Chat, No Sign-Up",
    description:
      "VibeBridge is free random chat for adults: instant text, photo and video chat with age, gender and location filters. No sign-up, moderated, 18+ only.",
    priority: 1,
    changeFrequency: "weekly"
  },
  {
    path: "/omegle-alternative",
    title: "Best Omegle Alternative in 2026 — Safer, No Sign-Up",
    description:
      "Omegle shut down in 2023. VibeBridge is a moderated Omegle alternative with no sign-up, working filters, text-first chat and friends you can keep. 18+.",
    priority: 0.9,
    changeFrequency: "weekly"
  },
  {
    path: "/no-signup-chat",
    title: "Random Chat With No Sign-Up — Talk to Strangers Instantly",
    description:
      "Start chatting with strangers in seconds — no account, no email, no app download. Optional sign-up only if you want to keep friends. Adults 18+.",
    priority: 0.9,
    changeFrequency: "weekly"
  },
  {
    path: "/text-chat",
    title: "Anonymous Text Chat With Strangers — No Camera Needed",
    description:
      "Text-first random chat: meet people without turning your camera on. Filters, photo sharing, voice notes and one-tap block/report. Moderated, 18+.",
    priority: 0.8,
    changeFrequency: "weekly"
  },
  {
    path: "/make-friends-online",
    title: "Make Friends Online — From Random Chat to Real Friends",
    description:
      "Most random chat is disposable. On VibeBridge a good conversation becomes a friend thread you keep. Free, no sign-up to start, adults 18+.",
    priority: 0.8,
    changeFrequency: "weekly"
  },
  {
    path: "/safety",
    title: "Safety on VibeBridge — Moderated Random Chat for Adults",
    description:
      "How VibeBridge keeps random chat safer: 18+ age gate, silent risk scoring, blurred photos, one-tap block/report and human moderation. Read before you chat.",
    priority: 0.8,
    changeFrequency: "monthly"
  },
  {
    path: "/pro",
    title: "VibeBridge Pro — Priority Matching and Bigger Photo Uploads",
    description:
      "Pro adds priority matching, exact filters, 15MB photos and saved history. Pay in Pakistan with JazzCash/Easypaisa passes or internationally by card.",
    priority: 0.7,
    changeFrequency: "monthly"
  },
  {
    path: "/pk",
    title: "Random Chat Pakistan — Ajnabi Se Baat, Bina Sign-Up",
    description:
      "Pakistan ke liye random chat: ajnabi se baat karein bina sign-up, Urdu/Roman Urdu support, JazzCash/Easypaisa Pro passes, slow internet par bhi smooth. 18+.",
    priority: 0.9,
    changeFrequency: "weekly",
    languages: { en: "/pk", "ur-PK": "/pk" }
  },
  {
    path: "/guides",
    title: "Guides — Safer, Better Random Chat",
    description:
      "Honest guides on random chat safety, Omegle alternatives, making friends online and chatting in Pakistan — written by the VibeBridge team.",
    priority: 0.6,
    changeFrequency: "weekly"
  },
  {
    path: "/privacy",
    title: "Privacy Policy",
    description:
      "What VibeBridge collects, what it never collects, how long chats and photos are kept, and how to export or delete your data.",
    priority: 0.3,
    changeFrequency: "monthly"
  },
  {
    path: "/terms",
    title: "Terms of Service",
    description:
      "The rules for using VibeBridge: adults 18+ only, respectful behaviour, moderation, Pro passes, refunds and account responsibilities.",
    priority: 0.3,
    changeFrequency: "monthly"
  }
];

export function routeEntry(path: string): RouteEntry | undefined {
  return ROUTES.find((route) => route.path === path);
}

export interface PageMetadataInput {
  path: string;
  title?: string;
  description?: string;
  /** BCP-47 locale for og:locale; "ur_PK" for Urdu pages. */
  locale?: string;
  noindex?: boolean;
  languages?: Record<string, string>;
}

export function pageMetadata(input: PageMetadataInput): Metadata {
  const entry = routeEntry(input.path);
  const title = input.title ?? entry?.title ?? SITE_NAME;
  const description = input.description ?? entry?.description ?? "";
  const canonical = absoluteUrl(input.path);
  const languages = input.languages ?? entry?.languages;
  return {
    title,
    description,
    alternates: {
      canonical,
      ...(languages
        ? {
            languages: Object.fromEntries(
              Object.entries(languages).map(([lang, path]) => [lang, absoluteUrl(path)])
            )
          }
        : {})
    },
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      title: `${title} | ${SITE_NAME}`,
      description,
      url: canonical,
      locale: input.locale ?? "en_US"
    },
    twitter: {
      card: "summary_large_image",
      title: `${title} | ${SITE_NAME}`,
      description
    },
    robots: input.noindex
      ? { index: false, follow: false }
      : { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large" } }
  };
}

export const defaultMetadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: {
    default: "Talk to Strangers Online — Free Random Chat, No Sign-Up | VibeBridge",
    template: "%s | VibeBridge"
  },
  description:
    "VibeBridge is free random chat for adults: instant text, photo and video chat with age, gender and location filters. No sign-up, moderated, 18+ only.",
  applicationName: SITE_NAME,
  alternates: {
    canonical: absoluteUrl("/"),
    languages: { en: absoluteUrl("/"), "ur-PK": absoluteUrl("/pk"), "x-default": absoluteUrl("/") }
  },
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    title: "Talk to Strangers Online — Free Random Chat, No Sign-Up | VibeBridge",
    description:
      "Instant random chat with filters, photo sharing and 1:1 video. No sign-up, moderated, adults 18+ only.",
    url: absoluteUrl("/"),
    locale: "en_US"
  },
  twitter: {
    card: "summary_large_image",
    title: "Talk to Strangers Online — Free Random Chat, No Sign-Up | VibeBridge",
    description:
      "Instant random chat with filters, photo sharing and 1:1 video. No sign-up, moderated, adults 18+ only."
  },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large" } },
  verification: {
    // Set GOOGLE_SITE_VERIFICATION / BING_SITE_VERIFICATION in env; DNS
    // verification of the domain property is preferred (docs/14 §5).
    google: process.env.GOOGLE_SITE_VERIFICATION || undefined,
    other: process.env.BING_SITE_VERIFICATION ? { "msvalidate.01": process.env.BING_SITE_VERIFICATION } : undefined
  }
};

// ------------------------------------------------------------- JSON-LD ---
// Builders only — pages render them server-side. Schema must match visible
// copy exactly (FAQ) and real prices (offers) or it is worse than none.

export function organizationJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: SITE_NAME,
    url: absoluteUrl("/"),
    logo: absoluteUrl("/opengraph-image"),
    description: "Moderated random chat for adults — no sign-up, text-first, keep the friends you make."
  };
}

export function webSiteJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: SITE_NAME,
    url: absoluteUrl("/"),
    inLanguage: ["en", "ur-PK"]
  };
}

export function webApplicationJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: SITE_NAME,
    url: absoluteUrl("/"),
    applicationCategory: "SocialNetworkingApplication",
    operatingSystem: "Web",
    browserRequirements: "Requires JavaScript. Camera/microphone only for optional video calls.",
    offers: [
      { "@type": "Offer", name: "Free", price: "0", priceCurrency: "USD" },
      { "@type": "Offer", name: "Pro 30-day pass (Pakistan)", price: "399", priceCurrency: "PKR" },
      { "@type": "Offer", name: "Pro monthly (international)", price: "6.99", priceCurrency: "USD" }
    ]
  };
}

export interface FaqItem {
  question: string;
  answer: string;
}

export function faqPageJsonLd(items: FaqItem[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: { "@type": "Answer", text: item.answer }
    }))
  };
}

export function breadcrumbJsonLd(trail: Array<{ name: string; path: string }>) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: trail.map((crumb, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: crumb.name,
      item: absoluteUrl(crumb.path)
    }))
  };
}

export function articleJsonLd(input: {
  path: string;
  headline: string;
  description: string;
  datePublished: string;
  dateModified: string;
  authorName?: string;
}) {
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: input.headline,
    description: input.description,
    mainEntityOfPage: absoluteUrl(input.path),
    datePublished: input.datePublished,
    dateModified: input.dateModified,
    author: { "@type": "Organization", name: input.authorName ?? "VibeBridge Team" },
    publisher: { "@type": "Organization", name: SITE_NAME, url: absoluteUrl("/") }
  };
}

/** Render helper: <script {...jsonLdProps(builder())} /> in server components. */
export function jsonLdProps(data: unknown) {
  return {
    type: "application/ld+json",
    dangerouslySetInnerHTML: { __html: JSON.stringify(data).replace(/</g, "\\u003c") }
  } as const;
}
