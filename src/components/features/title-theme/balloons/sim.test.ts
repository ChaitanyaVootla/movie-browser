import { describe, expect, it } from "vitest";
import type { BalloonScene, Profile } from "./layout";
import { breeze, createRng, escapeAlpha, NAV_FADE, createWorld, escape, hitTest, MIN_TIED, nubPoint, pop, settle, stepWorld, tiedCount, type BalloonWorld } from "./sim";

const TRAITS = { sway: 1, escapeMin: 20, escapeMax: 40, autoEscape: true };

function scene(): BalloonScene {
  const tops = new Float32Array(188).map((_, i) => 188 + Math.max(0, i * 2 + 48 - 150) * 0.3);
  const profile: Profile = { x0: 48, step: 2, tops };
  return {
    width: 1440,
    height: 540,
    phone: false,
    knot: { x: 348, y: 260 },
    bunch: { cx: 348, cy: 137, rx: 121, ry: 65 },
    r: 27,
    count: 16,
    ceiling: 72,
    lean: 0,
    profile,
    faces: [],
    canvasWidth: 892,
  };
}

function settled(seed = 3): { w: BalloonWorld; s: BalloonScene; rng: ReturnType<typeof createRng> } {
  const s = scene();
  const rng = createRng(seed);
  const w = createWorld(s, 16, TRAITS, rng);
  settle(w, s, TRAITS, 3, rng);
  return { w, s, rng };
}

function run(w: BalloonWorld, s: BalloonScene, rng: ReturnType<typeof createRng>, seconds: number, scrollV = 0): void {
  for (let i = 0; i < seconds * 60; i++) stepWorld(w, s, TRAITS, { hand: null, scrollV }, 1 / 60, rng);
}

describe("the bunch", () => {
  it("settles into a bunch above the knot: strings taut, under the navbar, above the letters", () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const { w, s } = settled(seed);
      expect(tiedCount(w)).toBe(16);
      let taut = 0;
      for (const b of w.balloons) {
        expect(b.y - b.r * 1.16).toBeGreaterThan(s.ceiling - 6);
        expect(b.y).toBeLessThan(s.knot.y - b.r);
        if (Math.hypot(b.x - s.knot.x, b.y - s.knot.y, b.z) > b.len * 0.9) taut++;
      }
      // Buoyancy keeps the strings taut (one or two may be held down under the others).
      expect(taut).toBeGreaterThanOrEqual(14);
      const xs = w.balloons.map((b) => b.x);
      // A bunch, not a column: it spreads across most of its width.
      expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(s.bunch.rx * 0.75);
    }
  });

  it("sways without stopping dead and without jerks", () => {
    const { w, s, rng } = settled(7);
    w.nextEscape = Infinity; // an escape changes who is in the bunch; this is about the sway
    const cx: number[] = [];
    for (let i = 0; i < 20 * 60; i++) {
      stepWorld(w, s, TRAITS, { hand: null, scrollV: 0 }, 1 / 60, rng);
      const t = w.balloons.filter((b) => b.state === "tied");
      cx.push(t.reduce((a, b) => a + b.x, 0) / t.length);
    }
    // It moves (a few px either way) ...
    expect(Math.max(...cx) - Math.min(...cx)).toBeGreaterThan(4);
    // ... and never jumps: the centroid's frame-to-frame acceleration stays tiny.
    let worst = 0;
    for (let i = 2; i < cx.length; i++) worst = Math.max(worst, Math.abs(cx[i] - 2 * cx[i - 1] + cx[i - 2]));
    expect(worst).toBeLessThan(0.6);
    // No 2-second stretch is completely still.
    for (let i = 0; i + 120 < cx.length; i += 60) {
      const win = cx.slice(i, i + 120);
      expect(Math.max(...win) - Math.min(...win)).toBeGreaterThan(0.05);
    }
  });

  it("the breeze is a gentle share of buoyancy and scales with sway", () => {
    const { w } = settled(1);
    for (let t = 0; t < 60; t += 0.37) {
      w.time = t;
      expect(Math.abs(breeze(w, 1))).toBeLessThan(0.11);
      expect(breeze(w, 0)).toBeCloseTo(0);
    }
  });
});

