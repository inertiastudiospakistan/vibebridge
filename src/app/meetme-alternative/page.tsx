import type { Metadata } from "next";
import MarketingShell from "../_components/MarketingShell";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({ path: "/meetme-alternative" });
export const dynamic = "force-static";

export default function Page() {
  return (
    <MarketingShell
      h1="MeetMe closed. Here is a simple way to keep meeting people."
      intro="MeetMe, Skout, Tagged and LOVOO closed on 18 December 2026. NextRando is a free way to chat with new people: no sign-up, no profile, adults 18+. Confirm your age, tap start, and meet someone new."
      sections={[
      {
            "heading": "What happened",
            "body": [
                  "On 18 December 2026, MeetMe, Skout, Tagged and LOVOO shut down for good. Their owner, ParshipMeet Group, announced the closure on 4 December. Accounts, chats and credits ended with the apps, and there was no way to move them to another service. If you opened the app one day and found it gone, it was not your phone. It is closed, permanently.",
                  "A lot of people used those apps for one simple thing: company. Someone to talk to when bored, late at night, or new in a city. That need did not close with the apps."
            ]
      },
      {
            "heading": "A simpler way to meet people",
            "body": [
                  "NextRando is built for exactly that, and it is simpler than what you left. There is no sign-up, no profile to build, no photos to upload, no credits to buy. Confirm you are 18 or older, tap start, and you are matched with someone new for a text chat. If the conversation clicks, keep going, add each other, or pull up to six people into a group. If it does not, tap Next and meet someone else. There are games, stickers and GIFs in the chat when words run dry."
            ]
      },
      {
            "heading": "Honest differences",
            "body": [
                  "So you know what you are getting:"
            ],
            "bullets": [
                  "No profiles, no followers, no feed. You meet people by talking, not by swiping.",
                  "No live streaming and no virtual gifts. If streaming was your thing, this is not a replacement for that.",
                  "It is new and growing, so the crowd is smaller than MeetMe at its peak. Quiet hours can mean a short wait.",
                  "It runs in your browser on phone or computer, and can be installed like an app. Nothing to download from a store."
            ]
      },
      {
            "heading": "How to start",
            "body": [],
            "steps": [
                  "Open nextrando.chat.",
                  "Confirm you are 18 or older.",
                  "Tap start and say hi. That is the whole sign-up, because there is none."
            ]
      },
      {
            "heading": "Staying safe",
            "body": [
                  "Whichever app you land on: keep your real name, address, workplace and money details to yourself. Never send money or gift cards to someone you just met. If a chat feels wrong, leave it and report it. NextRando is adults only, and reporting and blocking are built in.",
                  "MeetMe is gone, but meeting people is not. Start a chat and see who is out there."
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
            "href": "/chat-rooms",
            "label": "Anonymous chat rooms, no registration"
      }
]}
      faqs={[
      {
            "question": "Did MeetMe really shut down?",
            "answer": "Yes. MeetMe, Skout, Tagged and LOVOO closed permanently on 18 December 2026, announced by their owner ParshipMeet Group on 4 December 2026."
      },
      {
            "question": "Can I recover my MeetMe account, chats or credits?",
            "answer": "No. The company ended accounts and credits with the apps and offered no transfer to another service."
      },
      {
            "question": "Is NextRando the new MeetMe?",
            "answer": "No. NextRando is independent and not affiliated with MeetMe, Skout, Tagged, LOVOO or ParshipMeet. It is a different, simpler way to chat with new people."
      },
      {
            "question": "Do I need to sign up?",
            "answer": "No. Confirm you are 18 or older and tap start. No account, email or profile."
      },
      {
            "question": "Is it free?",
            "answer": "Yes, chatting is free to start."
      },
      {
            "question": "Is it a dating app?",
            "answer": "No. It is for conversation and company: bored, late-night, new-city talking. Adults only, 18+."
      }
]}
    />
  );
}
