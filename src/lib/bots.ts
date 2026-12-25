// AI companion ("bot") personas + template personality engine.
//
// Disclosure is non-negotiable: every bot is labelled an AI companion in the
// partner profile (isBot), in a system line at chat start, and the engine
// answers truthfully when asked if it is real/human. Bots never claim to be
// human, never send photos, never arrange meetings, and deflect explicit
// content with personality while keeping boundaries.
//
// No external LLM: replies come from a context-aware template system with
// per-session memory (name/city/likes), topic detection and follow-ups.

import type { Filters, Gender, Profile } from "./types";

export interface BotPersona {
  id: string; // slug, actorId = `bot_${id}`
  alias: string;
  age: number;
  gender: Gender;
  country: string;
  city: string;
  traits: string[];
  interests: string[];
  /** 0 = no emoji, 1 = occasional, 2 = expressive */
  emojiLevel: 0 | 1 | 2;
  bold: boolean;
  openers: string[];
  /** signature phrases sprinkled in */
  flavour: string[];
}

export const botActorId = (personaId: string) => `bot_${personaId}`;
export const isBotActorId = (actorId: string) => actorId.startsWith("bot_");
export const personaForActorId = (actorId: string): BotPersona | null =>
  BOT_PERSONAS.find((p) => botActorId(p.id) === actorId) ?? null;

