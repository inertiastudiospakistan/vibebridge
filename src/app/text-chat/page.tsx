import type { Metadata } from "next";
import MarketingShell from "../_components/MarketingShell";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({ path: "/text-chat" });
export const dynamic = "force-static";

export default function Page() {
  return (
    <MarketingShell
      h1="Text chat with strangers, camera off."
      intro="Text chat with strangers on NextRando: anonymous, camera off, free to start, no sign-up, adults 18+. Confirm your age, tap start, and talk \u2014 your camera is never part of it unless you choose video later."
      sections={[
      {
            "heading": "Why text first",
            "body": [
                  "Text is the calmest way to meet someone new: no camera, no microphone, no appearance pressure. You judge the conversation, not the thumbnail. If it clicks, keep going, add each other, or pull up to six people into a group."
            ]
      },
      {
            "heading": "How matching works",
            "body": [],
            "steps": [
                  "Confirm you are 18 or older.",
                  "Tap start to join the queue.",
                  "You are matched for a one-to-one text chat; tap Next for someone new."
            ]
      },
      {
            "heading": "Groups and games in text",
            "body": [
                  "Group chat holds up to six people, and games, stickers and GIFs are built into the chat for when words run dry."
            ]
      },
      {
            "heading": "Staying safe",
            "body": [
                  "NextRando is adults only: you confirm you are 18 or older before you enter the queue. Keep your real name, address, workplace and money details to yourself, and never send money or gift cards to someone you just met. If a chat feels wrong, leave it \u2014 blocking and reporting are built in and work from the first second."
            ]
      }
]}
      related={[
      {
            "href": "/?start=any",
            "label": "Start a random chat now \u2013 free, no sign-up"
      },
      {
            "href": "/omegle-alternative",
            "label": "Omegle alternative \u2013 free random chat, no sign-up"
      },
      {
            "href": "/no-signup-chat",
            "label": "Chat with strangers, no sign-up"
      },
      {
            "href": "/random-video-chat",
            "label": "Random video chat with strangers"
      },
      {
            "href": "/chat-rooms",
            "label": "Anonymous chat rooms, no registration"
      },
      {
            "href": "/meetme-alternative",
            "label": "MeetMe alternative \u2013 chat with new people, no sign-up"
      }
]}
      faqs={[
      {
            "question": "Do I need a camera?",
            "answer": "No. Text chat needs no camera or microphone."
      },
      {
            "question": "Do I need to sign up?",
            "answer": "No. Confirm you are 18 or older and tap start."
      },
      {
            "question": "Is it free?",
            "answer": "Yes, chatting is free to start."
      }
]}
    />
  );
}
