import { describe, expect, it } from "vitest";
import {
  CALL_FIRST,
  CALL_LUNGE,
  CALL_MAX,
  CALL_MIN,
  CALL_SECONDS,
  COOL_SECONDS,
  CYCLE_MAX,
  CYCLE_MIN,
  DRIFT_MAX,
  DRIFT_SPEED,
  HANG_TILT,
  LIE_SECONDS,
  callPose,
  callWait,
  clearOfLogo,
  createRing,
  cycleLength,
  drop,
  driftTarget,
  proximityHeat,
  ringPose,
  stepHeat,
  stepRing,
  swingAt,
  swingRoom,
  type RingInputs,
  type RingScene,
} from "./motion";
import { ringTraits } from "./params";

const scene: RingScene = {
  width: 1425,
  height: 540,
  homeX: 613,
  homeY: 162,
  diameter: 70,
  floorY: 520,
  logo: { left: 48, top: 226, width: 499, height: 105 },
};
const cold = ringTraits(0);
const still: RingInputs = { pointer: null, scrollY: 0 };
const DT = 1 / 60;

function run(seconds: number, s = createRing(scene, cold), input: RingInputs = still, traits = cold) {
  for (let i = 0; i < Math.round(seconds / DT); i++) stepRing(s, DT, scene, traits, input);
  return s;
}

describe("one-ring motion: hanging", () => {
  it("hangs from home, swings gently and breathes within ±1.5% before it calls", () => {
    const s = createRing(scene, cold);
    const scales: number[] = [];
    for (let i = 0; i < Math.floor((CALL_FIRST - 0.1) / DT); i++) {
      expect(Math.abs(ringPose(s).swing)).toBeLessThan(5);
      stepRing(s, DT, scene, cold, still);
      scales.push(ringPose(s).scale);
      expect(s.x).toBeCloseTo(scene.homeX, 6);
      expect(s.y).toBeCloseTo(scene.homeY, 6);
    }
    expect(Math.max(...scales)).toBeLessThanOrEqual(1.0151);
    expect(Math.min(...scales)).toBeGreaterThanOrEqual(0.9849);
  });

  it("is cold at mood 0 and keeps an ember line at mood 0.5 and 1", () => {
    expect(run(2).heat).toBe(0);
    const warm = ringTraits(0.5);
    const s = run(2, createRing(scene, warm), still, warm);
    expect(s.heat).toBeGreaterThan(0.1);
    expect(ringTraits(1).baseHeat).toBeGreaterThan(warm.baseHeat);
  });

  it("gives a deliberate quarter turn back toward facing the viewer", () => {
    const s = createRing(scene, cold);
    const before = run(10.9, s).twist;
    run(4, s);
    // The turn ends nearly facing, on the other side, after crossing ~a quarter turn.
    expect(Math.abs(s.twist)).toBeLessThan(20);
    expect(Math.abs(before - s.twist)).toBeGreaterThan(30);
  });

  it("waits 20 to 30 s between turns", () => {
    for (let i = 0; i < 50; i++) {
      const l = cycleLength(7, i);
      expect(l).toBeGreaterThanOrEqual(CYCLE_MIN);
      expect(l).toBeLessThanOrEqual(CYCLE_MAX);
    }
  });

  it("turns one full turn about its own axis in 16 s", () => {
    const s = run(4);
    expect(ringPose(s).spin).toBeCloseTo(90, 0);
  });

  it("turns with the scroll", () => {
    const s = run(2, createRing(scene, cold), { pointer: null, scrollY: 300 });
    expect(Math.abs(s.scrollYaw)).toBeGreaterThan(50);
  });
});

describe("one-ring motion: it calls", () => {
  it("lunges, spins once and blazes within 4 s of loading, then settles", () => {
    const s = run(CALL_FIRST - 0.1);
    let near = 0;
    let heat = 0;
    let far = 0;
    for (let i = 0; i < CALL_SECONDS / DT; i++) {
      stepRing(s, DT, scene, cold, still);
      const p = ringPose(s);
      near = Math.max(near, p.scale);
      heat = Math.max(heat, p.heat);
      far = Math.max(far, Math.abs(p.swing));
    }
    expect(near).toBeGreaterThan(1 + CALL_LUNGE * 0.8);
    expect(heat).toBeGreaterThan(0.9);
    expect(far).toBeGreaterThan(8);
    run(1, s);
    expect(s.call).toBeNull();
    expect(ringPose(s).scale).toBeLessThanOrEqual(1.0151);
  });

  it("ends its spin where it began and leaves the swing without a jump", () => {
    expect(callPose(0)).toEqual({ near: 0, turn: 0 });
    expect(callPose(CALL_SECONDS)).toEqual({ near: 0, turn: 360 });
    expect(swingAt(20, 20 - CALL_SECONDS)).toBeCloseTo(swingAt(20, null), 6);
    expect(swingAt(20, 20)).toBeCloseTo(swingAt(20, null), 6);
  });

  it("calls again every 13 to 19 s, but not to someone who already woke it", () => {
    for (let i = 0; i < 50; i++) {
      expect(callWait(7, i)).toBeGreaterThanOrEqual(CALL_MIN);
      expect(callWait(7, i)).toBeLessThanOrEqual(CALL_MAX);
    }
    const s = run(60, createRing(scene, cold), { pointer: { x: scene.homeX, y: scene.homeY, touch: false }, scrollY: 0 });
    expect(s.heat).toBeGreaterThan(0.9);
    expect(s.call).toBeNull();
  });

  it("swings less where the title and the screen edge are close (phones)", () => {
    const phone: RingScene = { width: 390, height: 440, homeX: 356, homeY: 214, diameter: 50, floorY: 420, logo: { left: 65, top: 186, width: 260, height: 57 } };
    expect(swingRoom(phone)).toBeLessThan(0.35);
    expect(swingRoom({ ...scene, homeX: 640 })).toBe(1);
  });

  it("does not swing while it falls or lies", () => {
    const s = run(CALL_FIRST + 0.6);
    drop(s);
    run(1.2, s);
    expect(s.mode).toBe("lie");
    expect(Math.abs(ringPose(s).swing)).toBeLessThan(0.05);
  });
});

