export interface Guide {
  slug: string;
  title: string;
  description: string;
  datePublished: string;
  dateModified: string;
  intro: string;
  sections: Array<{ heading: string; body: string[]; bullets?: string[] }>;
  faqs: Array<{ question: string; answer: string }>;
}

export const GUIDES: Guide[] = [
  {
    slug: "omegle-is-gone-what-replaced-it",
    title: "Omegle Is Gone: What Actually Replaced It in 2026",
    description:
      "Omegle shut down in November 2023. Here is what replaced it, how the successors differ, and what to look for in a safer random chat in 2026.",
    datePublished: "2026-12-24",
    dateModified: "2026-12-24",
    intro:
      "Omegle closed on 8 November 2023 after 14 years, citing the cost of moderating a service used by tens of millions of people. The demand did not disappear — it scattered across video-roulette apps, account-based chat sites, and a long tail of Omegle-named clones. This guide explains the landscape honestly, including where VibeBridge fits and where it does not.",
    sections: [
      {
        heading: "Why Omegle really shut down",
        body: [
          "Omegle's founder said the service could no longer be operated sustainably: moderation at that scale is expensive, and the harm when it fails is real. That is the central fact of random chat — matching strangers is easy, keeping it safe is the hard, expensive part. Any successor that cannot explain its moderation is asking you to absorb that risk yourself."
        ]
      },
      {
        heading: "The three kinds of successors",
        body: ["Everything that replaced Omegle falls into three buckets, each with a trade-off."],
        bullets: [
          "Video-roulette apps (OmeTV, Chatroulette, Azar): huge crowds and instant video, but disposable matches, weak filters unless you pay, and safety reputations that have led to app-store removals in some countries.",
          "Account-based chat (Emerald Chat and similar): better behaviour because identity persists, but you must register before you can say hello, and text chat is often buried behind video.",
          "Name-borrowing clones: sites trading on the Omegle name with thin moderation. Treat any site that asks for camera permission before explaining itself with suspicion."
        ]
      },
      {
        heading: "What to look for in a replacement",
        body: ["Judge any random-chat service on these points before you turn a camera on."],
        bullets: [
          "A real 18+ age gate and visible moderation, not just a checkbox and a hope.",
          "Text-first chat, so you can judge a conversation before sharing video or photos.",
          "Filters that actually bind (age range, gender, country) instead of decorative buttons.",
          "One-tap skip, block and report that work instantly, mid-conversation.",
          "A way to keep good people — friend threads — instead of losing every conversation forever."
        ]
      },
      {
        heading: "Where VibeBridge fits",
        body: [
          "VibeBridge was built for the gap between those buckets: no sign-up to start, text-first, filters with Smart Widen, blurred photos until you tap, silent risk scoring, human moderation, and friend persistence so a good stranger can become a real friend. It is adults-only and deliberately non-sexual in positioning — social chat, moderated properly. If you want the biggest possible crowd at any cost, a roulette app will beat us; if you want a conversation you can actually keep, that is the product."
        ]
      }
    ],
    faqs: [
      {
        question: "Is Omegle coming back?",
        answer:
          "There is no credible sign of the original Omegle returning. Sites using the name today are unrelated clones, not the original service."
      },
      {
        question: "What is the closest Omegle alternative with no sign-up?",
        answer:
          "VibeBridge lets you start text chat instantly with no account, then add filters, photos, voice notes and video when you choose. Adults 18+ only."
      }
    ]
  },
  {
    slug: "is-random-video-chat-safe",
    title: "Is Random Video Chat Safe? An Honest Guide for Adults",
    description:
      "Random video chat can be fun or miserable depending on the platform and your habits. The real risks, the red flags, and how moderation actually works.",
    datePublished: "2026-12-24",
    dateModified: "2026-12-24",
    intro:
      "Short answer: random video chat is as safe as the platform's moderation and your own boundaries. The technology is neutral; the incentives are not. This guide covers the real risks without scare tactics, and the habits that keep adults in control.",
    sections: [
      {
        heading: "The real risks",
        body: ["These are the problems that actually happen on stranger-chat services."],
        bullets: [
          "Unwanted explicit behaviour on camera, especially on unmoderated video-first sites.",
          "Scams: crypto pitches, 'investments', gift-card and verification-code tricks.",
          "Recording and screenshots — assume anything you show can be kept, whatever the site promises.",
          "Location and identity leaks: backgrounds, uniforms, licence plates, and photo EXIF data.",
          "Bots and paid chatters steering you to other sites or payment pages."
        ]
      },
      {
        heading: "Habits that keep you in control",
        body: ["None of these require paranoia — just defaults."],
        bullets: [
          "Start with text. Move to voice or video only when a conversation earns it.",
          "Never share your full name, address, workplace, school, or financial details with a stranger.",
          "Use skip, block and report early and without guilt. That is what they are for.",
          "Check your background before video, and keep photos blurred until you choose to view or send.",
          "If someone pressures you to move to another app immediately, treat it as a red flag."
        ]
      },
      {
        heading: "How moderation actually works",
        body: [
          "Good moderation is layered: an age gate at the door, automated risk scoring that quietly restricts abusive sessions, image checks before photos are delivered, human reviewers working a flagged queue, and bans that stick. No system is perfect — anyone claiming zero bad behaviour on stranger chat is lying — but the difference between layered moderation and none is the difference between a bad minute and a bad night.",
          "On VibeBridge those layers are the product: 18+ gate, text-first matching, blurred non-friend photos, silent risk scoring, one-tap block/report, and moderators who can end rooms and ban accounts. Safety features are never paywalled."
        ]
      }
    ],
    faqs: [
      {
        question: "Can strangers find my location from random chat?",
        answer:
          "On VibeBridge partners see only the city and country you choose to show — never your exact address or IP. Video calls use relay servers for stranger matches so your IP is not exposed to the other person."
      },
      {
        question: "Is text chat safer than video chat with strangers?",
        answer:
          "Generally yes. Text lets you judge intent before sharing your face, voice or surroundings, and it works on slow connections. You can always escalate to voice or video later."
      }
    ]
  },
  {
    slug: "how-to-make-friends-online-as-an-adult",
    title: "How to Make Friends Online as an Adult (Without It Feeling Weird)",
    description:
      "Making friends as an adult is hard everywhere, not just online. Practical ways random chat, shared interests and low-pressure conversation actually work.",
    datePublished: "2026-12-24",
    dateModified: "2026-12-24",
    intro:
      "Adult friendship has a logistics problem: school and university hand you friends for free, then work and family take the time back. Online conversation lowers the cost of the first hello — if you treat it as a beginning, not a performance.",
    sections: [
      {
        heading: "Why random chat works for some people",
        body: [
          "Random matching removes the two hardest parts of meeting people: finding someone available right now, and the social cost of a conversation that goes nowhere. A skip is not a rejection; it is the mechanic. The people who enjoy it treat early chats as short, light and disposable — and recognise the rare conversation worth keeping."
        ]
      },
      {
        heading: "Conversations that turn into friends",
        body: ["Patterns we see again and again in chats that last:"],
        bullets: [
          "Specific beats generic: 'what are you cooking tonight?' outperforms 'hi how are you'.",
          "Shared context helps — same country, city, language or interest filters raise the odds.",
          "Voice notes and photos of ordinary life (food, weather, a pet) build familiarity faster than text alone.",
          "Consistency over intensity: a few messages across days beats one five-hour marathon.",
          "Move to a friend thread early so the conversation survives the session."
        ]
      },
      {
        heading: "Keeping it healthy",
        body: [
          "Online friends are real friends, and the same rules apply: respect boundaries, do not rush personal details, and step back from anyone who makes you uncomfortable — block is a complete sentence. If loneliness is heavy or constant, talking to people you trust or a professional matters more than any app, including this one."
        ]
      }
    ],
    faqs: [
      {
        question: "Can you actually make real friends on random chat?",
        answer:
          "Yes, if the platform lets conversations persist. VibeBridge friend threads keep history and presence, so a good random match can become an ongoing friendship instead of disappearing on skip."
      },
      {
        question: "Do I need an account to make friends on VibeBridge?",
        answer:
          "You can start and add friends as a guest. Creating a free account afterwards keeps your friends and history safe across browser resets."
      }
    ]
  },
  {
    slug: "talk-to-strangers-online-etiquette",
    title: "How to Talk to Strangers Online Without Being Awkward",
    description:
      "Openers that work, topics that land, and the boundaries that keep random chat fun — a practical etiquette guide for talking to strangers online.",
    datePublished: "2026-12-25",
    dateModified: "2026-12-25",
    intro:
      "Talking to strangers online is a skill with a very short learning curve and a very long tail. Most awkward random chats fail in the first three messages — not because the people are dull, but because the openers give the other person nothing to hold. This guide covers what actually works.",
    sections: [
      {
        heading: "Openers that give people something to answer",
        body: ["A good opener is specific, easy, and slightly revealing about you. Compare 'hi' with any of these:"],
        bullets: [
          "'What are you cooking tonight?' — everyone eats, everyone has an opinion.",
          "'Your city, one recommendation I would never find in a guidebook?'",
          "'Settle this: is cereal a soup?' — playful disagreement is instant energy.",
          "'What is the last song you had on repeat?' — taste is identity, lightly worn."
        ]
      },
      {
        heading: "Keep the ball in the air",
        body: [
          "Conversation is a rally, not an interview. Answer the question you asked, add one detail, then hand it back. If replies shrink to single words twice in a row, the kind move is a cheerful goodbye and the Next button — that is what it is for, and it is not a rejection of anyone."
        ]
      },
      {
        heading: "Boundaries that keep it fun",
        body: ["Etiquette is mostly boundaries, stated early and respected instantly."],
        bullets: [
          "Text first; voice and video only when both people want it.",
          "No personal details — full name, address, workplace — until trust is earned over time.",
          "A 'no', a skip or a block ends the discussion. Never argue with any of them.",
          "Keep it social: pressure of any kind, including to move to another app, is a red flag."
        ]
      },
      {
        heading: "When a stranger stops being one",
        body: [
          "Occasionally a random chat clicks. That is the moment to add the person as a friend inside VibeBridge, so the thread survives the session — no phone number handed to a stranger, no social account exposed. Consistency across days turns a good chat into an actual friendship."
        ]
      }
    ],
    faqs: [
      {
        question: "What is a good first message to a stranger online?",
        answer:
          "Something specific and easy to answer: a food question, a city recommendation, or a playful either/or. Avoid 'hi' on its own and anything personal — give the other person a thread to pull."
      },
      {
        question: "How do I end a random chat politely?",
        answer:
          "A short, warm sign-off works: 'This was fun — take care!' Then use Next. If someone makes you uncomfortable, skip, block and report without explanation; you owe a stranger none."
      }
    ]
  }
];

export function guideBySlug(slug: string): Guide | undefined {
  return GUIDES.find((guide) => guide.slug === slug);
}
