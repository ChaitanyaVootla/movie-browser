import { describe, expect, it } from "vitest";
import { createRng } from "../kit";
import { bit, DOT, stepBits, writeBits, type Bit } from "./bits";
import { mapLetters } from "./letters";
import { TILE, noiseTile } from "./noise";
import { DOOF_GUITAR_DEFAULTS, parseDoofGuitarParams } from "./params";
import { compose, endOf, levelAt, ownChoice } from "./riff";
import { HALF, seatGuitar } from "./seat";
import { CHROME, chromeAt, flameAt, newShow, ownTurn, play, settle, strum } from "./show";
import { BOLT_GAP, boltDone, flicker, mayStrike, PIECE, strike } from "./storm";
import { nearness, ride, setRolling, stepRoll, weedWire, wheelWire } from "./weed";
import { blow, createWind, stepWind } from "./wind";

describe("the burner", () => {
  it("coughs short and roars long, and a longer one still with fuel", () => {
    const len = (kind: "cough" | "roar", fuel: number) => endOf(compose(kind, 0, fuel, createRng(4)));
    expect(len("cough", 0)).toBeLessThan(1);
    expect(len("roar", 0)).toBeGreaterThan(2);
    expect(len("roar", 1)).toBeGreaterThan(len("roar", 0) + 0.8);
  });
  it("is shut before the first note and after the last", () => {
    const notes = compose("riff", 5, 0, createRng(2));
    expect(levelAt(notes, 4.99)).toBe(0);
    expect(levelAt(notes, endOf(notes) + 0.01)).toBe(0);
    expect(levelAt(notes, notes[3].at + 0.4)).toBeGreaterThan(0.9);
  });
  it("never plays the same thing twice running by itself", () => {
    const rng = createRng(8);
    for (let i = 0; i < 60; i++) for (const last of ["cough", "stutter", "riff"] as const) expect(ownChoice(last, rng)).not.toBe(last);
  });
});

describe("who plays when", () => {
  it("fires by itself at uneven times and leaves long rests", () => {
    const [s, rng] = [newShow(), createRng(3)];
    const at: number[] = [];
    for (let t = 0; t < 400; t += 0.05) if (ownTurn(s, t, 9, rng)) at.push(t);
    const gaps = at.slice(1).map((t, i) => t - at[i]);
    expect(at[0]).toBeCloseTo(2.6, 0);
    expect(Math.min(...gaps)).toBeGreaterThan(3);
    expect(Math.max(...gaps) / Math.min(...gaps)).toBeGreaterThan(2);
    expect(at.length).toBeGreaterThan(15);
  });
  it("answers a click at once, and turns the title to chrome on every third", () => {
    const [s, rng] = [newShow(), createRng(5)];
    expect(play(s, 1, 9, rng)).toBe(false);
    expect(flameAt(s, 1.12)).toBeGreaterThan(0.4);
    expect(play(s, 6, 9, rng)).toBe(false);
    expect(play(s, 12, 9, rng)).toBe(true);
    expect(s.nextOwn).toBeGreaterThan(14);
    expect(chromeAt(s, 12.1, 50, 550)[0]).toBeGreaterThan(550);
    expect(chromeAt(s, 12 + CHROME.spray[1], 50, 550)[0]).toBeLessThan(50);
    expect(chromeAt(s, 12 + CHROME.scour[1], 50, 550)[2]).toBe(0);
    settle(s, 12 + CHROME.end + 0.1, 0.1);
    expect(s.chromeAt).toBeNull();
  });
  it("burns harder the more it is strummed", () => {
    const [s, rng] = [newShow(), createRng(6)];
    strum(s, 1, 0.6, 9, rng);
    const first = flameAt(s, 1.08);
    for (let i = 1; i < 20; i++) strum(s, 1 + i * 0.3, 0.6, 9, rng);
    expect(flameAt(s, 1 + 19 * 0.3 + 0.08)).toBeGreaterThan(first * 1.15);
  });
});

describe("the storm", () => {
  it("has gusts and lulls, and the sand never runs backwards", () => {
    const [w, rng] = [createWind(), createRng(7)];
    let [calm, hard, last] = [0, 0, 0];
    for (let t = 0; t < 200; t += 0.04) {
      stepWind(w, t, 0.04, 4.5, rng);
      expect(w.blown).toBeGreaterThanOrEqual(last);
      last = w.blown;
      if (w.gust === 0) calm++;
      if (w.gust > 0.5) hard++;
    }
    expect(calm).toBeGreaterThan(200);
    expect(hard).toBeGreaterThan(400);
  });
  it("does not cut a gust short with a weaker one", () => {
    const w = { ...createWind(), goal: 0.9, until: 10 };
    blow(w, 1, 0.4, 3);
    expect(w.goal).toBe(0.9);
    blow(w, 1, 1, 3);
    expect(w).toMatchObject({ goal: 1, until: 4 });
  });
  it("lights the picture once per bolt, and never two bolts at a time (flash safety)", () => {
    for (let seed = 1; seed < 40; seed++) {
      const b = strike(createRng(seed), 0, { x: 1000, y: -14 }, { x: 960, y: 400 }, 1);
      let [low, high, rises] = [0, 0, 0];
      for (let t = 0; t < 1.3; t += 0.004) {
        const k = flicker(b, t);
        low = Math.min(low, k);
        if (k > low + 0.25 && high === 0) [rises, high] = [rises + 1, k];
        high = high && Math.max(high, k);
        if (high && k < high - 0.25) [low, high] = [k, 0];
      }
      expect(rises).toBe(1);
      expect(mayStrike([b], 0.6)).toBe(false);
      expect(mayStrike([b], BOLT_GAP)).toBe(true);
    }
  });
  it("strikes from cloud to ground, forked, and is over in a second", () => {
    const b = strike(createRng(9), 0, { x: 1000, y: -14 }, { x: 960, y: 400 }, 1);
    expect(b.pieces.length).toBe(b.count * PIECE);
    expect(b.pieces.every(Number.isFinite)).toBe(true);
    expect(b.count).toBeGreaterThan(100);
    expect(flicker(b, 0.12)).toBeGreaterThan(flicker(b, 0.6));
    expect(boltDone(BOLT_GAP + 0.01)).toBe(true);
    expect(flicker(b, 0.95)).toBeLessThan(0.02);
  });
});

