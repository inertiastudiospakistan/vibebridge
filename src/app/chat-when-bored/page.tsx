import type { Metadata } from "next";
import MarketingShell from "../_components/MarketingShell";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({ path: "/chat-when-bored" });
export const dynamic = "force-static";

export default function Page() {
  return (
    <MarketingShell
      h1="Chat when bored: talk to someone new."
      intro="Boredom has a particular feel: scrolling the same feeds, opening apps you just closed, waiting for something to happen. A chat when bored works because it is the one thing on your phone that is not predictable. The next person could be anywhere in the world, awake for completely different reasons, with a story you would never have searched for."
      updated="1 January 2027"
      sections={[
        {
          heading: "Built for the bored moment",
          body: [
            "NextRando is built for that moment. There is no sign-up, no profile to build and nothing to download. Confirm you are 18 or older, tap start, and you are matched with a stranger for a text chat. If it clicks, keep talking, add each other, or pull up to six people into a group. If it does not, tap Next and meet someone else. When words run dry there are games, stickers and GIFs inside the chat, which is usually when a boring evening turns into a funny one."
          ]
        },
        {
          heading: "Ways people use it when bored",
          body: [],
          bullets: [
            "Late at night, when everyone they know is asleep but half the world is awake.",
            "On a commute or a break, for a five-minute conversation that is not about work.",
            "New in a city, or planning to visit one, asking a local what is actually worth seeing.",
            "Practising a language with a real person instead of an app.",
            "Just venting to someone who does not know them and will not repeat it at dinner."
          ]
        },
        {
          heading: "Honest expectations",
          body: [
            "NextRando is new and growing, so the crowd is smaller than the big old chat sites. Quiet hours can mean a short wait for a match. What you get instead is simple: no account, no coins, no profile, and a real conversation in seconds when someone is there."
          ]
        },
        {
          heading: "How to start",
          body: [],
          steps: [
            "Open nextrando.chat on your phone or computer.",
            "Confirm you are 18 or older.",
            "Tap start and say hi. That is the whole sign-up, because there is none."
          ]
        },
        {
          heading: "Staying safe while you chat",
          body: [
            "Keep your real name, address, workplace and money details to yourself. Never send money or gift cards to someone you just met, however good the story sounds. If a chat feels wrong, leave it and report it; reporting and blocking are built in. NextRando is adults only, 18+.",
            "Bored is a solvable problem. Start a chat and see who is out there."
          ]
        }
      ]}
      related={[
        { href: "/?start=any", label: "Start a random chat now – free, no sign-up" },
        { href: "/no-signup-chat", label: "Chat with strangers, no sign-up" },
        { href: "/text-chat", label: "Text chat with strangers, camera off" },
        { href: "/chat-rooms", label: "Anonymous chat rooms, no registration" },
        { href: "/meetme-alternative", label: "MeetMe alternative – chat with new people" },
        { href: "/random-video-chat", label: "Random video chat with strangers" }
      ]}
      faqs={[
        {
          question: "What can I do online when I am bored?",
          answer:
            "Talk to someone new. A random chat is unpredictable in a way feeds are not: confirm 18+, tap start, and you are matched with a stranger in seconds."
        },
        {
          question: "Do I need to sign up to chat when bored?",
          answer:
            "No. NextRando has no account, email or profile. Confirm you are 18 or older and start."
        },
        {
          question: "Is it free?",
          answer: "Yes, chatting is free to start. No coins needed to talk."
        },
        {
          question: "Can I chat with a group instead of one person?",
          answer: "Yes, groups of up to six, plus games, stickers and GIFs in the chat."
        },
        {
          question: "Is it safe?",
          answer:
            "It is adults only with reporting and blocking built in. Keep personal and money details to yourself and leave any chat that feels wrong."
        }
      ]}
    />
  );
}
