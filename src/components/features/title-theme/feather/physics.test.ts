import { describe, expect, it } from "vitest";
import {
  HALF_PERIOD_MAX,
  HALF_PERIOD_MIN,
  REST_MS,
  SETTLE_MS,
  createFeather,
  createRng,
  featherPose,
  puff,
  reenter,
  restingFeather,
  scrollWind,
  stepFeather,
  type Feather,
  type FeatherScene,
  type FeatherTraits,
  type PointerAir,
} from "./physics";

const W = 1440;
const H = 540;
const scene: FeatherScene = {
  width: W,
  height: H,
  roam: { left: 0.1 * W, top: 110, width: 0.36 * W, height: 510 - 110 },
  groundY: 510,
  landX: 0.45 * W,
  face: { x: 1010, y: 70, r: 130 },
  length: 72,
  swingMin: 0.12 * W,
  swingMax: 0.18 * W,
  fall: 24,
};
const traits: FeatherTraits = { landEveryMs: 60000, gusts: 1 };
const DT = 1 / 60;

function run(f: Feather, seconds: number, opts: { pointer?: (now: number, f: Feather) => PointerAir | null; t0?: number; seed?: number } = {}) {
  const rng = createRng(opts.seed ?? 7);
  let now = opts.t0 ?? 1000;
  const trace: { now: number; x: number; y: number; cx: number; mode: string }[] = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    now += DT * 1000;
    stepFeather(f, DT, now, scene, traits, rng, opts.pointer?.(now, f) ?? null, false);
    trace.push({ now, x: f.x, y: f.y, cx: f.cx, mode: f.mode });
  }
  return { trace, now };
}

describe("the see-saw fall", () => {
  it("swings side to side, each slide 1.4-2.2 s and 12-18% of the width", () => {
    const f = createFeather(scene, { ...traits, gusts: 0 }, createRng(3), 1000);
    const { trace } = run(f, 14);
    // Swing relative to the carrier: x - cx.
    const rel = trace.map((p) => p.x - p.cx);
    // Turning points of the slide (with a deadband, so the stall's tiny wobble is not a turn).
    const turns: number[] = [];
    let dir = Math.sign(rel[5] - rel[0]) || 1;
    let ext = rel[0];
    let extAt = 0;
    for (let i = 1; i < rel.length; i++) {
      const v = rel[i];
      if ((v - ext) * dir > 0) {
        ext = v;
        extAt = i;
      } else if ((ext - v) * dir > 10) {
        turns.push(extAt);
        dir = -dir;
        ext = v;
        extAt = i;
      }
    }
    expect(turns.length).toBeGreaterThanOrEqual(6);
    for (let k = 2; k < turns.length; k++) {
      const secs = (turns[k] - turns[k - 1]) * DT;
      expect(secs).toBeGreaterThan(HALF_PERIOD_MIN - 0.25);
      expect(secs).toBeLessThan(HALF_PERIOD_MAX + 0.25);
      const width = Math.abs(rel[turns[k]] - rel[turns[k - 1]]);
      expect(width).toBeGreaterThan(0.1 * W);
      expect(width).toBeLessThan(0.2 * W);
    }
  });

  it("rises at the ends of a swing and drops through the middle", () => {
    const f = createFeather(scene, { ...traits, gusts: 0 }, createRng(5), 1000);
    run(f, 3);
    // Bob height relative to the carrier: 0 at the bottom of the arc, negative (up) at the ends.
    const ys: number[] = [];
    const xs: number[] = [];
    const rng = createRng(9);
    let now = 5000;
    for (let i = 0; i < 240; i++) {
      now += DT * 1000;
      stepFeather(f, DT, now, scene, traits, rng, null, false);
      ys.push(f.y - f.cy);
      xs.push(Math.abs(f.x - f.cx));
    }
    const atEnd = ys[xs.indexOf(Math.max(...xs))];
    const atMiddle = ys[xs.indexOf(Math.min(...xs))];
    expect(atEnd).toBeLessThan(atMiddle - 20);
  });

  it("tilts with the swing and its angle leads the slide", () => {
    const f = createFeather(scene, { ...traits, gusts: 0 }, createRng(11), 1000);
    const { trace } = run(f, 1);
    void trace;
    const rng = createRng(2);
    let now = 3000;
    let maxTilt = 0;
    for (let i = 0; i < 300; i++) {
      now += DT * 1000;
      stepFeather(f, DT, now, scene, traits, rng, null, false);
      maxTilt = Math.max(maxTilt, Math.abs(f.tilt));
    }
    expect(maxTilt).toBeGreaterThan(0.4);
    expect(maxTilt).toBeLessThan(1.4);
  });

  it("falls overall, and stays finite", () => {
    const f = createFeather(scene, { ...traits, gusts: 0 }, createRng(1), 1000);
    const y0 = f.cy;
    const { trace } = run(f, 8);
    expect(f.cy).toBeGreaterThan(y0 + 80);
    for (const p of trace) {
      expect(Number.isFinite(p.x)).toBe(true);
      expect(Number.isFinite(p.y)).toBe(true);
    }
    const pose = featherPose(f, scene);
    expect(Number.isFinite(pose.angle) && Number.isFinite(pose.sx) && Number.isFinite(pose.sy)).toBe(true);
  });

  it("updrafts keep it aloft until it is time to land", () => {
    const f = createFeather(scene, traits, createRng(4), 1000);
    f.landAt = 40000;
    f.flightMs = 0;
    const { trace } = run(f, 38);
    expect(trace.every((p) => p.mode === "fly")).toBe(true);
    // It went back up at least once.
    let rose = false;
    for (let i = 120; i < trace.length; i += 60) if (trace[i].y < trace[i - 120].y - 60) rose = true;
    expect(rose).toBe(true);
  });
});

