import type { Metadata } from "next";
import Link from "next/link";
import { breadcrumbJsonLd, jsonLdProps, pageMetadata } from "@/lib/seo";
import { GUIDES } from "./guides-data";

export const metadata: Metadata = pageMetadata({ path: "/guides" });
export const dynamic = "force-static";

export default function GuidesPage() {
  return (
    <div className="min-h-dvh bg-canvas text-ink">
      <script {...jsonLdProps(breadcrumbJsonLd([{ name: "Home", path: "/" }, { name: "Guides", path: "/guides" }]))} />
      <header className="border-b border-hairline bg-panel">
        <nav aria-label="Main" className="mx-auto flex h-14 max-w-5xl items-center gap-3 px-4">
          <Link href="/" className="flex items-center gap-2 font-bold tracking-tight">
            <span aria-hidden className="h-2.5 w-2.5 rounded-full bg-success" />
            VibeBridge
          </Link>
          <div className="flex-1" />
          <Link href="/" className="rounded-lg bg-gradient-to-br from-brandHover to-brand px-4 py-2 text-sm font-semibold text-white">
            Start Chat
          </Link>
        </nav>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-10 sm:py-14">
        <h1 className="text-3xl font-extrabold tracking-tight sm:text-5xl">Guides for safer, better random chat</h1>
        <p className="mt-5 max-w-3xl leading-relaxed text-muted sm:text-lg">
          Honest, practical writing on random chat safety, Omegle alternatives, making friends
          online and talking to strangers well. No hype, no fake counters — just what actually helps.
        </p>
        <ul className="mt-10 grid gap-4 sm:grid-cols-2">
          {GUIDES.map((guide) => (
            <li key={guide.slug}>
              <Link
                href={`/guides/${guide.slug}`}
                className="block h-full rounded-2xl border border-hairline bg-panel p-6 hover:border-brand"
              >
                <h2 className="text-lg font-bold leading-snug">{guide.title}</h2>
                <p className="mt-2 text-sm leading-relaxed text-muted">{guide.description}</p>
                <p className="mt-4 text-xs text-muted">
                  VibeBridge Team · Updated {guide.dateModified}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      </main>
      <footer className="border-t border-hairline bg-panel">
        <nav aria-label="Footer" className="mx-auto flex max-w-5xl flex-wrap gap-x-5 gap-y-2 px-4 py-8 text-sm">
          <Link href="/safety" className="text-muted hover:text-ink">Safety</Link>
          <Link href="/omegle-alternative" className="text-muted hover:text-ink">Omegle Alternative</Link>
          <Link href="/random-video-chat" className="text-muted hover:text-ink">Random Video Chat</Link>
          <Link href="/talk-to-strangers" className="text-muted hover:text-ink">Talk to Strangers</Link>
          <Link href="/chat-rooms" className="text-muted hover:text-ink">Chat Rooms</Link>
          <Link href="/privacy" className="text-muted hover:text-ink">Privacy Policy</Link>
          <Link href="/terms" className="text-muted hover:text-ink">Terms of Service</Link>
        </nav>
      </footer>
    </div>
  );
}
