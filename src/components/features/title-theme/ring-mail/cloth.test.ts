import { describe, expect, it } from "vitest";
import { Cloth } from "./cloth";

const hang = { left: -34, right: 700, top: -22, hem: 520, ground: 536, calm: { from: 48, to: 548 }, size: 1 };
const run = (c: Cloth, seconds: number) => {
  for (let t = 0; t < seconds; t += 1 / 60) c.step(1 / 60);
};
const lowest = (c: Cloth) => Math.max(...Array.from(c.at).filter((_, i) => i % 3 === 1));

describe("ring-mail cloth", () => {
  it("hangs still from the start and sleeps again after a blow", () => {
    const c = new Cloth(hang);
    expect(c.moving).toBe(false);
    c.blow(300, 260, 200, 0, 60, -1250);
    run(c, 0.4);
    expect(c.moving).toBe(true);
    run(c, 12);
    expect(c.moving).toBe(false);
    expect(Array.from(c.at)).toEqual(Array.from(c.rest));
  });

  it("two seconds of scribbling neither tears it nor throws it over the bar", () => {
    const c = new Cloth(hang);
    for (let i = 0; i < 240; i++) {
      const x = 300 + 120 * Math.sin(i / 4);
      c.drag(x, 250, 30 * Math.cos(i / 4), 0, 118, 7);
      c.step(1 / 120);
    }
    let far = 0;
    for (let i = 0; i < c.at.length; i += 3) far = Math.max(far, Math.hypot(c.at[i] - c.rest[i], c.at[i + 1] - c.rest[i + 1]));
    expect(far).toBeLessThan(260);
    run(c, 14);
    expect(c.moving).toBe(false);
  });

  it("falls to the ground and is drawn up to where it hung", () => {
    const c = new Cloth(hang);
    c.hold("falls");
    run(c, 1.2);
    expect(Math.min(...Array.from(c.at).filter((_, i) => i % 3 === 1))).toBeGreaterThan(300);
    expect(lowest(c)).toBeLessThanOrEqual(hang.ground + 12);
    for (let k = 0; k <= 1; k += 1 / 90) {
      c.hold("rises", k);
      c.step(1 / 60);
    }
    c.hold("hangs");
    run(c, 14);
    expect(c.moving).toBe(false);
  });
});
