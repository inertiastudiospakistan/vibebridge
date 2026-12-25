// Synthesized soundboard — pure WebAudio, no audio files, no network.
// Sounds are short comic stings meant to play in both chats when sent.

let ctx: AudioContext | null = null;
let master: GainNode | null = null;

function getContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  try {
    if (!ctx) {
      const AC =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
      // Gentle limiter so the airhorn can't clip anyone's ears off.
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -18;
      comp.ratio.value = 8;
      master.connect(comp);
      comp.connect(ctx.destination);
    }
    return ctx;
  } catch {
    return null;
  }
}

/**
 * Create/resume the AudioContext. Call from a user gesture (e.g. opening
 * the picker or tapping send) so later playback isn't blocked by autoplay
 * policy. Returns true if audio looks usable.
 */
export function unlockAudio(): boolean {
  const ac = getContext();
  if (!ac) return false;
  try {
    if (ac.state === "suspended") void ac.resume().catch(() => undefined);
    // A silent blip inside the gesture fully unlocks some mobile browsers.
    const buffer = ac.createBuffer(1, 1, ac.sampleRate);
    const src = ac.createBufferSource();
    src.buffer = buffer;
    src.connect(ac.destination);
    src.start();
    return true;
  } catch {
    return false;
  }
}

interface ToneOpts {
  type?: OscillatorType;
  /** Start frequency in Hz. */
  from: number;
  /** End frequency for a glide; defaults to `from`. */
  to?: number;
  /** Seconds from now. */
  delay?: number;
  duration: number;
  gain?: number;
  /** Low-pass cutoff in Hz, if wanted. */
  lowpass?: number;
}

function tone(ac: AudioContext, opts: ToneOpts): void {
  if (!master) return;
  const t0 = ac.currentTime + (opts.delay ?? 0);
  const osc = ac.createOscillator();
  osc.type = opts.type ?? "sine";
  osc.frequency.setValueAtTime(Math.max(20, opts.from), t0);
  if (opts.to !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.to), t0 + opts.duration);
  }
  const gain = ac.createGain();
  const peak = opts.gain ?? 0.6;
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(peak, t0 + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + opts.duration);
  let node: AudioNode = osc;
  if (opts.lowpass) {
    const filter = ac.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = opts.lowpass;
    osc.connect(filter);
    node = filter;
  }
  node.connect(gain);
  gain.connect(master);
  osc.start(t0);
  osc.stop(t0 + opts.duration + 0.05);
}

interface NoiseOpts {
  delay?: number;
  duration: number;
  gain?: number;
  filterType?: BiquadFilterType;
  filterFreq?: number;
  filterQ?: number;
}

function noise(ac: AudioContext, opts: NoiseOpts): void {
  if (!master) return;
  const t0 = ac.currentTime + (opts.delay ?? 0);
  const length = Math.max(1, Math.floor(ac.sampleRate * opts.duration));
  const buffer = ac.createBuffer(1, length, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = opts.filterType ?? "bandpass";
  filter.frequency.value = opts.filterFreq ?? 1800;
  filter.Q.value = opts.filterQ ?? 0.8;
  const gain = ac.createGain();
  const peak = opts.gain ?? 0.5;
  gain.gain.setValueAtTime(peak, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + opts.duration);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(master);
  src.start(t0);
  src.stop(t0 + opts.duration + 0.05);
}

const SOUND_FNS: Record<string, (ac: AudioContext) => void> = {
  // Ba-dum, tss: two tom hits then a cymbal wash.
  rimshot(ac) {
    tone(ac, { type: "sine", from: 220, to: 110, duration: 0.14, gain: 0.9 });
    noise(ac, { duration: 0.06, gain: 0.35, filterFreq: 2500 });
    tone(ac, { type: "sine", from: 196, to: 98, delay: 0.16, duration: 0.16, gain: 0.9 });
    noise(ac, { delay: 0.16, duration: 0.06, gain: 0.35, filterFreq: 2500 });
    noise(ac, {
      delay: 0.34,
      duration: 0.7,
      gain: 0.4,
      filterType: "highpass",
      filterFreq: 6000,
    });
  },
  // Dramatic sting: two low hits, second lower and longer.
  "dun-dun"(ac) {
    tone(ac, { type: "sine", from: 98, to: 92, duration: 0.32, gain: 1 });
    tone(ac, { type: "triangle", from: 196, to: 185, duration: 0.32, gain: 0.35 });
    tone(ac, { type: "sine", from: 87, to: 80, delay: 0.38, duration: 0.65, gain: 1 });
    tone(ac, { type: "triangle", from: 174, to: 160, delay: 0.38, duration: 0.65, gain: 0.35 });
  },
  // Cheerful bubble pop: fast upward chirp with a soft click.
  pop(ac) {
    tone(ac, { type: "sine", from: 320, to: 980, duration: 0.13, gain: 0.8 });
    noise(ac, { duration: 0.03, gain: 0.15, filterFreq: 3000 });
  },
  // Airhorn-ish: detuned sawtooth chord through a low-pass, two blasts.
  airhorn(ac) {
    const blast = (delay: number, duration: number) => {
      for (const freq of [370, 466, 554]) {
        tone(ac, {
          type: "sawtooth",
          from: freq,
          to: freq * 0.985,
          delay,
          duration,
          gain: 0.22,
          lowpass: 2600,
        });
      }
    };
    blast(0, 0.28);
    blast(0.36, 0.55);
  },
  // Sad trombone-ish: descending saw notes, last one sliding down ("waaah").
  "sad-trombone"(ac) {
    const notes = [233.1, 220, 207.7]; // Bb3, A3, Ab3
    notes.forEach((freq, i) => {
      tone(ac, {
        type: "sawtooth",
        from: freq,
        delay: i * 0.34,
        duration: 0.32,
        gain: 0.32,
        lowpass: 1200,
      });
    });
    tone(ac, {
      type: "sawtooth",
      from: 196, // G3 sliding down
      to: 174,
      delay: 1.02,
      duration: 0.85,
      gain: 0.32,
      lowpass: 1100,
    });
  },
  // Bright correct-answer ding with a harmonic shimmer.
  ding(ac) {
    tone(ac, { type: "sine", from: 1568, duration: 0.7, gain: 0.55 });
    tone(ac, { type: "sine", from: 2093, duration: 0.45, gain: 0.22 });
    tone(ac, { type: "sine", from: 3136, duration: 0.25, gain: 0.08 });
  },
};

export const SOUND_IDS = Object.keys(SOUND_FNS);

/**
 * Play a soundboard sound by id (see SOUNDS in lib/funData).
 * Returns false if audio is unavailable/blocked or the id is unknown.
 */
export function playSound(soundId: string): boolean {
  const fn = SOUND_FNS[soundId];
  if (!fn) return false;
  const ac = getContext();
  if (!ac || !master) return false;
  try {
    if (ac.state === "suspended") {
      // Best effort: schedule anyway; if the resume lands (it does when
      // this call came from a tap), the sting plays immediately.
      void ac.resume().catch(() => undefined);
    }
    if (ac.state === "closed") return false;
    fn(ac);
    return true;
  } catch {
    return false;
  }
}
