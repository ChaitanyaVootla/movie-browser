/**
 * Which Amazon Transcribe streaming language to use for a browser locale.
 * An exact supported locale wins ("en-IN" stays en-IN, so Indian English is
 * transcribed as Indian English); otherwise the base language's main locale;
 * otherwise US English.
 */

export const STT_LANGUAGES = [
  "en-US",
  "en-GB",
  "en-AU",
  "en-IN",
  "hi-IN",
  "es-US",
  "es-ES",
  "fr-FR",
  "fr-CA",
  "de-DE",
  "it-IT",
  "pt-BR",
  "ja-JP",
  "ko-KR",
  "zh-CN",
] as const;

export type SttLanguage = (typeof STT_LANGUAGES)[number];

const BASE_DEFAULTS: Record<string, SttLanguage> = {
  en: "en-US",
  hi: "hi-IN",
  es: "es-US",
  fr: "fr-FR",
  de: "de-DE",
  it: "it-IT",
  pt: "pt-BR",
  ja: "ja-JP",
  ko: "ko-KR",
  zh: "zh-CN",
};

export function sttLanguageFor(locale: string | null | undefined): SttLanguage {
  if (!locale) return "en-US";
  const [base = "", region = ""] = locale.replace("_", "-").split("-");
  const exact = `${base.toLowerCase()}-${region.toUpperCase()}`;
  const supported = (STT_LANGUAGES as readonly string[]).includes(exact);
  if (supported) return exact as SttLanguage;
  return BASE_DEFAULTS[base.toLowerCase()] ?? "en-US";
}

/** PCM format the browser sends and Transcribe expects: 16 kHz, mono, signed 16-bit little-endian. */
export const STT_SAMPLE_RATE = 16_000;
export const STT_BYTES_PER_SECOND = STT_SAMPLE_RATE * 2;
/** Longest question accepted, in seconds (the recorder stops itself here too). */
export const STT_MAX_SECONDS = 30;
