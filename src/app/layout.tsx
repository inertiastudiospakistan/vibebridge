import type { Metadata, Viewport } from "next";
import "./globals.css";
import { defaultMetadata, jsonLdProps, organizationJsonLd, softwareApplicationJsonLd, webSiteJsonLd } from "@/lib/seo";
import ServiceWorkerRegister from "@/components/ServiceWorkerRegister";
import PageviewBeacon from "@/components/PageviewBeacon";
import { Bricolage_Grotesque, Figtree } from "next/font/google";

// NextRando brand fonts (docs/nextrando-brand.md §5). next/font self-hosts
// at build time; system fallbacks in globals.css cover any fetch failure
// at runtime. display:swap so chat text never blocks on the webfont.
const bricolage = Bricolage_Grotesque({ subsets: ["latin"], weight: ["600", "700", "800"], variable: "--font-bricolage", display: "swap" });
const figtree = Figtree({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-figtree", display: "swap" });

export const metadata: Metadata = {
  ...defaultMetadata,
  // PWA: manifest.ts serves /manifest.webmanifest; link it explicitly too.
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "NextRando",
    statusBarStyle: "default"
  },
  icons: {
    icon: [
      { url: "/brand/favicon.svg", type: "image/svg+xml" },
      { url: "/brand/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/brand/icon-512.png", sizes: "512x512", type: "image/png" }
    ],
    apple: [{ url: "/brand/apple-touch-icon.png", sizes: "180x180", type: "image/png" }]
  }
};

export const viewport: Viewport = {
  // Shuffle Violet; matches manifest theme_color.
  themeColor: "#5A32F4",
  width: "device-width",
  initialScale: 1,
  // Let the app draw under notches/home indicator; pair with the vb-safe-*
  // helpers in globals.css. No maximumScale: pinch-zoom stays available.
  viewportFit: "cover"
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${bricolage.variable} ${figtree.variable}`}>
      <body>
        <script {...jsonLdProps(organizationJsonLd())} />
        <script {...jsonLdProps(webSiteJsonLd())} />
        <script {...jsonLdProps(softwareApplicationJsonLd())} />
        {children}
        <ServiceWorkerRegister />
        <PageviewBeacon />
      </body>
    </html>
  );
}
