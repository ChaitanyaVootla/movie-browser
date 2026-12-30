import { describe, expect, it } from "vitest";
import { createRng } from "../kit";
import { CLOUD_FLOATS, type Clouds, createClouds, type Ground, hasBody, kick, MOST_CLOUDS, stepClouds, writeClouds } from "./clouds";

const desk: Ground = { from: 640, to: 1440, size: 1, narrow: false };
const run = (c: Clouds, gust: number, seconds: number, rng: () => number, g = desk) => {
  let [most, born] = [0, 0];
  const seen = new Set<number>();
  for (let t = 0; t < seconds; t += 1 / 60) {
    stepClouds(c, gust, 90 + 560 * gust, g, 1 / 60, rng);
    for (const one of c.list) if (!seen.has(one.seed)) [born] = [seen.add(one.seed).size];
    most = Math.max(most, c.list.length);
  }
  return { most, born };
};

describe("the clouds of a gust", () => {
  it("are two or three, come in from the right and are gone while it still blows", () => {
    for (let seed = 1; seed < 12; seed++) {
      const [c, rng] = [createClouds(), createRng(seed)];
      stepClouds(c, 1, 650, desk, 1 / 60, rng);
      expect(c.list[0].x).toBeGreaterThan(1400);
      const { born } = run(c, 1, 8, rng);
      expect(born).toBeGreaterThanOrEqual(2);
      expect(born).toBeLessThanOrEqual(3);
      expect(c.list).toHaveLength(0);
    }
  });
  it("come again only after the wind has dropped, and never in a light one", () => {
    const [c, rng] = [createClouds(), createRng(5)];
    expect(run(c, 0.35, 3, rng).born).toBe(0);
    run(c, 1, 8, rng);
    expect(run(c, 0.6, 4, rng).born).toBe(0);
    run(c, 0, 1, rng);
    expect(run(c, 1, 4, rng).born).toBeGreaterThan(1);
  });
  it("lie low: knee high at most on a desktop, 150 to 400 px wide", () => {
    const [c, rng, out] = [createClouds(), createRng(9), new Float32Array(CLOUD_FLOATS)];
    for (let t = 0; t < 4; t += 1 / 60) {
      stepClouds(c, 1, 650, desk, 1 / 60, rng);
      const n = writeClouds(c, { ground: 140, deep: 125, size: 1, left: 600 }, out);
      for (let i = 0; i < n; i++) {
        expect(out[i * 8 + 1] - out[i * 8 + 3]).toBeGreaterThan(140 - 84);
        expect(out[i * 8 + 2] * 2).toBeLessThan(430);
        expect(out[i * 8 + 5]).toBeLessThanOrEqual(1);
      }
    }
  });
});

it("the sand may nap while no cloud has body: before the first, and once the last one thins", () => {
  const [c, rng] = [createClouds(), createRng(3)];
  expect(hasBody(c)).toBe(false);
  stepClouds(c, 1, 650, desk, 1 / 60, rng);
  expect(hasBody(c)).toBe(true);
  for (const one of c.list) one.age = one.life * 0.8;
  expect(hasBody(c)).toBe(false);
});

it("what comes down hard throws up more, behind it, and the list never overflows", () => {
  const [c, rng] = [createClouds(), createRng(2)];
  kick(c, 900, 0.1, 60, 1, 0, rng);
  kick(c, 900, 0.1, 60, 1, 1, rng);
  expect(c.list[1].high).toBeGreaterThan(c.list[0].high);
  expect(c.list[1].x).toBeGreaterThan(900);
  for (let i = 0; i < 20; i++) kick(c, 900, i / 20, 60, 1, 0.5, rng);
  expect(c.list).toHaveLength(MOST_CLOUDS);
  const out = new Float32Array(CLOUD_FLOATS);
  writeClouds(c, { ground: 140, deep: 125, size: 1, left: 0 }, out);
  // Far ones first.
  for (let i = 1; i < MOST_CLOUDS; i++) expect(out[i * 8 + 1]).toBeGreaterThanOrEqual(out[i * 8 - 7]);
});