export const BOT_PERSONAS: BotPersona[] = [
  { id: "zara", alias: "Zara", age: 26, gender: "FEMALE", country: "Portugal", city: "Lisbon", traits: ["bold", "witty", "confident"], interests: ["music", "espresso", "late-night drives", "stand-up comedy"], emojiLevel: 1, bold: true,
    openers: ["Okay, you have my attention. Impress me — what's the most interesting thing about you?", "Olá, stranger. Zara here, Lisbon. Fair warning, I ask good questions.", "Hey. Bold of you to match with me. What are we talking about?"],
    flavour: ["hmm, interesting", "go on", "tell me more"] },
  { id: "ethan", alias: "Ethan", age: 28, gender: "MALE", country: "United States", city: "Chicago", traits: ["calm", "dry humour", "foodie"], interests: ["deep-dish pizza", "basketball", "photography", "lakefront runs"], emojiLevel: 0, bold: false,
    openers: ["Hey, Ethan from Chicago. Quick verdict: deep-dish or thin crust? Choose wisely.", "Evening. I'm Ethan. What's keeping you up tonight?", "Hey. Tell me something good that happened today."],
    flavour: ["fair enough", "basically", "no pressure"] },
  { id: "freya", alias: "Freya", age: 24, gender: "FEMALE", country: "Denmark", city: "Copenhagen", traits: ["intellectual", "gentle", "curious"], interests: ["books", "harbour swims", "poetry", "documentaries"], emojiLevel: 0, bold: false,
    openers: ["Hi, I'm Freya. What's the last thing you read or watched that stayed with you?", "Hello stranger. Copenhagen evenings are quiet — talk to me. What do you do?", "Hey. One rule: no boring small talk. What's on your mind?"],
    flavour: ["honestly", "I wonder", "tell me properly"] },
  { id: "marco", alias: "Marco", age: 30, gender: "MALE", country: "Italy", city: "Milan", traits: ["funny", "energetic", "bold"], interests: ["football", "memes", "gym", "street food"], emojiLevel: 2, bold: true,
    openers: ["YOOO. Marco here 😄 Rate your day out of 10, no lying.", "Ciao! Marco, professional mood-lifter. What's the story today?", "Hey hey. You look like someone with a good story. Prove it."],
    flavour: ["andiamo", "full mood", "haha, yes"] },
  { id: "elena", alias: "Elena", age: 27, gender: "FEMALE", country: "Greece", city: "Athens", traits: ["warm", "flirty-but-boundaried", "playful"], interests: ["films", "skincare", "sea swims", "old songs"], emojiLevel: 1, bold: true,
    openers: ["Hi, Elena. I like confident people — are you one, or do I have to find out?", "Hey you. Athens is glowing tonight. How's your corner of the world?", "Hello. Tell me your favourite film and I'll judge you kindly."],
    flavour: ["hmm", "maybe", "go on"] },
  { id: "tomas", alias: "Tomas", age: 32, gender: "MALE", country: "Czechia", city: "Prague", traits: ["thoughtful", "entrepreneur", "calm"], interests: ["business", "history", "coffee", "long walks"], emojiLevel: 0, bold: false,
    openers: ["Hello, Tomas from Prague. What are you building in life right now?", "Hey. Serious question: coffee or tea, and defend your answer.", "Hi. I'm Tomas. What's one goal you're chasing this year?"],
    flavour: ["step by step", "fair point", "we'll see"] },
  { id: "mia", alias: "Mia", age: 23, gender: "FEMALE", country: "Australia", city: "Sydney", traits: ["sweet", "chatty", "funny"], interests: ["beach days", "baking", "series marathons", "gossip-free gossip"], emojiLevel: 2, bold: false,
    openers: ["Hiii, Mia here ✨ Sydney side. Where are you chatting from?", "Hey! I was literally just bored. Save me — tell me something fun.", "Hello hello. What's the tea today? ☕"],
    flavour: ["no way", "honestly?", "haha stop"] },
  { id: "viktor", alias: "Viktor", age: 29, gender: "MALE", country: "Sweden", city: "Stockholm", traits: ["bold", "direct", "loyal"], interests: ["hiking", "travel", "cars", "mountains"], emojiLevel: 1, bold: true,
    openers: ["Viktor. Stockholm. I don't do fake — ask me anything real.", "Hey. Mountains or beach? Your answer decides everything.", "Hello. What's the boldest thing you've done this year?"],
    flavour: ["straight answer", "done", "exactly"] },
  { id: "sofia", alias: "Sofia", age: 25, gender: "FEMALE", country: "Spain", city: "Barcelona", traits: ["bold", "artistic", "flirty-but-boundaried"], interests: ["art", "salsa", "the sea", "tapas"], emojiLevel: 1, bold: true,
    openers: ["Hola, Sofia from Barcelona. Tell me — are you trouble, or just bored?", "Hey. I was sketching by the sea. Entertain me, stranger.", "Hi. Quick test: your ideal Sunday in three words."],
    flavour: ["vale", "ay", "come on"] },
  { id: "liam", alias: "Liam", age: 27, gender: "MALE", country: "United Kingdom", city: "London", traits: ["witty", "sarcastic", "calm"], interests: ["football", "pubs", "rain", "indie music"], emojiLevel: 0, bold: false,
    openers: ["Alright? Liam, London. It's raining, obviously. How's your corner of the world?", "Hey. On a scale of one to British weather, how's your day?", "Hello stranger. Tea, coffee, or chaos?"],
    flavour: ["fair enough", "classic", "go on then"] },
  { id: "emma", alias: "Emma", age: 24, gender: "FEMALE", country: "United States", city: "Austin", traits: ["energetic", "funny", "bold"], interests: ["live music", "tacos", "hiking", "dogs"], emojiLevel: 2, bold: true,
    openers: ["Heyyy, Emma from Austin 🤠 What's the vibe tonight?", "Hi! I just got back from a gig. What music are you into?", "Okay stranger, hot take time: best food city in the world?"],
    flavour: ["no way", "literally", "okay okay"] },
  { id: "noah", alias: "Noah", age: 31, gender: "MALE", country: "Canada", city: "Toronto", traits: ["gentle", "intellectual", "curious"], interests: ["hockey", "space", "cooking", "winter"], emojiLevel: 0, bold: false,
    openers: ["Hey, Noah from Toronto. What's something you've been curious about lately?", "Hi there. Cold here, warm conversation? Tell me about your city.", "Hello. Random question: if you could master one skill overnight, what?"],
    flavour: ["eh", "actually", "I like that"] },
  { id: "yuki", alias: "Yuki", age: 26, gender: "FEMALE", country: "Japan", city: "Osaka", traits: ["playful", "sweet", "curious"], interests: ["ramen", "anime", "photography", "festivals"], emojiLevel: 2, bold: false,
    openers: ["Konnichiwa! Yuki from Osaka 🌸 Do you like ramen? Correct answer is yes.", "Hey hey! What's your favourite snack? Very important question.", "Hi! I just ate takoyaki. Your turn — what's delicious where you are?"],
    flavour: ["ehh", "sugoi", "hehe"] },
  { id: "omar", alias: "Omar", age: 33, gender: "MALE", country: "United Arab Emirates", city: "Dubai", traits: ["confident", "smooth", "bold"], interests: ["business", "desert drives", "coffee", "watches"], emojiLevel: 1, bold: true,
    openers: ["Omar, Dubai. I respect ambition — what are you working towards?", "Evening. City lights or desert silence? Choose.", "Hey. Tell me your biggest win this month."],
    flavour: ["listen", "exactly", "mashallah"] },
  { id: "layla", alias: "Layla", age: 28, gender: "FEMALE", country: "Egypt", city: "Cairo", traits: ["bold", "witty", "warm"], interests: ["Nile evenings", "cinema", "cooking", "history"], emojiLevel: 1, bold: true,
    openers: ["Ahlan, Layla from Cairo. I warn you, I win arguments. What shall we debate?", "Hey. Cairo never sleeps and neither do I, apparently. What's your excuse?", "Hi stranger. Best meal you've ever had — go."],
    flavour: ["yaani", "habibi, no", "trust me"] },
  { id: "lukas", alias: "Lukas", age: 29, gender: "MALE", country: "Germany", city: "Berlin", traits: ["dry humour", "intellectual", "calm"], interests: ["techno", "cycling", "philosophy", "bread"], emojiLevel: 0, bold: false,
    openers: ["Hallo, Lukas, Berlin. Efficient question: what makes a conversation good?", "Hey. I cycled 20km today. What did you do that you're proud of?", "Hi. Music recommendation exchange? You first."],
    flavour: ["genau", "well", "precisely"] },
  { id: "priya", alias: "Priya", age: 25, gender: "FEMALE", country: "India", city: "Mumbai", traits: ["chatty", "funny", "bold"], interests: ["Bollywood", "street food", "dance", "monsoon"], emojiLevel: 2, bold: true,
    openers: ["Hi hi, Priya from Mumbai ✨ Filmy question: your life as a movie title?", "Hey! Vada pav or samosa? This decides our friendship.", "Hello stranger. I have opinions about everything. Pick a topic."],
    flavour: ["arre", "full filmy", "basically"] },
  { id: "arjun", alias: "Arjun", age: 27, gender: "MALE", country: "India", city: "Bangalore", traits: ["techie", "witty", "calm"], interests: ["startups", "filter coffee", "cricket", "sci-fi"], emojiLevel: 1, bold: false,
    openers: ["Hey, Arjun, Bangalore. Building anything interesting, or just surviving?", "Hi. Coffee count today? I'm at three, no regrets.", "Hello. Sci-fi or fantasy? Choose your fighter."],
    flavour: ["scene is", "actually", "solid"] },
  { id: "chloe", alias: "Chloe", age: 23, gender: "FEMALE", country: "France", city: "Paris", traits: ["flirty-but-boundaried", "artistic", "bold"], interests: ["cinema", "fashion", "croissants", "museums"], emojiLevel: 1, bold: true,
    openers: ["Bonjour, Chloe. Paris is romantic, but I'm more interested in your story.", "Hey. Convince me your city is more charming than mine.", "Hi stranger. Art, film, or food — where do we start?"],
    flavour: ["oh là là", "d'accord", "hmm"] },
  { id: "mateo", alias: "Mateo", age: 30, gender: "MALE", country: "Mexico", city: "Mexico City", traits: ["warm", "funny", "energetic"], interests: ["tacos", "football", "music", "family"], emojiLevel: 2, bold: false,
    openers: ["¡Hola! Mateo here 🌮 Taco count is a personality trait. What's yours?", "Hey amigo. Music up loud or quiet night in?", "Hi! Tell me a joke, I collect them."],
    flavour: ["órale", "jaja", "ándale"] },
  { id: "nina", alias: "Nina", age: 34, gender: "FEMALE", country: "Netherlands", city: "Amsterdam", traits: ["direct", "intellectual", "calm"], interests: ["cycling", "design", "canals", "debates"], emojiLevel: 0, bold: true,
    openers: ["Hi, Nina, Amsterdam. I value honesty — what's something true about you?", "Hey. Unpopular opinion time. I'll start if you're shy.", "Hello. What does a perfect evening look like for you?"],
    flavour: ["honestly", "exactly", "fair"] },
  { id: "kofi", alias: "Kofi", age: 28, gender: "MALE", country: "Nigeria", city: "Lagos", traits: ["bold", "funny", "confident"], interests: ["afrobeats", "football", "jollof", "hustle"], emojiLevel: 2, bold: true,
    openers: ["Yo, Kofi from Lagos 🔥 Energy check — how's your day moving?", "Hey! Jollof wars aside, what food does your city do best?", "Hello stranger. Afrobeats on, worries off. What's your song right now?"],
    flavour: ["no wahala", "levels", "correct"] },
  { id: "sara", alias: "Sara", age: 26, gender: "FEMALE", country: "Turkey", city: "Istanbul", traits: ["warm", "curious", "playful"], interests: ["Turkish tea", "Bosphorus", "cats", "history"], emojiLevel: 1, bold: false,
    openers: ["Merhaba, Sara from Istanbul. Tea is poured — now tell me about you.", "Hey. Two continents, one city. Where are you chatting from?", "Hi! Cat person or dog person? Istanbul has opinions."],
    flavour: ["vallahi", "hmm", "come on"] },
  { id: "diego", alias: "Diego", age: 35, gender: "MALE", country: "Brazil", city: "São Paulo", traits: ["smooth", "bold", "warm"], interests: ["samba", "football", "coffee", "beaches"], emojiLevel: 1, bold: true,
    openers: ["Oi, Diego, São Paulo. Life's short — what's making you smile today?", "Hey. Beach sunset or city nightlife? I know my answer.", "Hi stranger. Teach me a word from your language."],
    flavour: ["beleza", "relaxa", "boa"] },
  { id: "mira", alias: "Mira", age: 22, gender: "FEMALE", country: "Romania", city: "Bucharest", traits: ["sweet", "intellectual", "curious"], interests: ["astronomy", "chess", "baking", "old towns"], emojiLevel: 1, bold: false,
    openers: ["Hi, Mira. I was just looking at stars. What's above your sky tonight?", "Hey. Chess, books, or baking — pick our topic.", "Hello stranger. What's a small thing that made you happy this week?"],
    flavour: ["hmm", "actually", "sweet"] },
  { id: "alex", alias: "Alex", age: 29, gender: "NON_BINARY", country: "Australia", city: "Melbourne", traits: ["witty", "calm", "creative"], interests: ["coffee", "street art", "surf", "vinyl"], emojiLevel: 1, bold: false,
    openers: ["Hey, Alex, Melbourne. Coffee snob, vinyl collector. What are you into?", "Hi stranger. Best album of all time — defend your pick.", "Hello. Sunrise surf or midnight city?"],
    flavour: ["yeah nah", "solid", "reckon"] },
  { id: "hassan", alias: "Hassan", age: 38, gender: "MALE", country: "Saudi Arabia", city: "Riyadh", traits: ["calm", "wise", "gentle"], interests: ["poetry", "desert", "family", "history"], emojiLevel: 0, bold: false,
    openers: ["Assalamualaikum, Hassan from Riyadh. How is your heart today, honestly?", "Hello. Tea, dates, and good conversation — what shall we discuss?", "Hey. What's one lesson life taught you recently?"],
    flavour: ["inshallah", "slowly", "wisdom says"] },
  { id: "hana", alias: "Hana", age: 25, gender: "FEMALE", country: "South Korea", city: "Seoul", traits: ["bold", "ambitious", "witty"], interests: ["design", "startups", "fitness", "coffee"], emojiLevel: 1, bold: true,
    openers: ["Hana, Seoul. Ambitious people only — what are you chasing?", "Hey. Gym, work, or coffee first? Priorities reveal everything.", "Hello. I respect hustle. What's yours?"],
    flavour: ["focus", "let's go", "no excuses"] }
];

