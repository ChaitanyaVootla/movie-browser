import { describe, expect, it } from "vitest";
import {
  BLOOM_S,
  TRAVEL_FAST,
  TRAVEL_REST,
  bloomCurve,
  createChase,
  createRng,
  feed,
  isBusy,
  spawnInterval,
  stepChase,
  stillChase,
  strongPulse,
  travelTime,
  tubeLight,
  type Chase,
  type ChaseTraits,
} from "./chase";

const traits: ChaseTraits = { pace: 1, cooldown: 5 };
const DT = 1 / 60;

function run(c: Chase, seconds: number, perFrame?: (c: Chase, t: number) => void, rng = createRng(7)): number {
  let fires = 0;
  const n = Math.round(seconds / DT);
  for (let i = 0; i < n; i++) {
    perFrame?.(c, i * DT);
    if (stepChase(c, DT, traits, rng)) fires++;
  }
  return fires;
}

describe("chase timing", () => {
  it("takes 0.9 s tip to hub at rest and much less flat out", () => {
    expect(travelTime(0, 1)).toBeCloseTo(TRAVEL_REST);
    expect(travelTime(1, 1)).toBeCloseTo(TRAVEL_FAST);
    expect(travelTime(0, 2)).toBeCloseTo(TRAVEL_REST / 2);
  });

  it("pauses between pulses at rest and overlaps them flat out", () => {
    expect(spawnInterval(0, 1)).toBeGreaterThan(TRAVEL_REST + 0.3);
    // Flat out, a new pulse leaves before the last one has arrived: nearly continuous.
    expect(spawnInterval(1, 1)).toBeLessThan(TRAVEL_FAST);
  });

  it("speeds up monotonically with the level", () => {
    let prev = Infinity;
    for (let l = 0; l <= 1.0001; l += 0.1) {
      const i = spawnInterval(l, 1);
      expect(i).toBeLessThan(prev);
      prev = i;
    }
  });
});

describe("stepChase", () => {
  it("at rest emits a calm, irregular train of pulses with dark beats between", () => {
    const c = createChase(createRng(3));
    const rng = createRng(11);
    let spawns = 0;
    let darkFrames = 0;
    let last = 0;
    const gaps: number[] = [];
    for (let i = 0; i < 20 * 60; i++) {
      const before = c.pulses.length;
      stepChase(c, DT, traits, rng);
      if (c.pulses.length > before) {
        spawns++;
        if (last) gaps.push(i - last);
        last = i;
      }
      if (c.pulses.length === 0 && c.hub < 0.12) darkFrames++;
    }
    // ~1.7 s a pulse → ~12 in 20 s.
    expect(spawns).toBeGreaterThan(9);
    expect(spawns).toBeLessThan(18);
    expect(darkFrames).toBeGreaterThan(60); // real rests
    expect(new Set(gaps).size).toBeGreaterThan(3); // not a fixed loop
    expect(c.level).toBe(0);
  });

  it("follows the charge smoothly: no frame-to-frame jump, no overshoot", () => {
    const c = createChase(createRng(1));
    let maxStep = 0;
    let prev = 0;
    let peak = 0;
    run(c, 3, (ch, t) => {
      if (t < 1.2) feed(ch, 600 * DT, 0); // a steady 600 px/s scroll
      maxStep = Math.max(maxStep, Math.abs(ch.level - prev));
      prev = ch.level;
      peak = Math.max(peak, ch.level);
    });
    expect(peak).toBeGreaterThan(0.8);
    expect(peak).toBeLessThanOrEqual(1);
    expect(maxStep).toBeLessThan(0.05);
    expect(c.level).toBeLessThan(0.2); // and eased back down after the scroll stopped
  });

  it("a gentle pointer only nudges the speed", () => {
    const c = createChase(createRng(1));
    run(c, 2, (ch) => feed(ch, 0, 300 * DT));
    expect(c.level).toBeGreaterThan(0.05);
    expect(c.level).toBeLessThan(0.3);
    expect(c.fires).toBe(0);
  });

  it("fires once when held flat out, blooms for ~150 ms, then drops back to rest", () => {
    const c = createChase(createRng(1));
    let fireAt = -1;
    let bloomFrames = 0;
    const rng = createRng(2);
    for (let i = 0; i < 6 * 60; i++) {
      if (i < 3 * 60) feed(c, 900 * DT, 0); // steady fast scroll for 3 s
      if (stepChase(c, DT, traits, rng) && fireAt < 0) fireAt = i * DT;
      if (c.bloom > 0) bloomFrames++;
    }
    expect(fireAt).toBeGreaterThan(0.5);
    expect(fireAt).toBeLessThan(2);
    expect(c.fires).toBe(1); // the cool-down holds the rest of the scroll
    expect(bloomFrames * DT).toBeGreaterThan(BLOOM_S * 0.7);
    expect(bloomFrames * DT).toBeLessThan(BLOOM_S + 0.05);
    expect(c.level).toBeLessThan(0.05);
  });

  it("can fire again only after the cool-down", () => {
    const c = createChase(createRng(1));
    const fires = run(c, 12, (ch) => feed(ch, 900 * DT, 0));
    // First at ~1 s, then one per ~5 s cool-down.
    expect(fires).toBeGreaterThanOrEqual(2);
    expect(fires).toBeLessThanOrEqual(3);
  });

  it("a strong pulse is brighter and lights the hub on arrival", () => {
    const c = createChase(createRng(1));
    c.phase = 0; // no ordinary pulse in the way
    strongPulse(c);
    expect(tubeLight(c.pulses, 0, 0)).toBeGreaterThan(1.5);
    let hubPeak = 0;
    run(c, 1.2, (ch) => (hubPeak = Math.max(hubPeak, ch.hub)));
    expect(hubPeak).toBeGreaterThan(1);
  });

  it("is not busy when fully at rest between pulses", () => {
    const c = createChase(createRng(1));
    c.phase = 0;
    expect(isBusy(c)).toBe(false);
    feed(c, 50, 0);
    expect(isBusy(c)).toBe(true);
  });
});

describe("tubeLight", () => {
  it("is a travelling head with a tail behind it, not the whole tube", () => {
    const pulses = [{ p: 0.5, strength: 1 }];
    const atHead = tubeLight(pulses, 0.5, 0);
    expect(atHead).toBeCloseTo(1);
    expect(tubeLight(pulses, 0.35, 0)).toBeGreaterThan(0.4); // tail
    expect(tubeLight(pulses, 0.75, 0)).toBeLessThan(0.05); // dark ahead
    expect(tubeLight(pulses, 0.0, 0)).toBeLessThan(0.3);
  });
});

describe("bloom and still", () => {
  it("rises fast and falls to zero within the bloom", () => {
    expect(bloomCurve(0.2)).toBeCloseTo(1);
    expect(bloomCurve(1)).toBe(0);
    expect(bloomCurve(0.6)).toBeLessThan(1);
  });

  it("the still has one pulse caught part-way", () => {
    const c = stillChase();
    expect(c.pulses).toHaveLength(1);
    expect(c.pulses[0]?.p).toBeGreaterThan(0.3);
    expect(c.pulses[0]?.p).toBeLessThan(0.8);
  });
});
