import type { Metadata } from "next";
import MarketingShell from "../_components/MarketingShell";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({ path: "/random-video-chat" });
export const dynamic = "force-static";

export default function Page() {
  return (
    <MarketingShell
      h1="Random video chat — text first, camera only when you both choose it"
      intro="Most random video chat throws your face at a stranger before a single word is exchanged. VibeBridge reverses the order: you match, you talk by text, and 1:1 video starts only when both people tap for it. No sign-up, no app download, adults 18+ only."
      sections={[
        {
          heading: "How video chat works here",
          body: [
            "Tap Start Chat and you are matched with a stranger for a text conversation, with the age, gender and country filters you set. When the conversation is going well, either of you can invite the other to a voice or video call. Declining costs nothing — the text chat simply continues."
          ],
          bullets: [
            "Text first, always — judge the conversation before sharing your face",
            "Video is mutual: no camera ever turns on without your tap",
            "Skip, block and report stay visible during calls, not buried in menus",
            "Stranger calls route through relay servers, so your IP address is not exposed to the other person"
          ]
        },
        {
          heading: "Why text-first video chat is safer",
          body: [
            "Video-first roulette is where unwanted explicit behaviour concentrates, because there is no conversation to lose. Starting with words changes the incentives: by the time a camera is involved, you have context, rapport, and a clear sense of whether this person respects boundaries. Anyone who pressures you to skip the talking stage is telling you something — believe them and skip."
          ]
        },
        {
          heading: "Good video chat habits",
          body: ["A few defaults keep random video chat fun instead of regrettable."],
          bullets: [
            "Check your background for anything that identifies where you live or work",
            "Assume anything shown on camera could be screenshotted, whatever a site promises",
            "Keep personal details — full name, address, workplace — out of stranger calls",
            "End any call that makes you uncomfortable; you never owe a stranger an explanation"
          ]
        },
        {
          heading: "From a call to a friend",
          body: [
            "When a video chat clicks, add the person as a friend before you skip away. Friend threads keep your history, presence, voice notes and future calls in one place — no phone numbers or social accounts exchanged with a stranger."
          ]
        }
      ]}
      faqs={[
        {
          question: "Is random video chat on VibeBridge free?",
          answer:
            "Yes. Matching, text chat and 1:1 video calls are free. Pro is an optional upgrade for priority matching and bigger photo uploads — safety features are never paywalled."
        },
        {
          question: "Do I need an account or an app for video chat?",
          answer:
            "No. VibeBridge runs in your browser and starts with an instant guest session. You only create a free account if you want your friends and history kept across devices."
        },
        {
          question: "Can the other person see my location or IP address?",
          answer:
            "No. Partners see only the city and country you choose to show, and stranger video calls use relay servers so your IP address is not shared with the other person."
        },
        {
          question: "What if someone behaves badly on a video call?",
          answer:
            "End the call, then block and report in one tap. Reports go to human moderators, and repeat offenders are banned. You can also stay text-only forever — video is always optional."
        }
      ]}
    />
  );
}
