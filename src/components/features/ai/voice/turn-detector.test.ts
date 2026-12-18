import { describe, it, expect } from "vitest";
import { BARGE_IN_MS, ECHO_LEARN_MS, END_SILENCE_MS, SPEECH_START_MS, TurnDetector } from "./turn-detector";

function feed(d: TurnDetector, level: number, fromMs: number, toMs: number, cueTalking = false) {
  const events: string[] = [];
  for (let t = fromMs; t <= toMs; t += 50) {
    const e = d.update(level, t, cueTalking);
    if (e) events.push(`${e}@${t}`);
  }
  return events;
}

describe("TurnDetector", () => {
  it("starts a turn after sustained speech and ends it after a pause", () => {
    const d = new TurnDetector();
    expect(feed(d, 0.2, 0, SPEECH_START_MS)).toEqual([`speech-start@${SPEECH_START_MS}`]);
    expect(feed(d, 0.2, 200, 2000)).toEqual([]); // still talking
    const end = feed(d, 0.001, 2050, 2050 + END_SILENCE_MS + 100);
    expect(end).toEqual([`speech-end@${2050 + END_SILENCE_MS}`]);
  });

  it("ignores a short click or cough", () => {
    const d = new TurnDetector();
    expect(feed(d, 0.3, 0, 100)).toEqual([]);
    expect(feed(d, 0.0, 150, 1000)).toEqual([]);
  });

  it("a short pause mid-sentence does not end the turn", () => {
    const d = new TurnDetector();
    feed(d, 0.2, 0, 500);
    expect(feed(d, 0.0, 550, 550 + END_SILENCE_MS - 200)).toEqual([]);
    expect(feed(d, 0.2, 2000, 2500)).toEqual([]);
  });

  it("interrupts Cue only on sustained, louder speech", () => {
    const d = new TurnDetector();
    // Cue's own echo, quiet: never a barge-in.
    expect(feed(d, 0.04, 0, 3000, true)).toEqual([]);
    // The visitor talks over Cue: 300 ms of loud frames, 50 ms apart.
    const firesAt = 3050 + BARGE_IN_MS - 50;
    expect(feed(d, 0.15, 3050, firesAt + 50, true)).toEqual([`barge-in@${firesAt}`]);
    expect(d.speaking).toBe(true);
  });

  it("interrupts through the gaps between syllables", () => {
    const d = new TurnDetector();
    feed(d, 0.005, 0, 1000, true); // a quiet room, Cue barely in the mic
    // Speech at 0.07 with a 50 ms dip after every 100 ms: the old detector never fired.
    const events: string[] = [];
    for (let t = 1050; t <= 2500 && events.length === 0; t += 50) {
      const dip = (t / 50) % 3 === 0;
      const e = d.update(dip ? 0.01 : 0.07, t, true);
      if (e) events.push(e);
    }
    expect(events).toEqual(["barge-in"]);
  });

  it("raises the bar in a room where Cue's echo is loud, so Cue does not interrupt itself", () => {
    const d = new TurnDetector();
    expect(feed(d, 0.08, 0, 4000, true)).toEqual([]);
    expect(d.bargeInLevel).toBeGreaterThan(0.15);
    expect(feed(d, 0.3, 4050, 4500, true)).toContain("barge-in@4300");
  });

  it("remembers when an interruption began, so its first words are sent too", () => {
    const d = new TurnDetector();
    feed(d, 0.005, 0, 1000, true);
    // Speech starts at 1050 with syllable gaps; the barge-in is confirmed well after.
    let firedAt = -1;
    for (let t = 1050; t <= 3000 && firedAt < 0; t += 50) {
      const dip = (t / 50) % 3 === 0;
      if (d.update(dip ? 0.01 : 0.07, t, true) === "barge-in") firedAt = t;
    }
    expect(firedAt).toBeGreaterThan(1300);
    expect(d.lastBargeOnset).not.toBeNull();
    expect(d.lastBargeOnset!).toBeLessThanOrEqual(1050);
    expect(firedAt - d.lastBargeOnset!).toBeGreaterThanOrEqual(BARGE_IN_MS);
  });

  it("flags a possible interruption after two loud frames (Cue ducks), and clears it when quiet", () => {
    const d = new TurnDetector();
    feed(d, 0.005, 0, 1000, true);
    d.update(0.1, 1050, true);
    expect(d.mayBeInterrupting).toBe(false);
    d.update(0.1, 1100, true);
    expect(d.mayBeInterrupting).toBe(true);
    feed(d, 0.005, 1150, 1600, true);
    expect(d.mayBeInterrupting).toBe(false);
  });

  it("never interrupts in the first moments of a reply, while it learns the echo", () => {
    const d = new TurnDetector();
    expect(feed(d, 0.5, 0, ECHO_LEARN_MS - 50, true)).toEqual([]);
  });
});
