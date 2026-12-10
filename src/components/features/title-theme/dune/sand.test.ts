import { describe, expect, it } from "vitest";
import { createBreach, forgetWorm, stepRings, thump, wormHitsSand, type BreachScene } from "./breach";
import { addLift, addWave, composeSurface, createFloor, groundAt, relaxFloor, reshaped } from "./floor";
import { grainSet, stepSet, type Forces, type WormBody } from "./grains";
import { phoneWormRegion } from "./hero-layout";
import { near, reaches } from "./reach";
import { DUST, GRAIN, createSpray, emit, stepSpray, type SprayEnv } from "./spray";
import { APPROACH_AT_MS, APPROACH_MS, PASS_MS, THUMPS_MS, passAt } from "./thumper";

/** Small seeded generator, so the runs repeat. */
function seeded(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a * 1664525 + 1013904223) >>> 0;
    return a / 4294967296;
  };
}

function flatFloor(width = 300, y = 100) {
  return createFloor(0, width, () => y, -10, 16);
}

function calm(): Forces {
  return {
    hold: 0.05,
    gust: 0,
    sway: 0,
    now: 0,
    pointerX: -9999,
    pointerY: -9999,
    worm: null,
    wormPush: 1,
    quake: null,
    blast: null,
    ground: null,
    wall: 5000,
    ceiling: -500,
    floor: 5000,
  };
}

function gridSet(cols: number, rows: number, x0: number, y0: number, gap = 4) {
  const n = cols * rows;
  const x = new Float32Array(n);
  const y = new Float32Array(n);
  const seeds = new Float32Array(n);
  for (let i = 0; i < n; i += 1) {
    x[i] = x0 + (i % cols) * gap;
    y[i] = y0 + Math.floor(i / cols) * gap;
    seeds[i] = ((i * 37) % 100) / 100;
  }
  return grainSet(x, y, seeds, new Uint8Array(n), ["#fff"]);
}

function settle(set: ReturnType<typeof gridSet>, forces: Forces, frames = 600) {
  for (let f = 0; f < frames; f += 1) stepSet(set, forces);
}

function worm(count = 6): WormBody {
  return {
    count,
    x: new Float32Array(count),
    y: new Float32Array(count),
    r: new Float32Array(count).fill(20),
    velX: new Float32Array(count),
    velY: new Float32Array(count),
    left: 0,
    top: 0,
    right: 0,
    bottom: 0,
  };
}

function sceneOn(floor: ReturnType<typeof flatFloor> | null, cap = 4000): BreachScene {
  return { floor, lineY: 100, spray: createSpray(cap, seeded(3)), radius: 20, amount: 1, dust: true };
}

function alive(spray: ReturnType<typeof createSpray>, kind?: number): number {
  let n = 0;
  for (let i = 0; i < spray.cap; i += 1) {
    if (spray.life[i] > 0 && (kind === undefined || spray.kind[i] === kind)) n += 1;
  }
  return n;
}

describe("floor", () => {
  it("piles and digs within its bounds", () => {
    const floor = flatFloor();
    addLift(floor, 150, 100, 30);
    addLift(floor, 60, -100, 30);
    composeSurface(floor);
    expect(Math.max(...floor.lift)).toBeLessThanOrEqual(16);
    expect(Math.min(...floor.lift)).toBeGreaterThanOrEqual(-10);
    expect(groundAt(floor, 150)).toBeLessThan(100);
    expect(groundAt(floor, 60)).toBeGreaterThan(100);
    expect(reshaped(floor)).toBe(true);
  });

  it("lets a steep heap slide until sand can hold it, losing almost nothing", () => {
    const floor = flatFloor();
    addLift(floor, 150, 14, 8);
    const before = floor.lift.reduce((a, b) => a + b, 0);
    for (let f = 0; f < 400; f += 1) relaxFloor(floor);
    let steepest = 0;
    for (let c = 1; c < floor.cols; c += 1) {
      steepest = Math.max(steepest, Math.abs(floor.lift[c] - floor.lift[c - 1]) / floor.bin);
    }
    expect(steepest).toBeLessThan(0.45);
    expect(floor.lift.reduce((a, b) => a + b, 0)).toBeCloseTo(before, 0);
  });

  it("carries a mound that is steeper ahead than behind, and does not stack", () => {
    const floor = flatFloor();
    addWave(floor, 150, 10, 40, 1);
    addWave(floor, 150, 10, 40, 1);
    composeSurface(floor);
    const at = (x: number) => floor.wave[Math.floor(x / floor.bin)];
    expect(at(150)).toBeGreaterThan(9);
    expect(at(150)).toBeLessThanOrEqual(10);
    expect(at(150 - 30)).toBeGreaterThan(at(150 + 30));
    expect(floor.surf[Math.floor(150 / floor.bin)]).toBeLessThan(91);
  });
});

