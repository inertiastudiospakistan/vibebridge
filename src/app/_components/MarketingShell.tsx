import Link from "next/link";
import { faqPageJsonLd, jsonLdProps, webApplicationJsonLd, type FaqItem } from "@/lib/seo";

// Shared server-rendered shell for every indexable marketing/legal page:
// landmarks, one h1 (passed in), internal-linking footer, FAQ with schema
// that matches the visible copy exactly. NextRando tokens only.
const FOOTER_LINKS: Array<{ href: string; label: string }> = [
  { href: "/", label: "Start Chat" },
  { href: "/omegle-alternative", label: "Omegle Alternative" },
  { href: "/no-signup-chat", label: "No Sign-Up Chat" },
  { href: "/text-chat", label: "Text Chat" },
  { href: "/make-friends-online", label: "Make Friends Online" },
  { href: "/safety", label: "Safety" },
  { href: "/pro", label: "NextRando Pro" },
  { href: "/random-video-chat", label: "Random Video Chat" },
  { href: "/talk-to-strangers", label: "Talk to Strangers" },
  { href: "/chat-rooms", label: "Anonymous Chat Rooms, No Registration" },
  { href: "/meetme-alternative", label: "MeetMe Alternative" },
  { href: "/chat-when-bored", label: "Chat When Bored" },
  { href: "/guides", label: "Guides" },
  { href: "/privacy", label: "Privacy Policy" },
  { href: "/terms", label: "Terms of Service" }
];

export interface MarketingSection {
  heading: string;
  body: string[];
  bullets?: string[];
  steps?: string[];
}

export interface RelatedLink { href: string; label: string }

export default function MarketingShell({
  h1,
  intro,
  sections,
  faqs,
  related,
  updated = "28 December 2026",
  ctaLabel = "Start Chat — it's free"
}: {
  h1: string;
  intro: string;
  sections: MarketingSection[];
  faqs?: FaqItem[];
  related?: RelatedLink[];
  updated?: string;
  ctaLabel?: string;
}) {
  return (
    <div className="min-h-dvh bg-canvas text-ink">
      <header className="border-b border-hairline bg-panel">
        <nav aria-label="Main" className="mx-auto flex h-14 max-w-5xl items-center gap-3 px-4">
          <Link href="/" className="flex items-center gap-2 font-bold tracking-tight" aria-label="NextRando home">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/logo-mark.svg" alt="" aria-hidden width={30} height={30} className="shrink-0" />
            <span className="font-display text-[19px] font-extrabold">Next<span className="text-brand">Rando</span></span>
          </Link>
          <span className="hidden rounded-full bg-surface px-2 py-1 text-xs text-muted sm:inline">18+ · Moderated</span>
          <div className="flex-1" />
          <Link href="/safety" className="hidden text-sm text-muted hover:text-ink sm:inline">Safety</Link>
          <Link href="/pro" className="hidden text-sm text-muted hover:text-ink sm:inline">Pro</Link>
          <Link
            href="/?start=any"
            className="rounded-lg bg-gradient-to-br from-brandHover to-brand px-4 py-2 text-sm font-semibold text-white"
          >
            Start Chat
          </Link>
        </nav>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-10 sm:py-14">
        <h1 className="max-w-3xl text-3xl font-extrabold leading-tight tracking-tight sm:text-5xl">{h1}</h1>
        <p className="mt-5 max-w-3xl text-base leading-relaxed text-muted sm:text-lg">{intro}</p>
        <p className="mt-3 text-sm text-muted">Updated {updated}</p>
        <script {...jsonLdProps(webApplicationJsonLd())} />
        <div className="mt-7 flex flex-wrap items-center gap-3">
          <Link
            href="/?start=any"
            className="rounded-xl bg-gradient-to-br from-brandHover to-brand px-6 py-3 font-semibold text-white"
          >
            {ctaLabel}
          </Link>
          <Link href="/safety" className="rounded-xl border border-hairline bg-surface px-6 py-3 font-medium">
            How safety works
          </Link>
          <span className="text-sm text-muted">No account needed · Adults 18+ only</span>
        </div>

        {sections.map((section) => (
          <section key={section.heading} className="mt-12 max-w-3xl">
            <h2 className="text-2xl font-bold tracking-tight">{section.heading}</h2>
            {section.body.map((paragraph) => (
              <p key={paragraph.slice(0, 40)} className="mt-3 leading-relaxed text-muted">{paragraph}</p>
            ))}
            {section.steps && (
              <ol className="mt-4 list-decimal space-y-2 pl-6">
                {section.steps.map((step) => (
                  <li key={step.slice(0, 40)} className="leading-relaxed text-muted">{step}</li>
                ))}
              </ol>
            )}
            {section.bullets && (
              <ul className="mt-4 space-y-2">
                {section.bullets.map((bullet) => (
                  <li key={bullet.slice(0, 40)} className="flex gap-2 leading-relaxed text-muted">
                    <span aria-hidden className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-success" />
                    <span>{bullet}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))}

        {related && related.length > 0 && (
          <nav aria-label="Related ways to chat" className="mt-14 max-w-3xl">
            <h2 className="text-2xl font-bold tracking-tight">More ways to chat</h2>
            <ul className="mt-4 space-y-2">
              {related.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="font-medium text-brand hover:underline">{link.label}</Link>
                </li>
              ))}
            </ul>
          </nav>
        )}

        {faqs && faqs.length > 0 && (
          <section className="mt-14 max-w-3xl" aria-label="Frequently asked questions">
            <script {...jsonLdProps(faqPageJsonLd(faqs))} />
            <h2 className="text-2xl font-bold tracking-tight">Frequently asked questions</h2>
            <dl className="mt-5 space-y-5">
              {faqs.map((faq) => (
                <div key={faq.question} className="rounded-xl border border-hairline bg-panel p-5">
                  <dt className="font-semibold">{faq.question}</dt>
                  <dd className="mt-2 leading-relaxed text-muted">{faq.answer}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}
      </main>

      <footer className="border-t border-hairline bg-panel">
        <nav aria-label="Footer" className="mx-auto max-w-5xl px-4 py-8">
          <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
            {FOOTER_LINKS.map((link) => (
              <li key={link.href}>
                <Link href={link.href} className="text-muted hover:text-ink">{link.label}</Link>
              </li>
            ))}
          </ul>
          <p className="mt-5 text-xs leading-relaxed text-muted">
            Moderated and adults-only. NextRando is a moderated
            social chat service for adults aged 18 and over. It is not
            affiliated with Omegle or any other chat service named on this site for comparison.
          </p>
        </nav>
      </footer>
    </div>
  );
}
