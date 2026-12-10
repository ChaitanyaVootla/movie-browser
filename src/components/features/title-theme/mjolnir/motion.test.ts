import { describe, expect, it } from "vitest";
import {
  BACK_S,
  callTarget,
  clearOfNav,
  pommelAt,
  dipAt,
  flightPose,
  HANG_S,
  headFirst,
  LIFT_S,
  leanCentre,
  leanFor,
  MAX_LEAN,
  OUT_S,
  planFlight,
  cubicTangent,
  stepFlight,
  stepLean,
  stepStrap,
  strapAtRest,
} from "./motion";

const fly = { left: 80, top: 190, width: 1260, height: 260 };
const rest = { x: 489, y: 195 };
fly.top = 100;
fly.height = 350;

function run(target: { x: number; y: number }) {
  const f = planFlight(rest, target, fly, 40);
  const poses = [];
  let landed = false;
  const dt = 1 / 240;
  for (let i = 0; i < 2000 && !landed; i++) {
    landed = stepFlight(f, dt);
    const p = flightPose(f);
    if (p) poses.push(p);
  }
  return { f, poses, landed };
}

describe("the call", () => {
  it("lasts lift + out + hang + back and lands", () => {
    const { poses, landed } = run({ x: 1100, y: 300 });
    expect(landed).toBe(true);
    expect(poses.length / 240).toBeCloseTo(LIFT_S + OUT_S + HANG_S + BACK_S, 1);
  });
  it("never jumps: one smooth path out and back", () => {
    for (const target of [{ x: 1100, y: 300 }, { x: 250, y: 130 }, { x: 700, y: 440 }]) {
      const { poses } = run(target);
      let worst = 0;
      for (let i = 1; i < poses.length; i++) worst = Math.max(worst, Math.hypot(poses[i].x - poses[i - 1].x, poses[i].y - poses[i - 1].y));
      // At 240 steps/s: no step over ~3000 px/s.
      expect(worst).toBeLessThan(13);
      let turn = 0;
      for (let i = 1; i < poses.length; i++) turn = Math.max(turn, Math.abs(poses[i].angle - poses[i - 1].angle));
      expect(turn).toBeLessThan(0.12);
    }
  });
  it("starts from and ends exactly at the resting place, upright", () => {
    const { poses } = run({ x: 1100, y: 300 });
    expect(poses[0].x).toBeCloseTo(rest.x, 0);
    expect(Math.abs(poses[0].angle)).toBeLessThan(0.05);
    // The last flying pose is one 1/240 s step from the stand.
    const last = poses[poses.length - 1];
    expect(Math.hypot(last.x - rest.x, last.y - rest.y)).toBeLessThan(12);
    expect(Math.abs(Math.sin(last.angle))).toBeLessThan(0.02);
    expect(Math.cos(last.angle)).toBeGreaterThan(0.99);
  });
  it("reaches the target and comes back down onto the letter falling straight", () => {
    const f = planFlight(rest, { x: 1100, y: 300 }, fly, 40);
    expect(f.out[2]).toEqual({ x: 1100, y: 300 });
    const t = cubicTangent(f.back, 1);
    expect(Math.abs(t.x)).toBeLessThan(1e-9);
    expect(t.y).toBeGreaterThan(0);
  });
  it("arrives with weight: fastest at the end of the way back", () => {
    const { poses } = run({ x: 1100, y: 300 });
    const back = poses.slice(-Math.round(BACK_S * 240));
    const mean = back.reduce((a, p) => a + p.speed, 0) / back.length;
    // It never eases out: the last step is its fastest stretch of the fall, then the impact.
    expect(back[back.length - 2].speed).toBeGreaterThan(back[Math.round(back.length * 0.85)].speed);
    expect(back[back.length - 2].speed).toBeGreaterThan(mean * 0.8);
    // The last tenth is a fall: nearly straight down, upright.
    for (const p of back.slice(-Math.round(back.length * 0.1))) expect(Math.abs(Math.sin(p.angle))).toBeLessThan(0.25);
  });
});

describe("headFirst", () => {
  it("points the head (local down) along the velocity", () => {
    expect(headFirst(0, 1)).toBeCloseTo(0);
    const a = headFirst(1, 0);
    expect(-Math.sin(a)).toBeCloseTo(1);
    expect(Math.cos(a)).toBeCloseTo(0);
  });
});

