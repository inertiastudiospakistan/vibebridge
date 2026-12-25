// VibeBridge fun layer data: emojis, stickers, built-in animated GIF-style
// tiles, soundboard definitions, icebreakers, polls and mini-games.
//
// Honest note: the "GIFs" here are built-in animated tiles (a big animated
// emoji scene over a gradient). There is no external GIF API (no Giphy/Tenor
// key, no network call, nothing to moderate or leak) — they render instantly
// and work offline, at the cost of not being real photographic GIFs.

export type FunAnim = "bounce" | "wiggle" | "pop" | "spin" | "float";

/* ------------------------------------------------------------------ */
/* Wire payloads (message.payload, message.type mirrors payload.kind)  */
/* ------------------------------------------------------------------ */

export interface StickerPayload {
  kind: "sticker";
  stickerId?: string;
  pack?: string;
  emoji?: string;
  label?: string;
  anim?: FunAnim | string;
  bg?: string;
}

export interface GifPayload {
  kind: "gif";
  gifId?: string;
  title?: string;
  /** Emoji string rendered large over the gradient. */
  scene?: string;
  /** CSS background value, e.g. a linear-gradient(...). */
  gradient?: string;
  anim?: FunAnim | string;
  category?: string;
}

export interface SoundPayload {
  kind: "sound";
  soundId?: string;
  label?: string;
  emoji?: string;
}

export interface PromptPayload {
  kind: "prompt";
  promptId?: string;
  text?: string;
  category?: string;
}

export interface PollPayload {
  kind: "poll";
  pollId?: string;
  question?: string;
  options?: string[];
  /** optionIndex -> actorIds who voted for it. */
  votes?: Record<number, string[]>;
}

export interface RpsPlayer {
  alias: string;
  pick?: string;
}

export interface GamePayload {
  kind: "game";
  gameId?: string;
  game?: "rps";
  state?: "invited" | "playing" | "done";
  /** actorId -> player. Picks stay hidden client-side until state "done". */
  players?: Record<string, RpsPlayer>;
  /** Winning actorId, or null for a draw / not decided yet. */
  winner?: string | null;
  score?: Record<string, number>;
}

export type FunPayload =
  | StickerPayload
  | GifPayload
  | SoundPayload
  | PromptPayload
  | PollPayload
  | GamePayload;

export type FunKind = FunPayload["kind"];

/* ------------------------------------------------------------------ */
/* Emojis                                                              */
/* ------------------------------------------------------------------ */

export interface EmojiCategory {
  id: string;
  label: string;
  icon: string;
  emojis: string[];
}

const split = (s: string): string[] => s.trim().split(/\s+/);

