import { describe, expect, it } from "vitest";
import { hudScene } from "./layout";
import {
  BOOT_MS,
  CONTROL_LOCK_MS,
  DOWN_MS,
  MAX_TILT,
  PULSE_MS,
  REST_LOCK_MS,
  createHud,
  createRng,
  isCalm,
  ping,
  pickSpot,
  powerDown,
  powerUp,
  powerWanted,
  scrollTilt,
  springStep,
  stepHud,
  type Hud,
  type HudInput,
} from "./motion";
import { HUD_DEFAULTS } from "./params";

const scene = hudScene({
  width: 1425,
  height: 612,
  sectionHeight: 540,
  phone: false,
  params: HUD_DEFAULTS,
  logo: { left: 48, top: 243, width: 500, height: 88 },
  column: { left: 48, top: 243, width: 500, height: 265 },
  controls: [{ left: 48, top: 554, width: 85, height: 32, label: "TRAILER" }],
  suitLeft: 916,
  pictureBottom: 540,
});
const DT = 1 / 60;
const NONE: HudInput = { pointer: null, touch: null };

/** Runs the HUD for `ms` with a fixed input; returns the end time. */
function run(h: Hud, from: number, ms: number, input: HudInput | ((t: number) => HudInput), seed = 1): number {
  const rng = createRng(seed);
  let t = from;
  for (let k = 0; k < Math.round(ms / (DT * 1000)); k++) {
    t += DT * 1000;
    stepHud(h, DT, t, scene, typeof input === "function" ? input(t) : input, rng, 10);
  }
  return t;
}

function fresh(): Hud {
  return createHud(scene, 0, createRng(7), 10);
}

describe("springs", () => {
  it("tracking runs about 250 ms behind a pointer moving at a steady speed", () => {
    const p = { x: 0, y: 0, vx: 0, vy: 0 };
    const speed = 600;
    let target = 0;
    for (let i = 0; i < 180; i++) {
      target += speed * DT;
      springStep(p, target, 0, 8.5, 0.9, DT);
    }
    const lagMs = ((target - p.x) / speed) * 1000;
    expect(lagMs).toBeGreaterThan(180);
    expect(lagMs).toBeLessThan(260);
  });

  it("a glide overshoots a little, then settles", () => {
    const p = { x: 0, y: 0, vx: 0, vy: 0 };
    let max = 0;
    for (let i = 0; i < 300; i++) {
      springStep(p, 300, 0, 3.4, 0.62, DT);
      max = Math.max(max, p.x);
    }
    expect(max).toBeGreaterThan(305);
    expect(max).toBeLessThan(330);
    expect(Math.abs(p.x - 300)).toBeLessThan(1);
  });
});

describe("stepHud", () => {
  it("boots, then scans at home", () => {
    const h = fresh();
    expect(h.power).toBe("boot");
    run(h, 0, BOOT_MS + 50, NONE);
    expect(h.power).toBe("on");
    expect(h.x).toBeCloseTo(scene.home.x, 0);
    expect(h.y).toBeCloseTo(scene.home.y, 0);
  });

  it("glides to another spot of the empty left every 10 to 15 s, and comes to rest there", () => {
    const h = fresh();
    const seen = new Set<number>();
    let t = 0;
    for (let i = 0; i < 6; i++) {
      t = run(h, t, 8000, NONE);
      seen.add(h.spot);
    }
    expect(seen.size).toBeGreaterThan(1);
    for (const s of scene.spots) expect(s.x).toBeLessThan(scene.suitLeft);
  });

  it("tracks the pointer, and locks on after it rests 400 ms (rings snap in 120 ms, one pulse)", () => {
    const h = fresh();
    let t = run(h, 0, 1000, NONE);
    const pointer = { x: 300, y: 150, movedAt: t, ctrl: null, ctrlAt: t };
    t = run(h, t, REST_LOCK_MS - 60, { pointer, touch: null });
    expect(h.lockOn).toBe(false);
    t = run(h, t, 100, { pointer, touch: null });
    expect(h.lockOn).toBe(true);
    expect(h.pulses.some((p) => p.kind === "lock")).toBe(true);
    const lockedAt = t;
    t = run(h, t, 130, { pointer, touch: null });
    expect(h.lock).toBe(1);
    expect(t - lockedAt).toBeLessThan(140);
    t = run(h, t, 1200, { pointer, touch: null });
    expect(h.x).toBeCloseTo(300, 0);
    // Moving again releases.
    pointer.x = 360;
    pointer.movedAt = t;
    run(h, t, 50, { pointer, touch: null });
    expect(h.lockOn).toBe(false);
  });

  it("frames a control: the bracket box becomes the button's box", () => {
    const h = fresh();
    let t = run(h, 0, 1000, NONE);
    const ctrl = scene.controls[0];
    const pointer = { x: 90, y: 570, movedAt: t, ctrl, ctrlAt: t };
    t = run(h, t, CONTROL_LOCK_MS - 30, { pointer, touch: null });
    expect(h.ctrl).toBeNull();
    run(h, t, 900, { pointer, touch: null });
    expect(h.ctrl?.label).toBe("TRAILER");
    expect(h.ctrlT).toBe(1);
    expect(h.x + h.bx).toBeCloseTo(ctrl.left + ctrl.width / 2, 0);
    expect(h.y + h.by).toBeCloseTo(ctrl.top + ctrl.height / 2, 0);
    expect(h.bw).toBeGreaterThan(ctrl.width / 2);
    expect(h.bw).toBeLessThan(ctrl.width / 2 + 12);
  });

  it("goes back to the nearest spot when the pointer leaves", () => {
    const h = fresh();
    let t = run(h, 0, 1000, NONE);
    const pointer = { x: 1200, y: 300, movedAt: t, ctrl: null, ctrlAt: t };
    t = run(h, t, 1500, { pointer, touch: null });
    expect(h.x).toBeGreaterThan(1100);
    run(h, t, 3000, NONE);
    expect(h.driven).toBe(false);
    expect(h.x).toBeLessThan(scene.suitLeft);
  });

  it("a touch locks onto what was touched, and lets go after a while", () => {
    const h = fresh();
    let t = run(h, 0, 1000, NONE);
    const touch = { x: 400, y: 200, ctrl: null, at: t };
    t = run(h, t, 1500, { pointer: null, touch });
    expect(h.lockOn).toBe(true);
    expect(h.x).toBeCloseTo(400, 0);
    run(h, t, 7000, { pointer: null, touch });
    expect(h.lockOn).toBe(false);
  });
});