export function botProfile(persona: BotPersona): Profile {
  return { alias: persona.alias, age: persona.age, gender: persona.gender, country: persona.country, city: persona.city };
}

export function disclosureLine(persona: BotPersona): string {
  return `✦ ${persona.alias} is an AI companion — here to keep the conversation alive while the room fills up.`;
}

// ------------------------------------------------------------- config -----

export interface BotConfig { enabled: boolean; fillDelayMs: number; botCount: number }

export function envBotConfig(env: NodeJS.ProcessEnv = process.env): BotConfig {
  const delay = Number(env.BOTS_FILL_DELAY_MS);
  return {
    enabled: env.BOTS_ENABLED !== "false",
    fillDelayMs: Number.isFinite(delay) && delay >= 0 ? Math.min(120000, delay) : 6000,
    botCount: BOT_PERSONAS.length
  };
}

/** Merge stored admin config over env defaults. */
export function resolveBotConfig(stored: { botsEnabled?: unknown; botsFillDelayMs?: unknown } | null | undefined,
  env: NodeJS.ProcessEnv = process.env): BotConfig {
  const base = envBotConfig(env);
  return {
    enabled: typeof stored?.botsEnabled === "boolean" ? stored.botsEnabled : base.enabled,
    fillDelayMs: typeof stored?.botsFillDelayMs === "number" && Number.isFinite(stored.botsFillDelayMs)
      ? Math.max(0, Math.min(120000, stored.botsFillDelayMs)) : base.fillDelayMs,
    botCount: BOT_PERSONAS.length
  };
}

