import type { Metadata } from "next";
import MarketingShell from "../_components/MarketingShell";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({ path: "/no-signup-chat" });
export const dynamic = "force-static";

export default function Page() {
  return (
    <MarketingShell
      h1="Chat with strangers. No sign-up, no account, no profile."
      intro="Chat with strangers with no sign up on NextRando: free anonymous chat for adults 18+. There is no account to create and no profile to build \u2014 confirm your age, tap start, and you are matched with someone new."
      sections={[
      {
            "heading": "What no sign-up really means here",
            "body": [
                  "Nothing to create, so nothing to delete later. You arrive, confirm you are 18 or older, and chat as a guest. No email, no password, no photos to upload. If a conversation clicks you can add each other and keep talking; an account is never the price of starting."
            ]
      },
      {
            "heading": "How to start",
            "body": [],
            "steps": [
                  "Confirm you are 18 or older.",
                  "Tap start and say hi.",
                  "Tap Next whenever you want someone new."
            ]
      },
      {
            "heading": "What stays private",
            "body": [
                  "Other people see only what you choose to show in the chat. Keep your real name, address and money details to yourself \u2014 anonymous works best when you treat it that way."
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
            "question": "Do I need an email or password?",
            "answer": "No. Confirm you are 18 or older and tap start. No account, email or profile."
      },
      {
            "question": "Is it free?",
            "answer": "Yes, chatting is free to start."
      },
      {
            "question": "Is it anonymous?",
            "answer": "Yes. You chat without a profile; keep personal details to yourself and use block and report if a chat feels wrong."
      }
]}
    />
  );
}