describe("ping", () => {
  it("pings from the lock, rate-limited, and the ring fades out", () => {
    const h = fresh();
    run(h, 0, BOOT_MS + 50, NONE);
    expect(ping(h, 1000)).toBe(true);
    expect(ping(h, 1100)).toBe(false);
    expect(ping(h, 1400, { x: 10, y: 20 })).toBe(true);
    const last = h.pulses[h.pulses.length - 1];
    expect([last.x, last.y]).toEqual([10, 20]);
    run(h, 1400, PULSE_MS.ping + 50, NONE);
    expect(h.pulses.length).toBe(0);
  });

  it("does not ping while booting or powered down", () => {
    const h = fresh();
    expect(ping(h, 10)).toBe(false);
  });
});

describe("scroll", () => {
  it("tilts the horizon with scroll speed, capped, and levels again", () => {
    const h = fresh();
    let t = run(h, 0, 1000, NONE);
    scrollTilt(h, 2500);
    t = run(h, t, 250, NONE);
    expect(h.tilt).toBeGreaterThan(0.15);
    expect(h.tilt).toBeLessThanOrEqual(0.4);
    scrollTilt(h, 1e6);
    expect(h.tiltGoal).toBe(MAX_TILT);
    scrollTilt(h, 0);
    run(h, t, 2000, NONE);
    expect(Math.abs(h.tilt)).toBeLessThan(0.01);
  });

  it("powers down as the reticle would slide under the navbar, boots once it is back", () => {
    const R = scene.R;
    expect(powerWanted("on", 0, 540, 216, R, 64)).toBeNull();
    expect(powerWanted("on", 120, 540, 216, R, 64)).toBe("down");
    expect(powerWanted("on", 300, 540, 450, R, 64)).toBe("down");
    expect(powerWanted("off", 80, 540, 216, R, 64)).toBeNull();
    expect(powerWanted("off", 0, 540, 216, R, 64)).toBe("up");
  });

  it("power down collapses over DOWN_MS and ends off; power up boots", () => {
    const h = fresh();
    let t = run(h, 0, 1000, NONE);
    powerDown(h, t);
    expect(h.power).toBe("down");
    t = run(h, t, DOWN_MS + 30, NONE);
    expect(h.power).toBe("off");
    powerUp(h, t);
    expect(h.power).toBe("boot");
  });
});

describe("rest", () => {
  it("is calm between glides, so the loop can drop to 30 fps", () => {
    const h = fresh();
    run(h, 0, 4000, NONE);
    expect(isCalm(h, 4000)).toBe(true);
  });

  it("pickSpot picks a different spot, seeded", () => {
    const rng = createRng(3);
    const i = pickSpot(scene.spots, 0, scene.spots[0].x, scene.spots[0].y, 3 * scene.R, rng);
    expect(i).not.toBe(0);
    expect(pickSpot(scene.spots, 0, 0, 0, 0, createRng(3))).toBe(pickSpot(scene.spots, 0, 0, 0, 0, createRng(3)));
  });
});
