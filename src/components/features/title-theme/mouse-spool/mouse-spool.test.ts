import { describe, expect, it, vi } from "vitest";
import { createRng, type LogoLedge, type Rect } from "../kit";
import { BONE, FRONT_BALL, HIND_BALL } from "./bones";
import { sill } from "./edge";
import { letterFloor } from "./ground";
import { layOut, type HeroScene } from "./layout";
import { MOUSE_SPOOL_DEFAULTS, parseMouseSpoolParams } from "./params";
import { createPlay, type Hand, type Play } from "./play";
import { createSkeleton, solve } from "./pose";
import { CH } from "./rig";
import { standOf } from "./score";
import { add, apply, len, mul, sub } from "./vec";

// Long simulations: seconds alone, more with every other test beside them.
vi.setConfig({ testTimeout: 30_000 });

const VEIL = { left: 200, bottom: 160, low: 0 } as unknown as HeroScene["room"]["veil"];
/** Two words like the logo's, 500 columns: letters with narrow gaps, one wide gap, one deep notch as in an M. */
const TOPS = Float32Array.from({ length: 500 }, (_, i) => {
  if (i < 70) return 0;
  if (i < 150) return 40;
  if (i > 246 && i < 270) return Infinity;
  if (i > 300 && i < 326) return 90;
  return i % 46 < 41 ? (i > 270 ? 30 : 40) : Infinity;
});
const hero = (phone = false): HeroScene => {
  const ink: Rect = phone ? { left: 39, top: 187, width: 312, height: 60 } : { left: 48, top: 206, width: 500, height: 96 };
  const [width, height] = phone ? [390, 447] : [1440, 540];
  const tops = TOPS.map((t) => (t * ink.height) / 96);
  const ledge = { ink, tops, width, height, phone } as unknown as LogoLedge;
  const s = layOut(ledge, { left: 0, top: 0, width, height }, [], VEIL, 1);
  if (!s) throw new Error("no room for it");
  return s;
};
const start = (s: HeroScene, seed = 7): Play => {
  const p = createPlay(createRng(seed));
  p.place({ floor: s.floor, u: s.u, lamp: s.lamp.x });
  return p;
};
const run = (p: Play, seconds: number, each?: (t: number) => void, hand: (t: number) => Hand | null = () => null) => {
  for (let t = 0; t < seconds; t += 1 / 60) {
    each?.(t);
    p.step(1 / 60, hand(t));
  }
};
/** Runs until `done`; the seconds it took. */
const until = (p: Play, done: () => boolean, most = 60, hand: (t: number) => Hand | null = () => null): number => {
  for (let t = 0; t < most; t += 1 / 60) {
    if (done()) return t;
    p.step(1 / 60, hand(t));
  }
  return Infinity;
};
const eaten = (p: Play) => p.crumbs.every((c) => c.fleck);

describe("params", () => {
  it("falls back to the defaults and keeps numbers in range", () => {
    expect(parseMouseSpoolParams(undefined as never)).toEqual(MOUSE_SPOOL_DEFAULTS);
    expect(parseMouseSpoolParams({ hairs: 999999 }).hairs).toBe(16000);
  });
});

describe("layout", () => {
  it.each([false, true])("hangs the lamp over the title (phone: %s)", (phone) => {
    const s = hero(phone);
    expect(s.lamp.y + 60 * s.lamp.size).toBeLessThan(s.ink.top + 40);
    expect(s.lamp.x).toBeGreaterThan(s.ink.left);
    expect(s.lamp.x).toBeLessThan(s.ink.left + s.ink.width);
  });
  it("needs letters to run on", () => {
    expect(layOut({ ink: null, tops: null, width: 1440, height: 540, phone: false } as unknown as LogoLedge, null, [], VEIL, 1)).toBeNull();
  });
});

