import type { Metadata } from "next";
import MarketingShell from "../_components/MarketingShell";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({ path: "/terms" });
export const dynamic = "force-static";

export default function Page() {
  return (
    <MarketingShell
      h1="Terms of Service"
      intro="Last updated 24 December 2026. By using VibeBridge you agree to these terms. VibeBridge is a moderated social chat service for adults aged 18 and over only."
      sections={[
      {
            "heading": "Eligibility and behaviour",
            "body": [
                  "You must be 18 or older. You agree not to harass, threaten, scam, impersonate, or share illegal content; not to solicit minors or sexual content from anyone; not to spam, bot, or evade bans; and not to record or redistribute other users' media without consent. We may warn, restrict, suspend or permanently ban accounts and sessions that break these rules, with human review for serious actions."
            ]
      },
      {
            "heading": "Content and licence",
            "body": [
                  "You own what you send. You grant us the limited licence needed to deliver, store, moderate and display your content within the service. You are responsible for what you share; do not send anything you would not want kept by the recipient."
            ]
      },
      {
            "heading": "Pro passes and subscriptions",
            "body": [
                  "Pakistan Pro passes are prepaid for 7/30/90 days and do not auto-renew. International subscriptions renew monthly until cancelled; cancellation stops future renewals and Pro continues to period end. Refunds: 14-day self-serve refund on unused Pro time. Prices include applicable taxes where stated. Chargebacks may result in Pro removal and account restriction."
            ]
      },
      {
            "heading": "Service and liability",
            "body": [
                  "VibeBridge is provided as-is; we work hard on uptime and safety but cannot guarantee uninterrupted service or the behaviour of other users. To the extent permitted by law, our liability is limited to amounts you paid us in the prior 12 months. Consumer rights in your country still apply."
            ]
      }
]}
    />
  );
}