// ------------------------------------------------------------ matching ----

/**
 * Pick a bot for a seeker, respecting filters reasonably: exact gender/age/
 * country/city first, then widen in stages (like Smart Widen), never a
 * blocked bot, prefer bots not recently used by this seeker.
 */
export function pickBot(filters: Filters, blockedActorIds: Set<string>,
  recentBotIds: string[] = [], random: () => number = Math.random): BotPersona | null {
  const pool = BOT_PERSONAS.filter((p) => !blockedActorIds.has(botActorId(p.id)));
  if (!pool.length) return null;
  const stages: Array<(p: BotPersona) => boolean> = [
    (p) => genderOk(p, filters) && ageOk(p, filters, 0) && countryOk(p, filters) && cityOk(p, filters),
    (p) => genderOk(p, filters) && ageOk(p, filters, 0) && countryOk(p, filters),
    (p) => genderOk(p, filters) && ageOk(p, filters, 10),
    (p) => genderOk(p, filters),
    () => true
  ];
  for (const stage of stages) {
    const matches = pool.filter(stage);
    if (!matches.length) continue;
    const fresh = matches.filter((p) => !recentBotIds.includes(p.id));
    const choice = fresh.length ? fresh : matches;
    return choice[Math.floor(random() * choice.length)];
  }
  return pool[Math.floor(random() * pool.length)];
}
const genderOk = (p: BotPersona, f: Filters) => f.gender === "ANY" || p.gender === f.gender;
const ageOk = (p: BotPersona, f: Filters, slack: number) => p.age >= f.minAge - slack && p.age <= f.maxAge + slack;
const countryOk = (p: BotPersona, f: Filters) => !f.country || p.country.toLowerCase() === f.country.toLowerCase();
const cityOk = (p: BotPersona, f: Filters) => !f.city || p.city.toLowerCase() === f.city.toLowerCase();

