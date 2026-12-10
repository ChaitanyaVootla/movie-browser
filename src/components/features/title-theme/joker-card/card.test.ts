import { describe, expect, it } from "vitest";
import { aeroFor, createRng } from "./aero";
import { bat, createCard, planTrick, poseOf, restingCard, scrollWind, spawn, spotOf, stepCard, wrapAngle, type CardTraits, type JokerCard } from "./card";
import { cardScene } from "./layout";
import { JOKER_CARD_DEFAULTS } from "./params";
import { lightFor, lowestY, rotation } from "./pose";
import { IMPACT_MS, TRICK_MS, TWIRL_MS, WINDUP_MS, trickPose } from "./trick";

const scene = cardScene(1425, 540, false, JOKER_CARD_DEFAULTS, 540, [{ left: 48, top: 467, right: 305, bottom: 507 }]);
const traits: CardTraits = { restMs: 5000, burnMs: 1600, smokeMs: 1500, gapMinMs: 8000, gapMaxMs: 15000 };

/** Runs a card at 60 fps until `stop` or `maxMs`; returns the elapsed ms. */
function run(seed: number, stop: (mode: string) => boolean, maxMs = 30000) {
  const rng = createRng(seed);
  const aero = aeroFor(scene.L);
  const c = createCard(scene, rng, 0, 0);
  let now = 0;
  let maxX = -Infinity;
  let minX = Infinity;
  while (now < maxMs) {
    now += 1000 / 60;
    stepCard(c, 1 / 60, now, scene, traits, rng, aero);
    if (c.mode === "fall") {
      maxX = Math.max(maxX, c.x);
      minX = Math.min(minX, c.x);
    }
    if (stop(c.mode)) break;
  }
  return { c, now, rng, minX, maxX };
}

describe("card life", () => {
  it("falls in 5 to 8 s and lands in the landing band, on the floor, face on", () => {
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const { c, now } = run(seed, (m) => m === "rest");
      expect(c.mode).toBe("rest");
      // From spawn above the top to lying still, settle included.
      expect(now).toBeGreaterThan(4500);
      expect(now).toBeLessThan(9000);
      const pose = poseOf(c, scene, now);
      expect(pose.x).toBeGreaterThanOrEqual(scene.lands[0].l - 0.5);
      expect(pose.x).toBeLessThanOrEqual(scene.lands[0].r + 0.5);
      expect(lowestY(pose, rotation(pose), scene.W, scene.L)).toBeCloseTo(scene.groundY, 3);
      expect(lightFor(rotation(pose)).face).toBe(true);
    }
  });

  it("stays roughly inside its band while it falls", () => {
    for (const seed of [11, 12, 13, 14]) {
      const { minX, maxX } = run(seed, (m) => m === "settle");
      expect(minX).toBeGreaterThan(scene.band.l - scene.L * 2);
      expect(maxX).toBeLessThan(scene.band.r + scene.L * 2.5);
    }
  });

  it("lies there, burns, smokes, then waits 8 to 15 s for the next card", () => {
    const { c, now, rng } = run(3, (m) => m === "rest");
    const aero = aeroFor(scene.L);
    const seen: string[] = [];
    let t = now;
    let waitStart = 0;
    while (t < now + 40000) {
      t += 1000 / 60;
      const before = c.mode;
      stepCard(c, 1 / 60, t, scene, traits, rng, aero);
      if (c.mode !== before) {
        seen.push(c.mode);
        if (c.mode === "wait") waitStart = t;
        if (c.mode === "fall") break;
      }
    }
    expect(seen).toEqual(["trick", "burn", "smoke", "wait", "fall"]);
    expect(t - waitStart).toBeGreaterThanOrEqual(8000);
    expect(t - waitStart).toBeLessThanOrEqual(15100);
  });

  it("the next card comes from somewhere else", () => {
    const rng = createRng(9);
    const c = createCard(scene, rng, 0, 0);
    let close = 0;
    for (let i = 0; i < 30; i++) {
      const prev = c.lastSpawnX;
      spawn(c, scene, rng, 0);
      if (prev >= 0 && Math.abs(c.x - prev) < (scene.band.r - scene.band.l) * 0.3) close++;
    }
    expect(close).toBeLessThan(3);
  });

  it("a fast pointer through a falling card bats it: more spin, pushed along", () => {
    const rng = createRng(4);
    const c = createCard(scene, rng, 0, 0);
    spawn(c, scene, rng, 0);
    c.y = 200;
    const om = Math.abs(c.plate.om);
    const u = c.plate.u;
    expect(bat(c, 1000, c.x - 10, c.y + 5, 1500, 0, scene)).toBe(true);
    expect(Math.abs(c.plate.om)).toBeGreaterThan(om + 3);
    expect(c.plate.u).toBeGreaterThan(u);
    // A slow pointer, a far pointer, or a second bat at once does nothing.
    expect(bat(c, 1100, c.x, c.y, 1500, 0, scene)).toBe(false);
    expect(bat(c, 2000, c.x, c.y, 100, 0, scene)).toBe(false);
    expect(bat(c, 3000, c.x + 400, c.y, 1500, 0, scene)).toBe(false);
  });

  it("scrolling down is a wind that takes the falling card up and back", () => {
    const rng = createRng(4);
    const aero = aeroFor(scene.L);
    const c = createCard(scene, rng, 0, 0);
    spawn(c, scene, rng, 0);
    c.y = 300;
    c.z = 0;
    const y0 = c.y;
    scrollWind(c, 120, scene);
    for (let i = 0; i < 30; i++) stepCard(c, 1 / 60, i * 16, scene, traits, rng, aero);
    expect(c.y).toBeLessThan(y0);
    expect(c.z).toBeLessThan(0);
  });

  it("a resting card (reduced motion) lies face on at the foot of the hero, bottom left of its band", () => {
    const c = restingCard(scene, createRng(1), 0);
    const pose = poseOf(c, scene, 0);
    expect(c.mode).toBe("rest");
    expect(lightFor(rotation(pose)).face).toBe(true);
    expect(lowestY(pose, rotation(pose), scene.W, scene.L)).toBeCloseTo(scene.groundY, 3);
    expect(pose.x).toBeLessThan((scene.lands[0].l + scene.lands[0].r) / 2);
  });

  it("wrapAngle folds into [-PI, PI]", () => {
    expect(Math.abs(wrapAngle(3 * Math.PI))).toBeCloseTo(Math.PI);
    expect(wrapAngle(-0.5)).toBeCloseTo(-0.5);
    expect(Math.abs(wrapAngle(7))).toBeLessThanOrEqual(Math.PI);
  });
});

