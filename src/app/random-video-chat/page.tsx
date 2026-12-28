import type { Metadata } from "next";
import MarketingShell from "../_components/MarketingShell";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({ path: "/random-video-chat" });
export const dynamic = "force-static";

export default function Page() {
  return (
    <MarketingShell
      h1="Random video chat with strangers."
      intro="Random video chat with strangers on NextRando: free, no sign-up, anonymous, adults 18+. You start with text first, and move to face-to-face video only when both of you choose it."
      sections={[
      {
            "heading": "How video matching works",
            "body": [
                  "Matching starts as a text chat, so nobody appears on your screen uninvited. When both people choose video, the call connects in the browser. Either person can end it and tap Next at any time."
            ]
      },
      {
            "heading": "How to start",
            "body": [],
            "steps": [
                  "Confirm you are 18 or older.",
                  "Tap start and chat by text first.",
                  "Choose video together when you are both ready."
            ]
      },
      {
            "heading": "Camera and microphone permission, plainly",
            "body": [
                  "Your browser asks before the camera or microphone turns on \u2014 nothing records or broadcasts without that permission. Decline it and you simply stay in text chat."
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
            "question": "Does video start automatically?",
            "answer": "No. You start with text, and video begins only when both people choose it and allow camera access."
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
