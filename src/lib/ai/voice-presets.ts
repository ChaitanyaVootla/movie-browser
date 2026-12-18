/**
 * Cue's voice options: a Polly voice + SSML (server) and a Web Audio effect
 * (browser). Shared by `/api/ai/speak` and the client so both agree on ids.
 *
 * Standard voices cost $4 per 1M characters and honour pitch and
 * vocal-tract-length; neural costs $16 per 1M and ignores both, so the neural
 * option is the natural-voice reference with no SSML effect.
 */

export interface RobotEffect {
  /** Ring-modulator carrier frequency (Hz). Lower = more metallic warble. */
  ringHz: number;
  /** Mix of the plain voice (keeps words clear). */
  dry: number;
  /** Mix of the ring-modulated voice. */
  wet: number;
  /** Bit-crush to this many bits (lo-fi computer grit); omit for none. */
  crushBits?: number;
}

export interface VoicePreset {
  id: string;
  label: string;
  /** One line on how it sounds, for the picker. */
  description: string;
  pollyVoice: "Matthew" | "Joey" | "Brian" | "Joanna" | "Kevin";
  engine: "standard" | "neural";
  /** Polly SSML for the voice; `null` = speak the text plainly. */
  vocalTract: string | null;
  pitch: string | null;
  rate: string | null;
  /** Browser effect on top; `null` = none. */
  effect: RobotEffect | null;
}

export const VOICE_PRESETS: readonly VoicePreset[] = [
  {
    id: "sassy",
    label: "Sassy bot",
    description: "Higher and quicker, a light robot shimmer (default)",
    pollyVoice: "Joanna",
    engine: "standard",
    vocalTract: "-8%",
    pitch: "high",
    rate: "106%",
    // Softened Dec 18 2026 at the owner's request: less ring, more clean voice.
    effect: { ringHz: 110, dry: 0.85, wet: 0.25 },
  },
  {
    id: "sassy-soft",
    label: "Sassy bot, softer",
    description: "Same voice, just a hint of robot",
    pollyVoice: "Joanna",
    engine: "standard",
    vocalTract: "-8%",
    pitch: "high",
    rate: "106%",
    effect: { ringHz: 130, dry: 0.95, wet: 0.12 },
  },
  {
    id: "robot",
    label: "Classic robot",
    description: "Low, metallic, still easy to follow",
    pollyVoice: "Matthew",
    engine: "standard",
    vocalTract: "+12%",
    pitch: "low",
    rate: "94%",
    effect: { ringHz: 52, dry: 0.55, wet: 0.75 },
  },
  {
    id: "droid",
    label: "Deep droid",
    description: "Heavy, slow, lots of warble and grit",
    pollyVoice: "Joey",
    engine: "standard",
    vocalTract: "+25%",
    pitch: "x-low",
    rate: "90%",
    effect: { ringHz: 34, dry: 0.3, wet: 0.95, crushBits: 6 },
  },
  {
    id: "computer",
    label: "Retro computer",
    description: "British, clipped, 8-bit crunch",
    pollyVoice: "Brian",
    engine: "standard",
    vocalTract: "+5%",
    pitch: "low",
    rate: "90%",
    effect: { ringHz: 70, dry: 0.5, wet: 0.6, crushBits: 8 },
  },
  {
    id: "clean",
    label: "Plain standard",
    description: "Polly's cheapest voice with no effect, for comparison",
    pollyVoice: "Matthew",
    engine: "standard",
    vocalTract: null,
    pitch: null,
    rate: null,
    effect: null,
  },
  {
    id: "neural",
    label: "Natural (neural)",
    description: "Human-sounding, no effect, 4x the price",
    pollyVoice: "Matthew",
    engine: "neural",
    vocalTract: null,
    pitch: null,
    rate: null,
    effect: null,
  },
];

export const DEFAULT_VOICE_PRESET = "sassy";

export function getVoicePreset(id: string | null | undefined): VoicePreset {
  return (
    VOICE_PRESETS.find((p) => p.id === id) ??
    VOICE_PRESETS.find((p) => p.id === DEFAULT_VOICE_PRESET) ??
    VOICE_PRESETS[0]
  );
}

export const VOICE_PRESET_IDS = VOICE_PRESETS.map((p) => p.id) as [string, ...string[]];
