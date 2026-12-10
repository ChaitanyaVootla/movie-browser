import { describe, expect, it } from "vitest";
import {
  BOOST_MAX,
  createTurner,
  restPair,
  INNER_PERIOD,
  lingerFaceOn,
  OUTER_PERIOD,
  OPEN_HOLD,
  REST_OPEN,
  REST_S,
  startTurn,
  stepTurner,
  turnerPose,
  turnRate,
  type TurnerInputs,
  type TurnerScene,
  type TurnerState,
} from "./motion";

const scene: TurnerScene = { width: 1440, height: 540, homeX: 605, homeY: 184, diameter: 119, pivotY: -70 };
const idle: TurnerInputs = { pointer: null, scrollY: 0 };
const DT = 1 / 60;

function run(s: TurnerState, seconds: number, input: TurnerInputs | ((t: number) => TurnerInputs) = idle, each?: (s: TurnerState) => void) {
  const n = Math.round(seconds / DT);
  for (let i = 0; i < n; i++) {
    stepTurner(s, DT, scene, typeof input === "function" ? input(s.time) : input);
    each?.(s);
  }
}

describe("cruise", () => {
  it("turns the outer ring once in 14 s and the inner in 9 s", () => {
    const s = createTurner({ speed: 1, sand: 0.6, seed: 1 });
    run(s, 5);
    s.nextRestAt = Infinity;
    const o0 = s.outer.angle;
    const i0 = s.inner.angle;
    run(s, 4);
    expect((s.outer.angle - o0) / 4).toBeCloseTo((Math.PI * 2) / OUTER_PERIOD, 2);
    expect((s.inner.angle - i0) / 4).toBeCloseTo((Math.PI * 2) / INNER_PERIOD, 2);
  });

  it("swings a few degrees on its chain", () => {
    const s = createTurner({ speed: 1, sand: 0.6, seed: 1 });
    let max = 0;
    run(s, 8, idle, (st) => (max = Math.max(max, Math.abs(turnerPose(st).roll))));
    expect(max).toBeGreaterThan(1 * (Math.PI / 180));
    expect(max).toBeLessThan(3 * (Math.PI / 180));
  });
});

/** How far (radians) a pose is from the rest pose (outer face-on, inner REST_OPEN off it). */
function fromRest(st: TurnerState): number {
  const p = turnerPose(st);
  const off = (a: number) => Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
  const o = Math.min(off(p.outer), off(p.outer - Math.PI));
  const i = Math.min(off(p.inner - REST_OPEN), off(p.inner - REST_OPEN - Math.PI));
  return Math.max(o, i);
}