describe("floor", () => {
  const f = letterFloor({ left: 48, top: 206, width: 500, height: 96 }, TOPS, 1.5, 34);
  it("gives a foot ink to stand on, and never a gap", () => {
    const ink = (x: number) => [-1, 0, 1].some((d) => Number.isFinite(TOPS[Math.round(x - 48.5) + d]));
    for (let x = f.left; x <= f.right; x += 1) expect(ink(f.hold(x)[0])).toBe(true);
  });
  it("knows its gaps", () => {
    expect(f.islands.length).toBeGreaterThan(1);
    for (const [a, b] of f.islands) expect(b).toBeGreaterThan(a);
  });
  it("finds a sill where both paws have hold", () => {
    for (let x = f.left; x <= f.right; x += 3) {
      const at = sill(f, 1.5, x);
      for (const w of [-10.5, 10.5]) expect(Math.abs(f.hold(at + w)[0] - at - w)).toBeLessThan(6);
    }
  });
});

describe("feet", () => {
  // The heart of it: whatever it does, a foot that carries weight stays where it was put, and the leg reaches it.
  it.each([[1, false], [2, false], [3, false], [1, true], [2, true], [3, true]] as const)("hold their ground (seed %i, phone %s)", (seed, phone) => {
    const s = hero(phone);
    const p = start(s, seed);
    const bones = createSkeleton();
    let worst = 0;
    const across = (k: number) => s.floor.left + (s.floor.right - s.floor.left) * k;
    const drops: Record<number, number> = { 25: 0.85, 37: 0.1, 50: 0.6, 75: 0.3, 77: 0.9 };
    run(p, 110, (t) => {
      const n = Math.round(t * 60);
      if (n === 60) p.outing();
      if (n % 60 === 0 && drops[n / 60]) p.drop(across(drops[n / 60]), -100);
      const was = p.mice.map((m) => ({ m, feet: m.rig.feet.map((q) => ({ up: q.up, at: q.at })) }));
      p.step(1 / 60, null);
      for (const { m, feet } of was) {
        if (m.hidden && m.rig.move?.name !== "climb") continue;
        const r = m.rig;
        solve(bones, r);
        r.feet.forEach((q, j) => {
          if (q.up || feet[j].up || q.at[2] < s.floor.back) return;
          expect(len(sub(q.at, feet[j].at))).toBeLessThan(0.01);
          if (j > 1 && r.v[CH.left + j - 2] > 0.02) return;
          const bone = (j < 2 ? BONE.foot : BONE.paw) + (j % 2);
          const sole = add(bones.at[bone], mul(apply(bones.turn[bone], j < 2 ? HIND_BALL : FRONT_BALL), r.u));
          worst = Math.max(worst, len(sub(sole, q.at)) / r.u);
        });
      }
    });
    expect(worst).toBeLessThan(3.2);
  });
});

