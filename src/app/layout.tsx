import type { Metadata, Viewport } from "next";
import "./globals.css";
import { defaultMetadata, jsonLdProps, organizationJsonLd, softwareApplicationJsonLd, webSiteJsonLd } from "@/lib/seo";
import ServiceWorkerRegister from "@/components/ServiceWorkerRegister";

export const metadata: Metadata = {
  ...defaultMetadata,
  // PWA: manifest.ts serves /manifest.webmanifest; link it explicitly too.
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "VibeBridge",
    statusBarStyle: "default"
  },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" }
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }]
  }
};

export const viewport: Viewport = {
  // Brand violet; matches manifest theme_color. (Was #080D18, a dark-theme
  // leftover that no longer matches the light UI.)
  themeColor: "#6D4AFF",
  width: "device-width",
  initialScale: 1,
  // Let the app draw under notches/home indicator; pair with the vb-safe-*
  // helpers in globals.css. No maximumScale: pinch-zoom stays available.
  viewportFit: "cover"
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <script {...jsonLdProps(organizationJsonLd())} />
        <script {...jsonLdProps(webSiteJsonLd())} />
        <script {...jsonLdProps(softwareApplicationJsonLd())} />
        {children}
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
