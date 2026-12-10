import { describe, expect, it } from "vitest";
import { createRng } from "../kit/rng";
import { ARC_END_SHARE, ARC_SHARE, CLOSE_S, POINT_S, WIDEN_S, arcHead, closePortal, createPortal, easeOutSettle, isLive, lookOf, makeEmbers, stepPortal } from "./portal";

const make = (drawn = false) =>
  createPortal({ id: 1, x: 100, y: 100, r: 70, spin: 1, now: 0, openFor: 12, byVisitor: drawn, drawn }, createRng(3));

function run(p: ReturnType<typeof make>, from: number, to: number, dt = 1 / 60) {
  const looks = [];
  for (let t = from; t <= to + 1e-9; t += dt) looks.push({ t, phase: p.phase, ...stepPortal(p, t, dt) });
  return looks;
}

describe("portal life", () => {
  it("whips round 2 to 3 accelerating turns, closes the ring, then widens to full size", () => {
    const p = make();
    const arcFor = p.arcFor;
    expect(p.turns).toBeGreaterThanOrEqual(2);
    expect(p.turns).toBeLessThanOrEqual(3);
    const total = (arcHead(p, 1) - arcHead(p, 0)) * p.spin;
    expect(total / (Math.PI * 2)).toBeCloseTo(p.turns, 6);
    // Accelerating: the second half turns nearly twice as far as the first.
    expect((arcHead(p, 1) - arcHead(p, 0.5)) * p.spin).toBeGreaterThan(1.8 * (arcHead(p, 0.5) - arcHead(p, 0)) * p.spin);
    const looks = run(p, 0, arcFor + WIDEN_S + 0.1);
    const early = looks.find((l) => l.t > arcFor * 0.3 && l.phase === "arc");
    expect(early?.sweep).toBeLessThan(1.5);
    expect(early?.aperture).toBe(0);
    expect(early?.radius).toBeGreaterThanOrEqual(70 * ARC_SHARE - 1e-6);
    const last = lookOf(make(), arcFor - 1e-3);
    expect(last.sweep).toBeGreaterThan(Math.PI * 2 - 0.05);
    expect(last.radius).toBeLessThanOrEqual(70 * ARC_END_SHARE + 1e-6);
    expect(p.phase).toBe("open");
    expect(lookOf(p, arcFor + WIDEN_S + 0.1).radius).toBeGreaterThan(68);
  });

  it("never pops: the radius changes smoothly through every phase", () => {
    const p = make();
    const looks = run(p, 0, 12 + p.arcFor + WIDEN_S + CLOSE_S + POINT_S + 0.2);
    for (let i = 1; i < looks.length; i++) {
      expect(Math.abs(looks[i].radius - looks[i - 1].radius)).toBeLessThan(6);
      expect(Math.abs(looks[i].aperture - looks[i - 1].aperture)).toBeLessThan(0.08);
    }
    expect(p.phase).toBe("gone");
  });

  it("settles exactly at full size", () => {
    expect(easeOutSettle(0)).toBe(0);
    expect(easeOutSettle(1)).toBeCloseTo(1, 9);
    expect(Math.max(...Array.from({ length: 50 }, (_, i) => easeOutSettle(i / 49)))).toBeLessThan(1.05);
  });

  it("a drawn circle skips the arc and widens from most of its size", () => {
    const p = make(true);
    expect(p.phase).toBe("widen");
    expect(lookOf(p, 0).radius).toBeCloseTo(56);
  });

  it("closes from wherever it is, eased, to a point of light", () => {
    const p = make();
    run(p, 0, 3);
    closePortal(p, 3);
    expect(p.phase).toBe("close");
    expect(isLive(p)).toBe(false);
    const looks = run(p, 3, 3 + CLOSE_S + 0.05);
    expect(looks[0].radius).toBeGreaterThan(65);
    expect(p.phase).toBe("point");
    expect(lookOf(p, 3 + CLOSE_S + 0.05).point).toBeGreaterThan(0.5);
  });

  it("turns in its spin direction", () => {
    const p = make();
    run(p, 0, p.arcFor + 1);
    const a = p.angle;
    stepPortal(p, p.arcFor + 1.1, 0.1);
    expect(p.angle).toBeGreaterThan(a);
  });
});

describe("the rim", () => {
  it("spaces its embers evenly with even lengths and speeds (no lumps)", () => {
    const e = makeEmbers(createRng(9));
    const gap = (Math.PI * 2) / e.length;
    e.forEach((x, i) => expect(Math.abs(x.phi - i * gap)).toBeLessThanOrEqual(gap * 0.25 + 1e-9));
    expect(Math.max(...e.map((x) => x.len)) - Math.min(...e.map((x) => x.len))).toBeLessThanOrEqual(0.1);
    expect(Math.max(...e.map((x) => x.speed)) - Math.min(...e.map((x) => x.speed))).toBeLessThanOrEqual(0.12);
  });

  it("cycles the place inside through the three environments", () => {
    const envs = [0, 1, 2, 3, -1].map((env) => createPortal({ id: 1, x: 0, y: 0, r: 70, spin: 1, now: 0, openFor: 12, byVisitor: false, env }, createRng(1)).env);
    expect(envs).toEqual([0, 1, 2, 0, 2]);
  });
});