describe("a few cards and the trick", () => {
  it("three cards in play land on separate spots, never stacked", () => {
    const rng = createRng(21);
    const aero = aeroFor(scene.L);
    const cards: JokerCard[] = [0, 1, 2].map((i) => createCard(scene, rng, 0, 250 + i * 2300, i));
    let now = 0;
    let minGap = Infinity;
    while (now < 40000) {
      now += 1000 / 60;
      for (const c of cards) stepCard(c, 1 / 60, now, scene, traits, rng, aero, cards);
      const spots = cards.map(spotOf).filter((s): s is number => s !== null);
      for (let i = 0; i < spots.length; i++)
        for (let j = i + 1; j < spots.length; j++) minGap = Math.min(minGap, Math.abs(spots[i] - spots[j]));
    }
    expect(minGap).toBeGreaterThan(scene.W * 1.2);
  });

  it("the trick flicks the card to a free spot and sticks it into the floor at an angle", () => {
    const rng = createRng(5);
    const c = restingCard(scene, rng, 0, 0);
    const other = restingCard(scene, rng, 0, 1);
    const tr = planTrick(c, scene, rng, 1000, [c, other]);
    expect(Math.abs(tr.tx - tr.x0)).toBeGreaterThan(scene.W * 1.5);
    expect(Math.abs(tr.tx - (spotOf(other) ?? 0))).toBeGreaterThan(scene.W * 1.2);
    expect(Math.abs(tr.twistT)).toBeGreaterThan(0.4);
    const stuck = trickPose(tr, 1000 + TRICK_MS, scene.cam, scene.L);
    // Its lowest corner is past the foot of the hero: stuck in.
    expect(lowestY(stuck, rotation(stuck), scene.W, scene.L)).toBeGreaterThan(scene.height);
    expect(lightFor(rotation(stuck)).face).toBe(true);
  });

  it("the trick moves without jumps between its phases, and faces us after the twirl", () => {
    const rng = createRng(6);
    const c = restingCard(scene, rng, 0, 0);
    const tr = planTrick(c, scene, rng, 0, [c]);
    const rest = poseOf(c, scene, 0);
    const p0 = trickPose(tr, 0, scene.cam, scene.L);
    expect(p0.x).toBeCloseTo(rest.x);
    expect(p0.y).toBeCloseTo(rest.y);
    for (const b of [TWIRL_MS, WINDUP_MS, IMPACT_MS]) {
      const a = trickPose(tr, b - 0.5, scene.cam, scene.L);
      const z = trickPose(tr, b + 0.5, scene.cam, scene.L);
      expect(Math.abs(a.x - z.x)).toBeLessThan(scene.L * 0.1);
      expect(Math.abs(a.y - z.y)).toBeLessThan(scene.L * 0.1);
      expect(Math.abs(wrapAngle(a.twist - z.twist))).toBeLessThan(0.15);
    }
    expect(lightFor(rotation(trickPose(tr, TWIRL_MS - 1, scene.cam, scene.L))).face).toBe(true);
  });

  it("reduced motion: a few cards lie apart at the foot of the hero", () => {
    const xs = [0, 1, 2].map((i) => poseOf(restingCard(scene, createRng(1), 0, i), scene, 0).x);
    expect(Math.abs(xs[1] - xs[0])).toBeGreaterThan(scene.W * 1.2);
    expect(Math.abs(xs[2] - xs[1])).toBeGreaterThan(scene.W * 1.2);
  });
});
