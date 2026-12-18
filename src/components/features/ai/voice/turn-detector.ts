/**
 * Turn-taking for Cue's voice chat, from mic loudness alone (pure, testable).
 *
 * - speech-start: loud for SPEECH_START_MS (a cough or a click is shorter).
 * - speech-end: quiet for END_SILENCE_MS after speech. Transcribe then closes
 *   the final text; together they make "it knows when I stopped talking".
 * - barge-in: talking over Cue. Two things made the first version miss real
 *   speech (Dec 2026, a desk webcam mic): it needed BARGE_IN_MS of UNBROKEN
 *   loudness, so every gap between syllables restarted the count; and its fixed
 *   0.06 level sat above a voice that the browser's echo cancellation turns
 *   down while Cue plays. Now loud time ACCUMULATES (a quiet frame only drains
 *   it at half speed), and the level is relative: what is left of Cue's own
 *   voice in the mic (the echo floor, learned while Cue talks) times
 *   ECHO_MARGIN, never below BARGE_IN_LEVEL. The first ECHO_LEARN_MS of each
 *   reply only learn the floor, so Cue does not interrupt itself.
 *
 * Levels are RMS of float samples (0..1), one per audio frame.
 */

export const SPEECH_LEVEL = 0.03;
/** The lowest barge-in level, for a room where echo cancellation leaves almost nothing. */
export const BARGE_IN_LEVEL = 0.04;
/** Talking over Cue must be this many times louder than Cue's echo. */
export const ECHO_MARGIN = 2.5;
export const ECHO_LEARN_MS = 300;
export const SPEECH_START_MS = 150;
export const END_SILENCE_MS = 1000;
export const BARGE_IN_MS = 300;
/** Loud this long while Cue talks: duck Cue (maybe an interruption). */
export const MAY_INTERRUPT_MS = 80;
/** Frames come every ~43 ms; a gap longer than this (tab in background) counts as one frame. */
const MAX_FRAME_MS = 100;

export type TurnEvent = "speech-start" | "speech-end" | "barge-in" | null;

export class TurnDetector {
  /** Silence that ends a turn; dictation waits longer than voice chat. */
  constructor(private readonly endSilenceMs: number = END_SILENCE_MS) {}

  private loudSince: number | null = null;
  private quietSince: number | null = null;
  private inSpeech = false;

  private lastAt: number | null = null;
  private cueSince: number | null = null;
  /** Loudness left of Cue's own voice in the mic; kept across replies (same room, same volume). */
  private echo = 0;
  private bargeMs = 0;
  /** When the loud run that may become a barge-in began (null while quiet). */
  private bargeOnset: number | null = null;
  private lastOnset: number | null = null;
  /** Loudest frame heard while Cue talked, for the voice debug log. */
  private peakWhileCue = 0;

  /** Forget the current turn (new turn). The learned echo floor stays. */
  reset(): void {
    this.loudSince = null;
    this.quietSince = null;
    this.inSpeech = false;
    this.cueSince = null;
    this.bargeMs = 0;
    this.bargeOnset = null;
  }

  get speaking(): boolean {
    return this.inSpeech;
  }

  /**
   * While Cue talks: someone may be starting to talk over it (loud for a frame
   * or two, not yet a barge-in). Cue's voice ducks meanwhile, which also stops
   * echo cancellation from squashing the first words.
   */
  get mayBeInterrupting(): boolean {
    return this.bargeMs >= MAY_INTERRUPT_MS;
  }

  /**
   * When the speech that became the last barge-in began. A barge-in is only
   * confirmed after BARGE_IN_MS of loud frames (longer with pauses between
   * syllables), so the turn's audio must reach back to here, not to the
   * moment it fired: that gap was the "first 2-3 words are lost" (Dec 2026).
   */
  get lastBargeOnset(): number | null {
    return this.lastOnset;
  }

  /** The level that interrupts Cue right now. */
  get bargeInLevel(): number {
    return Math.max(BARGE_IN_LEVEL, this.echo * ECHO_MARGIN);
  }

  /** For the debug log: Cue's echo floor and the loudest frame while Cue talked. */
  takeCueStats(): { echo: number; peak: number; threshold: number } {
    const stats = { echo: this.echo, peak: this.peakWhileCue, threshold: this.bargeInLevel };
    this.peakWhileCue = 0;
    return stats;
  }

  /**
   * Feed one frame. `cueTalking`: Cue's voice is playing, so only a barge-in
   * can fire. Returns the event this frame triggers, if any.
   */
  update(level: number, now: number, cueTalking: boolean): TurnEvent {
    const dt = this.lastAt === null ? 0 : Math.min(MAX_FRAME_MS, Math.max(0, now - this.lastAt));
    this.lastAt = now;

    if (cueTalking) return this.updateWhileCueTalks(level, now, dt);
    this.cueSince = null;
    this.bargeMs = 0;

    const loud = level >= SPEECH_LEVEL;
    if (loud) {
      this.quietSince = null;
      this.loudSince ??= now;
    } else {
      this.loudSince = null;
      this.quietSince ??= now;
    }

    if (!this.inSpeech && this.loudSince !== null && now - this.loudSince >= SPEECH_START_MS) {
      this.inSpeech = true;
      return "speech-start";
    }
    if (this.inSpeech && this.quietSince !== null && now - this.quietSince >= this.endSilenceMs) {
      this.inSpeech = false;
      this.quietSince = null;
      return "speech-end";
    }
    return null;
  }

  private updateWhileCueTalks(level: number, now: number, dt: number): TurnEvent {
    if (this.cueSince === null) {
      this.cueSince = now;
      this.bargeMs = 0;
    }
    this.peakWhileCue = Math.max(this.peakWhileCue, level);
    const threshold = this.bargeInLevel;
    const loud = level >= threshold;

    // Learn the echo fast at the start of a reply, then slowly and from quiet
    // frames only, so the gaps in your own speech barely raise the bar.
    const learning = now - this.cueSince < ECHO_LEARN_MS;
    if (learning) this.echo += (level - this.echo) * 0.3;
    else if (!loud) this.echo += (level - this.echo) * 0.02;
    if (learning) return null;

    if (loud && this.bargeMs === 0) this.bargeOnset = now - dt;
    this.bargeMs = loud ? this.bargeMs + dt : Math.max(0, this.bargeMs - dt / 2);
    if (this.bargeMs === 0) this.bargeOnset = null;
    if (this.bargeMs >= BARGE_IN_MS) {
      this.lastOnset = this.bargeOnset ?? now - BARGE_IN_MS;
      this.bargeOnset = null;
      this.bargeMs = 0;
      this.cueSince = null;
      this.loudSince = now;
      this.quietSince = null;
      this.inSpeech = true;
      return "barge-in";
    }
    return null;
  }
}