export const EMOJI_CATEGORIES: EmojiCategory[] = [
  {
    id: "smileys",
    label: "Smileys",
    icon: "😀",
    emojis: split(
      "😀 😃 😄 😁 😆 😅 🤣 😂 🙂 🙃 🫠 😉 😊 😇 🥰 😍 🤩 😘 😗 ☺️ 😚 😙 🥲 😋 😛 😜 🤪 😝 🤑 🤗 🤭 🫢 🫣 🤫 🤔 🫡 🤐 🤨 😐 😑 😶 🫥 😶‍🌫️ 😏 😒 🙄 😬 😮‍💨 🤥 🫨 😌 😔 😪 🤤 😴 😷 🤒 🤕 🤢 🤮 🤧 🥵 🥶 🥴 😵 😵‍💫 🤯 🤠 🥳 🥸 😎 🤓 🧐 😕 🫤 😟 🙁 ☹️ 😮 😯 😲 😳 🥺 🥹 😦 😧 😨 😰 😥 😢 😭 😱 😖 😣 😞 😓 😩 😫 🥱 😤 😡 😠 🤬 😈 👿 💀 ☠️ 💩 🤡 👹 👺 👻 👽 👾 🤖 😺 😸 😹 😻 😼 😽 🙀 😿 😾 🫶 ❤️ 🔥 ✨ 💯 🎉"
    ),
  },
  {
    id: "people",
    label: "People",
    icon: "👋",
    emojis: split(
      "👋 🤚 🖐️ ✋ 🖖 🫱 🫲 🫳 🫴 👌 🤌 🤏 ✌️ 🤞 🫰 🤟 🤘 🤙 👈 👉 👆 🖕 👇 ☝️ 🫵 👍 👎 ✊ 👊 🤛 🤜 👏 🙌 👐 🤲 🤝 🙏 ✍️ 💅 🤳 💪 🦾 🦿 🦵 🦶 👂 🦻 👃 🧠 🫀 🫁 🦷 🦴 👀 👁️ 👅 👄 🫦 👶 🧒 👦 👧 🧑 👱 👨 🧔 👩 🧓 👴 👵 🙍 🙎 🙅 🙆 💁 🙋 🧏 🙇 🤦 🤷 👮 🕵️ 💂 🥷 👷 🫅 🤴 👸 👳 👲 🧕 🤵 👰 🤰 🤱 👼 🎅 🤶 🦸 🦹 🧙 🧚 🧛 🧜 🧝 🧞 🧟 🧌 💆 💇 🚶 🧍 🧎 🏃 💃 🕺 🧖 🧗 🤺 🏇 ⛷️ 🏂 🏌️ 🏄 🚣 🏊 ⛹️ 🏋️ 🚴 🤸 🤾 🤽 🤹 🧘 🛀 🛌 👭 👫 👬 💏 💑 👪 🗣️ 👤 👥 🫂"
    ),
  },
  {
    id: "animals",
    label: "Animals & nature",
    icon: "🐶",
    emojis: split(
      "🐶 🐱 🐭 🐹 🐰 🦊 🐻 🐼 🐨 🐯 🦁 🐮 🐷 🐽 🐸 🐵 🙈 🙉 🙊 🐒 🐔 🐧 🐦 🐤 🐣 🐥 🦆 🦅 🦉 🦇 🐺 🐗 🐴 🦄 🐝 🪱 🐛 🦋 🐌 🐞 🐜 🪰 🪲 🪳 🦟 🦗 🕷️ 🕸️ 🦂 🐢 🐍 🦎 🦖 🦕 🐙 🦑 🦐 🦞 🦀 🐡 🐠 🐟 🐬 🐳 🐋 🦈 🦭 🐊 🐅 🐆 🦓 🦍 🦧 🦣 🐘 🦛 🦏 🐪 🐫 🦒 🦘 🦬 🐃 🐂 🐄 🐎 🐖 🐏 🐑 🦙 🐐 🦌 🐕 🐩 🐈 🪶 🐓 🦃 🦤 🦚 🦜 🦢 🦩 🕊️ 🐇 🦝 🦨 🦡 🦫 🦦 🦥 🐁 🐀 🐿️ 🦔 🌵 🎄 🌲 🌳 🌴 🪵 🌱 🌿 ☘️ 🍀 🎍 🪴 🎋 🍃 🍂 🍁 🍄 🪺 🪹 🐚 🪸 🪨 🌾 💐 🌷 🌹 🥀 🌺 🌸 🌼 🌻 🌞 🌝 🌛 🌜 🌚 🌕 🌖 🌗 🌘 🌑 🌒 🌓 🌔 🌙 🌎 🌍 🌏 🪐 💫 ⭐ 🌟 ⚡ ☄️ 💥 🌪️ 🌈 ☀️ 🌤️ ⛅ 🌥️ ☁️ 🌦️ 🌧️ ⛈️ 🌩️ 🌨️ ❄️ ☃️ ⛄ 🌬️ 💨 💧 💦 ☔ ☂️ 🌊 🌫️"
    ),
  },
  {
    id: "food",
    label: "Food & drink",
    icon: "🍕",
    emojis: split(
      "🍏 🍎 🍐 🍊 🍋 🍌 🍉 🍇 🍓 🫐 🍈 🍒 🍑 🥭 🍍 🥥 🥝 🍅 🍆 🥑 🥦 🥬 🥒 🌶️ 🫑 🌽 🥕 🫒 🧄 🧅 🥔 🍠 🫘 🥐 🥯 🍞 🥖 🥨 🧀 🥚 🍳 🧈 🥞 🧇 🥓 🥩 🍗 🍖 🌭 🍔 🍟 🍕 🫓 🥪 🥙 🧆 🌮 🌯 🫔 🥗 🥘 🫕 🥫 🍝 🍜 🍲 🍛 🍣 🍱 🥟 🦪 🍤 🍙 🍚 🍘 🍥 🥠 🥮 🍢 🍡 🍧 🍨 🍦 🥧 🧁 🍰 🎂 🍮 🍭 🍬 🍫 🍿 🍩 🍪 🌰 🥜 🍯 🥛 🍼 🫖 ☕ 🍵 🧃 🥤 🧋 🍶 🍺 🍻 🥂 🍷 🥃 🍸 🍹 🧉 🍾 🧊 🥄 🍴 🍽️ 🥣 🥡 🥢 🧂"
    ),
  },
  {
    id: "travel",
    label: "Travel & places",
    icon: "✈️",
    emojis: split(
      "🚗 🚕 🚙 🚌 🚎 🏎️ 🚓 🚑 🚒 🚐 🛻 🚚 🚛 🚜 🦽 🦼 🛴 🚲 🛵 🏍️ 🛺 🚨 🚔 🚍 🚘 🚖 🚡 🚠 🚟 🚃 🚋 🚞 🚝 🚄 🚅 🚈 🚂 🚆 🚇 🚊 🚉 ✈️ 🛫 🛬 🛩️ 💺 🛰️ 🚀 🛸 🚁 🛶 ⛵ 🚤 🛥️ 🛳️ ⛴️ 🚢 ⚓ 🪝 ⛽ 🚧 🚦 🚥 🗺️ 🗿 🗽 🗼 🏰 🏯 🏟️ 🎡 🎢 🎠 ⛲ ⛱️ 🏖️ 🏝️ 🏜️ 🌋 ⛰️ 🏔️ 🗻 🏕️ ⛺ 🛖 🏠 🏡 🏘️ 🏚️ 🏗️ 🏭 🏢 🏬 🏣 🏤 🏥 🏦 🏨 🏪 🏫 🏩 💒 🏛️ ⛪ 🕌 🕍 🛕 🕋 ⛩️ 🛤️ 🛣️ 🗾 🎑 🏞️ 🌅 🌄 🌠 🎇 🎆 🌇 🌆 🏙️ 🌃 🌌 🌉 🌁 🧭 🧳"
    ),
  },
  {
    id: "objects",
    label: "Objects",
    icon: "💡",
    emojis: split(
      "⌚ 📱 📲 💻 ⌨️ 🖥️ 🖨️ 🖱️ 🖲️ 🕹️ 💽 💾 💿 📀 📼 📷 📸 📹 🎥 📽️ 🎞️ 📞 ☎️ 📟 📠 📺 📻 🎙️ 🎚️ 🎛️ ⏱️ ⏲️ ⏰ 🕰️ ⌛ ⏳ 📡 🔋 🪫 🔌 💡 🔦 🕯️ 🪔 🧯 🛢️ 💸 💵 💴 💶 💷 🪙 💰 💳 💎 ⚖️ 🪜 🧰 🔧 🔨 ⚒️ 🛠️ ⛏️ 🪚 🔩 ⚙️ 🧱 ⛓️ 🧲 💣 🧨 🪓 🔪 🗡️ ⚔️ 🛡️ 🚬 ⚰️ 🪦 ⚱️ 🏺 🔮 📿 🧿 💈 ⚗️ 🔭 🔬 🕳️ 🩹 🩺 💊 💉 🩸 🧬 🦠 🧫 🧪 🌡️ 🧹 🪠 🧺 🧻 🚽 🚰 🚿 🛁 🧼 🪥 🪒 🧽 🪣 🧴 🛎️ 🔑 🗝️ 🚪 🪑 🛋️ 🛏️ 🧸 🪆 🖼️ 🪞 🪟 🛍️ 🛒 🎁 🎈 🎏 🎀 🪄 🪅 🎊 🎎 🏮 🎐 🧧 ✉️ 📩 📨 📧 💌 📥 📤 📦 🏷️ 📪 📫 📬 📭 📮 📯 📜 📃 📄 📑 🧾 📊 📈 📉 🗒️ 🗓️ 📆 📅 🗑️ 📇 🗃️ 🗳️ 🗄️ 📋 📁 📂 🗂️ 🗞️ 📰 📓 📔 📒 📕 📗 📘 📙 📚 📖 🔖 🧷 🔗 📎 🖇️ 📐 📏 🧮 📌 📍 ✂️ 🖊️ 🖋️ ✒️ 🖌️ 🖍️ 📝 ✏️ 🔍 🔎 🔏 🔐 🔒 🔓 🎮 🎲 🧩 ♟️ 🫧 👑"
    ),
  },
  {
    id: "symbols",
    label: "Symbols",
    icon: "❤️",
    emojis: split(
      "🧡 💛 💚 💙 💜 🖤 🤍 🤎 💔 ❣️ 💕 💞 💓 💗 💖 💘 💝 💟 ☮️ ✝️ ☪️ 🕉️ ☸️ ✡️ 🔯 🕎 ☯️ ☦️ 🛐 ⛎ ♈ ♉ ♊ ♋ ♌ ♍ ♎ ♏ ♐ ♑ ♒ ♓ 🆔 ⚛️ 🉑 ☢️ ☣️ 📴 📳 🈶 🈚 🈸 🈺 🈷️ ✴️ 🆚 💮 🉐 ㊙️ ㊗️ 🈴 🈵 🈹 🈲 🅰️ 🅱️ 🆎 🆑 🅾️ 🆘 ❌ ⭕ 🛑 ⛔ 📛 🚫 💢 ♨️ 🚷 🚯 🚳 🚱 🔞 📵 🚭 ❗ ❕ ❓ ❔ ‼️ ⁉️ 🔅 🔆 〽️ ⚠️ 🚸 🔱 ⚜️ 🔰 ♻️ ✅ 🈯 💹 ❇️ ✳️ ❎ 🌐 💠 Ⓜ️ 🌀 💤 🏧 🚾 ♿ 🅿️ 🈳 🈂️ 🛂 🛃 🛄 🛅 🚹 🚺 🚼 ⚧️ 🚻 🚮 🎦 📶 🈁 ℹ️ 🔤 🔡 🔢 🔠 🎵 🎶 🎼 🎤 🎧 🎷 🪗 🎸 🎹 🎺 🎻 🪕 🥁 🪘 ⚽ 🏀 🏈 ⚾ 🥎 🎾 🏐 🏉 🥏 🎱 🪀 🏓 🏸 🏒 🏑 🥍 🏏 🪃 🥅 ⛳ 🪁 🏹 🎣 🤿 🥊 🥋 🎽 🛹 🛼 🛷 ⛸️ 🥌 🎿 🪂 🏆 🥇 🥈 🥉 🏅 🎖️ 🏵️ 🎗️ 🎫 🎟️ 🎭 🎨 🎬"
    ),
  },
  {
    id: "flags",
    label: "Flags",
    icon: "🏁",
    emojis: split(
      "🏁 🚩 🎌 🏴 🏳️ 🏳️‍🌈 🏳️‍⚧️ 🏴‍☠️ 🇵🇰 🇮🇳 🇧🇩 🇦🇫 🇮🇷 🇹🇷 🇸🇦 🇦🇪 🇶🇦 🇰🇼 🇬🇧 🇺🇸 🇨🇦 🇦🇺 🇳🇿 🇩🇪 🇫🇷 🇪🇸 🇮🇹 🇵🇹 🇳🇱 🇧🇪 🇨🇭 🇦🇹 🇸🇪 🇳🇴 🇩🇰 🇫🇮 🇮🇪 🇵🇱 🇬🇷 🇷🇺 🇺🇦 🇨🇳 🇯🇵 🇰🇷 🇹🇭 🇻🇳 🇮🇩 🇲🇾 🇸🇬 🇵🇭 🇧🇷 🇦🇷 🇲🇽 🇨🇱 🇨🇴 🇵🇪 🇿🇦 🇪🇬 🇳🇬 🇰🇪 🇲🇦 🇩🇿 🇮🇶 🇸🇾 🇱🇧 🇯🇴 🇵🇸 🇾🇪 🇴🇲 🇧🇭 🇱🇰 🇳🇵 🇲🇲 🇰🇭 🇱🇦 🇲🇻 🇧🇹 🇰🇿 🇺🇿 🇦🇿 🇬🇪 🇦🇲"
    ),
  },
];