describe("rests", () => {
  it("opens in the rest pose, holds it, then eases into its turn", () => {
    const s = createTurner({ speed: 1, sand: 0.6, seed: 3 });
    expect(fromRest(s)).toBeLessThan(1e-9);
    run(s, OPEN_HOLD - 0.05);
    expect(fromRest(s)).toBeLessThan(1e-9);
    run(s, 0.3);
    expect(s.outer.vel).toBeGreaterThan(0);
    expect(s.outer.vel).toBeLessThan(0.3 * ((Math.PI * 2) / OUTER_PERIOD));
    run(s, 2);
    expect(s.mode).toBe("cruise");
  });

  it("rests in the rest pose for 2.5 s every 9 to 12 s or so, both rings together", () => {
    const s = createTurner({ speed: 1, sand: 0.6, seed: 9 });
    const starts: number[] = [];
    let restStart = -1;
    let prevMode = s.mode;
    run(s, 120, idle, (st) => {
      if (st.mode === "rest" && prevMode !== "rest") {
        starts.push(st.time);
        restStart = st.time;
        expect(fromRest(st)).toBeLessThan(1e-6);
      }
      if (st.mode !== "rest" && prevMode === "rest" && restStart > 0) expect(st.time - restStart).toBeCloseTo(REST_S, 1);
      prevMode = st.mode;
    });
    expect(starts.length).toBeGreaterThanOrEqual(9);
    for (let k = 1; k < starts.length; k++) {
      const d = (starts[k] ?? 0) - (starts[k - 1] ?? 0);
      expect(d).toBeGreaterThan(8);
      expect(d).toBeLessThan(14);
    }
  });

  it("is at or within 20 degrees of the rest pose for at least a third of a 30 s idle", () => {
    for (const seed of [1, 2, 3, 4]) {
      const s = createTurner({ speed: 1, sand: 0.6, seed });
      let near = 0;
      let all = 0;
      for (let k = 0; k < 60; k++) {
        run(s, 0.5);
        all++;
        if (fromRest(s) <= 20 * (Math.PI / 180)) near++;
      }
      expect(near / all).toBeGreaterThanOrEqual(1 / 3);
    }
  });

  it("keeps sand in both bulbs", () => {
    const s = createTurner({ speed: 1, sand: 0.7, seed: 5 });
    run(s, 1);
    run(s, 90, idle, (st) => {
      expect(st.frac).toBeGreaterThan(0.1);
      expect(st.frac).toBeLessThan(0.9);
    });
  });


  it("never snaps: angles and speeds change smoothly through stops and turns", () => {
    const s = createTurner({ speed: 1, sand: 0.6, seed: 5 });
    let prev = { o: s.outer.angle, i: s.inner.angle + s.turnSpin, vo: s.outer.vel, vi: s.inner.vel };
    let maxJump = 0;
    let maxDv = 0;
    run(
      s,
      60,
      (t) => ({ pointer: t > 20 && t < 22 ? { x: 610, y: 190 } : null, scrollY: t > 40 && t < 42 ? (t - 40) * 200 : t >= 42 ? 400 : 0 }),
      (st) => {
        if (Math.abs(st.time - 30) < DT / 2) startTurn(st);
        const p = turnerPose(st);
        const o = p.outer - st.scrollOuter;
        const i = st.inner.angle + st.turnSpin;
        maxJump = Math.max(maxJump, Math.abs(o - prev.o), Math.abs(i - prev.i));
        maxDv = Math.max(maxDv, Math.abs(st.outer.vel - prev.vo));
        prev = { o, i, vo: st.outer.vel, vi: st.inner.vel };
      },
    );
    // The fastest thing is the turn (3 spins in 1.5 s, peak ~24 rad/s): < 0.45 rad a frame.
    expect(maxJump).toBeLessThan(0.45);
    // The outer ring's speed never jumps (filtered and planned).
    expect(maxDv).toBeLessThan(0.05);
  });

  it("the outer ring lingers face-on but keeps its face-on angles", () => {
    for (const k of [-2, -1, 0, 1, 3]) expect(lingerFaceOn(k * Math.PI)).toBeCloseTo(k * Math.PI, 9);
    let prev = lingerFaceOn(-10);
    for (let a = -9.99; a < 10; a += 0.01) {
      const w = lingerFaceOn(a);
      expect(w).toBeGreaterThan(prev);
      prev = w;
    }
  });

  it("a stop's targets are face-on angles ahead, reachable without reversing", () => {
    let found = 0;
    for (let a = 0; a < Math.PI; a += 0.1)
      for (let b = 0; b < Math.PI; b += 0.13) {
        const p = restPair({ angle: a, vel: 0.449 }, { angle: b, vel: 0.698 });
        if (!p) continue;
        found++;
        expect(Math.abs(Math.sin(p.outer))).toBeLessThan(1e-9);
        expect(Math.abs(Math.sin(p.inner - REST_OPEN))).toBeLessThan(1e-9);
        expect(p.outer).toBeGreaterThan(a);
        expect(p.inner).toBeGreaterThan(b);
        expect(p.T).toBeGreaterThanOrEqual(2.2);
        expect(p.T).toBeLessThanOrEqual(3.8 + 1e-9);
      }
    expect(found).toBeGreaterThan(50);
  });
});

