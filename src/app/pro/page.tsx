import type { Metadata } from "next";
import MarketingShell from "../_components/MarketingShell";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({ path: "/pro" });
export const dynamic = "force-static";

export default function Page() {
  return (
    <MarketingShell
      h1="VibeBridge Pro — Invisibility, gender & location filters, priority matching"
      intro="Free VibeBridge is the whole product. Pro is for people who chat often: jump the queue, filter precisely, send full-size photos, and keep more history. Passes in USD worldwide — $4.99 for 7 days, $9.99 for 30 days, $19.99 for 90 days. No auto-renewal."
      sections={[
      {
            "heading": "What Pro adds",
            "body": [],
            "bullets": [
                  "Priority matching boost \u2014 served first in the queue",
                  "🫥 Invisibility (Stealth Mode) — hide online status, typing, read receipts, city/country and mood; invisible entrance and ghost browse in group rooms",
                  "Unlimited gender filtering (Free: 1 gender-filtered match/day)",
                  "Unlimited location filtering by country or city (Free: 1 location-filtered match/day, separate allowance)",
                  "Exact age-range filters (free for everyone)",
                  "15MB photo uploads (Free: 5MB) with HD badge",
                  "Saved friend and chat history perks",
                  "Voice notes, documents and location sharing with friends"
            ]
      },
      {
            "heading": "Simple USD pricing, worldwide",
            "body": [
                  "Pro passes are $4.99 (7 days), $9.99 (30 days) or $19.99 (90 days) in USD, payable by card, Apple Pay or Google Pay where available. Passes do not auto-renew; Pro continues to the end of the pass period. Your bank or wallet may convert USD to your local currency at its own rate."
            ]
      },
      {
            "heading": "What Pro never changes",
            "body": [
                  "Safety. Block, report, blur, skip and moderation are identical on Free and Pro, forever. We will never sell you protection from other users, a paid unban, or who skipped you. Your own gender and location sharing are always free; Stealth hides you from other people, never from moderation."
            ]
      }
]}
      faqs={[
      {
            "question": "Can I buy Pro without an account?",
            "answer": "Yes \u2014 pay as a guest and Pro attaches to your session; we prompt you to save a free account afterwards so you can restore it on any device."
      },
      {
            "question": "Does Pro auto-renew?",
            "answer": "Yes, monthly and yearly plans renew until you cancel. Cancellation is one tap, stops future charges, and Pro stays active until the paid period ends."
      },
      {
            "question": "Can I get a refund?",
            "answer": "Yes \u2014 14-day self-serve refunds on unused Pro time, no questions script. See Terms for details."
      }
]}
    />
  );
}
