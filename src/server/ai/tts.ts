/**
 * Cue's voice: Amazon Polly standard engine with SSML that pushes it toward a
 * deliberately robotic sound (the browser adds a ring modulator on top, see
 * `components/features/ai/voice/robot-audio.ts`).
 *
 * Standard voices are the cheapest Polly tier ($4 per 1M characters, SSML tags
 * not billed) and the only engine that honours `vocal-tract-length` and prosody
 * pitch. Research and costs: the "Voice for Cue: options and cost" doc
 * (Dec 2026); at today's chat volume this is about $1 a month.
 *
 * Same AWS credentials as Bedrock (`AWS_ACCESS_KEY_ID`/`AWS_SECRET_ACCESS_KEY`
 * on the box; the IAM user is allowed `polly:SynthesizeSpeech`).
 */
import { PollyClient, SynthesizeSpeechCommand } from "@aws-sdk/client-polly";
import { getVoicePreset, type VoicePreset } from "@/lib/ai/voice-presets";

export const TTS_MAX_CHARS = 800;
const TTS_REGION = "ap-south-1";

/**
 * Site-wide ceiling on characters synthesized per UTC day, whatever the
 * per-visitor limits allow: 300k characters is $1.20 a day at list price.
 * Past it the route answers 503 and the chat keeps working in text.
 */
export const TTS_DAILY_CHAR_BUDGET = Number(process.env.TTS_DAILY_CHAR_BUDGET ?? 300_000);

function escapeXml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/**
 * SSML for a voice preset (`lib/ai/voice-presets.ts`). Input is plain text;
 * everything in it is escaped. Neural voices ignore pitch and vocal-tract, so
 * those presets carry none.
 */
export function buildRobotSsml(text: string, preset: VoicePreset = getVoicePreset(null)): string {
  let body = escapeXml(text.slice(0, TTS_MAX_CHARS).trim());
  const prosody = [
    preset.pitch ? `pitch="${preset.pitch}"` : "",
    preset.rate ? `rate="${preset.rate}"` : "",
  ]
    .filter(Boolean)
    .join(" ");
  if (prosody) body = `<prosody ${prosody}>${body}</prosody>`;
  if (preset.vocalTract) body = `<amazon:effect vocal-tract-length="${preset.vocalTract}">${body}</amazon:effect>`;
  return `<speak>${body}</speak>`;
}

/** One UTC day's running total, in this process (single PM2 instance). */
export class DailyCharBudget {
  private day = "";
  private used = 0;

  constructor(private readonly limit: number) {}

  /** Reserves `chars` when they fit in today's budget; false when they would not. */
  tryReserve(chars: number, now: Date = new Date()): boolean {
    const today = now.toISOString().slice(0, 10);
    if (today !== this.day) {
      this.day = today;
      this.used = 0;
    }
    if (this.used + chars > this.limit) return false;
    this.used += chars;
    return true;
  }
}

let client: PollyClient | null = null;

function getClient(): PollyClient {
  if (client) return client;
  const credentials =
    process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY
      ? { accessKeyId: process.env.AWS_ACCESS_KEY_ID, secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY }
      : undefined;
  client = new PollyClient({ region: TTS_REGION, ...(credentials && { credentials }) });
  return client;
}

/** MP3 bytes of `text` in Cue's voice (`presetId` from VOICE_PRESETS, default "robot"). */
export async function synthesizeRobotSpeech(text: string, presetId?: string): Promise<Uint8Array> {
  const preset = getVoicePreset(presetId);
  const res = await getClient().send(
    new SynthesizeSpeechCommand({
      Engine: preset.engine,
      VoiceId: preset.pollyVoice,
      OutputFormat: "mp3",
      SampleRate: "22050",
      TextType: "ssml",
      Text: buildRobotSsml(text, preset),
    })
  );
  if (!res.AudioStream) throw new Error("Polly returned no audio");
  return res.AudioStream.transformToByteArray();
}