/** emoji -> search keywords. Search matches any keyword containing the query. */
export const EMOJI_KEYWORDS: Record<string, string[]> = {
  "😀": ["smile", "happy", "grin"], "😂": ["laugh", "joy", "tears", "funny", "lol"],
  "🤣": ["laugh", "rofl", "funny"], "😅": ["sweat", "nervous", "laugh"],
  "😊": ["smile", "blush", "happy"], "😍": ["love", "heart eyes", "crush"],
  "🥰": ["love", "hearts", "adore"], "😘": ["kiss", "love"], "😎": ["cool", "sunglasses"],
  "🤔": ["think", "hmm", "wonder"], "🤨": ["suspicious", "eyebrow"], "😐": ["neutral", "meh"],
  "🙄": ["eye roll", "whatever"], "😴": ["sleep", "tired", "zzz"], "🥱": ["yawn", "tired", "bored"],
  "😭": ["cry", "sob", "sad", "tears"], "😢": ["cry", "sad", "tear"], "😱": ["scream", "scared", "shock"],
  "😡": ["angry", "mad", "rage"], "🤬": ["swear", "angry", "cursing"], "🥳": ["party", "celebrate", "birthday"],
  "🤯": ["mind blown", "wow", "shock"], "🥺": ["pleading", "please", "puppy eyes"],
  "😳": ["embarrassed", "blush", "shy"], "🤤": ["drool", "hungry", "yum"],
  "🥵": ["hot", "sweating"], "🥶": ["cold", "freezing"], "🤒": ["sick", "ill", "fever"],
  "🤢": ["sick", "nausea", "green"], "😷": ["mask", "sick"], "👻": ["ghost", "boo", "halloween"],
  "💀": ["skull", "dead", "dying laughing"], "💩": ["poop", "shit"], "🤡": ["clown", "fool"],
  "👽": ["alien", "ufo"], "🤖": ["robot", "bot"], "😺": ["cat", "smile"],
  "❤️": ["heart", "love", "red"], "🧡": ["heart", "orange"], "💛": ["heart", "yellow"],
  "💚": ["heart", "green"], "💙": ["heart", "blue"], "💜": ["heart", "purple"],
  "🖤": ["heart", "black"], "🤍": ["heart", "white"], "💔": ["heart", "broken", "heartbreak"],
  "💕": ["hearts", "love"], "💖": ["heart", "sparkle", "love"], "💘": ["heart", "arrow", "cupid"],
  "🔥": ["fire", "hot", "lit", "flame"], "✨": ["sparkles", "stars", "magic", "shine"],
  "💯": ["100", "hundred", "perfect", "real"], "🎉": ["party", "celebrate", "tada", "confetti"],
  "🎊": ["confetti", "party"], "⭐": ["star"], "🌟": ["star", "glow"], "💫": ["dizzy", "star", "sparkle"],
  "⚡": ["lightning", "bolt", "energy", "zap"], "🌈": ["rainbow"], "☀️": ["sun", "sunny"],
  "🌙": ["moon", "night"], "☁️": ["cloud"], "🌧️": ["rain"], "❄️": ["snow", "snowflake", "cold"],
  "🌊": ["wave", "ocean", "sea"], "💧": ["water", "drop"], "💦": ["sweat", "water", "splash"],
  "👍": ["thumbs up", "like", "yes", "ok", "good"], "👎": ["thumbs down", "dislike", "no", "bad"],
  "👏": ["clap", "applause", "bravo"], "🙏": ["pray", "please", "thanks", "namaste"],
  "🙌": ["hands up", "celebrate", "praise"], "🤝": ["handshake", "deal", "agree"],
  "💪": ["muscle", "strong", "flex", "gym"], "👌": ["ok", "perfect", "fine"],
  "✌️": ["peace", "victory", "two"], "🤞": ["fingers crossed", "luck", "hope"],
  "🤙": ["call me", "shaka"], "👋": ["wave", "hello", "hi", "bye"],
  "🫶": ["heart hands", "love"], "🤦": ["facepalm", "oh no"], "🤷": ["shrug", "dunno", "whatever"],
  "💃": ["dance", "woman", "salsa"], "🕺": ["dance", "man", "disco"],
  "👀": ["eyes", "look", "watching"], "🧠": ["brain", "smart", "mind"],
  "🐶": ["dog", "puppy"], "🐱": ["cat", "kitten"], "🐭": ["mouse"], "🐰": ["rabbit", "bunny"],
  "🦊": ["fox"], "🐻": ["bear"], "🐼": ["panda"], "🐨": ["koala"], "🐯": ["tiger"],
  "🦁": ["lion", "king"], "🐮": ["cow"], "🐷": ["pig"], "🐸": ["frog"],
  "🐵": ["monkey"], "🙈": ["monkey", "see no evil", "shy"], "🐔": ["chicken", "hen"],
  "🐧": ["penguin"], "🦉": ["owl"], "🦋": ["butterfly"], "🐝": ["bee", "honey"],
  "🐢": ["turtle", "slow"], "🐍": ["snake"], "🐙": ["octopus"], "🦈": ["shark"],
  "🐬": ["dolphin"], "🐘": ["elephant"], "🦒": ["giraffe"], "🦄": ["unicorn", "magic"],
  "🌹": ["rose", "flower", "love"], "🌻": ["sunflower", "flower"], "🌸": ["cherry blossom", "flower", "pink"],
  "🌴": ["palm", "tree", "beach"], "🍀": ["clover", "luck", "four leaf"],
  "🍕": ["pizza", "food"], "🍔": ["burger", "hamburger", "food"], "🍟": ["fries", "chips"],
  "🌮": ["taco"], "🍣": ["sushi"], "🍜": ["noodles", "ramen"], "🍛": ["curry", "rice"],
  "🍗": ["chicken", "drumstick"], "🥩": ["steak", "meat"], "🧀": ["cheese"],
  "🍎": ["apple", "fruit"], "🍌": ["banana"], "🍓": ["strawberry"], "🍇": ["grapes"],
  "🍉": ["watermelon"], "🥭": ["mango"], "🍋": ["lemon", "sour"], "🌶️": ["chilli", "pepper", "spicy", "hot"],
  "🍰": ["cake", "dessert"], "🎂": ["birthday", "cake"], "🍩": ["donut", "doughnut"],
  "🍪": ["cookie", "biscuit"], "🍫": ["chocolate"], "🍦": ["ice cream"],
  "☕": ["coffee", "tea", "cafe"], "🍵": ["tea", "green tea"],
  "🫖": ["teapot", "tea"], "🥤": ["soda", "drink", "cup"], "🧋": ["boba", "bubble tea"],
  "🍺": ["beer"], "🍷": ["wine"], "🥂": ["cheers", "champagne", "toast"],
  "🚗": ["car", "drive"], "✈️": ["plane", "flight", "travel", "fly"], "🚀": ["rocket", "launch", "space"],
  "🚲": ["bike", "bicycle", "cycle"], "🏍️": ["motorbike", "motorcycle"], "🛺": ["rickshaw", "tuk tuk", "auto"],
  "🏠": ["home", "house"], "🕌": ["mosque", "masjid"], "🏖️": ["beach"], "🏔️": ["mountain"],
  "📱": ["phone", "mobile", "iphone"], "💻": ["laptop", "computer", "code"],
  "📷": ["camera", "photo"], "🎵": ["music", "note", "song"], "🎶": ["music", "notes", "song"],
  "🎤": ["mic", "microphone", "sing", "karaoke"], "🎧": ["headphones", "music"],
  "🎸": ["guitar", "music"], "⚽": ["football", "soccer", "ball"], "🏏": ["cricket", "bat"],
  "🏀": ["basketball"], "🎾": ["tennis"], "🏆": ["trophy", "win", "champion", "cup"],
  "🥇": ["gold", "medal", "first", "win"], "🎮": ["game", "controller", "gaming"],
  "🕹️": ["joystick", "game", "arcade"], "🎲": ["dice", "game", "luck"],
  "💰": ["money", "bag", "cash", "rich"], "💸": ["money", "cash", "spend", "fly"],
  "💎": ["diamond", "gem"], "🎁": ["gift", "present", "birthday"], "🎈": ["balloon", "party"],
  "🔑": ["key"], "🔒": ["lock", "locked", "private"], "💡": ["idea", "light", "bulb"],
  "📚": ["books", "study", "read"], "✏️": ["pencil", "write"], "⏰": ["alarm", "clock", "time"],
  "✅": ["check", "done", "yes", "tick"], "❌": ["cross", "no", "wrong", "x"],
  "❓": ["question", "what"], "❗": ["exclamation", "important"], "💤": ["sleep", "zzz", "tired"],
  "🆘": ["sos", "help"], "♻️": ["recycle"], "⚠️": ["warning", "alert"],
  "🇵🇰": ["pakistan", "flag", "pk"], "🇮🇳": ["india", "flag"], "🇬🇧": ["uk", "britain", "england", "flag"],
  "🇺🇸": ["usa", "america", "flag"], "🏳️‍🌈": ["rainbow flag", "pride"],
};

