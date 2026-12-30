import { describe, expect, it } from "vitest";
import { Ram } from "./ram";

const run = (ram: Ram, seconds: number): number => {
  let t = 0;
  while (t < seconds && ram.step(1 / 60)) t += 1 / 60;
  return t;
};

describe("the ram of the press", () => {
  it("meets the title once on its way, stays, goes back up and rests", () => {
    const hits: number[] = [];
    const arrived: number[] = [];
    const ram = new Ram(60, 10, (speed) => hits.push(speed));
    ram.run({ to: 64, pace: 900, stay: 0.3, then: () => arrived.push(ram.at) }, { to: 0, pace: 120 });
    const t = run(ram, 10);
    expect(hits).toHaveLength(1);
    expect(hits[0]).toBeGreaterThan(200);
    expect(arrived).toEqual([64]);
    expect(t).toBeGreaterThan(0.6);
    expect(t).toBeLessThan(4);
    expect(ram.at).toBe(0);
  });

  it("follows the hand, but by hand never shuts", () => {
    const ram = new Ram(60, 10, () => undefined);
    for (let i = 0; i < 40; i++) {
      ram.drag(12);
      ram.step(1 / 60);
    }
    expect(ram.at).toBeGreaterThan(55);
    expect(ram.at).toBeLessThanOrEqual(70);
    expect(ram.load).toBeLessThanOrEqual(10);
    run(ram, 10);
    expect(ram.at).toBe(0);
  });

  it("shuts when it is sent all the way", () => {
    const ram = new Ram(60, 10, () => undefined);
    let most = 0;
    ram.run({ to: 60, pace: 420 }, { to: 150, pace: 230, jerks: 6, stay: 0.5 }, { to: 0, pace: 80 });
    for (let i = 0; i < 600; i++) {
      ram.step(1 / 60);
      most = Math.max(most, ram.at);
    }
    expect(most).toBe(150);
    expect(ram.at).toBe(0);
  });
});
