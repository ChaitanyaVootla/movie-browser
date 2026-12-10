import { describe, expect, it } from "vitest";
import { createRng } from "../kit/rng";
import { webScene } from "./layout";
import { WEB_DEFAULTS } from "./params";
import {
  catchStrand,
  createStrand,
  crossedStrand,
  dropStrand,
  hangAtRest,
  kick,
  quiet,
  releaseStrand,
  SAMPLES,
  shootIn,
  SLIP_STRETCH,
  stepStrand,
  type Strand,
} from "./strand";

const scene = webScene({
  width: 1000,
  height: 540,
  phone: false,
  logo: { left: 48, top: 210, width: 500, height: 121 },
  perch: Array.from({ length: 10 }, (_, k) => ({ x: 60 + k * 50, y: 213 })),
  gap: null,
  nav: [],
  face: null,
  params: WEB_DEFAULTS,
});

function strand(): Strand {
  const s = createStrand(1, { kind: "point", u: 0, v: 0.2 }, { kind: "letter", i: 4 }, 0.09, createRng(3), 2);
  hangAtRest(s, 0, scene);
  return s;
}
const air = (now: number, tension = 0) => ({ now, tension, breath: 0 });
const midY = (s: Strand) => s.pts[Math.floor(SAMPLES / 2) * 2 + 1];

describe("web strand", () => {
  it("hangs below its chord (sag) and is at rest", () => {
    const s = strand();
    expect(stepStrand(s, scene, air(0), 1 / 60)).toBe(false);
    const ax = s.pts[1];
    const by = s.pts[(SAMPLES - 1) * 2 + 1];
    expect(midY(s)).toBeGreaterThan((ax + by) / 2 + 3);
    expect(quiet(s)).toBe(true);
  });

  it("is pulled taut by scroll tension", () => {
    const loose = strand();
    const taut = strand();
    stepStrand(loose, scene, air(0), 0);
    stepStrand(taut, scene, air(0, 1), 0);
    expect(midY(taut)).toBeLessThan(midY(loose) - 2);
  });

  it("stretches when caught, then rings and settles in under a second after it slips off", () => {
    const s = strand();
    stepStrand(s, scene, air(0), 0);
    const mid = { x: s.pts[Math.floor(SAMPLES / 2) * 2], y: midY(s) };
    catchStrand(s, { x: mid.x - 30, y: mid.y + 60 });
    stepStrand(s, scene, air(0.1), 1 / 60);
    const stretched = s.stretch;
    expect(stretched).toBeGreaterThan(0.05);
    catchStrand(s, { x: mid.x - 40, y: mid.y + 140 });
    stepStrand(s, scene, air(0.2), 1 / 60);
    expect(s.stretch).toBeGreaterThan(SLIP_STRETCH);
    const size = releaseStrand(s, scene, 0);
    expect(size).toBeGreaterThan(50);
    let swungUp = false;
    let now = 0.2;
    for (; now < 1.0; now += 1 / 60) {
      stepStrand(s, scene, air(now), 1 / 60);
      if (midY(s) < mid.y - 10) swungUp = true;
    }
    expect(swungUp).toBe(true);
    for (; now < 1.15; now += 1 / 60) stepStrand(s, scene, air(now), 1 / 60);
    expect(Math.abs(midY(s) - mid.y)).toBeLessThan(size * 0.08);
  });

  it("passes a share of the swing to a neighbour", () => {
    const s = strand();
    kick(s, 6);
    let moved = 0;
    stepStrand(s, scene, air(0), 0);
    const rest = midY(s);
    for (let now = 0; now < 0.3; now += 1 / 60) {
      stepStrand(s, scene, air(now), 1 / 60);
      moved = Math.max(moved, Math.abs(midY(s) - rest));
    }
    expect(moved).toBeGreaterThan(2);
  });

  it("shoots in straight, then relaxes into its curve", () => {
    const s = strand();
    shootIn(s, 0);
    stepStrand(s, scene, air(0.1), 1 / 60);
    // straight while flying: the middle point is on the line from the start to the head
    const x0 = s.pts[0];
    const y0 = s.pts[1];
    const xe = s.pts[(SAMPLES - 1) * 2];
    const ye = s.pts[(SAMPLES - 1) * 2 + 1];
    const xm = s.pts[Math.floor(SAMPLES / 2) * 2];
    const ym = midY(s);
    expect(Math.abs((xe - x0) * (ym - y0) - (ye - y0) * (xm - x0)) / Math.hypot(xe - x0, ye - y0)).toBeLessThan(0.5);
    let now = 0.1;
    for (; now < 0.3; now += 1 / 60) stepStrand(s, scene, air(now), 1 / 60);
    expect(s.phase).toBe("hang");
    for (; now < 2.5; now += 1 / 60) stepStrand(s, scene, air(now), 1 / 60);
    const settled = midY(s);
    const rest = strand();
    stepStrand(rest, scene, air(0), 0);
    expect(settled).toBeCloseTo(midY(rest), 0);
  });

  it("detects a pointer passing through it, and falls away when dropped", () => {
    const s = strand();
    stepStrand(s, scene, air(0), 0);
    const mx = s.pts[Math.floor(SAMPLES / 2) * 2];
    const my = midY(s);
    expect(crossedStrand(s, { x: mx, y: my - 20 }, { x: mx + 3, y: my + 20 })).toBe(true);
    expect(crossedStrand(s, { x: mx, y: my - 40 }, { x: mx + 3, y: my - 20 })).toBe(false);
    dropStrand(s, 0);
    stepStrand(s, scene, air(1), 1 / 60);
    expect(midY(s)).toBeGreaterThan(my + 20);
    stepStrand(s, scene, air(3), 1 / 60);
    expect(s.phase).toBe("gone");
  });
});
