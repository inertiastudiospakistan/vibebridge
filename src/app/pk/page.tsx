import type { Metadata } from "next";
import MarketingShell from "../_components/MarketingShell";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({ path: "/pk" });
export const dynamic = "force-static";

export default function Page() {
  return (
    <MarketingShell
      h1="Random chat Pakistan \u2014 ajnabi se baat, bina sign-up"
      intro="Pakistan ke liye banaya gaya random chat: bina account ajnabi se baat karein, Urdu aur Roman Urdu mein, slow internet par bhi smooth. Pro passes JazzCash, Easypaisa aur Raast se rupees mein \u2014 credit card ki zaroorat nahi. Sirf 18+ adults ke liye."
      sections={[
      {
            "heading": "Roman Urdu, Urdu, English \u2014 jaise aap comfortable hon",
            "body": [
                  "Karachi se Khyber tak, aur diaspora ke saath bhi: Roman Urdu typing, Urdu script aur English teeno supported hain. Moderation Roman Urdu abuse ko bhi samajhti hai, sirf English word-list par nahi chalti. City filter mein Karachi, Lahore, Islamabad, Faisalabad, Multan, Peshawar, Quetta aur mazeed shehar \u2014 ya location chhupana hai to woh bhi aap ki marzi."
            ],
            "bullets": [
                  "Bina sign-up instant chat, sirf 18+ age gate",
                  "Gender filter jo kabhi chupke se widen nahi hota",
                  "Ajnabi ki photo pehle blur, tap karne par nazar aaye",
                  "Skip, Block, Report hamesha ek tap par"
            ]
      },
      {
            "heading": "JazzCash / Easypaisa se Pro, rupees mein",
            "body": [
                  "Pro passes: Rs 199 (7 din), Rs 399 (30 din), Rs 999 (90 din). JazzCash, Easypaisa, Raast ya local card se pay karein. Auto-renewal nahi \u2014 pass khatam to Free par wapas, koi surprise charge nahi. Priority matching, 15MB photos aur exact filters Pro mein milte hain; safety har plan par free hai."
            ]
      },
      {
            "heading": "Slow internet aur load-shedding ke liye design",
            "body": [
                  "Text chat bohat halki hai, data-saver mode photos ko compress karta hai, voice notes video se kahin kam data leti hain. Connection toot jaye to chat resume ho jati hai \u2014 messages ghayab nahi hote. Low-end Android par bhi smooth chalne ke liye banaya gaya hai."
            ]
      }
]}
      faqs={[
      {
            "question": "Kya VibeBridge Pakistan mein free hai?",
            "answer": "Ji haan \u2014 chat, filters, friends, photos aur video calls free hain. Pro sirf priority matching aur barri uploads ke liye hai."
      },
      {
            "question": "JazzCash ya Easypaisa se Pro mil sakta hai?",
            "answer": "Ji haan. Rupee passes JazzCash, Easypaisa, Raast aur local card se milte hain, bina auto-renewal ke."
      },
      {
            "question": "Kya meri location dusron ko nazar aati hai?",
            "answer": "Nahi. Sirf woh shehar/mulk jo aap khud show karein. Exact location aur IP kabhi share nahi hota."
      }
]}
    />
  );
}
