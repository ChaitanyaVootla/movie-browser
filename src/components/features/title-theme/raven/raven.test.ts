import { describe, expect, it } from "vitest";
import { createRng } from "../kit/rng";
import { ACTS, type ActName } from "./acts";
import { createDirector } from "./director";
import { along, flightAt, planFlight, type Frame } from "./flight";
import { createFlock, FLOCK_MS } from "./flock";
import { besideHeight, closeGaps, greatRound, letterPerches, nearestPerch, seen, seenAt, shortWay, type Perch, type Stage } from "./layout";
import { beat, beatAt, DOWN, unfold } from "./motion";
import { parseRavenParams, RAVEN_DEFAULTS } from "./params";
import { FOLDED, standing, type Pose } from "./pose";
import { buildRig, createRig } from "./rig";
import { createSnow } from "./snow";
import { createStand } from "./stand";
import { basis, dot, unwind } from "./vec";

const letter: Perch = { x: 380, y: 181, z: 0, on: "letter", yaw: Math.PI + 0.42 };
const blade: Perch = { x: 1007, y: 307, z: 0, on: "throne", yaw: Math.PI + 0.42 };
const stage: Stage = { width: 1440, height: 540, phone: false, unit: 123, perches: [{ ...letter, x: 120, yaw: -0.42 }, letter, blade], first: 1, ink: { left: 50, top: 145, width: 380, height: 175 }, view: null };
const quiet = { leap: () => undefined, land: () => undefined, croak: () => undefined };

const finite = (p: Pose): boolean => {
  const rig = buildRig(p, createRig());
  return [rig.rings, rig.quills, rig.bones, rig.head, rig.jaw].every((a) => a.every(Number.isFinite));
};

describe("raven params", () => {
  it("defaults, clamps and never throws", () => {
    expect(parseRavenParams(undefined)).toEqual(RAVEN_DEFAULTS);
    expect(parseRavenParams({ size: 9, perch: -3, restless: "x" })).toEqual({ size: 1.5, perch: 0, restless: 1 });
  });
});

describe("where he stands", () => {
  // Two flat letter tops with a gap, 1 px per column.
  const tops = Float32Array.from({ length: 300 }, (_, i) => (i > 20 && i < 90 ? 10 : i > 160 && i < 260 ? 40 : Infinity));
  const ink = { left: 100, top: 50, width: 300, height: 80 };

  it("finds the flat tops and only those", () => {
    const found = letterPerches(tops, ink, 100);
    expect(found.length).toBeGreaterThanOrEqual(2);
    for (const p of found) expect([60, 90]).toContain(Math.round(p.y));
    expect(letterPerches(new Float32Array(300).fill(Infinity), ink, 100)).toEqual([]);
  });

  it("closes the holes thin strokes leave, not the space between letters", () => {
    const holes = Float32Array.from([5, Infinity, Infinity, 5, Infinity, Infinity, Infinity, Infinity, Infinity, Infinity, 5]);
    const closed = closeGaps(holes, 1, 4);
    expect(closed[1]).toBe(5);
    expect(closed[6]).toBe(Infinity);
  });

  it("knows on which side letters rise beside him", () => {
    const beside = besideHeight(tops, ink, { x: 268, y: 90 }, 90);
    expect(beside.left).toBeGreaterThan(25);
    expect(beside.right).toBeLessThan(5);
  });

  it("nearest perch, with one left out", () => {
    expect(nearestPerch(stage.perches, 390, 180)).toBe(1);
    expect(nearestPerch(stage.perches, 390, 180, 1)).toBe(0);
    expect(nearestPerch([], 0, 0)).toBe(-1);
  });

  it("depth and back", () => {
    const p = seen(stage, seenAt(stage, 300, 90, 500));
    expect(p.x).toBeCloseTo(300, 5);
    expect(p.y).toBeCloseTo(90, 5);
    expect(p.scale).toBeGreaterThan(1.5);
  });
});