describe("one-ring motion: it comes to you", () => {
  const pointer = { x: 900, y: 240, touch: false };

  it("drifts toward the pointer no faster than 80 px/s and no further than 60 px", () => {
    const s = createRing(scene, cold);
    let lastX = s.x;
    let lastY = s.y;
    for (let i = 0; i < 60 * 8; i++) {
      stepRing(s, DT, scene, cold, { pointer, scrollY: 0 });
      const v = Math.hypot(s.x - lastX, s.y - lastY) / DT;
      expect(v).toBeLessThanOrEqual(DRIFT_SPEED + 1e-6);
      lastX = s.x;
      lastY = s.y;
    }
    const off = Math.hypot(s.x - scene.homeX, s.y - scene.homeY);
    expect(off).toBeGreaterThan(40);
    expect(off).toBeLessThanOrEqual(DRIFT_MAX + 1e-6);
    // Toward it: right and down.
    expect(s.x).toBeGreaterThan(scene.homeX);
    expect(s.y).toBeGreaterThan(scene.homeY);
  });

  it("never drifts onto the title logo", () => {
    const [ox, oy] = driftTarget(scene, { x: 300, y: 280, touch: false });
    const [x, y] = clearOfLogo(scene.homeX + ox, scene.homeY + oy, scene.diameter / 2, scene.logo);
    expect(x).toBeCloseTo(scene.homeX + ox, 6);
    expect(y).toBeCloseTo(scene.homeY + oy, 6);
    expect(clearOfLogo(300, 280, 35, scene.logo)[0]).toBeGreaterThan(547 + 35);
  });

  it("wakes the writing as the pointer nears: nothing far, an ember, then full blaze", () => {
    const w = scene.width;
    expect(proximityHeat(w * 0.3, w, cold, false)).toBe(0);
    const ember = proximityHeat(w * 0.16, w, cold, false);
    expect(ember).toBeGreaterThan(0.05);
    expect(ember).toBeLessThan(0.6);
    expect(proximityHeat(w * 0.07, w, cold, false)).toBe(1);
    // Return of the King blazes sooner.
    const hot = ringTraits(1);
    expect(proximityHeat(w * 0.2, w, hot, false)).toBeGreaterThan(proximityHeat(w * 0.2, w, cold, false));
  });

  it("cools from full blaze to nothing in about 2 s", () => {
    let h = 1;
    let t = 0;
    while (h > 0 && t < 5) {
      h = stepHeat(h, 0, DT);
      t += DT;
    }
    expect(t).toBeGreaterThan(COOL_SECONDS - 0.1);
    expect(t).toBeLessThan(COOL_SECONDS + 0.1);
  });

  it("goes home when the pointer leaves", () => {
    const s = run(6, createRing(scene, cold), { pointer, scrollY: 0 });
    run(6, s);
    expect(s.x).toBeCloseTo(scene.homeX, 3);
    expect(s.y).toBeCloseTo(scene.homeY, 3);
  });
});

describe("one-ring motion: the drop", () => {
  it("falls, stops dead on the floor without bouncing, lies, and lifts back home", () => {
    const s = run(1);
    expect(drop(s)).toBe(true);
    expect(drop(s)).toBe(false);
    let landedAt = -1;
    let prevY = s.y;
    let t = 0;
    for (let i = 0; i < 60 * 8; i++) {
      stepRing(s, DT, scene, cold, still);
      t += DT;
      if (landedAt < 0 && s.mode === "lie") landedAt = t;
      if (landedAt >= 0 && s.mode === "lie") {
        // Dead stop: never moves back up while it lies.
        expect(s.y).toBe(scene.floorY);
        expect(s.tilt).toBeGreaterThanOrEqual(-90 - 1e-9);
      }
      if (s.mode === "fall") {
        expect(s.y).toBeGreaterThanOrEqual(prevY);
        expect(s.y).toBeLessThanOrEqual(scene.floorY);
      }
      prevY = s.y;
    }
    expect(landedAt).toBeGreaterThan(0.4);
    expect(landedAt).toBeLessThan(0.8);
    expect(s.mode).toBe("hang");
    expect(s.y).toBeCloseTo(scene.homeY, 3);
    expect(Math.abs(s.tilt - HANG_TILT)).toBeLessThan(1);
  });

  it("lies about 2.5 s before it lifts", () => {
    const s = run(0.5);
    drop(s);
    let lieTime = 0;
    for (let i = 0; i < 60 * 8; i++) {
      stepRing(s, DT, scene, cold, still);
      if (s.mode === "lie") lieTime += DT;
    }
    expect(lieTime).toBeGreaterThan(LIE_SECONDS - 0.05);
    expect(lieTime).toBeLessThan(LIE_SECONDS + 0.05);
  });

  it("lands in a brief red glow at mood 1 only", () => {
    const hot = ringTraits(1);
    const a = createRing(scene, hot);
    drop(a);
    let flash = 0;
    for (let i = 0; i < 60; i++) {
      stepRing(a, DT, scene, hot, still);
      flash = Math.max(flash, a.flash);
    }
    expect(flash).toBeGreaterThan(0.8);
    const b = createRing(scene, cold);
    drop(b);
    for (let i = 0; i < 60; i++) stepRing(b, DT, scene, cold, still);
    expect(b.flash).toBe(0);
  });
});
