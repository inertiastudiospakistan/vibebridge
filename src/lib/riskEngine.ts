// Silent server-side risk scoring. Scores, reasons and thresholds in this
// module must NEVER be sent to the client UI. The client only ever sees
// generic outcomes ("Chat ended", a message that could not be sent, etc.).

export interface RiskAssessment {
  /** 0 = clean. Higher = more concerning. */
  delta: number;
  severity: 0 | 1 | 2 | 3; // 3 = severe, terminate now
  kind: string;
}

const NUMBER_WORDS: Record<string, string> = {
  zero: "0", one: "1", two: "2", three: "3", four: "4", five: "5", six: "6",
  seven: "7", eight: "8", nine: "9", ten: "10", eleven: "11", twelve: "12",
  thirteen: "13", fourteen: "14", fifteen: "15", sixteen: "16", seventeen: "17",
  eighteen: "18", nineteen: "19", twenty: "20"
};

const LEET: Record<string, string> = { "@": "a", "4": "a", "3": "e", "1": "i", "0": "o", "$": "s", "5": "s", "7": "t" };

/**
 * Normalize text for matching: lowercase, expand number words, collapse
 * spaced digits ("1 4" -> "14"), strip separators inside words, and undo
 * common leetspeak in alphabetic contexts while keeping real digits intact.
 */
export function normalizeText(raw: string): string {
  let text = ` ${String(raw ?? "").toLowerCase()} `;
  for (const [word, digit] of Object.entries(NUMBER_WORDS)) {
    text = text.replace(new RegExp(`\\b${word}\\b`, "g"), digit);
  }
  // "1 4" / "1-4" / "1.4" between single digits -> "14" (repeat for "1 4 5")
  for (let i = 0; i < 4; i++) {
    text = text.replace(/\b(\d)[\s.\-_/](\d)\b/g, "$1$2");
  }
  // leetspeak only when a letter is adjacent, so "14" stays "14" but "u18" stays searchable
  text = text.replace(/[a-z][a-z0-9@$]*|[a-z0-9@$]*[a-z]/g, (token) => {
    if (/^\d+$/.test(token)) return token;
    // keep trailing age digits: "14yo", "u18", "im14" must survive
    if (/^\d{1,2}(yo|yrs?|years?)$/.test(token)) return token;
    if (/^u\d{1,2}$/.test(token)) return token;
    if (/^(im|i'm)\d{1,2}$/.test(token)) return token;
    return token.split("").map((ch) => LEET[ch] ?? ch).join("");
  });
  text = text.replace(/[^a-z0-9\s']/g, " ").replace(/\s+/g, " ").trim();
  return text;
}

function claimedAge(normalized: string): number | null {
  const patterns: RegExp[] = [
    /\b(?:i am|im|i'm|age is|aged)\s*(\d{1,2})\b/,
    /\b(\d{1,2})\s*(?:yo|yrs old|years old|year old)\b/,
    /\bmy age\s*(?:is)?\s*(\d{1,2})\b/,
    /\bturning\s*(\d{1,2})\b/
  ];
  for (const pattern of patterns) {
    const match = normalized.match(pattern);
    if (match) {
      const age = Number(match[1]);
      if (age >= 5 && age <= 99) return age;
    }
  }
  return null;
}

const UNDERAGE_TERMS = [
  "u18", "under 18", "underage", "minor", "in school", "high school", "middle school",
  "8th grade", "9th grade", "10th grade", "11th grade", "12th grade", "schoolgirl", "schoolboy"
];

const SOLICITATION_TERMS = [
  "send pics", "send photos", "send nudes", "nudes", "sext", "secret chat",
  "dont tell anyone", "don't tell anyone", "keep this secret", "meet me alone",
  "are you alone", "home alone", "parents home", "your parents"
];

const AGE_ASKING_TERMS = ["how old are you", "what is your age", "your age", "asl", "age sex location"];

/**
 * Assess one chat message. `senderDeclaredAge` is the profile age the sender
 * entered (always >= 18 in the UI); a claimed age below 18 is a severe signal.
 */
export function assessMessage(rawText: string, senderDeclaredAge = 21): RiskAssessment {
  const text = normalizeText(rawText);
  if (!text) return { delta: 0, severity: 0, kind: "clean" };

  const age = claimedAge(text);
  if (age !== null && age < 18) {
    // Self-disclosed minor on an 18+ platform: severe, end the match.
    return { delta: 100, severity: 3, kind: "underage-self-disclosure" };
  }
  if (UNDERAGE_TERMS.some((term) => text.includes(term))) {
    const soliciting = SOLICITATION_TERMS.some((term) => text.includes(term));
    return soliciting
      ? { delta: 100, severity: 3, kind: "underage-solicitation" }
      : { delta: 35, severity: 2, kind: "underage-term" };
  }
  const soliciting = SOLICITATION_TERMS.some((term) => text.includes(term));
  const askingAge = AGE_ASKING_TERMS.some((term) => text.includes(term));
  if (soliciting && askingAge) return { delta: 30, severity: 2, kind: "age-asking-solicitation" };
  if (soliciting) return { delta: 12, severity: 1, kind: "solicitation-term" };
  if (askingAge) return { delta: 6, severity: 1, kind: "age-asking" };
  if (age !== null && Math.abs(age - senderDeclaredAge) >= 15) {
    return { delta: 8, severity: 1, kind: "age-mismatch" };
  }
  return { delta: 0, severity: 0, kind: "clean" };
}

/** Rapid skipping / spamming is a weak abuse signal. */
export function assessBehaviour(input: { skipsLastMinute: number; messagesLastMinute: number }): RiskAssessment {
  if (input.skipsLastMinute >= 12 || input.messagesLastMinute >= 40) {
    return { delta: 15, severity: 2, kind: "rapid-behaviour" };
  }
  if (input.skipsLastMinute >= 6 || input.messagesLastMinute >= 25) {
    return { delta: 5, severity: 1, kind: "fast-behaviour" };
  }
  return { delta: 0, severity: 0, kind: "clean" };
}

export interface RiskState {
  score: number;
  /** score >= 40: media + friend invites silently refused */
  restrictEscalations: boolean;
  /** score >= 70: step-up required before queueing again */
  requireStepUp: boolean;
  /** score >= 100: session blocked server-side */
  blocked: boolean;
}

export function riskState(score: number): RiskState {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  return {
    score: clamped,
    restrictEscalations: clamped >= 40,
    requireStepUp: clamped >= 70,
    blocked: clamped >= 100
  };
}

export function applyAssessment(currentScore: number, assessment: RiskAssessment): RiskState {
  return riskState(currentScore + assessment.delta);
}
