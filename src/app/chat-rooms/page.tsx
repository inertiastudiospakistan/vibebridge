import type { Metadata } from "next";
import MarketingShell from "../_components/MarketingShell";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({ path: "/chat-rooms" });
export const dynamic = "force-static";

export default function Page() {
  return (
    <MarketingShell
      h1="Group chat rooms — drop in, say hi, meet the room"
      intro="One-on-one random chat is a coin flip; a group room is a party already in progress. VibeBridge chat rooms hold up to six adults talking at once — drop into a live room, or create your own and let strangers fall in. No sign-up to join, moderated, 18+ only."
      sections={[
        {
          heading: "How chat rooms work",
          body: [
            "Choose Rooms mode and Next drops you into a live group conversation instead of a one-on-one match. Prefer to host? Create a room, give it a topic, and people queueing for rooms can join you. Rooms mode, 1-on-1 mode and Any mode (whichever comes first) are one tap apart on the home screen."
          ],
          bullets: [
            "Up to six people per room — small enough that everyone gets heard",
            "Create your own room with a topic, or join one already talking",
            "Stickers, GIF tiles, polls, icebreakers and mini-games built for groups",
            "Leave anytime; block and report work on individuals inside a room"
          ]
        },
        {
          heading: "Why rooms beat roulette for meeting people",
          body: [
            "In a room, the conversation does not depend on one stranger's mood. Lurking for a minute is normal, jumping in is easy, and a good room has a rhythm — jokes, polls, someone sharing a song. It is the closest thing online to being introduced at a friend's gathering, except the gathering spans time zones."
          ]
        },
        {
          heading: "Room etiquette that keeps it good",
          body: ["Rooms stay fun when everyone follows the same few rules."],
          bullets: [
            "Say hi when you land, and read the room before changing the subject",
            "No spamming, no flooding, no pushing people to other apps or payment pages",
            "Disagree with ideas, not people — hosts and moderators can remove anyone",
            "Keep personal details private until you know someone, same as 1-on-1"
          ]
        },
        {
          heading: "From room to friends",
          body: [
            "The best outcome of a group room is two or three people you actually click with. Add them as friends from inside the room and continue in persistent threads — the room introduces you, the friendship is yours to keep."
          ]
        }
      ]}
      faqs={[
        {
          question: "Are VibeBridge chat rooms free?",
          answer:
            "Yes. Joining and creating group rooms is free with no account. Pro is an optional upgrade for priority matching and bigger uploads."
        },
        {
          question: "How many people fit in a chat room?",
          answer:
            "Up to six. That cap is deliberate: big enough for energy, small enough that the conversation stays readable and everyone can join in."
        },
        {
          question: "Are chat rooms moderated?",
          answer:
            "Yes — the same 18+ age gate, risk scoring, block/report tools and human moderation as one-on-one chat apply inside rooms, and room hosts can remove disruptive members."
        },
        {
          question: "Can I talk one-on-one instead?",
          answer:
            "Anytime. Switch between Rooms, 1-on-1 and Any mode on the home screen; Any takes whichever match arrives first."
        }
      ]}
    />
  );
}
