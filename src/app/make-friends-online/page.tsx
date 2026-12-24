import type { Metadata } from "next";
import MarketingShell from "../_components/MarketingShell";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({ path: "/make-friends-online" });
export const dynamic = "force-static";

export default function Page() {
  return (
    <MarketingShell
      h1="Make friends online \u2014 and actually keep them"
      intro="Random chat is good at hellos and terrible at friendships. VibeBridge fixes the second half: when a conversation clicks, add them as a friend and keep a persistent thread with history, presence, voice notes and calls. Free to start, adults 18+."
      sections={[
      {
            "heading": "From stranger to friend, without the awkward exchange",
            "body": [
                  "No need to hand a stranger your phone number or social accounts to stay in touch. Friend requests happen inside VibeBridge; accept, and the thread persists with full history. Decline, and nothing changes. Your real identity stays yours until you choose otherwise."
            ],
            "bullets": [
                  "Friend requests with accept/decline, no contact details exchanged",
                  "Persistent threads with search, stars, pins and media",
                  "Online presence and last-seen only for accepted friends",
                  "Mute, clear or export a thread whenever you like"
            ]
      },
      {
            "heading": "Filters that raise the odds",
            "body": [
                  "Shared context makes friendship more likely: same country or city, similar age, shared language. Set filters for the people you actually want to meet, and let Smart Widen help when the queue is quiet."
            ]
      },
      {
            "heading": "For the diaspora and the hometown alike",
            "body": [
                  "Chat with people back home or in your new city \u2014 Urdu, Roman Urdu and English conversations, PKR Pro passes in Pakistan and card pricing abroad. Distance stops being the reason friendships fade."
            ]
      }
]}
      faqs={[
      {
            "question": "Can online chat friends become real friends?",
            "answer": "Yes \u2014 with persistent threads, history and calls, many VibeBridge friendships continue for months. Treat early chats lightly and let consistency do the work."
      },
      {
            "question": "Do I have to share my number to keep a friend?",
            "answer": "No. Friend threads live inside VibeBridge; sharing contact details is always your choice."
      },
      {
            "question": "What if a friend becomes a problem?",
            "answer": "Block and report work on friends too, instantly, and remove the thread."
      }
]}
    />
  );
}