/** Flat "emoji keywords…" index, handy for simple substring search. */
export const EMOJI_SEARCH_INDEX: Record<string, string> = Object.fromEntries(
  Object.entries(EMOJI_KEYWORDS).map(([emoji, words]) => [emoji, words.join(" ")])
);

export function searchEmojis(query: string): string[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const cat of EMOJI_CATEGORIES) {
    const catHit = cat.id.includes(q) || cat.label.toLowerCase().includes(q);
    for (const emoji of cat.emojis) {
      if (seen.has(emoji)) continue;
      const words = EMOJI_KEYWORDS[emoji];
      if (catHit || (words && words.some((w) => w.includes(q)))) {
        seen.add(emoji);
        out.push(emoji);
      }
    }
  }
  return out;
}

/* Skin tones ------------------------------------------------------- */

export interface SkinTone {
  id: string;
  label: string;
  /** Fitzpatrick modifier, "" for the default yellow. */
  modifier: string;
  swatch: string;
}

export const SKIN_TONES: SkinTone[] = [
  { id: "default", label: "Default", modifier: "", swatch: "✋" },
  { id: "light", label: "Light", modifier: "\u{1F3FB}", swatch: "✋🏻" },
  { id: "medium-light", label: "Medium light", modifier: "\u{1F3FC}", swatch: "✋🏼" },
  { id: "medium", label: "Medium", modifier: "\u{1F3FD}", swatch: "✋🏽" },
  { id: "medium-dark", label: "Medium dark", modifier: "\u{1F3FE}", swatch: "✋🏾" },
  { id: "dark", label: "Dark", modifier: "\u{1F3FF}", swatch: "✋🏿" },
];

const SKIN_TONE_MODIFIERS = SKIN_TONES.map((t) => t.modifier).filter(Boolean);

/** Base emojis that accept a Fitzpatrick modifier (hands + common people). */
const SKIN_TONEABLE = new Set(
  split(
    "👋 🤚 🖐️ ✋ 🖖 🫱 🫲 🫳 🫴 👌 🤌 🤏 ✌️ 🤞 🫰 🤟 🤘 🤙 👈 👉 👆 🖕 👇 ☝️ 🫵 👍 👎 ✊ 👊 🤛 🤜 👏 🙌 👐 🤲 🤝 🙏 ✍️ 💅 🤳 💪 🦵 🦶 👂 🦻 👃 👶 🧒 👦 👧 🧑 👱 👨 🧔 👩 🧓 👴 👵 🙍 🙎 🙅 🙆 💁 🙋 🧏 🙇 🤦 🤷 👮 🕵️ 💂 🥷 👷 🤴 👸 👳 👲 🧕 🤵 👰 🤰 🤱 👼 🎅 🤶 🦸 🦹 🧙 🧚 🧛 🧜 🧝 💆 💇 🚶 🧍 🧎 🏃 💃 🕺 🧖 🧗 🏌️ 🏄 🚣 🏊 ⛹️ 🏋️ 🚴 🤸 🤾 🤽 🤹 🧘 🛀 🛌 👭 👫 👬"
  ).map((e) => e.replace(/\uFE0F/g, ""))
);

/**
 * Apply a skin tone to an emoji where that is valid. `tone` may be a
 * SKIN_TONES id ("medium"), a raw modifier ("🏽") or "" for default.
 * Emojis that don't take a modifier (and ZWJ sequences) come back unchanged.
 */
