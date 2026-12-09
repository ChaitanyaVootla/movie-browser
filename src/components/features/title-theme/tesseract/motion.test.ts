import { describe, expect, it } from "vitest";
import {
  BOB_PX,
  createCube,
  cubePose,
  cubeRotation,
  isLively,
  MAX_REACH_ARCS,
  nearness,
  project,
  pulse,
  PULSE_GAP,
  REACH_LIFE,
  stepCube,
  SURGE_MAX,
  SURGE_MIN,
  surgeEnvelope,
  TURN_SECONDS,
  type CubeInputs,
  type CubeScene,
  type CubeState,
} from "./motion";

const scene: CubeScene = { width: 1425, height: 540, homeX: 634, homeY: 208, edge: 62, phone: false, logo: null };
const idle: CubeInputs = { pointer: null, scrollY: 0 };

function run(s: CubeState, seconds: number, input: CubeInputs = idle, dt = 1 / 60, each?: (s: CubeState) => void) {
  const n = Math.round(seconds / dt);
  for (let i = 0; i < n; i++) {
    stepCube(s, dt, scene, input);
    each?.(s);
  }
}

describe("rotation", () => {
  it("is a proper rotation", () => {
    for (const turn of [0, 37, 180, 299]) {
      const m = cubeRotation(turn);
      const det =
        (m[0] ?? 0) * ((m[4] ?? 0) * (m[8] ?? 0) - (m[5] ?? 0) * (m[7] ?? 0)) -
        (m[1] ?? 0) * ((m[3] ?? 0) * (m[8] ?? 0) - (m[5] ?? 0) * (m[6] ?? 0)) +
        (m[2] ?? 0) * ((m[3] ?? 0) * (m[7] ?? 0) - (m[4] ?? 0) * (m[6] ?? 0));
      expect(det).toBeCloseTo(1, 6);
    }
  });

  it("projects the cube about one edge across", () => {
    const m = cubeRotation(20);
    const xs = [-1, 1].flatMap((x) => [-1, 1].flatMap((y) => [-1, 1].map((z) => project(m, [x, y, z], 62)[0])));
    const span = Math.max(...xs) - Math.min(...xs);
    expect(span).toBeGreaterThan(62);
    expect(span).toBeLessThan(62 * 1.9);
  });

  it("turns once in 40 s", () => {
    const s = createCube(1);
    const start = s.spin;
    run(s, TURN_SECONDS / 4);
    expect((s.spin - start + 360) % 360).toBeCloseTo(90, 0);
  });
});

describe("float", () => {
  it("bobs about 4 px round its home, smoothly", () => {
    const s = createCube(3);
    let lo = Infinity;
    let hi = -Infinity;
    let prev = cubePose(s, scene).y;
    let maxStep = 0;
    run(s, 20, idle, 1 / 60, (st) => {
      const y = cubePose(st, scene).y;
      lo = Math.min(lo, y);
      hi = Math.max(hi, y);
      maxStep = Math.max(maxStep, Math.abs(y - prev));
      prev = y;
    });
    expect(hi - scene.homeY).toBeLessThanOrEqual(BOB_PX + 0.01);
    expect(scene.homeY - lo).toBeLessThanOrEqual(BOB_PX + 0.01);
    expect(hi - lo).toBeGreaterThan(BOB_PX);
    // No snaps: under 0.1 px a frame.
    expect(maxStep).toBeLessThan(0.1);
  });
});