describe("pointer", () => {
  it("speeds the rings up near it, easing up and down over about a second", () => {
    const s = createTurner({ speed: 1, sand: 0.6, seed: 1 });
    run(s, 0.25, { pointer: { x: 605, y: 184 }, scrollY: 0 });
    expect(s.boost).toBeGreaterThan(0.2);
    expect(s.boost).toBeLessThan(BOOST_MAX * 0.8);
    run(s, 1.5, { pointer: { x: 605, y: 184 }, scrollY: 0 });
    expect(s.boost).toBeGreaterThan(BOOST_MAX * 0.9);
    expect(s.inner.vel).toBeGreaterThan(((Math.PI * 2) / INNER_PERIOD) * 2.5);
    run(s, 2, idle);
    expect(s.boost).toBeLessThan(0.1);
  });

  it("ignores a pointer far away", () => {
    const s = createTurner({ speed: 1, sand: 0.6, seed: 1 });
    run(s, 1, { pointer: { x: 1300, y: 500 }, scrollY: 0 });
    expect(s.boost).toBeLessThan(0.01);
  });
});

describe("the turn", () => {
  it("spins the inner ring three times backwards and runs time backwards meanwhile", () => {
    const s = createTurner({ speed: 1, sand: 0.5, seed: 1 });
    run(s, 1);
    const i0 = s.inner.angle + s.turnSpin;
    expect(startTurn(s)).toBe(true);
    expect(startTurn(s)).toBe(false); // rate-limited
    let minRate = 1;
    run(s, 0.75, idle, (st) => (minRate = Math.min(minRate, st.timeRate)));
    expect(minRate).toBeLessThan(-0.9);
    run(s, 0.9);
    const turned = s.inner.angle + s.turnSpin - i0;
    expect(turned).toBeLessThan(-Math.PI * 2 * 2.8);
    expect(turnRate(null, 5)).toBe(1);
  });
});

describe("scroll", () => {
  it("winds the rings forward scrolling down and back scrolling up, and the sand climbs", () => {
    const s = createTurner({ speed: 1, sand: 0.5, seed: 1 });
    run(s, 0.1, { pointer: null, scrollY: 0 });
    const o0 = turnerPose(s).outer;
    run(s, 1, (t) => ({ pointer: null, scrollY: Math.min(300, (t - 0.1) * 600) }));
    const o1 = turnerPose(s).outer;
    expect(o1 - o0).toBeGreaterThan(2);
    let minRate = 1;
    run(s, 0.5, (t) => ({ pointer: null, scrollY: Math.max(0, 300 - (t - 1.1) * 600) }), (st) => (minRate = Math.min(minRate, st.timeRate)));
    expect(minRate).toBeLessThan(-1);
    expect(turnerPose(s).outer).toBeLessThan(o1);
  });

  it("the sand obeys gravity: with the glass upright it falls, reversed it climbs", () => {
    const s = createTurner({ speed: 1, sand: 0.5, seed: 1 });
    // Hold the glass upright: zero both ring angles and speeds and step only the sand.
    s.outer.angle = 0;
    s.inner.angle = 0;
    s.baseOuter = 0;
    s.baseInner = 0;
    s.outer.vel = 0;
    s.inner.vel = 0;
    s.nextRestAt = 1e9;
    run(s, 1);
    expect(s.frac).toBeLessThan(0.5);
    // In the turn, whenever the glass passes upright with time reversed, the sand climbs.
    startTurn(s);
    let seen = 0;
    run(s, 1.5, idle, (st) => {
      const p = turnerPose(st);
      if (st.timeRate < -0.5 && p.up[1] > 0.85 && st.frac > 0.01 && st.frac < 0.99) {
        seen++;
        expect(st.flow).toBeLessThan(0);
      }
    });
    expect(seen).toBeGreaterThan(3);
  });
});