describe("thrown sand", () => {
  const env = (floor: SprayEnv["floor"]): SprayEnv => ({
    gravity: 0.2,
    wind: 0.45,
    floor,
    heap: 0.16,
    fadeY: 103,
    left: -50,
    right: 400,
    bottom: 300,
  });

  it("flies an arc, comes down, lands in the floor and is gone", () => {
    const floor = flatFloor();
    const spray = createSpray(8, seeded(1));
    emit(spray, 100, 99, 2, -6, 200, GRAIN, 0);
    let top = 99;
    let frames = 0;
    while (stepSpray(spray, env(floor)) > 0 && frames < 400) {
      top = Math.min(top, spray.y[0]);
      frames += 1;
    }
    expect(top).toBeLessThan(40); // v^2 / 2g is about 90px up
    expect(top).toBeGreaterThan(-20);
    expect(frames).toBeLessThan(200); // heavy: it does not hang
    expect(spray.x[0]).toBeGreaterThan(160); // carried along its throw
    expect(Math.max(...floor.lift)).toBeGreaterThan(0); // and it is floor now
  });

  it("overwrites its oldest grain when the pool is full", () => {
    const spray = createSpray(4, seeded(1));
    for (let k = 0; k < 6; k += 1) emit(spray, k, 0, 0, 0, 50, GRAIN, 0);
    expect(alive(spray)).toBe(4);
    expect(spray.x[0]).toBe(4);
    expect(spray.x[1]).toBe(5);
  });

  it("lets dust hang and go downwind while sand has long since landed", () => {
    const floor = flatFloor();
    const spray = createSpray(8, seeded(2));
    emit(spray, 100, 60, 0, -1, 250, DUST, 0);
    emit(spray, 100, 60, 0, -1, 250, GRAIN, 0);
    for (let f = 0; f < 120; f += 1) stepSpray(spray, env(floor));
    expect(spray.life[0]).toBeGreaterThan(0);
    expect(spray.life[1]).toBe(0);
    expect(spray.x[0]).toBeGreaterThan(115);
    expect(spray.y[0]).toBeLessThan(100);
  });

  it("without a floor, fades once past the sand line", () => {
    const spray = createSpray(4, seeded(2));
    emit(spray, 100, 90, 0, 3, 200, GRAIN, 0);
    for (let f = 0; f < 30; f += 1) stepSpray(spray, env(null));
    expect(spray.life[0]).toBe(0);
  });
});