describe("surges", () => {
  it("the envelope swells fast, ebbs slower, and is over in about 0.7 s", () => {
    expect(surgeEnvelope(-0.1)).toBe(0);
    expect(surgeEnvelope(0)).toBe(0);
    expect(surgeEnvelope(0.12)).toBeCloseTo(1, 5);
    expect(surgeEnvelope(0.3)).toBeGreaterThan(0.4);
    expect(surgeEnvelope(0.8)).toBe(0);
  });

  it("come every 8 to 14 s after a first one in the first few seconds, at irregular gaps", () => {
    const s = createCube(42);
    const starts: number[] = [];
    let last = s.surgeAt;
    run(s, 120, idle, 1 / 60, (st) => {
      if (st.surgeAt !== last) {
        starts.push(st.surgeAt);
        last = st.surgeAt;
      }
    });
    expect(starts[0]).toBeLessThan(5.1);
    const gaps = starts.slice(1).map((t, i) => t - (starts[i] ?? 0));
    expect(gaps.length).toBeGreaterThan(6);
    for (const g of gaps) {
      expect(g).toBeGreaterThanOrEqual(SURGE_MIN - 0.02);
      expect(g).toBeLessThanOrEqual(SURGE_MAX + 0.02);
    }
    expect(new Set(gaps.map((g) => g.toFixed(1))).size).toBeGreaterThan(3);
  });

  it("brighten it and speed the cloud", () => {
    const s = createCube(5);
    run(s, 1);
    s.nextSurge = s.time;
    const before = cubePose(s, scene).glow;
    const p0 = s.phase;
    run(s, 0.12);
    expect(cubePose(s, scene).glow).toBeGreaterThan(before + 0.5);
    expect((s.phase - p0) / 0.12).toBeGreaterThan(1.5);
  });

  it("throw arcs off the cube", () => {
    const s = createCube(5);
    run(s, 1);
    s.arcs = [];
    s.nextCrawl = 1e9;
    s.nextSurge = s.time;
    run(s, 0.25);
    expect(s.arcs.length).toBeGreaterThanOrEqual(2);
  });
});

describe("the pointer", () => {
  it("nearness is 1 at the cube, 0 far away, and smooth between", () => {
    expect(nearness(10, 62)).toBe(1);
    expect(nearness(62 * 5, 62)).toBe(0);
    const mid = nearness(62 * 2.5, 62);
    expect(mid).toBeGreaterThan(0.2);
    expect(mid).toBeLessThan(0.8);
  });

  it("near: brighter, a faster cloud, and at most 3 arcs reaching toward it, each 150 ms", () => {
    const s = createCube(8);
    s.nextSurge = 1e9;
    s.nextCrawl = 1e9;
    const pointer = { x: scene.homeX + 120, y: scene.homeY + 60, touch: false };
    let maxReach = 0;
    run(s, 3, { pointer, scrollY: 0 }, 1 / 60, (st) => {
      const reach = st.arcs.filter((a) => a.life === REACH_LIFE);
      maxReach = Math.max(maxReach, reach.length);
      for (const a of reach) expect(st.time - a.born).toBeLessThanOrEqual(REACH_LIFE + 1e-9);
    });
    expect(maxReach).toBeGreaterThan(0);
    expect(maxReach).toBeLessThanOrEqual(MAX_REACH_ARCS);
    const pose = cubePose(s, scene);
    expect(pose.glow).toBeGreaterThan(1.3);
    // The arcs head toward the pointer (down and right).
    const reach = s.arcs.filter((a) => a.life === REACH_LIFE);
    for (const a of reach) {
      expect(a.x1 - a.x0).toBeGreaterThan(0);
      // And stay inside the canvas box (five edges square round the centre).
      expect(Math.max(Math.abs(a.x1), Math.abs(a.y1))).toBeLessThan(scene.edge * 2.5);
    }
  });

  it("calms down after the pointer leaves", () => {
    const s = createCube(8);
    s.nextSurge = 1e9;
    run(s, 2, { pointer: { x: scene.homeX + 80, y: scene.homeY, touch: false }, scrollY: 0 });
    run(s, 4);
    expect(s.near).toBeLessThan(0.02);
  });
});

describe("pulse and scroll", () => {
  it("a click pulses, rate-limited", () => {
    const s = createCube(2);
    run(s, 1);
    expect(pulse(s)).toBe(true);
    run(s, 0.1);
    expect(cubePose(s, scene).surge).toBeGreaterThan(1);
    expect(pulse(s)).toBe(false);
    run(s, PULSE_GAP);
    expect(pulse(s)).toBe(true);
  });

  it("scrolling turns it through a damped spring, without overshooting much", () => {
    const s = createCube(4);
    const input = { pointer: null, scrollY: 200 };
    let peak = 0;
    run(s, 2, input, 1 / 60, (st) => {
      peak = Math.max(peak, st.scrollTurn);
    });
    expect(s.scrollTurn).toBeCloseTo(60, 0);
    expect(peak).toBeLessThan(62);
  });

  it("idles at the slow rate once nothing is happening", () => {
    const s = createCube(4);
    s.nextSurge = 1e9;
    s.nextCrawl = 1e9;
    run(s, 2);
    expect(isLively(s)).toBe(false);
    expect(isLively({ ...s, near: 0.5 })).toBe(true);
  });
});