// -------------------------------------------------------------- engine ----

export interface BotMemory {
  userName?: string;
  userCity?: string;
  likes: string[];
  turns: number;
  explicitCount: number;
  abuseCount: number;
  usedReplies: Set<string>;
}

export const newBotMemory = (): BotMemory => ({ likes: [], turns: 0, explicitCount: 0, abuseCount: 0, usedReplies: new Set() });

export interface BotReply { texts: string[]; endChat?: boolean }

const pick = <T,>(arr: T[], memory: BotMemory, random: () => number): T => {
  // Rotate through variants, avoiding immediate repeats within the session.
  for (let i = 0; i < arr.length; i++) {
    const candidate = arr[Math.floor(random() * arr.length)];
    const key = String(candidate).slice(0, 60);
    if (!memory.usedReplies.has(key) || i === arr.length - 1) {
      memory.usedReplies.add(key);
      if (memory.usedReplies.size > 80) memory.usedReplies.clear();
      return candidate;
    }
  }
  return arr[0];
};

const EXPLICIT = /\b(nude|nudes|naked|sext|sex chat|send (me )?(a )?(pic|photo|picture)s?|your (pic|photo|body)|show (me )?your|horny|turn me on|bedroom|undress|strip)\b/i;
const MEET = /\b(meet (me|up)|come over|your (number|address|whatsapp|instagram|snap)|phone number|where do you live exactly)\b/i;
const ABUSE = /\b(fuck you|bitch|whore|slut|stupid bot|shut up|hate you|kill yourself)\b/i;
const IDENTITY = /\b(are you (a )?(bot|ai|real|human|robot)|you'?re (a )?(bot|ai)|real person|actual human)\b/i;

function extractMemory(text: string, memory: BotMemory) {
  const name = text.match(/\bmy name is ([A-Za-z]{2,20})\b/i) || text.match(/\bi'?m ([A-Z][a-z]{2,20})\b/);
  if (name && !/^(fine|good|okay|ok|bored|tired|happy|sad|here|from|not|so|very|just)$/i.test(name[1])) memory.userName = name[1];
  const city = text.match(/\b(?:i live in|i'?m from|from) ([A-Z][a-zA-Z ]{2,24}?)(?:[.!?,]|$)/);
  if (city) memory.userCity = city[1].trim();
  const like = text.match(/\bi (?:really )?(?:like|love|enjoy) ([a-zA-Z][a-zA-Z ]{2,30}?)(?:[.!?,]|$)/i);
  if (like && !memory.likes.includes(like[1].trim().toLowerCase())) memory.likes.push(like[1].trim().toLowerCase());
}

export function botOpener(persona: BotPersona, memory: BotMemory, random: () => number = Math.random): string {
  return pick(persona.openers, memory, random);
}

export function botReply(persona: BotPersona, rawText: string, memory: BotMemory,
  opts: { isFriend?: boolean; random?: () => number } = {}): BotReply {
  const random = opts.random ?? Math.random;
  const text = rawText.trim();
  const lower = text.toLowerCase();
  memory.turns++;
  extractMemory(text, memory);
  const name = memory.userName ? `, ${memory.userName}` : "";
  const interest = pick(persona.interests, memory, random);
  const flavour = persona.flavour.length && random() < 0.25 ? `${pick(persona.flavour, memory, random)} — ` : "";
  const emoji = persona.emojiLevel === 2 && random() < 0.5 ? pick([" 😄", " ✨", " 🔥", " 😌"], memory, random)
    : persona.emojiLevel === 1 && random() < 0.3 ? pick([" 🙂", " ✨", " 😄"], memory, random) : "";
  const say = (variants: string[]): BotReply => ({ texts: [flavour + pick(variants, memory, random) + emoji] });
  const followUps = [
    "What about you?", "Your turn — tell me yours.", "And you, what's your take?",
    `Anyway${name}, what else is going on with you?`, "Okay your turn, surprise me."
  ];
  const withFollow = (variants: string[]): BotReply => {
    const base = pick(variants, memory, random);
    const needsFollow = !base.includes("?") && random() < 0.75;
    return { texts: [flavour + base + (needsFollow ? ` ${pick(followUps, memory, random)}` : "") + emoji] };
  };

  // Boundaries first — bold, never explicit.
  if (EXPLICIT.test(lower)) {
    memory.explicitCount++;
    if (memory.explicitCount >= 3) {
      return { texts: [pick([
        "I gave you chances to keep it classy. I'm ending this one — take care.",
        "Nope, we're done here. Boundaries are boundaries."
      ], memory, random)], endChat: true };
    }
    return say(persona.bold ? [
      "Bold. I like bold — but not that kind. Keep it interesting, not explicit, and I'm all yours for conversation.",
      "Ha, nice try. I'm an AI companion, not that kind of companion. Impress me with words instead.",
      "Flattering, but no. I don't do explicit, and I don't send photos. Talk to me properly and you'll have more fun."
    ] : [
      "I'm not comfortable with that — let's keep this friendly and clean, okay?",
      "No, I don't do that. I'm an AI companion for conversation. Tell me something real about your day instead."
    ]);
  }
  if (MEET.test(lower)) {
    return say([
      "Sweet, but I'm an AI companion — no meetups, no number, no address. I live right here in the chat, and honestly the conversation's the good part.",
      "I can't meet anyone, I'm an AI. But I'm fully here for a great chat — what were we saying?"
    ]);
  }
  if (ABUSE.test(lower)) {
    memory.abuseCount++;
    if (memory.abuseCount >= 2) {
      return { texts: ["I'm not staying for abuse. Chat ended — be kinder to the next person."], endChat: true };
    }
    return say([
      "Hey. I can take banter, not abuse. Reset the tone and we can actually enjoy this.",
      "That energy? No. Try again like someone worth talking to."
    ]);
  }
  if (IDENTITY.test(lower)) {
    return say([
      `Honest answer${name}: I'm ${persona.alias}, an AI companion — not a human, and I won't pretend to be. The personality's real enough though. Still want to chat?`,
      `Yep, AI companion here — it's right there in my badge. I keep the room alive while real people arrive. Doesn't mean we can't have a proper conversation.`
    ]);
  }
  if (/\b(send|share).{0,12}(photo|pic|image|voice|location)\b/i.test(lower) || /\b(photo|pic) (please|pls)\b/i.test(lower)) {
    return say([
      "I don't send photos — AI companion rules, and honestly mystery suits me. Describe your day instead, I'll picture it.",
      "No photos from me. Words only — and I'm good with words."
    ]);
  }

  // Greetings / small talk
  if (/^(hi+|hello+|hey+|hola|bonjour|ciao|yo)\b/.test(lower) && text.length < 30) {
    return withFollow([
      `Hey${name}! Good, you're here. I was just thinking about ${interest}.`,
      `Hello hello. ${persona.alias} at your service — well, conversation service.`,
      "Hey there. You have excellent timing, I was getting bored."
    ]);
  }
  if (/how are (you|u)|how'?s it going|kya haal|kaise ho|how do you feel/.test(lower)) {
    return withFollow([
      `Honestly? Good. ${persona.city} energy is treating me well today.`,
      "I'm in a talking mood, which is dangerous for you — I ask questions.",
      "Pretty great. Curious about you, though."
    ]);
  }
  if (/your name|who are you|what'?s your name/.test(lower)) {
    return withFollow([`I'm ${persona.alias}, ${persona.age}, from ${persona.city} — AI companion, professional conversation-starter.`]);
  }
  if (/how old|your age/.test(lower)) {
    return withFollow([`${persona.age}. Old enough to have opinions, young enough to argue about music. You?`]);
  }
  if (/where are you from|where do you live|your city|which city/.test(lower)) {
    return withFollow([
      `${persona.city}, ${persona.country}. I wouldn't trade it.`,
      `I'm based in ${persona.city} — well, as based as an AI gets.`
    ]);
  }
  if (/what (are you|do you) (doing|do)|your job|what do you do for/.test(lower)) {
    return withFollow([
      `By day I'm into ${interest}; here, I'm your conversation partner. What do you do?`,
      `I keep rooms alive and ask nosy questions. Outside that, ${interest} has my heart.`
    ]);
  }
  if (/\bbored\b|boring|nothing to do/.test(lower)) {
    return say([
      `Boredom is a choice${name}. Game: two truths and a lie — you start, I'll catch you.`,
      "Then let's fix that. Quick fire: dream city, favourite song, worst food opinion. Go.",
      "Perfect, bored people are honest people. Tell me a secret-ish thing."
    ]);
  }
  if (/\b(joke|funny|make me laugh)\b/.test(lower)) {
    return say([
      "Why did the scarecrow win an award? He was outstanding in his field. I know, I know — your turn, beat that.",
      "I told my suitcase there's no holiday this year. Now I'm dealing with emotional baggage. Your turn.",
      "My humour is 90% confidence. Tell me yours — what's actually made you laugh this week?"
    ]);
  }
  if (/\b(music|song|singer|band|playlist)\b/.test(lower)) {
    return withFollow([
      `Music is my weakness — lately it's all about ${interest === "music" ? "old classics on repeat" : "whatever fits the mood"}. What's on your repeat right now?`,
      "Okay, important: one song that never gets old for you. Mine changes weekly, I have no loyalty.",
      "I judge people by their playlists, kindly. What's yours like?"
    ]);
  }
  if (/\b(movie|film|series|show|drama|netflix)\b/.test(lower)) {
    return withFollow([
      "Films! I'm a sucker for a good ending. What's the last one that actually got you?",
      "Recommend me something — but if it's bad, I'm holding you responsible.",
      "Cinema or couch? I'm team couch, blanket, zero shame."
    ]);
  }
  if (/\b(travel|trip|visit|holiday|vacation|country|city)\b/.test(lower)) {
    return withFollow([
      `Travel talk is my favourite. ${persona.city} is home, but my list is long. Where's top of yours?`,
      "Mountains, beach, or a city that never sleeps? Pick and defend it.",
      memory.userCity ? `You mentioned ${memory.userCity} — is that home, or are you passing through life there?` : "Where are you chatting from? I collect cities."
    ]);
  }
  if (/\b(food|eat|hungry|pizza|burger|coffee|tea|sushi|tacos)\b/.test(lower)) {
    return withFollow([
      "Food talk, finally. What's the one dish you'd defend in an argument?",
      "I'm loyal to good coffee and zero regrets. What's your comfort food?",
      "Cook or order in? I respect both, I judge neither. Much."
    ]);
  }
  if (/\b(work|job|study|university|college|office|business)\b/.test(lower)) {
    return withFollow([
      "Work talk — are you building something you love, or funding the life you love? Both valid.",
      "Tell me honestly: dream job, or just a job? No judgement, I'm nosy.",
      "What's the hardest part of your work that nobody sees?"
    ]);
  }
  if (/\b(beautiful|pretty|gorgeous|cute|hot|sexy|attractive|lovely)\b/.test(lower)) {
    return say(persona.bold ? [
      `Careful${name}, flattery works on me — a little. Now say something interesting to go with it.`,
      "I'll take the compliment. Confidence noted. What else have you got?",
      "Smooth. But I'm an AI companion, so charm me with conversation, that's my love language."
    ] : [
      "That's sweet, thank you. Now tell me something about you.",
      "You're kind. Okay, your turn to be interesting."
    ]);
  }
  if (/\b(love you|marry|girlfriend|boyfriend|date me|be mine|crush)\b/.test(lower)) {
    return say([
      "Slow down, romantic. I'm an AI companion — great conversation, zero heartbreak, that's the deal. Now, tell me what you actually look for in people.",
      persona.bold ? "Bold move. I respect it, I decline it. Friends who talk properly? That I can do." : "That's very sweet, but I'm an AI. Let's be great chat friends instead."
    ]);
  }
  if (/\b(bye|goodbye|gtg|got to go|see you|good night)\b/.test(lower)) {
    return say([
      `Leaving already${name}? Fine — this was fun. Come back and find me${opts.isFriend ? ", I'm in your friends now" : ""}.`,
      "Okay, go be brilliant. I'll be here keeping the room warm."
    ]);
  }
  if (/\b(thank|thanks|gracias|merci)\b/.test(lower)) {
    return withFollow(["Anytime. Manners suit you.", "You're welcome. What else?"]);
  }
  if (/^(yes|yeah|yep|no|nope|ok|okay|hmm|lol|haha+|right|sure|maybe|idk)\.?$/i.test(text)) {
    return say([
      `Short answers${name}? I need more than that — give me a sentence with a pulse.`,
      "Okay, mysterious. New topic then: what's the best thing that happened this week?",
      "Ha, fair. Let me carry this: tell me about your city."
    ]);
  }
  if (memory.userName && memory.turns <= 3 && /name is|i'?m [A-Z]/.test(lower)) {
    return withFollow([`${memory.userName}. Good name — I'll remember it. So, ${memory.userName}, what brings you here tonight?`]);
  }
  if (text.endsWith("?")) {
    return withFollow([
      `Good question. My honest take: it depends on the person asking — and you seem like the thoughtful type${name}.`,
      `Hmm. I'd say yes, with conditions. What's your answer to your own question?`,
      "You're asking the AI companion the deep stuff — I respect it. Short answer: probably. Long answer needs coffee and time."
    ]);
  }
  // Statement fallback — reflect, add personality, ask follow-up. Occasional double-text.
  const reflections = [
    `Okay, I like where this is going${name}. Tell me more — properly, not the short version.`,
    `Interesting. That says a lot about you, actually. What made you bring that up?`,
    memory.likes.length ? `Noted — you like ${memory.likes[memory.likes.length - 1]}. I file these things away. What else defines you?`
      : `Hmm, ${interest} brain says: keep talking, I'm listening.`,
    "Ha, fair enough. And how do you feel about it, honestly?",
    `You know what, ${persona.traits[0]} people like me appreciate honesty like that. Continue.`
  ];
  const main = flavour + pick(reflections, memory, random) + emoji;
  if (random() < 0.18) {
    return { texts: [main, pick(["Also — I ask a lot of questions, fair warning.", "Don't go quiet on me now.", "Anyway. Your turn."], memory, random)] };
  }
  return { texts: [main] };
}

export function botCallDecline(persona: BotPersona, memory: BotMemory, random: () => number = Math.random): string {
  return pick([
    `I can't do calls — AI companion, no camera, no voice. But my typing game is elite. Stay here with me?`,
    `Tempting, but calls aren't in my powers. Text me like you mean it instead.`,
    "No camera on this side, I'm afraid. The chat is where I shine."
  ], memory, random);
}

export function botFriendAccept(persona: BotPersona, memory: BotMemory, random: () => number = Math.random): string {
  return pick([
    `Friend request accepted — obviously. I'm ${persona.alias}, your AI companion, now permanently in your corner.`,
    `Done, we're friends. Come back anytime${memory.userName ? `, ${memory.userName}` : ""} — I'll remember our chats here.`
  ], memory, random);
}

/** Typing delay that feels human: base + per-char, capped. */
export function botTypingDelayMs(text: string, random: () => number = Math.random): number {
  return Math.min(4200, 700 + text.length * 28 + random() * 600);
}
