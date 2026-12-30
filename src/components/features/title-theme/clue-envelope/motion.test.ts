import { describe, expect, it } from "vitest";
import { canWrite, LABELS, LINES, write } from "./hand";
import { createHunt, next, putAway, stepHunt, type Hunt } from "./motion";
import { ENVELOPE_DEFAULTS, parseEnvelopeParams } from "./params";
import { placeEnvelope } from "./run-clue-envelope";

const run = (h: Hunt, seconds: number) => {
  let moving = true;
  for (let t = 0; t < seconds; t += 1 / 60) moving = stepHunt(h, 1 / 60);
  return moving;
};

describe("clue envelope", () => {
  it("has a letter for everything it writes", () => {
    for (const text of [...LABELS, ...LINES]) expect(canWrite(text), text).toBe(true);
    expect(canWrite("clue 4")).toBe(false);
  });
  it("writes the same hand from the same seed", () => {
    expect(write(LABELS[0], 41)).toEqual(write(LABELS[0], 41));
    expect(write(LABELS[2], 41).width).toBeGreaterThan(write(LABELS[0], 41).width);
  });
  it("opens the clue on a click and rests with the card out", () => {
    const h = createHunt();
    expect(next(h, 3)).toBe(true);
    expect(next(h, 3)).toBe(false);
    expect(run(h, 4)).toBe(false);
    expect(h.card.x).toBeCloseTo(1, 1);
    expect([h.label, h.line]).toEqual([0, 0]);
  });
  it("puts it away and opens the next one, label and line together, and starts over after the last", () => {
    const h = createHunt();
    next(h, 3);
    run(h, 4);
    for (const clue of [1, 2, 0]) {
      expect(next(h, 3)).toBe(true);
      run(h, 6);
      expect([h.label, h.line, h.cardTo]).toEqual([clue, clue, 1]);
    }
  });
  it("changes the label only while the flap is open", () => {
    const h = createHunt();
    next(h, 3);
    run(h, 4);
    putAway(h, 3);
    while (h.label === 0) stepHunt(h, 1 / 60);
    expect(h.flap.x).toBeGreaterThan(0.8);
    expect(run(h, 4)).toBe(false);
    expect(h.flap.x).toBeCloseTo(0, 1);
  });
  it("stands on the title's floor beside its last letter, and stays in the hero", () => {
    const base = { width: 1440, height: 540, phone: false, ink: { left: 48, top: 144, width: 417, height: 179 } };
    const s = placeEnvelope(base as Parameters<typeof placeEnvelope>[0], 1);
    expect(s.y).toBe(323);
    expect(s.x).toBeGreaterThan(465);
    expect(s.h / 540).toBeGreaterThan(0.2);
    const wide = placeEnvelope({ ...base, width: 700, ink: { ...base.ink, width: 480 } } as Parameters<typeof placeEnvelope>[0], 1);
    expect(wide.x + wide.h * 1.42).toBeLessThan(700);
  });
  it("clamps its params", () => {
    expect(parseEnvelopeParams(undefined)).toEqual(ENVELOPE_DEFAULTS);
    expect(parseEnvelopeParams({ size: 9 }).size).toBe(1.5);
  });
});
