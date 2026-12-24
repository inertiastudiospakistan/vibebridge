import type { Metadata, Viewport } from "next";
import "./globals.css";
import { defaultMetadata, jsonLdProps, organizationJsonLd, webSiteJsonLd } from "@/lib/seo";

export const metadata: Metadata = defaultMetadata;

export const viewport: Viewport = {
  themeColor: "#080D18",
  width: "device-width",
  initialScale: 1
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <script {...jsonLdProps(organizationJsonLd())} />
        <script {...jsonLdProps(webSiteJsonLd())} />
        {children}
      </body>
    </html>
  );
}
