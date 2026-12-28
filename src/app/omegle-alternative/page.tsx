import type { Metadata } from "next";
import MarketingShell from "../_components/MarketingShell";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({ path: "/omegle-alternative" });
export const dynamic = "force-static";

export default function Page() {
  return (
    <MarketingShell
      h1="Looking for an Omegle alternative?"
      intro="An Omegle alternative that keeps it simple: NextRando is free random chat, no sign-up, anonymous, adults 18+. Confirm your age, tap start, and you are matched with a stranger for text chat, groups up to six, and games."
      sections={[
      {
            "heading": "What happened to Omegle",
            "body": [
                  "Omegle closed on 8 November 2023. What people miss is the simplicity: instant, random, no account. NextRando is independent and not affiliated with Omegle \u2014 it is a different, simpler way to talk to strangers."
            ]
      },
      {
            "heading": "How it works",
            "body": [],
            "steps": [
                  "Confirm you are 18 or older.",
                  "Tap start and say hi.",
                  "Tap Next whenever you want someone new."
            ]
      },
      {
            "heading": "An honest comparison",
            "body": [
                  "Like Omegle, there is no sign-up and matching is instant. Unlike Omegle, you can add people and keep talking, pull up to six into a group, and play games in the chat. Honestly: NextRando is new and growing, so the crowd is smaller and quiet hours can mean a short wait."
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
            "question": "Is NextRando the new Omegle?",
            "answer": "No. NextRando is independent and not affiliated with Omegle, which closed on 8 November 2023."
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
