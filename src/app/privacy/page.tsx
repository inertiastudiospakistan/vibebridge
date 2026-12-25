import type { Metadata } from "next";
import MarketingShell from "../_components/MarketingShell";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({ path: "/privacy" });
export const dynamic = "force-static";

export default function Page() {
  return (
    <MarketingShell
      h1="Privacy Policy"
      intro="Last updated 24 December 2026. This policy explains what VibeBridge collects, why, how long we keep it, and the controls you have. We collect the minimum needed to run a moderated chat service — and we never sell personal data."
      sections={[
      {
            "heading": "What we collect",
            "body": [],
            "bullets": [
                  "Account data if you sign up: email, hashed password, display name, age, gender, country/city you choose",
                  "Guest session data: anonymous session ID and the profile fields you set",
                  "Chat content: messages, photos, voice notes and files you send, plus safety metadata",
                  "Technical data: IP address (security and abuse prevention), device/browser basics, coarse region",
                  "Payment data: processed by payment providers; we store plan, status and transaction references, never full card numbers"
            ]
      },
      {
            "heading": "What we never do",
            "body": [
                  "We do not sell personal data, show your exact location or IP to other users, read friend chats for advertising, or use your photos for marketing. Safety automation scans for abuse patterns; human moderators access flagged content under audit-logged rules described on our Safety page."
            ]
      },
      {
            "heading": "Retention and your controls",
            "body": [
                  "Stranger (ephemeral) chats are retained briefly for safety review, then purged. Friend threads remain until you delete them. You can export your data, delete your account and content self-serve, and request correction of account data. Deletion removes personal data except records we must keep for safety, fraud or legal reasons, which are then minimised and access-controlled."
            ]
      },
      {
            "heading": "Contact",
            "body": [
                  "Privacy questions or requests: use the in-app account controls for export and deletion, or the report flow in any chat for safety concerns. If you believe a child is using VibeBridge, report it in-app immediately so moderators can act."
            ]
      }
]}
    />
  );
}
