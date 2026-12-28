import type { Metadata } from "next";
import MarketingShell from "../_components/MarketingShell";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({ path: "/chat-rooms" });
export const dynamic = "force-static";

export default function Page() {
  return (
    <MarketingShell
      h1="Anonymous chat rooms, no registration."
      intro="Anonymous chat rooms with no registration on NextRando: free group chat for adults 18+, no sign-up and no profile. Join a room of up to six people, or start your own, in seconds."
      sections={[
      {
            "heading": "How rooms and groups work",
            "body": [
                  "A room holds up to six people talking together. Join an open room to meet several people at once, or start a group from a one-to-one chat that is going well. Games, stickers and GIFs work in groups too."
            ]
      },
      {
            "heading": "How to join",
            "body": [],
            "steps": [
                  "Confirm you are 18 or older.",
                  "Tap start and choose a room, or start your own group.",
                  "Leave any time; blocking and reporting are built in."
            ]
      },
      {
            "heading": "Joining without an account",
            "body": [
                  "No registration, no email, no profile to build. You are in as a guest, and other people see only what you say in the room."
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
            "href": "/text-chat",
            "label": "Text chat with strangers, camera off"
      },
      {
            "href": "/random-video-chat",
            "label": "Random video chat with strangers"
      },
      {
            "href": "/meetme-alternative",
            "label": "MeetMe alternative \u2013 chat with new people, no sign-up"
      }
]}
      faqs={[
      {
            "question": "How many people fit in a room?",
            "answer": "Up to six people per group."
      },
      {
            "question": "Do I need to register?",
            "answer": "No. Confirm you are 18 or older and join."
      },
      {
            "question": "Is it free?",
            "answer": "Yes, chatting is free to start."
      }
]}
    />
  );
}
