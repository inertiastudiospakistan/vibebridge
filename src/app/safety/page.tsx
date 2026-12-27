import type { Metadata } from "next";
import MarketingShell from "../_components/MarketingShell";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({ path: "/safety" });
export const dynamic = "force-static";

export default function Page() {
  return (
    <MarketingShell
      h1="Safety first: how NextRando moderates random chat"
      intro="Random chat without moderation becomes unusable — Omegle's shutdown proved it. NextRando is built as a moderated social service for adults: age gate, layered automation, human reviewers, and safety controls that are never paywalled."
      sections={[
      {
            "heading": "The layers, in order",
            "body": [
                  "No single filter keeps strangers safe. We stack them:"
            ],
            "bullets": [
                  "18+ age gate before queueing; underage signals end matches and flag sessions",
                  "Silent risk scoring on behaviour and language \u2014 abusive sessions get restricted, then banned",
                  "Stranger photos blurred by default; images checked before delivery",
                  "Rate limits and ban-evasion signals so a ban cannot be dodged with a fresh guest session",
                  "Human moderators with live tools: end rooms, remove media, ban accounts",
                  "Every moderator view of a chat is audit-logged with who, when and why"
            ]
      },
      {
            "heading": "Your controls, always one tap away",
            "body": [
                  "Skip ends a chat instantly. Block prevents rematching forever. Report sends the conversation to moderators. Location is city-level only if you choose to show it, last-seen is friend-only, and stranger video calls run through relay servers so your IP address is not exposed to the other person."
            ]
      },
      {
            "heading": "Honest limits",
            "body": [
                  "No platform can promise zero bad behaviour from strangers. What we promise is layered prevention, fast response, and transparency: clear rules, real enforcement, and safety features that stay free on every plan. If you ever feel unsafe, block first and report \u2014 you never owe a stranger an explanation. AI companions may join quiet rooms and are always labelled AI in chat."
            ]
      }
]}
      faqs={[
      {
            "question": "How is the 18+ rule enforced?",
            "answer": "An age gate before queueing, risk scoring that detects underage disclosure, human review of flagged sessions, and permanent bans. Accounts found to be under 18 are removed."
      },
      {
            "question": "Can moderators read my chats?",
            "answer": "Moderators can view flagged or reported conversations and, under strict break-glass rules with a recorded reason, live rooms. Every view is audit-logged. Routine private friend chats are not browsed."
      },
      {
            "question": "What happens to photos I send?",
            "answer": "Photos are checked, stripped of location metadata, stored privately and shown via expiring links. Stranger photos are blurred until tapped."
      }
]}
    />
  );
}