export function applySkinTone(emoji: string, tone: string): string {
  const modifier =
    SKIN_TONES.find((t) => t.id === tone)?.modifier ??
    (SKIN_TONE_MODIFIERS.includes(tone) ? tone : "");
  // Strip any existing modifier / variation selector to get the base.
  let base = emoji;
  for (const m of SKIN_TONE_MODIFIERS) base = base.split(m).join("");
  base = base.replace(/\uFE0F/g, "");
  if (!SKIN_TONEABLE.has(base)) return emoji;
  if (base.includes("\u200D")) return emoji; // ZWJ sequence — leave alone.
  return modifier ? base + modifier : emoji.replace(/[\u{1F3FB}-\u{1F3FF}]/gu, "");
}

export function isSkinToneable(emoji: string): boolean {
  return SKIN_TONEABLE.has(emoji.replace(/\uFE0F/g, ""));
}

/* ------------------------------------------------------------------ */
/* Stickers                                                            */
/* ------------------------------------------------------------------ */

export interface Sticker {
  id: string;
  /** Pack id this sticker belongs to. */
  pack: string;
  label: string;
  /** One emoji, or a two-emoji combo. */
  emoji: string;
  anim: FunAnim;
  /** CSS background for the sticker tile. */
  bg: string;
}

export interface StickerPack {
  id: string;
  label: string;
  icon: string;
  stickers: Sticker[];
}

const grad = (a: string, b: string) => `linear-gradient(135deg, ${a}, ${b})`;

export const STICKER_PACKS: StickerPack[] = [
  {
    id: "vibes",
    label: "Vibes",
    icon: "✨",
    stickers: [
      { id: "vibes-fire", pack: "vibes", label: "On fire", emoji: "🔥", anim: "wiggle", bg: grad("#FFE3D3", "#FFC4A3") },
      { id: "vibes-sparkle", pack: "vibes", label: "Sparkle", emoji: "✨", anim: "pop", bg: grad("#FFF3C4", "#FFE08A") },
      { id: "vibes-cool", pack: "vibes", label: "Too cool", emoji: "😎", anim: "float", bg: grad("#D6F0FF", "#A8DCFF") },
      { id: "vibes-party", pack: "vibes", label: "Party time", emoji: "🥳", anim: "bounce", bg: grad("#FFE0F0", "#FFB8DC") },
      { id: "vibes-100", pack: "vibes", label: "100%", emoji: "💯", anim: "pop", bg: grad("#FFE1E1", "#FFB3B3") },
      { id: "vibes-crown", pack: "vibes", label: "Royalty", emoji: "👑", anim: "float", bg: grad("#FFF0B8", "#FFD95E") },
      { id: "vibes-rocket", pack: "vibes", label: "To the moon", emoji: "🚀", anim: "float", bg: grad("#E3DEFF", "#BDB0FF") },
      { id: "vibes-heart", pack: "vibes", label: "Big love", emoji: "❤️", anim: "pop", bg: grad("#FFE0E6", "#FFB3C2") },
      { id: "vibes-star", pack: "vibes", label: "Star", emoji: "🌟", anim: "spin", bg: grad("#FFF6C9", "#FFE98A") },
      { id: "vibes-music", pack: "vibes", label: "On repeat", emoji: "🎧🎶", anim: "bounce", bg: grad("#DFF7EE", "#A9ECD4") },
      { id: "vibes-dance", pack: "vibes", label: "Dance break", emoji: "💃", anim: "wiggle", bg: grad("#FFE3F3", "#FFBFE3") },
      { id: "vibes-moon", pack: "vibes", label: "Night owl", emoji: "🦉🌙", anim: "float", bg: grad("#DCD6FF", "#A99CFF") },
      { id: "vibes-rainbow", pack: "vibes", label: "Good vibes only", emoji: "🌈", anim: "float", bg: grad("#E0F7FF", "#FFE0F0") },
      { id: "vibes-clap", pack: "vibes", label: "Bravo", emoji: "👏", anim: "bounce", bg: grad("#FFF0D6", "#FFD9A0") },
      { id: "vibes-muscle", pack: "vibes", label: "Beast mode", emoji: "💪", anim: "pop", bg: grad("#FFE8D6", "#FFC79E") },
      { id: "vibes-gem", pack: "vibes", label: "Rare find", emoji: "💎", anim: "spin", bg: grad("#D9F6FF", "#9FE3FF") },
    ],
  },
  {
    id: "world",
    label: "Around the World",
    icon: "🌍",
    stickers: [
      { id: "world-coffee", pack: "world", label: "Coffee first", emoji: "☕🫖", anim: "float", bg: grad("#FFE8CC", "#FFCF99") },
      { id: "world-pizza", pack: "world", label: "Pizza night", emoji: "🍕🔥", anim: "bounce", bg: grad("#FFE3C2", "#FFB877") },
      { id: "world-match", pack: "world", label: "Match day", emoji: "⚽🏆", anim: "bounce", bg: grad("#DFF7E3", "#A9E8B8") },
      { id: "world-plane", pack: "world", label: "Wanderlust", emoji: "✈️🌍", anim: "float", bg: grad("#D6F0FF", "#A8DCFF") },
      { id: "world-train", pack: "world", label: "Train window views", emoji: "🚆💨", anim: "wiggle", bg: grad("#FFF3C4", "#A9ECD4") },
      { id: "world-sushi", pack: "world", label: "Sushi break", emoji: "🍣☕", anim: "pop", bg: grad("#FFEFD6", "#FFD29E") },
      { id: "world-beach", pack: "world", label: "Beach day", emoji: "🏖️☀️", anim: "bounce", bg: grad("#FFF0B8", "#FFC95E") },
      { id: "world-mountain", pack: "world", label: "Mountain air", emoji: "🏔️✨", anim: "float", bg: grad("#E2F7E8", "#B0E8C4") },
      { id: "world-festival", pack: "world", label: "Festival energy", emoji: "🎪🎉", anim: "bounce", bg: grad("#FFE0E6", "#FFC2A3") },
      { id: "world-grandma", pack: "world", label: "Grandma approved", emoji: "👵❤️", anim: "pop", bg: grad("#FFE8F0", "#FFC4D6") },
      { id: "world-candle", pack: "world", label: "Power's out", emoji: "🕯️😅", anim: "wiggle", bg: grad("#E8E4FF", "#C4B8FF") },
      { id: "world-fix", pack: "world", label: "DIY genius", emoji: "🔧💡", anim: "pop", bg: grad("#FFF3C4", "#D6F0FF") },
      { id: "world-globe", pack: "world", label: "One world", emoji: "🌎💚", anim: "float", bg: grad("#DFF7E3", "#8FE0B0") },
      { id: "world-gift", pack: "world", label: "Gift time", emoji: "🎁🌙", anim: "bounce", bg: grad("#E3DEFF", "#FFE8B8") },
      { id: "world-bbq", pack: "world", label: "BBQ night", emoji: "🍗🌶️", anim: "wiggle", bg: grad("#FFE1D6", "#FFAB8A") },
      { id: "world-chat", pack: "world", label: "Good chat", emoji: "💬☕", anim: "float", bg: grad("#FFEFD6", "#FFD6E8") },
    ],
  },
  {
    id: "reactions",
    label: "Reactions",
    icon: "😂",
    stickers: [
      { id: "react-lol", pack: "reactions", label: "Dying laughing", emoji: "🤣", anim: "wiggle", bg: grad("#FFF3C4", "#FFE08A") },
      { id: "react-wow", pack: "reactions", label: "Mind blown", emoji: "🤯", anim: "pop", bg: grad("#FFE0F0", "#FFB8DC") },
      { id: "react-eyes", pack: "reactions", label: "I see you", emoji: "👀", anim: "wiggle", bg: grad("#E8F4FF", "#B8DCFF") },
      { id: "react-facepalm", pack: "reactions", label: "Facepalm", emoji: "🤦", anim: "wiggle", bg: grad("#FFE8D6", "#FFCFAB") },
      { id: "react-shrug", pack: "reactions", label: "Dunno", emoji: "🤷", anim: "float", bg: grad("#E3F7F0", "#A9ECD4") },
      { id: "react-sob", pack: "reactions", label: "Full sob", emoji: "😭", anim: "bounce", bg: grad("#D6EAFF", "#A8CFFF") },
      { id: "react-pleading", pack: "reactions", label: "Please?", emoji: "🥺", anim: "float", bg: grad("#FFE8F0", "#FFC9DC") },
      { id: "react-angry", pack: "reactions", label: "Fuming", emoji: "😤", anim: "wiggle", bg: grad("#FFE1E1", "#FFA8A8") },
      { id: "react-sleepy", pack: "reactions", label: "So sleepy", emoji: "🥱", anim: "float", bg: grad("#E3DEFF", "#BDB0FF") },
      { id: "react-shock", pack: "reactions", label: "No way!", emoji: "😱", anim: "pop", bg: grad("#FFF0D6", "#FFD9A0") },
      { id: "react-think", pack: "reactions", label: "Hmm…", emoji: "🤔", anim: "float", bg: grad("#FFF6C9", "#FFE98A") },
      { id: "react-skull", pack: "reactions", label: "I'm dead", emoji: "💀", anim: "wiggle", bg: grad("#ECEAF4", "#CFC9E8") },
      { id: "react-clown", pack: "reactions", label: "Clown moment", emoji: "🤡", anim: "bounce", bg: grad("#FFE0E6", "#B8E6FF") },
      { id: "react-popcorn", pack: "reactions", label: "Watching the drama", emoji: "🍿", anim: "bounce", bg: grad("#FFF3C4", "#FFC4A3") },
      { id: "react-sus", pack: "reactions", label: "Suspicious", emoji: "🤨", anim: "wiggle", bg: grad("#FFEFD6", "#E3DEFF") },
      { id: "react-yawn", pack: "reactions", label: "Bored now", emoji: "🙄", anim: "float", bg: grad("#E8E4FF", "#FFD6E8") },
    ],
  },
];

