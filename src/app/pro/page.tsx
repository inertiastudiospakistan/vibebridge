import type { Metadata } from "next";
import MarketingShell from "../_components/MarketingShell";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({ path: "/pro" });
export const dynamic = "force-static";

export default function Page() {
  return (
    <MarketingShell
      h1="VibeBridge Pro \u2014 priority matching, bigger uploads, saved history"
      intro="Free VibeBridge is the whole product. Pro is for people who chat often: jump the queue, filter precisely, send full-size photos, and keep more history. In Pakistan, pay with JazzCash, Easypaisa or Raast passes in rupees \u2014 no credit card, no auto-renewal."
      sections={[
      {
            "heading": "What Pro adds",
            "body": [],
            "bullets": [
                  "Priority matching boost \u2014 served first in the queue",
                  "Exact age-range and city-priority filters",
                  "15MB photo uploads (Free: 5MB) with HD badge",
                  "Saved friend and chat history perks",
                  "Voice notes, documents and location sharing with friends"
            ]
      },
      {
            "heading": "Pakistan pricing, prepaid and honest",
            "body": [
                  "Pro passes in Pakistan: Rs 199 for 7 days, Rs 399 for 30 days, Rs 999 for 90 days \u2014 payable via JazzCash, Easypaisa, Raast or local card. Passes never auto-renew; when one ends you return to Free unless you buy another. International Pro is $6.99/month by card, Apple Pay or Google Pay where available, cancel anytime."
            ]
      },
      {
            "heading": "What Pro never changes",
            "body": [
                  "Safety. Block, report, blur, skip and moderation are identical on Free and Pro, forever. We will never sell you protection from other users."
            ]
      }
]}
      faqs={[
      {
            "question": "Can I buy Pro without an account?",
            "answer": "Yes \u2014 pay as a guest and Pro attaches to your session; we prompt you to save a free account afterwards so you can restore it on any device."
      },
      {
            "question": "Does Pro auto-renew in Pakistan?",
            "answer": "No. Rupee passes are prepaid and simply expire. International subscriptions renew monthly and can be cancelled in one tap."
      },
      {
            "question": "Can I get a refund?",
            "answer": "Yes \u2014 14-day self-serve refunds on unused Pro time, no questions script. See Terms for details."
      }
]}
    />
  );
}
