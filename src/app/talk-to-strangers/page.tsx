import type { Metadata } from "next";
import MarketingShell from "../_components/MarketingShell";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({ path: "/talk-to-strangers" });
export const dynamic = "force-static";

export default function Page() {
  return (
    <MarketingShell
      h1="Talk to strangers online — free, anonymous, and moderated"
      intro="Sometimes the best conversation is with someone who knows nothing about you. VibeBridge matches adults with strangers worldwide for anonymous text chat, with optional voice notes, photos and video when a conversation earns it. No sign-up to start, 18+ only."
      sections={[
        {
          heading: "Why talking to strangers works",
          body: [
            "Strangers carry no history and no expectations. You can be honest about a bad week, test an unpopular opinion, practise a language, or just enjoy ten minutes of company at 2am your time — which is lunchtime for someone on the other side of the world. Random matching removes the hardest part of meeting people: finding someone who is actually available right now."
          ]
        },
        {
          heading: "You control how anonymous you are",
          body: [
            "Partners see a display name, an age range, and only the city and country you choose to show. There is no profile to stalk, no follower count, and no contact details exchanged unless you decide to share them. Filters let you narrow by age, gender and country — or leave everything on Anywhere and meet whoever the world sends."
          ],
          bullets: [
            "Guest session in seconds — no email, no password, no app",
            "Photos from strangers arrive blurred until you tap to view",
            "One-tap skip, block and report in every conversation",
            "Add a stranger as a friend to keep the thread, without sharing your number"
          ]
        },
        {
          heading: "Starting a conversation that is not awkward",
          body: [
            "Specific beats generic. 'What are you cooking tonight?' outperforms 'hi how are you' every time. Ask about their city, their weather, the last thing they watched. If words stall, the built-in icebreakers, polls and games give you something to play with instead of a blank screen."
          ]
        },
        {
          heading: "Moderation is the product",
          body: [
            "Anonymous chat only works when someone is minding the door. VibeBridge runs an 18+ age gate, silent risk scoring that restricts abusive sessions, blurred stranger photos, and human moderators working a flagged queue. The positioning is social, not sexual — and the rules are enforced, not decorative."
          ]
        }
      ]}
      faqs={[
        {
          question: "Is it really anonymous?",
          answer:
            "To other users, yes: they see your display name, age range and any city/country you choose to show — never your email, exact location or IP address. The platform keeps safety records so abuse can be acted on."
        },
        {
          question: "Is talking to strangers on VibeBridge free?",
          answer:
            "Yes, core chat is free with no account. Pro adds priority matching, exact filters and 15MB photo uploads for a $9.99 30-day pass, but nobody pays for safety."
        },
        {
          question: "Who can I meet?",
          answer:
            "Adults from anywhere in the world. Leave filters on Anywhere for a global mix, or narrow by country, city, age range and gender when you want shared context."
        },
        {
          question: "What if a stranger makes me uncomfortable?",
          answer:
            "Skip to the next person instantly, or block and report in one tap. Blocked people cannot match with you again, and reports are reviewed by human moderators."
        }
      ]}
    />
  );
}