export const ALL_STICKERS: Sticker[] = STICKER_PACKS.flatMap((p) => p.stickers);

export function stickerById(id: string | undefined | null): Sticker | undefined {
  if (!id) return undefined;
  return ALL_STICKERS.find((s) => s.id === id);
}

/* ------------------------------------------------------------------ */
/* Built-in animated GIF-style tiles (no external API — see top note)  */
/* ------------------------------------------------------------------ */

export type GifCategory = "reactions" | "funny" | "love" | "world" | "party" | "mood";

export interface GifTile {
  id: string;
  title: string;
  category: GifCategory;
  /** Emoji string rendered large and animated over the gradient. */
  scene: string;
  gradient: string;
  anim: FunAnim;
}

export const GIF_CATEGORIES: { id: GifCategory | "all"; label: string }[] = [
  { id: "all", label: "All" },
  { id: "reactions", label: "Reactions" },
  { id: "funny", label: "Funny" },
  { id: "love", label: "Love" },
  { id: "world", label: "Around the World" },
  { id: "party", label: "Party" },
  { id: "mood", label: "Mood" },
];

export const GIF_TILES: GifTile[] = [
  { id: "gif-lol", title: "Can't stop laughing", category: "reactions", scene: "🤣💦", gradient: grad("#FFD93D", "#FF9F45"), anim: "wiggle" },
  { id: "gif-wow", title: "Mind = blown", category: "reactions", scene: "🤯💥", gradient: grad("#FF6B6B", "#C44569"), anim: "pop" },
  { id: "gif-clap", title: "Slow clap", category: "reactions", scene: "👏👏", gradient: grad("#6D4AFF", "#8B6CFF"), anim: "bounce" },
  { id: "gif-eyes", title: "Side eye", category: "reactions", scene: "👀🍿", gradient: grad("#4ECDC4", "#1A9E8F"), anim: "wiggle" },
  { id: "gif-shock", title: "Wait, WHAT?", category: "reactions", scene: "😱⚡", gradient: grad("#FFB84D", "#FF6B6B"), anim: "pop" },
  { id: "gif-cat-dance", title: "Cat dance party", category: "funny", scene: "🐱🪩", gradient: grad("#F368E0", "#6D4AFF"), anim: "bounce" },
  { id: "gif-banana", title: "Banana slip", category: "funny", scene: "🍌😵", gradient: grad("#FFE66D", "#FF9F45"), anim: "spin" },
  { id: "gif-clown", title: "Clown energy", category: "funny", scene: "🤡🎈", gradient: grad("#FF6B6B", "#FFD93D"), anim: "bounce" },
  { id: "gif-potato", title: "Couch potato mode", category: "funny", scene: "🥔📺", gradient: grad("#C8A97E", "#8B6C4A"), anim: "float" },
  { id: "gif-frog", title: "Frog sipping tea", category: "funny", scene: "🐸☕", gradient: grad("#0FBF8F", "#4ECDC4"), anim: "float" },
  { id: "gif-hearts", title: "Hearts everywhere", category: "love", scene: "🥰💕", gradient: grad("#FF8FA3", "#FF5E7E"), anim: "pop" },
  { id: "gif-kiss", title: "Blowing a kiss", category: "love", scene: "😘💋", gradient: grad("#FFB8DC", "#FF6B9D"), anim: "float" },
  { id: "gif-roses", title: "Roses for you", category: "love", scene: "🌹✨", gradient: grad("#C44569", "#FF6B6B"), anim: "float" },
  { id: "gif-crush", title: "Crush detected", category: "love", scene: "😍💘", gradient: grad("#FF9FBC", "#C44569"), anim: "bounce" },
  { id: "gif-coffee", title: "Coffee fixes everything", category: "world", scene: "☕🫖", gradient: grad("#E8A04C", "#B85C1E"), anim: "float" },
  { id: "gif-pizza", title: "Pizza is ready!", category: "world", scene: "🍕🔥", gradient: grad("#FF9F45", "#E5484D"), anim: "bounce" },
  { id: "gif-goal", title: "GOAL! Stadium erupts", category: "world", scene: "⚽🎆", gradient: grad("#0FBF8F", "#0B7A5C"), anim: "pop" },
  { id: "gif-parade", title: "Street parade", category: "world", scene: "🚚🌸🎉", gradient: grad("#F368E0", "#FFB84D"), anim: "wiggle" },
  { id: "gif-drums", title: "Drum beats drop", category: "world", scene: "🥁💃", gradient: grad("#FF6B6B", "#F368E0"), anim: "bounce" },
  { id: "gif-confetti", title: "Confetti cannon", category: "party", scene: "🎉🎊", gradient: grad("#6D4AFF", "#F368E0"), anim: "pop" },
  { id: "gif-disco", title: "Disco fever", category: "party", scene: "🪩🕺", gradient: grad("#341F97", "#F368E0"), anim: "spin" },
  { id: "gif-cheers", title: "Cheers to that", category: "party", scene: "🥂✨", gradient: grad("#FFD93D", "#FF9F45"), anim: "bounce" },
  { id: "gif-fireworks", title: "Fireworks finale", category: "party", scene: "🎆🎇", gradient: grad("#14122B", "#6D4AFF"), anim: "pop" },
  { id: "gif-sleepy", title: "Running on empty", category: "mood", scene: "🥱💤", gradient: grad("#8B6CFF", "#4A3A8A"), anim: "float" },
  { id: "gif-zen", title: "Zen mode", category: "mood", scene: "🧘🌸", gradient: grad("#A9ECD4", "#0FBF8F"), anim: "float" },
  { id: "gif-fire-mood", title: "In my element", category: "mood", scene: "😎🔥", gradient: grad("#FF6B6B", "#FFB84D"), anim: "wiggle" },
  { id: "gif-rain", title: "Rainy day feels", category: "mood", scene: "🌧️☕", gradient: grad("#5B7FA6", "#2E4A6B"), anim: "float" },
  { id: "gif-sparkle-mood", title: "Main character energy", category: "mood", scene: "✨👑✨", gradient: grad("#FFD93D", "#F368E0"), anim: "pop" },
];

