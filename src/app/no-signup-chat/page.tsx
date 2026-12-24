import type { Metadata } from "next";
import MarketingShell from "../_components/MarketingShell";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({ path: "/no-signup-chat" });
export const dynamic = "force-static";

export default function Page() {
  return (
    <MarketingShell
      h1="Random chat with no sign-up. Just start talking."
      intro="No account, no email, no app download, no camera permission ambush. Open VibeBridge, confirm you are 18+, set your filters if you like, and you are talking to a stranger in seconds. Sign up later only if you want to keep your friends."
      sections={[
      {
            "heading": "How no-sign-up chat works here",
            "body": [
                  "When you arrive we create an anonymous session on your device. That session can queue, chat, share photos, take video calls and even add friends. If you later create a free account, the same identity upgrades in place \u2014 friends and history carry over, nothing is lost."
            ],
            "bullets": [
                  "Instant guest session, no email or password",
                  "Full chat: text, photos, voice notes, video calls",
                  "Add friends as a guest; upgrade later without losing them",
                  "Block and report work from the first second"
            ]
      },
      {
            "heading": "Anonymous does not mean unmoderated",
            "body": [
                  "No sign-up is exactly where abuse usually hides, so moderation is heavier, not lighter: age gate, silent risk scoring, blurred stranger photos, rate limits, human review and bans that follow behaviour. You stay anonymous to other users; the platform still keeps everyone accountable."
            ]
      },
      {
            "heading": "When an account is worth it",
            "body": [
                  "Create a free account when you have friends worth keeping, want history across devices, or plan to buy Pro. Until then, guest mode is the whole product \u2014 not a demo."
            ]
      }
]}
      faqs={[
      {
            "question": "Is no-sign-up chat really free?",
            "answer": "Yes. Core chat is free forever; Pro is an optional upgrade for priority matching and bigger uploads."
      },
      {
            "question": "Will other users see my email or identity?",
            "answer": "No. Partners see only your display name, age range and the city/country you choose to show."
      },
      {
            "question": "Can I delete everything later?",
            "answer": "Yes \u2014 account deletion and data export are self-serve, and guest sessions expire on their own."
      }
]}
    />
  );
}