describe("the worm against the sand", () => {
  it("bursts when the head comes out: sand, dust, a ring, a crater", () => {
    const floor = flatFloor();
    const scene = sceneOn(floor);
    const breach = createBreach(6, seeded(5));
    const body = worm();
    // Segments in a line going down to the left; the head rises 3px a frame.
    const place = (headY: number) => {
      for (let j = 0; j < body.count; j += 1) {
        body.x[j] = 150 - j * 8;
        body.y[j] = headY + j * 10;
        body.velX[j] = 1.5;
        body.velY[j] = -3;
      }
    };
    place(126);
    wormHitsSand(breach, body, scene);
    expect(breach.rings).toHaveLength(0);
    const quiet = alive(scene.spray);
    place(119); // the head's top is through
    wormHitsSand(breach, body, scene);
    expect(breach.rings).toHaveLength(1);
    expect(breach.rings[0].power).toBeGreaterThan(1.5);
    expect(alive(scene.spray) - quiet).toBeGreaterThan(800);
    expect(alive(scene.spray, DUST)).toBeGreaterThan(100);
    expect(groundAt(floor, 150)).toBeGreaterThan(100); // dug out where it came through
    expect(breach.load[0]).toBe(1);
    // Thrown up and mostly the way the head is going.
    let up = 0;
    let forward = 0;
    let grains = 0;
    for (let i = 0; i < scene.spray.cap; i += 1) {
      if (scene.spray.life[i] <= 0 || scene.spray.kind[i] === DUST) continue;
      grains += 1;
      if (scene.spray.velY[i] < 0) up += 1;
      if (scene.spray.velX[i] > 0) forward += 1;
    }
    expect(up / grains).toBeGreaterThan(0.9);
    expect(forward / grains).toBeGreaterThan(0.55);
  });

  it("throws less from a creeping worm than from one at pace, and less again when small", () => {
    const thrown = (speed: number, radius: number) => {
      const scene = { ...sceneOn(flatFloor(), 6000), radius };
      const breach = createBreach(1, seeded(5));
      const body = worm(1);
      body.r[0] = radius;
      body.x[0] = 150;
      body.velY[0] = -speed;
      body.y[0] = 100 + radius + 1;
      wormHitsSand(breach, body, scene);
      const before = alive(scene.spray);
      body.y[0] = 100 + radius - 1;
      wormHitsSand(breach, body, scene);
      return alive(scene.spray) - before;
    };
    expect(thrown(3, 20)).toBeGreaterThan(thrown(0.5, 20) * 1.8);
    expect(thrown(3, 20)).toBeGreaterThan(thrown(3, 10) * 1.5);
  });

  it("raises a mound over a body under the surface, and pours sand off one above it", () => {
    const floor = flatFloor();
    const scene = sceneOn(floor);
    const breach = createBreach(6, seeded(8));
    const body = worm();
    for (let j = 0; j < body.count; j += 1) {
      body.x[j] = 80 - j * 8;
      body.y[j] = 150;
      body.velX[j] = 2;
    }
    wormHitsSand(breach, body, scene);
    composeSurface(floor);
    expect(floor.surf[Math.floor(84 / floor.bin)]).toBeLessThan(80);
    expect(floor.surf[Math.floor(250 / floor.bin)]).toBe(100);

    // Up in the air, loaded: sand leaves it, and the load runs down.
    forgetWorm(breach);
    breach.load.fill(1);
    for (let j = 0; j < body.count; j += 1) body.y[j] = 30;
    const before = alive(scene.spray);
    for (let f = 0; f < 60; f += 1) wormHitsSand(breach, body, scene);
    expect(alive(scene.spray) - before).toBeGreaterThan(100);
    expect(breach.load[1]).toBeLessThan(0.6);
    expect(floor.wave.every((v) => v === 0)).toBe(true);
  });

  it("thumps: sand hops off the floor and a weak, low ring runs out and dies", () => {
    const scene = sceneOn(flatFloor());
    const breach = createBreach(6, seeded(9));
    thump(breach, scene, 100, 100, 1);
    expect(alive(scene.spray)).toBeGreaterThan(100);
    expect(breach.rings[0].low).toBe(true);
    let frames = 0;
    let last = 0;
    for (let ring = stepRings(breach); ring; ring = stepRings(breach)) {
      expect(ring.r).toBeGreaterThan(last);
      last = ring.r;
      frames += 1;
    }
    expect(frames).toBeGreaterThan(10);
    expect(frames).toBeLessThan(60);
    expect(breach.rings).toHaveLength(0);
  });
});