describe("what rolls past", () => {
  it("is made of short pieces inside its ball", () => {
    for (const wire of [weedWire(createRng(11)), wheelWire(createRng(5))]) {
      expect(wire.length % 8).toBe(0);
      expect(wire.length / 8).toBeLessThan(7000);
      for (let i = 0; i < wire.length; i += 8) expect(Math.hypot(wire[i], wire[i + 1], wire[i + 2])).toBeLessThan(1.45);
    }
  });
  it.each(["weed", "wheel"] as const)("a %s crosses the picture, hits the sand and never sinks into it", (body) => {
    const rng = createRng(12);
    const b = setRolling(body, 1500, 80, 0.1, 0.3, rng);
    let hits = 0;
    let t = 0;
    for (; b.x > 600 && t < 20; t += 1 / 60) {
      if (stepRoll(b, 0.8, 1 / 60, rng) > 0) hits++;
      expect(b.h).toBeGreaterThanOrEqual(0);
      expect(ride(b)).toBeGreaterThan(b.r * 0.75);
    }
    expect(t).toBeLessThan(8);
    expect(hits).toBeGreaterThan(0);
    expect(b.depth).toBeGreaterThan(0.1);
    expect(nearness(1)).toBe(1);
  });
  it("loose grains fly with the wind and die", () => {
    const rng = createRng(1);
    const list: Bit[] = Array.from({ length: 40 }, () => bit(rng, "grit", 500, 300, 0, 0));
    stepBits(list, 0.5, -300);
    expect(list[0].x).toBeLessThan(500);
    const out = new Float32Array(20 * DOT);
    expect(writeBits(list, out, () => 0)).toBe(20);
    for (let i = 0; i < 8; i++) stepBits(list, 0.5, -300);
    expect(list).toHaveLength(0);
  });
});

describe("the title and the seat", () => {
  it("finds the upper edges of a letter", () => {
    const [w, h] = [40, 10];
    const alpha = new Uint8Array(w * h);
    for (let y = 4; y < 10; y++) for (let x = 25; x < 30; x++) alpha[y * w + x] = 255;
    const { data } = mapLetters(alpha, w, h, 1);
    const at = (x: number, y: number) => data.slice((y * w + x) * 4, (y * w + x) * 4 + 3);
    expect(at(27, 4)[2]).toBe(255);
    expect(at(27, 8)[2]).toBe(0);
  });
  it("hangs left of the shotgun and clear of the title", () => {
    const ink = { left: 48, top: 221, width: 500, height: 81 };
    const seat = seatGuitar({ width: 1440, height: 540, ink, phone: false, size: 1, gun: { x: 801, y: 136 }, shoulder: 1070 });
    expect(seat).not.toBeNull();
    if (!seat) return;
    expect(seat.cx + HALF.x * seat.unit).toBeLessThanOrEqual(801);
    expect(seat.cy - HALF.y * seat.unit).toBeGreaterThanOrEqual(-1);
    if (seat.cx - HALF.x * seat.unit < 548) expect(seat.cy + HALF.y * seat.unit).toBeLessThan(221);
  });
  it("makes a noise that is even and repeats without a seam", () => {
    const d = noiseTile(3);
    let [mean, seam, near] = [0, 0, 0];
    for (let i = 0; i < d.length; i += 4) mean += d[i] / (d.length / 4);
    for (let y = 0; y < TILE; y++) {
      seam += Math.abs(d[y * TILE * 4] - d[(y * TILE + TILE - 1) * 4]);
      near += Math.abs(d[(y * TILE + 100) * 4] - d[(y * TILE + 101) * 4]);
    }
    expect(mean).toBeGreaterThan(105);
    expect(mean).toBeLessThan(130);
    expect(seam).toBeLessThan(near * 2.5);
  });
  it("reads its numbers and keeps them in range", () => {
    expect(parseDoofGuitarParams({})).toEqual(DOOF_GUITAR_DEFAULTS);
    expect(parseDoofGuitarParams({ alone: 0, size: 9 })).toMatchObject({ alone: 0, size: 1.5 });
  });
});