describe("the hand and the drag", () => {
  it("a fast hand pushes balloons aside, and they bob back slowly with a small overshoot", () => {
    const { w, s, rng } = settled(4);
    const b = w.balloons.slice().sort((a, c) => c.z - a.z)[0];
    const x0 = b.x;
    for (let i = 0; i < 10; i++) stepWorld(w, s, TRAITS, { hand: { x: b.x - 18, y: b.y, vx: 900, vy: 0 }, scrollV: 0 }, 1 / 60, rng);
    const pushed = b.x - x0;
    expect(pushed).toBeGreaterThan(8);
    const track: number[] = [];
    for (let i = 0; i < 6 * 60; i++) {
      stepWorld(w, s, TRAITS, { hand: null, scrollV: 0 }, 1 / 60, rng);
      track.push(b.x - x0);
    }
    // Back near where it was within a few seconds, not instantly.
    expect(Math.abs(track[10])).toBeGreaterThan(pushed * 0.3);
    expect(Math.abs(track[track.length - 1])).toBeLessThan(pushed * 0.6 + 8);
  });

  it("a still hand does not push (so a balloon can be taken hold of)", () => {
    const { w, s, rng } = settled(4);
    const b = w.balloons.slice().sort((a, c) => c.z - a.z)[0];
    const x0 = b.x;
    const y0 = b.y;
    for (let i = 0; i < 20; i++) stepWorld(w, s, TRAITS, { hand: { x: x0, y: y0, vx: 0, vy: 0 }, scrollV: 0 }, 1 / 60, rng);
    expect(hitTest(w, x0, y0)).not.toBeNull();
  });

  it("dragging pulls the balloon on its string (never past it) and the bunch comes along; let go, it swings back", () => {
    const { w, s, rng } = settled(5);
    w.nextEscape = Infinity;
    const b = w.balloons.slice().sort((a, c) => c.z - a.z)[0];
    const mean = () => w.balloons.reduce((a, q) => a + q.x, 0) / w.balloons.length;
    const rest = mean();
    const others0 = w.balloons.filter((q) => q !== b).reduce((a, q) => a + q.x, 0) / 15;
    w.grab = { id: b.id, x: b.x + 260, y: b.y + 40 };
    run(w, s, rng, 1.5);
    expect(Math.hypot(b.x - s.knot.x, b.y - s.knot.y, b.z)).toBeLessThanOrEqual(b.len + 1);
    expect(b.x).toBeGreaterThan(s.knot.x + 60);
    const others1 = w.balloons.filter((q) => q !== b).reduce((a, q) => a + q.x, 0) / 15;
    expect(others1 - others0).toBeGreaterThan(5);
    w.grab = null;
    const xs: number[] = [];
    for (let i = 0; i < 8 * 60; i++) {
      stepWorld(w, s, TRAITS, { hand: null, scrollV: 0 }, 1 / 60, rng);
      xs.push(mean() - rest);
    }
    // The bunch swings back past where it rested (an overshoot), then settles.
    expect(Math.min(...xs)).toBeLessThan(-1);
    expect(Math.abs(xs[xs.length - 1])).toBeLessThan(10);
    expect(Math.abs(b.x - s.bunch.cx)).toBeLessThan(s.bunch.rx + 10);
  });
});

