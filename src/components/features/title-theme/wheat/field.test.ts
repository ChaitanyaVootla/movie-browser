import { describe, expect, it } from "vitest";
import { createRng } from "../kit/rng";
import { addGust, composeStill, createField, FIRST_WAVE_MS, isCalm, scrollPush, stalkPose, startWave, stepField, type Field, type Hand, type StalkPose } from "./field";
import { wheatScene, type WheatScene } from "./layout";
import { WHEAT_DEFAULTS } from "./params";

const traits = { waveEvery: 6.5, strength: 1 };
const scene: WheatScene = wheatScene(1440, 540, false, WHEAT_DEFAULTS, [], null, 4);
const DT = 1 / 60;

function run(field: Field, from: number, ms: number, hand: (t: number) => Hand | null = () => null, rng = createRng(1)): number {
  let t = from;
  for (; t < from + ms; t += DT * 1000) stepField(field, DT, t, scene, traits, rng, hand(t));
  return t;
}

const byX = (f: Field) => [...f.stalks].sort((a, b) => a.x - b.x);

describe("stalkPose", () => {
  it("is upright with no bend, and bends from the root toward the lean", () => {
    const f = createField(scene, 0);
    const s = { ...f.stalks[0], lean: 0, theta: 0 };
    const p: StalkPose = { rootX: 0, rootY: 0, ctrlX: 0, ctrlY: 0, tipX: 0, tipY: 0, angle: 0 };
    stalkPose(s, 544, p);
    expect(p.tipX).toBeCloseTo(s.x);
    expect(p.tipY).toBeCloseTo(544 - s.length);
    stalkPose({ ...s, theta: 0.5 }, 544, p);
    expect(p.tipX).toBeGreaterThan(s.x);
    expect(p.ctrlX).toBe(s.x); // the root stays upright: it bends, it does not tip over
    expect(Math.hypot(p.tipX - s.x, p.tipY - 544)).toBeLessThan(s.length); // a chord of an arc of that length
    stalkPose({ ...s, theta: -0.5 }, 544, p);
    expect(p.tipX).toBeLessThan(s.x);
  });
});

describe("the wind", () => {
  it("is calm at first, and the first wave comes soon after load", () => {
    const f = createField(scene, 0);
    expect(isCalm(f)).toBe(true);
    expect(f.nextWaveAt).toBe(FIRST_WAVE_MS);
    run(f, 0, FIRST_WAVE_MS + 20);
    expect(f.waves).toHaveLength(1);
    expect(f.nextWaveAt - FIRST_WAVE_MS).toBeGreaterThan(6500 * 0.76);
    expect(f.nextWaveAt - FIRST_WAVE_MS).toBeLessThan(6500 * 1.24);
  });

  it("travels left to right: the left of the band leans first, then the right", () => {
    const f = createField(scene, 0);
    startWave(f, scene, traits, createRng(2), 0);
    const sorted = byX(f);
    const left = sorted.slice(0, 8);
    const right = sorted.slice(-8);
    const mean = (xs: typeof left) => xs.reduce((m, s) => m + s.theta, 0) / xs.length;
    const peak = { left: [0, 0], right: [0, 0] };
    const rng = createRng(1);
    for (let t = 0; t < 4000; t += DT * 1000) {
      stepField(f, DT, t, scene, traits, rng, null);
      if (mean(left) > peak.left[0]) peak.left = [mean(left), t];
      if (mean(right) > peak.right[0]) peak.right = [mean(right), t];
      if (t < 600) expect(Math.abs(mean(right))).toBeLessThan(0.02); // not all together
    }
    expect(peak.left[0]).toBeGreaterThan(0.1);
    expect(peak.right[0]).toBeGreaterThan(0.05);
    expect(peak.right[1] - peak.left[1]).toBeGreaterThan(1200);
  });

  it("makes each stalk swing back past upright once, then settle, and the field goes calm", () => {
    const f = createField(scene, 0);
    f.nextWaveAt = Infinity;
    startWave(f, scene, traits, createRng(3), 0);
    f.nextWaveAt = Infinity;
    const s = byX(f)[30];
    let peak = 0;
    let back = 0;
    let t = 0;
    for (; t < 6000; t += DT * 1000) {
      stepField(f, DT, t, scene, traits, createRng(1), null);
      peak = Math.max(peak, s.theta);
      back = Math.min(back, s.theta);
    }
    expect(peak).toBeGreaterThan(0.15);
    expect(back).toBeLessThan(-0.02); // past upright
    expect(-back).toBeLessThan(peak * 0.6); // but less than the lean: it settles
    expect(isCalm(f)).toBe(true);
  });
});

describe("the hand", () => {
  const sweep = (vx: number) => (t: number): Hand => ({ x: 100 + (vx * t) / 1000, y: 470, vx, fresh: true });

  it("bends the stalks under a moving hand in its direction of travel, leaving a wake that closes", () => {
    const f = createField(scene, 0);
    f.nextWaveAt = Infinity;
    run(f, 0, 500, sweep(900));
    const passed = byX(f).filter((s) => s.x > 150 && s.x < 450);
    expect(Math.max(...passed.map((s) => s.theta))).toBeGreaterThan(0.12);
    const ahead = byX(f).filter((s) => s.x > 700);
    expect(Math.max(...ahead.map((s) => Math.abs(s.theta)))).toBeLessThan(0.01);
    run(f, 500, 5000, () => null);
    expect(isCalm(f)).toBe(true);
  });

  it("strokes gently when slow, and does nothing when still", () => {
    const fast = createField(scene, 0);
    const slow = createField(scene, 0);
    const still = createField(scene, 0);
    for (const f of [fast, slow, still]) f.nextWaveAt = Infinity;
    run(fast, 0, 300, sweep(900));
    run(slow, 0, 1800, sweep(150));
    run(still, 0, 1000, () => ({ x: 300, y: 470, vx: 0, fresh: false }));
    const max = (f: Field) => Math.max(...f.stalks.map((s) => Math.abs(s.theta)));
    expect(max(slow)).toBeGreaterThan(0.005);
    expect(max(slow)).toBeLessThan(max(fast) * 0.6);
    expect(max(still)).toBe(0);
  });
});

describe("gust and scroll", () => {
  it("a gust leans stalks away from its point as the ring spreads", () => {
    const f = createField(scene, 0);
    f.nextWaveAt = Infinity;
    addGust(f, 400, 450, 0);
    run(f, 0, 450);
    const sorted = byX(f);
    const leftOf = sorted.filter((s) => s.x > 220 && s.x < 360);
    const rightOf = sorted.filter((s) => s.x > 440 && s.x < 580);
    expect(Math.min(...leftOf.map((s) => s.theta))).toBeLessThan(-0.05);
    expect(Math.max(...rightOf.map((s) => s.theta))).toBeGreaterThan(0.05);
    run(f, 450, 5000);
    expect(f.gusts).toHaveLength(0);
    expect(isCalm(f)).toBe(true);
  });

  it("scroll leans the whole field with the page, and it rights itself", () => {
    const f = createField(scene, 0);
    f.nextWaveAt = Infinity;
    scrollPush(f, 120, traits);
    run(f, 0, 200);
    expect(f.stalks.every((s) => s.theta > 0)).toBe(true);
    run(f, 200, 5000);
    expect(isCalm(f)).toBe(true);
  });

  it("composes a still with a wave caught mid-band", () => {
    const f = createField(scene, 0);
    composeStill(f, scene);
    expect(Math.max(...f.stalks.map((s) => s.theta))).toBeGreaterThan(0.15);
    expect(f.stalks.every((s) => s.omega === 0)).toBe(true);
  });
});