describe("wings", () => {
  it("one beat is closed, slow down and quick up", () => {
    expect(DOWN).toBeGreaterThan(0.5);
    expect(beat(0, 1).stroke).toBeCloseTo(beat(0.9999, 1).stroke, 2);
    expect(beat(DOWN, 1).stroke).toBeLessThan(-0.6);
    // Tips bow up under the load, and the hand folds on the way up.
    expect(beat(DOWN / 2, 1).bend).toBeGreaterThan(0.5);
    expect(beat(0.8, 1).flex).toBeGreaterThan(beat(0.3, 1).flex + 0.2);
  });

  it("unfolds from the folded wing to the open one", () => {
    expect(unfold(beat(0, 1), 0)).toEqual(FOLDED);
    expect(unfold(beat(0, 1), 1)).toEqual(beat(0, 1));
  });

  it("glides between beats", () => {
    expect(beatAt([{ t0: 0, ms: 200, amp: 1 }], 500).amp).toBe(0);
    expect(beatAt([{ t0: 0, ms: 200, amp: 1 }], 100).amp).toBeGreaterThan(0.8);
  });
});

describe("body", () => {
  it("has three square axes for any turn", () => {
    const b = basis(1.1, -0.4, 0.7);
    for (const [p, q] of [[b.f, b.u], [b.u, b.r], [b.f, b.r]] as const) expect(dot(p, q)).toBeCloseTo(0, 6);
    expect(unwind(0.1, Math.PI * 2)).toBeCloseTo(Math.PI * 2 + 0.1, 6);
  });

  it("builds from every act at every moment", () => {
    for (const name of Object.keys(ACTS) as ActName[]) {
      const s = createStand(createRng(3), Math.PI + 0.4);
      s.act(0, name);
      for (let t = 0; t < ACTS[name].seconds * 1000 + 200; t += 90) expect(finite(s.pose(t, 0.09)), `${name} ${t}`).toBe(true);
      expect(s.acting()).toBeNull();
    }
    expect(finite(standing(0))).toBe(true);
  });
});

describe("standing", () => {
  it("jumps the head to a new aim and then holds it dead still", () => {
    const s = createStand(createRng(1), Math.PI + 0.4);
    s.look(0, { at: [-1, 0.8, 5], gaze: 0 }, 900);
    const heads = [0, 30, 60, 90, 260, 400, 800].map((t) => s.pose(t, 0.016).hyaw);
    expect(Math.abs(heads[4] - heads[0])).toBeGreaterThan(0.2);
    expect(heads[5]).toBe(heads[4]);
    expect(heads[6]).toBe(heads[4]);
    expect(s.free(300)).toBe(false);
    expect(s.free(1300)).toBe(true);
  });
});

describe("flight", () => {
  const check = (f: ReturnType<typeof planFlight>, from: Perch, to: Perch) => {
    const [a, b] = [flightAt(f, -f.windup), flightAt(f, f.ms)];
    expect([a.x, a.y]).toEqual([from.x, from.y]);
    expect([b.x, b.y]).toEqual([to.x, to.y]);
    // Feet first: on the perch at the end.
    expect(Math.abs(b.pose.ly)).toBeLessThan(0.05);
    let last: Frame = a;
    for (let t = -f.windup; t <= f.ms; t += 16) {
      const now = flightAt(f, t);
      if ((t + f.windup) % 48 === 0) expect(finite(now.pose), `t ${t}`).toBe(true);
      // No jumps: neither in place nor in facing.
      expect(Math.hypot(now.x - last.x, now.y - last.y)).toBeLessThan(80);
      expect(Math.abs(unwind(now.pose.yaw, last.pose.yaw) - last.pose.yaw)).toBeLessThan(0.45);
      last = now;
    }
  };

  it("hops from letter to letter", () => {
    check(planFlight(createRng(2), shortWay(letter, stage.perches[0], 123), letter.yaw, -0.42, 123), letter, stage.perches[0]);
  });

  it("never flips over in a turn, whichever way he stands", () => {
    for (const from of stage.perches) for (const to of stage.perches) for (const yaw of [-1.2, 0.3, 1.6, 2.9, 3.6, 4.5]) if (from !== to) check(planFlight(createRng(6), shortWay(from, to, 123), yaw, to.yaw, 123), from, to);
  });

  it("goes round the throne: near the lens, then behind the blades, then down on a blade", () => {
    const f = planFlight(createRng(4), greatRound(stage, letter, blade), letter.yaw, blade.yaw, 123);
    check(f, letter, blade);
    const depth = Array.from({ length: 60 }, (_, i) => along(f, (i / 59) * f.ms).z);
    expect(Math.max(...depth)).toBeGreaterThan(600);
    expect(Math.min(...depth)).toBeLessThan(-300);
    expect(depth.indexOf(Math.max(...depth))).toBeLessThan(depth.indexOf(Math.min(...depth)));
  });
});