describe("the lean", () => {
  it("never tips past about two degrees, however hard the pull", () => {
    expect(Math.abs(leanFor(5000, 0))).toBeCloseTo(MAX_LEAN);
    expect(Math.abs(leanFor(-400, -900))).toBeLessThanOrEqual(MAX_LEAN);
    expect(leanFor(2, 1)).toBe(0);
    expect(MAX_LEAN * (180 / Math.PI)).toBeLessThan(2.2);
  });
  it("settles back with one small rock", () => {
    const l = { angle: MAX_LEAN, vel: 0 };
    let minAngle = Infinity;
    for (let i = 0; i < 240; i++) {
      stepLean(l, 0, 1 / 60);
      minAngle = Math.min(minAngle, l.angle);
    }
    expect(minAngle).toBeLessThan(0);
    expect(minAngle).toBeGreaterThan(-MAX_LEAN * 0.4);
    expect(Math.abs(l.angle)).toBeLessThan(1e-4);
  });
  it("tips about the bottom corner on the side of the pull", () => {
    const half = 54;
    const foot = 38;
    const a = 0.03;
    const c = leanCentre(rest, a, half, foot);
    // The bottom-right corner stays where it was.
    const cx = c.x + (half * Math.cos(a) - foot * Math.sin(a));
    const cy = c.y + (half * Math.sin(a) + foot * Math.cos(a));
    expect(cx).toBeCloseTo(rest.x + half);
    expect(cy).toBeCloseTo(rest.y + foot);
  });
});

describe("the strap", () => {
  it("swings from a push and comes to rest", () => {
    const s = { phi: 0, vel: 2 };
    for (let i = 0; i < 60 * 8; i++) stepStrap(s, 0, 0, 38, 1 / 60);
    expect(strapAtRest(s)).toBe(true);
  });
  it("trails behind a sideways acceleration", () => {
    const s = { phi: 0, vel: 0 };
    for (let i = 0; i < 10; i++) stepStrap(s, 3000, 0, 38, 1 / 60);
    expect(s.phi).toBeLessThan(0);
  });
});

describe("clearOfNav", () => {
  const item = { left: 330, top: 20, width: 90, height: 24 };
  it("tips the handle off a navbar item, keeping the side it leans to", () => {
    const a = clearOfNav(375, 140, 0.2, 124, [item]);
    expect(a).toBeGreaterThan(0.2);
    expect(140 - 124 * Math.cos(a)).toBeGreaterThanOrEqual(item.top + item.height + 10 - 0.5);
    expect(pommelAt(375, 140, a, 124).x).toBeGreaterThan(375);
    expect(clearOfNav(375, 140, -0.2, 124, [item])).toBeLessThan(-0.2);
  });
  it("leaves it alone away from items and when already clear", () => {
    expect(clearOfNav(700, 140, 0, 124, [item])).toBe(0);
    expect(clearOfNav(375, 300, 0, 124, [item])).toBe(0);
    expect(clearOfNav(375, 140, 1.4, 124, [item])).toBe(1.4);
  });
  // Continuous (the runner also eases the tip over ~45 ms, so its onset is never a snap).
  it("is continuous as the pommel comes up to an item", () => {
    let prev = clearOfNav(520, 140, 0.05, 124, [item]);
    for (let x = 519; x > 380; x--) {
      const a = clearOfNav(x, 140, 0.05, 124, [item]);
      expect(Math.abs(a - prev)).toBeLessThan(0.15);
      prev = a;
    }
  });
});

describe("dipAt", () => {
  it("dips about 2px, eased, and recovers", () => {
    expect(dipAt(0)).toBe(0);
    expect(dipAt(0.06)).toBeCloseTo(2);
    expect(dipAt(0.02)).toBeLessThan(dipAt(0.06));
    expect(dipAt(0.6)).toBe(0);
  });
});

describe("callTarget", () => {
  it("keeps a clicked point inside the flying box", () => {
    expect(callTarget({ x: -50, y: 2000 }, fly, [], 50)).toEqual({ x: fly.left, y: fly.top + fly.height });
  });
  it("moves a point off a face, to the nearest clear place", () => {
    const face = { x: 1000, y: 300, r: 60 };
    const q = callTarget({ x: 1010, y: 300 }, fly, [face], 50);
    expect(Math.hypot(q.x - face.x, q.y - face.y)).toBeGreaterThanOrEqual(109.5);
    expect(Math.hypot(q.x - 1010, q.y - 300)).toBeLessThan(150);
  });
  it("sends a click on the buttons to their right", () => {
    const rect = { left: 48, top: 335, width: 300, height: 170 };
    const q = callTarget({ x: 100, y: 400 }, fly, [], 60, [rect]);
    expect(q.x).toBeGreaterThanOrEqual(408);
  });
});
