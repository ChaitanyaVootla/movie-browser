import { describe, expect, it } from "vitest";
import { rng } from "./model";
import {
  BASE_WIND,
  addFront,
  createWind,
  frontEnvelope,
  frontLead,
  gustEnvelope,
  scrollWind,
  stepWind,
  swipeWind,
  windAt,
} from "./wind";

function field() {
  const w = createWind(1, 1, rng(1));
  w.frontSpeed = 400;
  w.upwindX = 0;
  w.span = 1000;
  return w;
}

describe("wind field", () => {
  it("blows the breeze its way everywhere", () => {
    const w = field();
    for (const x of [0, 300, 900]) expect(windAt(w, x)).toBeGreaterThan(0);
  });

  it("a front reaches near points before far ones", () => {
    const w = field();
    addFront(w, 0, 1, 3, 2);
    const rand = rng(2);
    for (let i = 0; i < 30; i++) stepWind(w, 1 / 60, rand, false); // 0.5 s: the front is ~200 px in
    expect(frontLead(w.fronts[0])).toBeCloseTo(200, 0);
    expect(windAt(w, 100)).toBeGreaterThan(windAt(w, 800) + 2);
    for (let i = 0; i < 120; i++) stepWind(w, 1 / 60, rand, false); // 2.5 s: now it is far down
    expect(windAt(w, 800)).toBeGreaterThan(BASE_WIND + 1.5);
  });

  it("a swipe's front does not blow upwind of where it started", () => {
    const w = field();
    const f = addFront(w, 500, -1, 4, 1.2);
    expect(f).not.toBeNull();
    for (let i = 0; i < 30; i++) stepWind(w, 1 / 60, rng(3), false);
    if (!f) return;
    expect(frontEnvelope(f, 450)).toBeGreaterThan(0.5); // downstream (leftwards)
    expect(frontEnvelope(f, 700)).toBe(0); // well upstream
    expect(windAt(w, 450)).toBeLessThan(0); // strong enough to turn the breeze there
  });

  it("fronts expire after crossing; natural gusts keep coming only when asked", () => {
    const w = field();
    const rand = rng(4);
    for (let i = 0; i < 60 * 30; i++) stepWind(w, 1 / 60, rand, false);
    expect(w.fronts.length).toBe(0);
    let started = 0;
    for (let i = 0; i < 60 * 30; i++) if (stepWind(w, 1 / 60, rand, true)) started++;
    expect(started).toBeGreaterThan(3);
    expect(w.fronts.length).toBeLessThanOrEqual(5);
  });

  it("a hard swipe against it turns it", () => {
    const w = field();
    for (let i = 0; i < 8; i++) swipeWind(w, -2500);
    expect(windAt(w, 300)).toBeLessThan(0);
  });

  it("a slow pointer does nothing", () => {
    const w = field();
    swipeWind(w, 200);
    expect(w.push).toBe(0);
  });

  it("scrolling picks it up, capped, and it dies down", () => {
    const w = field();
    for (let i = 0; i < 50; i++) scrollWind(w, 120);
    expect(w.scroll).toBe(7);
    expect(windAt(w, 300)).toBeGreaterThan(7);
    for (let t = 0; t < 8; t += 1 / 60) stepWind(w, 1 / 60, rng(1), false);
    expect(w.scroll).toBeLessThan(0.1);
  });

  it("gust envelope rises, holds and falls inside its length", () => {
    expect(gustEnvelope(-1, 2)).toBe(0);
    expect(gustEnvelope(0.35, 2)).toBeCloseTo(1);
    expect(gustEnvelope(2, 2)).toBeCloseTo(0);
    expect(gustEnvelope(3, 2)).toBe(0);
  });
});