describe("director", () => {
  const run = (d: ReturnType<typeof createDirector>, from: number, to: number, each?: (now: number, f: Frame) => void) => {
    for (let t = from; t < to; t += 16) {
      const f = d.step(t, 0.016);
      each?.(t, f);
    }
  };

  it("greets within three seconds, and later does other things", () => {
    const d = createDirector(createRng(7), 1, quiet);
    d.enter(stage);
    const seenActs: string[] = [];
    let greeted = Infinity;
    run(d, 0, 60000, (t) => {
      const a = d.stand().acting();
      if (a === "greet") greeted = Math.min(greeted, t);
      if (a && seenActs[seenActs.length - 1] !== a) seenActs.push(a);
    });
    expect(greeted).toBeLessThan(3000);
    expect(new Set(seenActs).size).toBeGreaterThan(4);
  });

  it("flies off when clicked, lands on the throne, and the next go brings him back", () => {
    const d = createDirector(createRng(7), 1, quiet);
    d.enter(stage);
    run(d, 0, 500);
    d.round(500);
    expect(d.mode()).toBe("fly");
    run(d, 500, 8000);
    expect([d.mode(), d.perch().on]).toEqual(["stand", "throne"]);
    d.round(8000);
    run(d, 8000, 15000);
    expect([d.mode(), d.perch().on]).toEqual(["stand", "letter"]);
  });

  it("comes to a held hand, follows it, stays in the picture and lands where it lets go", () => {
    const d = createDirector(createRng(9), 1, quiet);
    d.enter(stage);
    run(d, 0, 500);
    d.hold(500, 640, 300);
    run(d, 500, 2600);
    expect(d.mode()).toBe("hover");
    d.drag(1000, 5);
    let top = Infinity;
    run(d, 2600, 4600, (_, f) => (top = Math.min(top, f.y)));
    expect(top).toBeGreaterThan(stage.unit * 0.75);
    d.release(4600, 1000, 200);
    run(d, 4600, 7000);
    expect(d.mode()).toBe("stand");
    expect(d.perch()).toEqual(blade);
  });

  it("falls quiet between two looks", () => {
    const d = createDirector(createRng(5), 1, quiet);
    d.enter(stage);
    let still = 0;
    run(d, 0, 40000, (t) => (still += d.busy(t) ? 0 : 1));
    expect(still / 2500).toBeGreaterThan(0.45);
  });
});

describe("the flock", () => {
  it("bursts out, comes past us and is gone", () => {
    const flock = createFlock(createRng(1));
    expect(flock.birds(0)).toHaveLength(0);
    flock.start(1000, stage);
    let most = 0;
    let near = -Infinity;
    for (let t = 1000; t < 1000 + FLOCK_MS; t += 50) {
      const birds = flock.birds(t);
      most = Math.max(most, birds.length);
      for (const b of birds) near = Math.max(near, b.z);
      expect(birds.every((b, i) => i === 0 || birds[i - 1].phase <= b.phase)).toBe(true);
    }
    expect(most).toBeGreaterThan(12);
    expect(near).toBeGreaterThan(400);
    expect(flock.flying(1000 + FLOCK_MS)).toBe(false);
    expect(flock.birds(1000 + FLOCK_MS)).toHaveLength(0);
  });
});

describe("loose snow", () => {
  it("flies up, settles and lets the page rest", () => {
    const snow = createSnow(createRng(1));
    expect(snow.step(0.016)).toBe(false);
    snow.burst([{ x: 300, y: 180 }, { x: 320, y: 180 }], { x: 310, y: 170, z: 0 }, 1);
    expect(snow.step(0.016)).toBe(true);
    expect(snow.fill().count).toBeGreaterThan(0);
    for (let i = 0; i < 700; i++) snow.step(0.016);
    expect(snow.fill().count).toBe(0);
  });
});
