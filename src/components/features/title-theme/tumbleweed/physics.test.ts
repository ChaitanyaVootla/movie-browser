import { describe, expect, it } from "vitest";
import { rng } from "./model";
import {
  createBody,
  createWind,
  gustEnvelope,
  kickBody,
  pushBody,
  pxPerMetre,
  scrollWind,
  stepBody,
  stepWind,
  swipeWind,
} from "./physics";

const body = (r = 40) => createBody({ x: 0, r, ground: 500, layer: 0, model: 0, vx: 0, rand: rng(1) });

function run(b: ReturnType<typeof body>, wind: number, seconds: number, seed = 2) {
  const rand = rng(seed);
  let landings = 0;
  let maxH = 0;
  for (let t = 0; t < seconds; t += 1 / 60) {
    const ev = stepBody(b, wind, 0, 1 / 60, rand);
    if (ev.landed > 0) landings++;
    maxH = Math.max(maxH, b.h);
  }
  return { landings, maxH };
}

describe("tumbleweed physics", () => {
  it("rolls downwind at about the wind's speed", () => {
    const b = body();
    run(b, 3, 6);
    const speedM = b.vx / pxPerMetre(b);
    expect(speedM).toBeGreaterThan(1.8);
    expect(speedM).toBeLessThan(3.6);
    expect(b.x).toBeGreaterThan(0);
  });

  it("spins to match its ground speed while rolling", () => {
    const b = body();
    const rand = rng(5);
    // Long enough to be rolling on the ground at some step.
    let checked = false;
    for (let i = 0; i < 600 && !checked; i++) {
      stepBody(b, 3, 0, 1 / 60, rand);
      if (b.grounded && b.age > 2) {
        expect(b.omega).toBeCloseTo(b.vx / b.r, 0);
        checked = true;
      }
    }
    expect(checked).toBe(true);
  });

  it("hops and lands, never sinking under the ground", () => {
    const b = body();
    const rand = rng(9);
    let landings = 0;
    for (let i = 0; i < 60 * 10; i++) {
      const ev = stepBody(b, 4, 0, 1 / 60, rand);
      if (ev.landed > 0) landings++;
      expect(b.h).toBeGreaterThanOrEqual(0);
    }
    expect(landings).toBeGreaterThan(3);
  });

  it("squashes on landing and springs back", () => {
    const b = body();
    b.grounded = false;
    b.h = b.r * 3;
    b.vh = 0;
    const rand = rng(3);
    let minSquash = 0;
    for (let i = 0; i < 60 * 3; i++) {
      stepBody(b, 0, 0, 1 / 60, rand);
      minSquash = Math.min(minSquash, b.squash);
    }
    expect(minSquash).toBeLessThan(-0.05);
    expect(minSquash).toBeGreaterThanOrEqual(-0.3);
    expect(Math.abs(b.squash)).toBeLessThan(0.02);
  });

  it("a kick sends it up, away from the hit, and caps the rise", () => {
    const b = body();
    kickBody(b, -10, 120, rng(4));
    expect(b.grounded).toBe(false);
    expect(b.vx).toBeGreaterThan(0);
    const { maxH } = run(b, 0, 2);
    expect(maxH).toBeGreaterThan(60);
    expect(maxH).toBeLessThan(150);
  });

  it("a swipe pushes it the swipe's way and bumps it", () => {
    const b = body();
    pushBody(b, -1500, 1, rng(6));
    expect(b.vx).toBeLessThan(0);
    expect(b.grounded).toBe(false);
    const vx = b.vx;
    pushBody(b, -1500, 1, rng(6));
    expect(b.vx).toBe(vx); // cooldown
  });

  it("drags a far (small) tumbleweed slower on screen than a near one", () => {
    const near = body(40);
    const far = body(16);
    run(near, 3, 5);
    run(far, 3, 5);
    expect(far.x).toBeLessThan(near.x);
  });
});

describe("wind", () => {
  it("blows in its direction and gusts in waves", () => {
    const w = createWind(1, 1, rng(1));
    const rand = rng(2);
    let min = Infinity;
    let max = -Infinity;
    for (let t = 0; t < 30; t += 1 / 60) {
      const v = stepWind(w, 1 / 60, rand);
      min = Math.min(min, v);
      max = Math.max(max, v);
    }
    expect(min).toBeGreaterThan(0);
    expect(max - min).toBeGreaterThan(1.5);
  });

  it("a hard swipe against it turns it", () => {
    const w = createWind(1, 1, rng(1));
    for (let i = 0; i < 8; i++) swipeWind(w, -2500);
    expect(stepWind(w, 1 / 60, rng(3))).toBeLessThan(0);
  });

  it("a slow pointer does nothing", () => {
    const w = createWind(1, 1, rng(1));
    swipeWind(w, 200);
    expect(w.push).toBe(0);
  });

  it("scrolling picks it up, capped, and it dies down", () => {
    const w = createWind(1, 1, rng(1));
    for (let i = 0; i < 50; i++) scrollWind(w, 120);
    expect(w.scroll).toBe(7);
    for (let t = 0; t < 8; t += 1 / 60) stepWind(w, 1 / 60, rng(1));
    expect(w.scroll).toBeLessThan(0.1);
  });

  it("gust envelope rises, holds and falls inside its length", () => {
    expect(gustEnvelope(-1, 2)).toBe(0);
    expect(gustEnvelope(0.35, 2)).toBeCloseTo(1);
    expect(gustEnvelope(2, 2)).toBeCloseTo(0);
    expect(gustEnvelope(3, 2)).toBe(0);
  });
});