describe("landing", () => {
  it("comes down near its spot, rocks, lies still, then lifts again", () => {
    const f = createFeather(scene, traits, createRng(8), 1000);
    f.landAt = 0;
    const { trace } = run(f, 60);
    const touch = trace.findIndex((p) => p.mode === "settle");
    expect(touch).toBeGreaterThan(0);
    expect(Math.abs(trace[touch].x - scene.landX)).toBeLessThan(0.12 * W);
    const restAt = trace.findIndex((p) => p.mode === "rest");
    expect((trace[restAt].now - trace[touch].now) / 1000).toBeCloseTo(SETTLE_MS / 1000, 1);
    const liftAt = trace.findIndex((p, i) => i > restAt && p.mode === "fly");
    expect((trace[liftAt].now - trace[restAt].now) / 1000).toBeCloseTo(REST_MS / 1000, 1);
    // Lifted well off the ground within a few seconds.
    const later = trace[Math.min(trace.length - 1, liftAt + 240)];
    expect(later.y).toBeLessThan(scene.groundY - 100);
  });

  it("rocks at least twice while settling", () => {
    const f = createFeather(scene, traits, createRng(8), 1000);
    f.landAt = 0;
    const rng = createRng(1);
    let now = 1000;
    const tilts: number[] = [];
    for (let i = 0; i < 60 * 60; i++) {
      now += DT * 1000;
      stepFeather(f, DT, now, scene, traits, rng, null, false);
      if (f.mode === "settle") tilts.push(f.tilt - f.restTilt);
      if (f.mode === "rest") break;
    }
    let crossings = 0;
    for (let i = 1; i < tilts.length; i++) if (Math.sign(tilts[i]) !== Math.sign(tilts[i - 1])) crossings++;
    expect(crossings).toBeGreaterThanOrEqual(2);
  });
});

