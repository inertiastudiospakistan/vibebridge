import type { Metadata } from "next";
import { notFound } from "next/navigation";
import MarketingShell from "../../_components/MarketingShell";
import { articleJsonLd, breadcrumbJsonLd, jsonLdProps, pageMetadata } from "@/lib/seo";
import { GUIDES, guideBySlug } from "../guides-data";

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return GUIDES.map((guide) => ({ slug: guide.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const guide = guideBySlug(slug);
  if (!guide) return {};
  return pageMetadata({ path: `/guides/${guide.slug}`, title: guide.title, description: guide.description });
}

export default async function GuidePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const guide = guideBySlug(slug);
  if (!guide) notFound();
  return (
    <>
      <script
        {...jsonLdProps(
          articleJsonLd({
            path: `/guides/${guide.slug}`,
            headline: guide.title,
            description: guide.description,
            datePublished: guide.datePublished,
            dateModified: guide.dateModified
          })
        )}
      />
      <script
        {...jsonLdProps(
          breadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: "Guides", path: "/guides" },
            { name: guide.title, path: `/guides/${guide.slug}` }
          ])
        )}
      />
      <MarketingShell h1={guide.title} intro={guide.intro} sections={guide.sections} faqs={guide.faqs} />
    </>
  );
}