describe("sand with a home", () => {
  it("is shoved outward by a passing ring and settles back home", () => {
    const set = gridSet(20, 6, 100, 100);
    const forces = calm();
    let moved = 0;
    let away = 0;
    for (let r = 0; r < 300; r += 13) {
      forces.blast = { x: 60, y: 160, r, band: 56, power: 2.4 * Math.pow(0.93, r / 13) };
      stepSet(set, forces);
      for (let i = 0; i < set.count; i += 1) {
        const far = Math.hypot(set.posX[i] - set.homeX[i], set.posY[i] - set.homeY[i]);
        if (far > moved) {
          moved = far;
          away = set.posX[i] - set.homeX[i];
        }
      }
    }
    expect(moved).toBeGreaterThan(6);
    expect(moved).toBeLessThan(120);
    // Away from the blast, which is to its left.
    expect(away).toBeGreaterThan(0);
    forces.blast = null;
    settle(set, forces);
    expect(set.unsettled).toBe(0);
    expect(Array.from(set.posX)).toEqual(Array.from(set.homeX));
  });

  it("hops on a thump, more the nearer it is, and comes back", () => {
    const set = gridSet(40, 1, 0, 100);
    const forces = calm();
    forces.quake = { x: 0, y: 100, radius: 100, kick: 4 };
    stepSet(set, forces);
    forces.quake = null;
    expect(set.posY[1]).toBeLessThan(100);
    expect(set.posY[39]).toBe(100); // 156px away: out of reach
    const nearHop = 100 - Math.min(set.posY[0], set.posY[1], set.posY[2], set.posY[3]);
    const farHop = 100 - Math.min(set.posY[20], set.posY[21], set.posY[22], set.posY[23]);
    expect(nearHop).toBeGreaterThan(farHop);
    settle(set, forces);
    expect(set.unsettled).toBe(0);
  });

  it("rides the floor when it has a ride, and ignores it otherwise", () => {
    const floor = flatFloor(200, 100);
    addLift(floor, 50, 8, 30);
    const riding = gridSet(1, 1, 50, 100);
    riding.ride = new Float32Array([1]);
    const fixed = gridSet(1, 1, 50, 100);
    const forces = calm();
    forces.ground = floor;
    settle(riding, forces);
    settle(fixed, forces);
    expect(riding.posY[0]).toBeCloseTo(100 - floor.lift[Math.floor(50 / floor.bin)], 1);
    expect(riding.unsettled).toBe(0);
    expect(fixed.posY[0]).toBe(100);
  });
});

describe("the worm's pass", () => {
  it("thumps three times on a steady beat before anything moves", () => {
    expect(THUMPS_MS[1] - THUMPS_MS[0]).toBe(THUMPS_MS[2] - THUMPS_MS[1]);
    expect(passAt(0, -0.05)).toEqual({ t: -0.05, thumps: 1, done: false });
    expect(passAt(THUMPS_MS[2] + 1, -0.05).thumps).toBe(3);
    expect(passAt(APPROACH_AT_MS - 1, -0.05).t).toBe(-0.05);
    expect(APPROACH_AT_MS).toBeGreaterThan(THUMPS_MS[2] + 300);
  });

  it("runs in under the sand, crosses without ever going back, and ends", () => {
    let last = -0.05;
    for (let ms = APPROACH_AT_MS; ms <= PASS_MS; ms += 16) {
      const { t } = passAt(ms, -0.05);
      expect(t).toBeGreaterThanOrEqual(last - 1e-9);
      last = t;
    }
    expect(passAt(APPROACH_AT_MS + APPROACH_MS, -0.05).t).toBeCloseTo(0, 5);
    expect(passAt(PASS_MS - 1, -0.05).done).toBe(false);
    expect(passAt(PASS_MS, -0.05)).toEqual({ t: 1, thumps: 3, done: true });
  });
});

describe("reach", () => {
  const box = { left: 100, top: 100, width: 200, height: 50 };
  it("knows a point near a box", () => {
    expect(near(box, 90, 120, 20)).toBe(true);
    expect(near(box, 60, 120, 20)).toBe(false);
    expect(near(null, 0, 0, 20)).toBe(false);
  });
  it("knows when a ring is passing through a box", () => {
    expect(reaches(box, 0, 125, 60, 90)).toBe(false); // not there yet
    expect(reaches(box, 0, 125, 150, 250)).toBe(true);
    expect(reaches(box, 0, 125, 320, 400)).toBe(false); // gone past
    expect(reaches(null, 0, 0, 0, 100)).toBe(false);
  });
});

describe("phoneWormRegion", () => {
  it("puts the worm's sand in the picture, above the logo, the full width, with a drift", () => {
    // A 390px phone: the canvas top is the picture's top, the picture is 219px tall, the logo under it.
    const logo = { left: 60, top: 200, width: 270, height: 30 };
    const r = phoneWormRegion(390, logo);
    const sandLine = r.top + r.height * 0.9;
    expect(sandLine).toBeLessThan(logo.top);
    expect(sandLine).toBeGreaterThan(219 * 0.7);
    expect(r.top).toBeGreaterThanOrEqual(0);
    expect(r.height).toBeGreaterThanOrEqual(120);
    expect(r.width).toBe(390);
    expect(r.drifts.length).toBe(1);
  });
});