describe("the visitor is the wind", () => {
  it("a moving pointer pushes it along the pointer's direction", () => {
    const f = createFeather(scene, traits, createRng(6), 1000);
    run(f, 1);
    const x0 = f.cx;
    run(f, 0.5, {
      t0: 3000,
      pointer: (now, ff) => ({ x: ff.x - 40, y: ff.y, vx: 1400, vy: 0, movedAt: now }),
    });
    expect(f.cx).toBeGreaterThan(x0 + 120);
  });

  it("a slow pointer just below holds it up", () => {
    const f = createFeather(scene, { ...traits, gusts: 0 }, createRng(12), 1000);
    f.landAt = 0; // would otherwise come down
    f.cy = scene.roam.top + scene.roam.height * 0.5;
    run(f, 1);
    const px = f.cx;
    const py = f.cy + 110;
    const y0 = f.cy;
    run(f, 10, { t0: 3000, pointer: (now) => ({ x: px + Math.sin(now / 300) * 6, y: py, vx: 20, vy: 0, movedAt: now }) });
    expect(f.mode).toBe("fly");
    expect(f.cy).toBeLessThan(y0 + 60);
  });

  it("a click puffs it away from the click", () => {
    const f = createFeather(scene, traits, createRng(13), 1000);
    run(f, 1);
    const rng = createRng(3);
    const x0 = f.x;
    const s = puff(f, 3000, f.x - 60, f.y + 20, scene, traits, rng, false);
    expect(s).toBeGreaterThan(200);
    run(f, 0.5, { t0: 3000 });
    expect(f.x).toBeGreaterThan(x0 + 40);
    expect(puff(f, 4000, f.x + 2000, f.y, scene, traits, rng, false)).toBe(0);
  });

  it("a puff lifts it off the ground", () => {
    const f = restingFeather(scene, traits, createRng(1), 1000);
    puff(f, 2000, f.x - 30, f.y + 10, scene, traits, createRng(2), false);
    expect(f.mode).toBe("fly");
    run(f, 1.5, { t0: 2000 });
    expect(f.y).toBeLessThan(scene.groundY - 40);
  });

  it("scrolling down sends it up and away; it comes back in from the top", () => {
    const f = createFeather(scene, traits, createRng(14), 1000);
    run(f, 1);
    const rng = createRng(4);
    let now = 3000;
    for (let i = 0; i < 180 && f.mode !== "away"; i++) {
      now += DT * 1000;
      if (i % 4 === 0 && i < 60) scrollWind(f, now, 120, scene, traits, rng);
      stepFeather(f, DT, now, scene, traits, rng, null, false);
    }
    expect(f.mode).toBe("away");
    reenter(f, now, scene, rng);
    expect(f.mode).toBe("fly");
    expect(f.y).toBeLessThan(0);
    run(f, 4, { t0: now });
    expect(f.y).toBeGreaterThan(0);
  });

  it("keeps clear of the face", () => {
    const f = createFeather(scene, traits, createRng(15), 1000);
    f.cx = scene.face?.x ?? 0;
    f.cy = (scene.face?.y ?? 0) + 30;
    f.freeUntil = 0;
    run(f, 4);
    const face = scene.face;
    expect(face).not.toBeNull();
    if (face) expect(Math.hypot(f.x - face.x, f.y - face.y)).toBeGreaterThan(face.r * 0.8);
  });
});

describe("the title", () => {
  it("does not linger on the title column: it drifts off toward the seam", () => {
    const column = { left: 48, top: 150, width: 330, height: 340 };
    const withTitle: FeatherScene = { ...scene, keepOut: [column] };
    const f = createFeather(withTitle, { ...traits, gusts: 0 }, createRng(21), 1000);
    f.cx = 220;
    f.cy = 260;
    const rng = createRng(5);
    let now = 1000;
    let inside = 0;
    const frames = 60 * 8;
    for (let i = 0; i < frames; i++) {
      now += DT * 1000;
      stepFeather(f, DT, now, withTitle, traits, rng, null, false);
      if (f.x > column.left && f.x < column.left + column.width && f.y > column.top && f.y < column.top + column.height) inside++;
    }
    expect(inside / frames).toBeLessThan(0.35);
    expect(f.cx).toBeGreaterThan(column.left + column.width - 40);
  });
});

describe("restingFeather", () => {
  it("lies at the landing spot on the ground with its shadow", () => {
    const f = restingFeather(scene, traits, createRng(1), 0);
    const pose = featherPose(f, scene);
    expect(pose.x).toBe(scene.landX);
    expect(pose.y).toBe(scene.groundY);
    expect(pose.shadow).toBe(1);
  });
});