export function gifById(id: string | undefined | null): GifTile | undefined {
  if (!id) return undefined;
  return GIF_TILES.find((g) => g.id === id);
}

/* ------------------------------------------------------------------ */
/* Sounds (synthesized in soundboard.ts — ids must match)              */
/* ------------------------------------------------------------------ */

export interface SoundDef {
  id: string;
  label: string;
  emoji: string;
  desc: string;
}

export const SOUNDS: SoundDef[] = [
  { id: "rimshot", label: "Rimshot", emoji: "🥁", desc: "Ba-dum, tss! For your worst jokes." },
  { id: "dun-dun", label: "Dun Dun", emoji: "😱", desc: "Dramatic plot-twist sting." },
  { id: "pop", label: "Pop", emoji: "🫧", desc: "A cheerful little bubble pop." },
  { id: "airhorn", label: "Airhorn", emoji: "📣", desc: "Maximum hype, minimum subtlety." },
  { id: "sad-trombone", label: "Sad Trombone", emoji: "🎺", desc: "Wah wah waaah. Better luck next time." },
  { id: "ding", label: "Ding", emoji: "🔔", desc: "Correct answer energy." },
];

export function soundById(id: string | undefined | null): SoundDef | undefined {
  if (!id) return undefined;
  return SOUNDS.find((s) => s.id === id);
}

/* ------------------------------------------------------------------ */
/* Icebreakers + This or That                                          */
/* ------------------------------------------------------------------ */

export interface Icebreaker {
  id: string;
  text: string;
  category: string;
}

export const ICEBREAKERS: Icebreaker[] = [
  { id: "ib-01", text: "What's the most chaotic thing on your camera roll right now?", category: "Bold" },
  { id: "ib-02", text: "Confess: what's your most-played song that you'd never admit to in public?", category: "Bold" },
  { id: "ib-03", text: "What's the pettiest reason you've ever stopped talking to someone?", category: "Bold" },
  { id: "ib-04", text: "If your search history got read out loud, what's the first thing you'd explain?", category: "Bold" },
  { id: "ib-05", text: "What's a lie you tell so often you've started believing it?", category: "Bold" },
  { id: "ib-06", text: "Rate your own cooking out of 10 — and what's the dish that proves it?", category: "Bold" },
  { id: "ib-07", text: "What's the weirdest compliment you've ever received?", category: "Funny" },
  { id: "ib-08", text: "If animals could talk, which one would be the rudest?", category: "Funny" },
  { id: "ib-09", text: "What's your go-to karaoke song, and how badly do you butcher it?", category: "Funny" },
  { id: "ib-10", text: "You get a warning label. What does yours say?", category: "Funny" },
  { id: "ib-11", text: "What's the dumbest way you've ever injured yourself?", category: "Funny" },
  { id: "ib-12", text: "If you had to wear one outfit forever, what are you stuck in?", category: "Funny" },
  { id: "ib-13", text: "What would your autobiography be titled?", category: "Funny" },
  { id: "ib-14", text: "What's a skill you have that's completely useless?", category: "Funny" },
  { id: "ib-15", text: "What's something you believed as a kid that turned out hilariously wrong?", category: "Funny" },
  { id: "ib-16", text: "If your life had a laugh track, when would it play most?", category: "Funny" },
  { id: "ib-17", text: "What's a small thing that instantly makes your day better?", category: "Deep" },
  { id: "ib-18", text: "What's the best advice you've ever ignored?", category: "Deep" },
  { id: "ib-19", text: "If you could relive one ordinary day, which one and why?", category: "Deep" },
  { id: "ib-20", text: "What's something you're still trying to prove to yourself?", category: "Deep" },
  { id: "ib-21", text: "When did you last change your mind about something big?", category: "Deep" },
  { id: "ib-22", text: "What's a compliment you still think about years later?", category: "Deep" },
  { id: "ib-23", text: "What does your perfect slow Sunday look like?", category: "Deep" },
  { id: "ib-24", text: "What's one thing you'd tell your 16-year-old self?", category: "Deep" },
  { id: "ib-25", text: "Tea or coffee — and how many cups before you're a functioning human?", category: "Everyday" },
  { id: "ib-26", text: "Pineapple on pizza settled nothing. What food opinion will you defend to the end?", category: "Everyday" },
  { id: "ib-27", text: "What's your family's most dramatic group-chat moment?", category: "Everyday" },
  { id: "ib-28", text: "Power cut at dinner time. What's the household move?", category: "Everyday" },
  { id: "ib-29", text: "Which relative asks the most awkward questions at every gathering?", category: "Everyday" },
  { id: "ib-30", text: "Your grandma's (or grandad's) one dish that no restaurant can beat — what is it?", category: "Everyday" },
  { id: "ib-31", text: "Big match on, guests arriving, phone at 2%. What survives?", category: "Everyday" },
  { id: "ib-32", text: "What's the most legendary DIY fix you've ever pulled off?", category: "Everyday" },
  { id: "ib-33", text: "Birthday money strategy: spend it, save it, or hide it from siblings?", category: "Everyday" },
  { id: "ib-34", text: "What's your taxi negotiation opening line in a new city?", category: "Everyday" },
  { id: "ib-35", text: "Summer fruit season: which one are you defending with your life?", category: "Everyday" },
  { id: "ib-36", text: "Unpopular opinion time: what's a food everyone loves that you can't stand?", category: "Hot take" },
  { id: "ib-37", text: "What's a movie everyone calls a masterpiece that bored you to tears?", category: "Hot take" },
  { id: "ib-38", text: "Pineapple on pizza: genius or crime? Defend your answer.", category: "Hot take" },
  { id: "ib-39", text: "What's a 'healthy habit' you think is secretly a scam?", category: "Hot take" },
  { id: "ib-40", text: "Morning people: are they actually happier, or just louder about it?", category: "Hot take" },
  { id: "ib-41", text: "What's the most overrated tourist spot you've ever visited?", category: "Hot take" },
  { id: "ib-42", text: "Texting 'k' — rude or efficient?", category: "Hot take" },
  { id: "ib-43", text: "If you won a free trip anywhere tomorrow, where are you landing?", category: "Dream" },
  { id: "ib-44", text: "You get one superpower, but only for boring everyday stuff. What is it?", category: "Dream" },
  { id: "ib-45", text: "What would you do with an extra hour every single day?", category: "Dream" },
  { id: "ib-46", text: "If money didn't matter, what job would you try for a year?", category: "Dream" },
  { id: "ib-47", text: "Design your dream house in one sentence.", category: "Dream" },
  { id: "ib-48", text: "Which fictional world would you move to, no questions asked?", category: "Dream" },
  { id: "ib-49", text: "What's the first thing you'd buy if you won big — the silly thing, not the sensible one?", category: "Dream" },
  { id: "ib-50", text: "Dinner with any three people, living or not. Who's at the table?", category: "Dream" },
  { id: "ib-51", text: "What's your most irrational fear?", category: "Bold" },
  { id: "ib-52", text: "Have you ever pretended to be on the phone to avoid someone? Who?", category: "Bold" },
  { id: "ib-53", text: "What's the longest you've gone without checking your phone — honestly?", category: "Bold" },
  { id: "ib-54", text: "What's a talent you'd show off at a talent show with zero practice?", category: "Funny" },
  { id: "ib-55", text: "If your pet (or a neighbour's) could review you, how many stars?", category: "Funny" },
  { id: "ib-56", text: "What's the worst haircut you've ever survived?", category: "Funny" },
  { id: "ib-57", text: "You have to give a TED talk tomorrow on something you know nothing about. Topic?", category: "Funny" },
  { id: "ib-58", text: "What's a song that instantly teleports you to a specific memory?", category: "Deep" },
  { id: "ib-59", text: "What's something you've gotten better at with age that surprised you?", category: "Deep" },
  { id: "ib-60", text: "Who's someone you admire but have never told?", category: "Deep" },
  { id: "ib-61", text: "What's your comfort food when everything's going wrong?", category: "Everyday" },
  { id: "ib-62", text: "Wedding season: are you there for the food, the music, or the gossip?", category: "Everyday" },
  { id: "ib-63", text: "What's the one phrase every parent says that lives in your head rent-free?", category: "Everyday" },
  { id: "ib-64", text: "Fries, crisps, or popcorn with your drink — pick your fighter.", category: "Everyday" },
  { id: "ib-65", text: "What's a hill you're willing to die on, no matter how small?", category: "Hot take" },
  { id: "ib-66", text: "Is cereal a soup? Settle this once and for all.", category: "Hot take" },
  { id: "ib-67", text: "What's the best decade for music, and why is everyone else wrong?", category: "Hot take" },
  { id: "ib-68", text: "If you could master one instrument overnight, which one?", category: "Dream" },
  { id: "ib-69", text: "What's a place that feels like home even though you don't live there?", category: "Deep" },
  { id: "ib-70", text: "What's the kindest thing a stranger has ever done for you?", category: "Deep" },
  { id: "ib-71", text: "Describe your current mood using only a weather forecast.", category: "Funny" },
  { id: "ib-72", text: "What's your villain origin story in one sentence?", category: "Bold" },
  { id: "ib-73", text: "Two truths and a lie — go. I'll guess.", category: "Bold" },
  { id: "ib-74", text: "What's the strangest thing you've ever eaten and secretly loved?", category: "Bold" },
  { id: "ib-75", text: "If today had a movie title, what would it be?", category: "Funny" },
  { id: "ib-76", text: "What's one tiny luxury you refuse to give up?", category: "Deep" },
];

