import type { Metadata } from "next";
import MarketingShell from "../_components/MarketingShell";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({ path: "/text-chat" });
export const dynamic = "force-static";

export default function Page() {
  return (
    <MarketingShell
      h1="Anonymous text chat with strangers \u2014 no camera, no pressure"
      intro="Video-first roulette forces your face into every hello. VibeBridge starts with text: judge the conversation first, share photos or voice notes when you are comfortable, and move to video only by mutual choice. It also works beautifully on slow connections."
      sections={[
      {
            "heading": "Why text-first is safer and better",
            "body": [
                  "Text gives you time to think, hides your surroundings, and makes it easy to leave. Most good conversations start as words anyway. When a chat earns it, escalate step by step: photo, voice note, voice call, video call \u2014 each step your choice."
            ],
            "bullets": [
                  "No camera or microphone permission needed to chat",
                  "Typing indicators, read ticks, replies, reactions, edit and delete",
                  "Voice notes with waveform when typing is too slow",
                  "Photos blurred from strangers until you tap to view"
            ]
      },
      {
            "heading": "WhatsApp-quality messaging, stranger-safe defaults",
            "body": [
                  "Replies, reactions, stars, pins, search, mute, clear and export work the way you expect from a modern messenger \u2014 with stranger-specific guardrails: location sharing and exports are friend-only, and safety actions are always one tap away."
            ]
      },
      {
            "heading": "Built for real networks",
            "body": [
                  "Text chat sips data. On congested mobile networks or load-shedding evenings, messages queue and deliver when you reconnect instead of vanishing. Data-saver mode compresses photos to a fraction of their size."
            ]
      }
]}
      faqs={[
      {
            "question": "Can I chat without ever using my camera?",
            "answer": "Yes. Text, photos and voice notes need no camera. Video is always optional and mutual."
      },
      {
            "question": "Are text chats moderated?",
            "answer": "Yes \u2014 automated risk scoring plus human moderation, with one-tap block/report in every chat."
      },
      {
            "question": "Does text chat work on 3G?",
            "answer": "Yes. It is the lightest mode we offer and reconnects gracefully on flaky data."
      }
]}
    />
  );
}
