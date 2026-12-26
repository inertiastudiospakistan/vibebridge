import type { Metadata } from "next";

// Single source of truth for SEO: metadata, canonicals, hreflang, robots,
// sitemap registry and JSON-LD builders. Every indexable route gets its
// metadata from pageMetadata() — no hand-rolled tags per page (docs/14 §2.2).
// Copy rule: marketing text stays non-sexual and safety-led. No adult-rating
// meta (SafeSearch would filter every page), no fake counters, 18+ stated
// plainly in copy and enforced by the age gate in the app.

export const SITE_NAME = "NextRando";

export function siteUrl(): string {
  // Canonical origin: env-ready for a future custom domain; until one is
  // set, the live Render URL is the canonical — never an unowned domain.
  const raw = process.env.NEXT_PUBLIC_APP_URL || "https://vibebridge.onrender.com";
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
  /** hreflang alternates for this route; English-only site, so en + x-default. */
  languages?: Record<string, string>;
}

// Indexable route registry — sitemap.ts is generated from this list only.
// App/admin/api routes are deliberately absent (robots-disallowed + noindex).
export const ROUTES: RouteEntry[] = [
  {
    path: "/",
    title: "Talk to Strangers Online — Free Random Chat, No Sign-Up",
    description:
      "Hit Next. Meet someone new. NextRando is free random chat for adults: instant text, photo and video chat with filters. No sign-up, moderated, 18+ only.",
    priority: 1,
    changeFrequency: "weekly"
  },
  {
    path: "/omegle-alternative",
    title: "Best Omegle Alternative in 2026 — Safer, No Sign-Up",
    description:
      "Omegle shut down in 2023. NextRando is a moderated Omegle alternative with no sign-up, working filters, text-first chat and friends you can keep. 18+.",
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
      "Most random chat is disposable. On NextRando a good conversation becomes a friend thread you keep. Free, no sign-up to start, adults 18+.",
    priority: 0.8,
    changeFrequency: "weekly"
  },
  {
    path: "/random-video-chat",
    title: "Random Video Chat With Strangers — Text First, Then Video",
    description:
      "Random video chat the safer way: start with text, move to 1:1 video only when both of you choose it. No sign-up, moderated, adults 18+ only.",
    priority: 0.85,
    changeFrequency: "weekly"
  },
  {
    path: "/talk-to-strangers",
    title: "Talk to Strangers Online — Free, Anonymous, Moderated",
    description:
      "Talk to strangers online for free: anonymous text chat, optional voice and video, age and country filters, one-tap block and report. Adults 18+.",
    priority: 0.85,
    changeFrequency: "weekly"
  },
  {
    path: "/chat-rooms",
    title: "Group Chat Rooms — Drop In and Talk With People Worldwide",
    description:
      "Open group chat rooms for adults: drop into a live room, meet people from anywhere, or start your own. No sign-up to join, moderated, 18+ only.",
    priority: 0.8,
    changeFrequency: "weekly"
  },
  {
    path: "/safety",
    title: "Safety on NextRando — Moderated Random Chat for Adults",
    description:
      "How NextRando keeps random chat safer: 18+ age gate, silent risk scoring, blurred photos, one-tap block/report and human moderation. Read before you chat.",
    priority: 0.8,
    changeFrequency: "monthly"
  },
  {
    path: "/pro",
    title: "NextRando Pro — Priority Matching and Bigger Photo Uploads",
    description:
      "Pro adds priority matching, exact filters, 15MB photos and saved history for a $4.99 7-day, $9.99 30-day or $19.99 90-day pass in USD. Safety is always free.",
    priority: 0.7,
    changeFrequency: "monthly"
  },
  {
    path: "/guides",
    title: "Guides — Safer, Better Random Chat",
    description:
      "Honest guides on random chat safety, Omegle alternatives, talking to strangers and making friends online — written by the NextRando team.",
    priority: 0.6,
    changeFrequency: "weekly"
  },
  {
    path: "/privacy",
    title: "Privacy Policy",
    description:
      "What NextRando collects, what it never collects, how long chats and photos are kept, and how to export or delete your data.",
    priority: 0.3,
    changeFrequency: "monthly"
  },
  {
    path: "/terms",
    title: "Terms of Service",
    description:
      "The rules for using NextRando: adults 18+ only, respectful behaviour, moderation, Pro passes, refunds and account responsibilities.",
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
  /** BCP-47 locale for og:locale; the site is English-only (en_US). */
  locale?: string;
  noindex?: boolean;
  languages?: Record<string, string>;
}

export function pageMetadata(input: PageMetadataInput): Metadata {
  const entry = routeEntry(input.path);
  const title = input.title ?? entry?.title ?? SITE_NAME;
  const description = input.description ?? entry?.description ?? "";
  const canonical = absoluteUrl(input.path);
  const languages = input.languages ?? entry?.languages ?? { en: input.path, "x-default": input.path };
  return {
    title,
    description,
    alternates: {
      canonical,
      languages: Object.fromEntries(
        Object.entries(languages).map(([lang, path]) => [lang, absoluteUrl(path)])
      )
    },
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      title: `${title} | ${SITE_NAME}`,
      description,
      url: canonical,
      locale: input.locale ?? "en_US",
      images: [{ url: absoluteUrl("/brand/og-image.png"), width: 1200, height: 630, alt: `${SITE_NAME} — talk to strangers online, no sign-up, moderated, 18+` }]
    },
    twitter: {
      card: "summary_large_image",
      title: `${title} | ${SITE_NAME}`,
      description,
      images: [absoluteUrl("/brand/og-image.png")]
    },
    robots: input.noindex
      ? { index: false, follow: false }
      : { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large" } }
  };
}

export const defaultMetadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: {
    default: "Talk to Strangers Online — Free Random Chat, No Sign-Up | NextRando",
    template: "%s | NextRando"
  },
  description:
    "NextRando is free random chat for adults: instant text, photo and video chat with age, gender and location filters. No sign-up, moderated, 18+ only.",
  applicationName: SITE_NAME,
  alternates: {
    canonical: absoluteUrl("/"),
    languages: { en: absoluteUrl("/"), "x-default": absoluteUrl("/") }
  },
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    title: "Talk to Strangers Online — Free Random Chat, No Sign-Up | NextRando",
    description:
      "Instant random chat with filters, photo sharing and 1:1 video. No sign-up, moderated, adults 18+ only.",
    url: absoluteUrl("/"),
    locale: "en_US",
    images: [{ url: absoluteUrl("/brand/og-image.png"), width: 1200, height: 630, alt: "NextRando — talk to strangers online, no sign-up, moderated, 18+" }]
  },
  twitter: {
    card: "summary_large_image",
    title: "Talk to Strangers Online — Free Random Chat, No Sign-Up | NextRando",
    description:
      "Instant random chat with filters, photo sharing and 1:1 video. No sign-up, moderated, adults 18+ only.",
    images: [absoluteUrl("/brand/og-image.png")]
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
    logo: absoluteUrl("/brand/logo.png"),
    description: "Hit Next. Meet someone new. Moderated random chat for adults — no sign-up, text-first, keep the friends you make."
  };
}

export function webSiteJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: SITE_NAME,
    url: absoluteUrl("/"),
    inLanguage: "en"
  };
}

/** SoftwareApplication view of the same app (schema.org allows both types). */
export function softwareApplicationJsonLd() {
  return { ...webApplicationJsonLd(), "@type": "SoftwareApplication" };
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
      { "@type": "Offer", name: "Pro 30-Day Pass", price: "9.99", priceCurrency: "USD" },
      { "@type": "Offer", name: "Pro 90-Day Pass", price: "19.99", priceCurrency: "USD" }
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
    author: { "@type": "Organization", name: input.authorName ?? "NextRando Team" },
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
