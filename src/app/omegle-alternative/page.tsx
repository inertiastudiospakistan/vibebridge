import type { Metadata } from "next";
import MarketingShell from "../_components/MarketingShell";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({ path: "/omegle-alternative" });
export const dynamic = "force-static";

export default function Page() {
  return (
    <MarketingShell
      h1="The Omegle alternative that keeps the good conversations"
      intro="Omegle shut down in November 2023. VibeBridge is what random chat should have become: instant matching with no sign-up, text-first conversation, filters that bind, real moderation \u2014 and friend threads, so a great stranger does not vanish when the chat ends. Adults 18+ only."
      sections={[
      {
            "heading": "Why people left the clones",
            "body": [
                  "Most Omegle replacements copied the roulette and skipped the hard part: moderation. The result is bots, explicit video with no warning, and filters that exist only as decoration. VibeBridge was built the other way round \u2014 safety and conversation quality first, then speed."
            ],
            "bullets": [
                  "18+ age gate before you ever enter the queue",
                  "Text-first matching; video only when both people choose it",
                  "Photos from strangers blurred until you tap",
                  "One-tap Skip, Block and Report, always visible",
                  "Silent risk scoring plus human moderators who can end rooms and ban"
            ]
      },
      {
            "heading": "Stranger today, friend tomorrow",
            "body": [
                  "On Omegle every conversation was disposable by design. On VibeBridge, when a chat clicks you send a friend request and keep a persistent thread with history, voice notes, photos and calls. Guests can start instantly; a free account later keeps your friends safe across browser resets."
            ]
      },
      {
            "heading": "Filters that actually filter",
            "body": [
                  "Set age range, gender, country and city. Smart Widen relaxes narrow filters gradually if the queue is quiet \u2014 and tells you when it does. Gender preference is never silently widened. Pro adds priority matching and exact filter precision."
            ]
      }
]}
      faqs={[
      {
            "question": "Is VibeBridge affiliated with Omegle?",
            "answer": "No. Omegle shut down in 2023; VibeBridge is an independent service. We mention Omegle only so people searching for a replacement can find a safer option."
      },
      {
            "question": "Do I need an account like on Emerald Chat?",
            "answer": "No. Start chatting as a guest in seconds. An optional free account only saves your friends and history."
      },
      {
            "question": "Is VibeBridge free?",
            "answer": "Yes \u2014 instant chat, filters, friends, photos and video calls are free. Pro adds priority matching, bigger uploads and saved-history perks."
      }
]}
    />
  );
}