describe("play", () => {
  it("looks over the edge soon, and is never quite still there", () => {
    const p = start(hero());
    run(p, 1);
    const [m] = p.mice;
    expect(m.hidden).toBe(true);
    expect(m.rig.v[CH.cy]).toBeGreaterThan(m.floor.hold(m.rig.v[CH.cx])[1] - 14 * m.rig.u);
    expect(p.nap()).toBeLessThan(3);
  });
  it("comes out for the crumb that lies there, eats it and goes home by itself", () => {
    const p = start(hero());
    run(p, 1.5);
    expect(p.crumbs).toHaveLength(1);
    p.outing();
    expect(until(p, () => !p.mice[0].hidden)).toBeLessThan(3);
    expect(until(p, () => eaten(p))).toBeLessThan(30);
    expect(until(p, () => p.mice[0].hidden)).toBeLessThan(15);
  });
  it.each([false, true])("is out within a second or so of a crumb falling, and each third one brings two young ones (phone: %s)", (phone) => {
    const s = hero(phone);
    const p = start(s, 11);
    run(p, 1.5);
    for (let i = 1; i <= 6; i++) {
      p.drop(s.floor.left + (s.floor.right - s.floor.left) * ((i * 0.37) % 1), -60);
      expect(p.given).toBe(i);
      if (i === 1) expect(until(p, () => !p.mice[0].hidden)).toBeLessThan(1.6);
      let most = 1;
      const took = until(p, () => {
        most = Math.max(most, p.mice.length);
        return p.mice.length === 1 && p.mice[0].hidden && eaten(p);
      }, 90);
      expect(took).toBeLessThan(80);
      expect(most).toBe(i % 3 === 0 ? 3 : 1);
      for (const v of p.mice[0].rig.v) expect(Number.isFinite(v)).toBe(true);
    }
  });
  it.each([1, 5, 9, 13])("keeps the young ones a body length apart and off their mother (seed %i)", (seed) => {
    const s = hero();
    const p = start(s, seed);
    run(p, 1);
    for (const k of [0.8, 0.2, 0.5]) p.drop(s.floor.left + (s.floor.right - s.floor.left) * k, -60);
    let nearest = Infinity;
    until(p, () => {
      const out = p.mice.filter((m) => !m.hidden).map((m) => standOf(m.rig).x);
      if (p.mice.length === 3) for (let i = 1; i < out.length; i++) for (let j = 0; j < i; j++) nearest = Math.min(nearest, Math.abs(out[i] - out[j]));
      return p.mice[0].hidden && p.given === 3 && eaten(p) && p.mice.length === 1;
    }, 120);
    expect(nearest).toBeLessThan(Infinity);
    expect(nearest).toBeGreaterThan(38 * s.u);
  });
  const out = (seed: number) => {
    const s = hero();
    const p = start(s, seed);
    run(p, 1.5);
    p.outing();
    until(p, () => !p.mice[0].hidden && p.mice[0].rig.move === null);
    return { s, p };
  };
  const by = (p: Play, dx: number, speed: number, still: number): Hand => ({ x: p.mice[0].rig.v[CH.cx] + dx, y: p.mice[0].rig.v[CH.cy], speed, still });
  it("flees from a fast hand and dares to look again later", () => {
    const { p } = out(5);
    p.step(1 / 60, by(p, 30, 5000, 0));
    expect(until(p, () => p.mice[0].hidden)).toBeLessThan(2.5);
    run(p, 5);
    expect(p.mice[0].rig.v[CH.cy]).toBeGreaterThan(p.mice[0].floor.hold(p.mice[0].rig.v[CH.cx])[1] - 14 * p.mice[0].rig.u);
  });
  it("freezes for a slow hand and does not run", () => {
    const { p } = out(5);
    const x = p.mice[0].rig.v[CH.px];
    const hand = by(p, 80, 200, 0);
    run(p, 1, undefined, () => hand);
    expect(p.mice[0].hidden).toBe(false);
    expect(Math.abs(p.mice[0].rig.v[CH.px] - x)).toBeLessThan(8 * p.mice[0].rig.u);
  });
  it("comes to smell at a hand that holds still", () => {
    const { p } = out(5);
    const { x, y } = by(p, 90, 0, 0);
    run(p, 6, undefined, (t) => ({ x, y, speed: t < 0.1 ? 200 : 0, still: Math.max(0, t - 0.1) }));
    expect(p.mice[0].hidden).toBe(false);
    expect(Math.abs(p.mice[0].rig.v[CH.cx] - x)).toBeLessThan(50 * p.mice[0].rig.u);
  });
  it("lets a thrown crumb come down on the letters", () => {
    const s = hero();
    for (const [vx, vy, x] of [[2000, -900, 320], [-2000, 900, 320], [0, 0, 320], [900, 400, 1300], [-900, 0, 5]]) {
      const p = start(s, 3);
      run(p, 1);
      p.take(300, -120);
      p.carry(x, -100);
      p.release(vx, vy);
      until(p, () => p.crumbs.every((c) => c.state !== "air"), 5);
      const c = p.crumbs.find((k) => k.no === 1);
      expect(c?.at[0]).toBeGreaterThan(s.floor.left - 5);
      expect(c?.at[0]).toBeLessThan(s.floor.right + 5);
      expect(c?.at[1]).toBeGreaterThan(s.floor.base);
    }
  });
  it("sits out in the open, eating, for the still picture", () => {
    const p = start(hero());
    p.pose();
    expect(p.mice[0].hidden).toBe(false);
    expect(p.mice[0].rig.v[CH.grip]).toBe(1);
    expect(p.crumbs.some((c) => c.state === "held")).toBe(true);
  });
});
