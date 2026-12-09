import { describe, expect, it } from "vitest";
import {
  FULL_R,
  HUB_R,
  V_PLAY,
  createTransport,
  packRadius,
  reelOmega,
  reelTurnsPerSecond,
  scrollWind,
  stepTransport,
  tapeSpeed,
  togglePlay,
  transportSettled,
} from "./reels";

function run(t: ReturnType<typeof createTransport>, seconds: number, from = 0, dt = 1 / 60) {
  const events: string[] = [];
  let now = from;
  for (let i = 0; i < Math.round(seconds / dt); i++) {
    now += dt * 1000;
    const e = stepTransport(t, dt, now);
    if (e) events.push(e);
  }
  return { now, events };
}

describe("pack geometry", () => {
  it("an empty reel is the hub, a full reel is the full pack, and area grows with tape", () => {
    expect(packRadius(0)).toBeCloseTo(HUB_R);
    expect(packRadius(1)).toBeCloseTo(FULL_R);
    // Area is linear in tape: half the tape = half the wound area.
    const half = packRadius(0.5);
    expect(half * half - HUB_R * HUB_R).toBeCloseTo((FULL_R * FULL_R - HUB_R * HUB_R) / 2);
    expect(packRadius(-1)).toBeCloseTo(HUB_R);
    expect(packRadius(2)).toBeCloseTo(FULL_R);
  });
  it("the emptier reel turns faster (ω ∝ 1/r), both counter-clockwise when playing", () => {
    const small = reelOmega(V_PLAY, packRadius(0.2));
    const big = reelOmega(V_PLAY, packRadius(0.8));
    expect(small).toBeLessThan(0);
    expect(big).toBeLessThan(0);
    expect(Math.abs(small) / Math.abs(big)).toBeCloseTo(packRadius(0.8) / packRadius(0.2));
  });
  it("at play speed the take-up reel turns about once in 3 s, the other slower", () => {
    const t = createTransport(0.35);
    const tps = reelTurnsPerSecond(t);
    expect(1 / tps.right).toBeGreaterThan(2.7);
    expect(1 / tps.right).toBeLessThan(3.3);
    expect(tps.left).toBeLessThan(tps.right);
  });
});

describe("transport", () => {
  it("plays forward slowly and is settled at steady play", () => {
    const t = createTransport(0.35);
    run(t, 10);
    expect(t.p).toBeCloseTo(0.35 + 10 * V_PLAY, 3);
    expect(transportSettled(t)).toBe(true);
  });
  it("starting jerks (the motor overshoots play speed) and stopping settles (rocks back a hair)", () => {
    const t = createTransport(0.4, false);
    togglePlay(t);
    let peak = 0;
    for (let i = 0; i < 60; i++) {
      stepTransport(t, 1 / 60, i * 16);
      peak = Math.max(peak, tapeSpeed(t));
    }
    expect(peak).toBeGreaterThan(V_PLAY * 1.2);
    run(t, 2);
    expect(tapeSpeed(t)).toBeCloseTo(V_PLAY, 5);
    togglePlay(t);
    let low = 0;
    for (let i = 0; i < 60; i++) {
      stepTransport(t, 1 / 60, i * 16);
      low = Math.min(low, tapeSpeed(t));
    }
    expect(low).toBeLessThan(0); // the settle
    run(t, 2);
    expect(Math.abs(tapeSpeed(t))).toBeLessThan(V_PLAY * 0.02);
    expect(transportSettled(t)).toBe(true);
  });
  it("scrolling down fast-forwards, up rewinds, and the reels blur at that speed", () => {
    const t = createTransport(0.35);
    for (let i = 0; i < 6; i++) {
      scrollWind(t, 60, 50);
      run(t, 0.05);
    }
    expect(t.p).toBeGreaterThan(0.45);
    expect(reelTurnsPerSecond(t).right).toBeGreaterThan(3.4);
    const after = t.p;
    for (let i = 0; i < 6; i++) {
      scrollWind(t, -60, 50);
      run(t, 0.05);
    }
    expect(t.p).toBeLessThan(after);
    run(t, 3);
    expect(transportSettled(t)).toBe(true);
  });
  it("winding to the end stops dead (an event), and the reels never pass the ends", () => {
    const t = createTransport(0.9);
    let ended = false;
    for (let i = 0; i < 40; i++) {
      scrollWind(t, 400, 30);
      if (run(t, 0.03).events.includes("end")) ended = true;
    }
    expect(ended).toBe(true);
    expect(t.p).toBeLessThanOrEqual(1);
    for (let i = 0; i < 200; i++) {
      scrollWind(t, -400, 30);
      run(t, 0.03);
    }
    expect(t.p).toBeGreaterThanOrEqual(0);
  });
  it("played to the end, it waits, rewinds to the start and plays again", () => {
    const t = createTransport(0.999);
    const { events } = run(t, 10);
    expect(events[0]).toBe("end");
    expect(events).toContain("start");
    expect(t.playing).toBe(true);
    expect(t.p).toBeLessThan(0.05);
  });
  it("stays finite over a long visit", () => {
    const t = createTransport(0.1);
    run(t, 600, 0, 1 / 30);
    expect(Number.isFinite(t.angleL) && Number.isFinite(t.angleR) && Number.isFinite(t.p)).toBe(true);
  });
});