describe("events", () => {
  it("a pop shrinks one away, throws 3-4 scraps, leaves a limp string; at most one a second", () => {
    const { w, s, rng } = settled(6);
    const id = w.balloons[0].id;
    expect(pop(w, id, s, rng)).toBe(true);
    expect(w.scraps.length).toBeGreaterThanOrEqual(3);
    expect(w.scraps.length).toBeLessThanOrEqual(4);
    expect(w.limp.length).toBe(1);
    expect(pop(w, w.balloons[1].id, s, rng)).toBe(false);
    run(w, s, rng, 0.3);
    expect(w.balloons.some((b) => b.id === id)).toBe(false);
    expect(tiedCount(w)).toBe(15);
    run(w, s, rng, 1);
    expect(pop(w, w.balloons[1].id, s, rng)).toBe(true);
    // The limp string falls onto the letters and is gone after a few seconds.
    run(w, s, rng, 4);
    expect(w.limp.length).toBe(0);
    expect(w.scraps.length).toBe(0);
  });

  it("an escape rises at a steady, slow rate (it does not accelerate away) and leaves the hero", () => {
    const { w, s, rng } = settled(8);
    expect(escape(w, s)).toBe(true);
    const f = w.balloons.find((b) => b.state === "free");
    expect(f).toBeDefined();
    if (!f) return;
    const vs: number[] = [];
    for (let i = 0; i < 6 * 60; i++) {
      stepWorld(w, s, TRAITS, { hand: null, scrollV: 0 }, 1 / 60, rng);
      if (w.balloons.includes(f)) vs.push(-f.vy);
    }
    const late = vs.slice(180);
    expect(Math.max(...vs)).toBeLessThan(45);
    expect(Math.max(...late) - Math.min(...late)).toBeLessThan(4);
    run(w, s, rng, 10);
    expect(w.balloons.includes(f)).toBe(false);
  });

  it("escapes come every escapeMin..escapeMax seconds; below the minimum one rises into place", () => {
    const { w, s, rng } = settled(9);
    run(w, s, rng, 45);
    expect(w.escapes).toBeGreaterThanOrEqual(1);
    expect(w.escapes).toBeLessThanOrEqual(3);
    while (tiedCount(w) >= MIN_TIED) {
      w.time += 2;
      pop(w, w.balloons.find((b) => b.state === "tied")?.id ?? -1, s, rng);
    }
    run(w, s, rng, 0.1);
    expect(w.balloons.some((b) => b.state === "grow")).toBe(true);
    run(w, s, rng, 3);
    expect(tiedCount(w)).toBeGreaterThanOrEqual(MIN_TIED);
  });

  it("scrolling down makes the bunch strain up; scrolling up lets it sag", () => {
    const { w, s, rng } = settled(10);
    const y0 = w.balloons.reduce((a, b) => a + b.y, 0) / 16;
    run(w, s, rng, 0.5, 1800);
    expect(w.strain).toBeGreaterThan(0.5);
    run(w, s, rng, 2, 0);
    run(w, s, rng, 0.6, -1800);
    expect(w.strain).toBeLessThan(-0.4);
    const y1 = w.balloons.reduce((a, b) => a + b.y, 0) / 16;
    expect(y1).toBeGreaterThan(y0 + 2);
  });

  it("phone: no balloon slips away on its own (pops still work)", () => {
    const { w, s, rng } = settled(11);
    const traits = { ...TRAITS, autoEscape: false };
    for (let i = 0; i < 60 * 60; i++) stepWorld(w, s, traits, { hand: null, scrollV: 0 }, 1 / 60, rng);
    expect(w.escapes).toBe(0);
    expect(w.balloons.every((b) => b.state === "tied")).toBe(true);
    expect(pop(w, w.balloons[0].id, s, rng)).toBe(true);
  });

  it("desktop: an escaping balloon fades out under the navbar, string and all, then is gone", () => {
    const { w, s, rng } = settled(12);
    w.nextEscape = Infinity;
    escape(w, s);
    const f = w.balloons.find((b) => b.state === "free");
    expect(f).toBeDefined();
    if (!f) return;
    expect(escapeAlpha(f, s)).toBe(1);
    let seenHalf = false;
    for (let i = 0; i < 8 * 60 && w.balloons.includes(f); i++) {
      stepWorld(w, s, TRAITS, { hand: null, scrollV: 0 }, 1 / 60, rng);
      const a = escapeAlpha(f, s);
      if (f.y < NAV_FADE.to) expect(a).toBe(0);
      if (f.y > NAV_FADE.from) expect(a).toBe(1);
      if (a > 0.2 && a < 0.8) seenHalf = true;
    }
    expect(seenHalf).toBe(true);
    expect(w.balloons.includes(f)).toBe(false);
    expect(escapeAlpha(f, { ...s, phone: true })).toBe(1);
  });

  it("hard flicks never throw a balloon more than about a bunch-width from the resting bunch", () => {
    const { w, s, rng } = settled(13);
    w.nextEscape = Infinity;
    let worst = 0;
    for (let k = 0; k < 5; k++) {
      const dir = k % 2 ? -1 : 1;
      for (let i = 0; i < 12; i++) {
        const x = s.bunch.cx - dir * 220 + dir * i * 40;
        stepWorld(w, s, TRAITS, { hand: { x, y: s.bunch.cy + (k - 2) * 20, vx: dir * 2400, vy: 0 }, scrollV: 0 }, 1 / 60, rng);
        for (const b of w.balloons) worst = Math.max(worst, Math.hypot(b.x - s.bunch.cx, b.y - s.bunch.cy));
      }
      for (let i = 0; i < 60; i++) {
        stepWorld(w, s, TRAITS, { hand: null, scrollV: 0 }, 1 / 60, rng);
        for (const b of w.balloons) worst = Math.max(worst, Math.hypot(b.x - s.bunch.cx, b.y - s.bunch.cy));
      }
    }
    // One bunch-width (2 rx) beyond the resting bunch's edge (rx) is the circle it must stay in.
    expect(worst).toBeLessThanOrEqual(s.bunch.rx * 3);
    expect(worst).toBeLessThanOrEqual(s.bunch.rx * 2.31);
  });

  it("a balloon pushed toward a face is kept off it", () => {
    const s0 = scene();
    const face = { x: s0.bunch.cx + s0.bunch.rx + 70, y: s0.bunch.cy, r: 60 };
    const s = { ...s0, faces: [face] };
    const rng = createRng(14);
    const w = createWorld(s, 16, TRAITS, rng);
    settle(w, s, TRAITS, 3, rng);
    w.nextEscape = Infinity;
    let worst = Infinity;
    for (let k = 0; k < 4; k++) {
      for (let i = 0; i < 12; i++) {
        stepWorld(w, s, TRAITS, { hand: { x: s.bunch.cx - 150 + i * 30, y: s.bunch.cy, vx: 2200, vy: 0 }, scrollV: 0 }, 1 / 60, rng);
        for (const b of w.balloons) worst = Math.min(worst, Math.hypot(b.x - face.x, b.y - face.y) - face.r - b.r);
      }
      run(w, s, rng, 1);
    }
    // Its edge may graze the face circle for a frame, never more.
    expect(worst).toBeGreaterThan(-6);
  });

  it("the nub is under the balloon, along its tilt", () => {
    const { w } = settled(1);
    const b = w.balloons[0];
    b.angle = 0;
    const n = nubPoint(b);
    expect(n.x).toBeCloseTo(b.x);
    expect(n.y).toBeGreaterThan(b.y + b.r);
  });
});