export function randomIcebreaker(excludeId?: string): Icebreaker {
  const pool = excludeId ? ICEBREAKERS.filter((i) => i.id !== excludeId) : ICEBREAKERS;
  return pool[Math.floor(Math.random() * pool.length)];
}

export interface ThisOrThat {
  id: string;
  a: string;
  b: string;
}

export const THIS_OR_THAT: ThisOrThat[] = [
  { id: "tot-01", a: "Tea", b: "Coffee" },
  { id: "tot-02", a: "Beach holiday", b: "Mountain escape" },
  { id: "tot-03", a: "Early bird", b: "Night owl" },
  { id: "tot-04", a: "Pizza", b: "Sushi" },
  { id: "tot-05", a: "Texting", b: "Voice notes" },
  { id: "tot-06", a: "Cats", b: "Dogs" },
  { id: "tot-07", a: "Summer", b: "Winter" },
  { id: "tot-08", a: "Movies at home", b: "Cinema night" },
  { id: "tot-09", a: "Sweet", b: "Spicy" },
  { id: "tot-10", a: "City buzz", b: "Village calm" },
  { id: "tot-11", a: "Football", b: "Basketball" },
  { id: "tot-12", a: "Plan everything", b: "Wing it" },
  { id: "tot-13", a: "Books", b: "Podcasts" },
  { id: "tot-14", a: "Rainy day in", b: "Sunny day out" },
  { id: "tot-15", a: "Fries", b: "Popcorn" },
  { id: "tot-16", a: "Road trip", b: "Flight" },
  { id: "tot-17", a: "Big party", b: "Small circle" },
  { id: "tot-18", a: "Android", b: "iPhone" },
  { id: "tot-19", a: "Mango", b: "Watermelon" },
  { id: "tot-20", a: "Sing in the shower", b: "Dance in the kitchen" },
  { id: "tot-21", a: "Save money", b: "Spend on experiences" },
  { id: "tot-22", a: "Old songs", b: "New hits" },
  { id: "tot-23", a: "Window seat", b: "Aisle seat" },
  { id: "tot-24", a: "Spicy challenge", b: "Sweet tooth" },
  { id: "tot-25", a: "Morning coffee in silence", b: "Breakfast with everyone talking" },
  { id: "tot-26", a: "Know the future", b: "Change the past" },
];

export function randomThisOrThat(excludeId?: string): ThisOrThat {
  const pool = excludeId ? THIS_OR_THAT.filter((t) => t.id !== excludeId) : THIS_OR_THAT;
  return pool[Math.floor(Math.random() * pool.length)];
}

/** Poll starter ideas the parent can drop straight into a poll payload. */
export const POLL_IDEAS: { question: string; options: string[] }[] = [
  { question: "Tea or coffee?", options: ["Tea 🍵", "Coffee ☕", "Both, obviously"] },
  { question: "Best pizza topping?", options: ["Extra cheese 🧀", "Pepperoni", "Veggies 🫑", "Nothing, purist"] },
  { question: "Perfect weekend plan?", options: ["Sleep in 😴", "Road trip 🚗", "Food crawl 🍔", "Movie marathon 🎬"] },
  { question: "Who's winning the match?", options: ["Us, easily 🏆", "Too close to call", "Don't jinx it 🤫"] },
  { question: "Early bird or night owl?", options: ["Early bird 🌅", "Night owl 🦉"] },
];
