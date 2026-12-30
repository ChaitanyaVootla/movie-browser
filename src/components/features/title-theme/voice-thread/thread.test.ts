import { describe, expect, it } from "vitest";
import { answerTo, createThread, heldShape, moveThread, pluck } from "./thread";
import { loudness } from "./voice-thread";

describe("voice-thread", () => {
  it("swings when plucked, keeps both ends, and comes to rest", () => {
    const th = createThread(64);
    pluck(th, 0.5, 1150, 0.1);
    let [most, t] = [0, 0];
    while (moveThread(th, 1 / 60, null, null) && t < 12) {
      t += 1 / 60;
      most = Math.max(most, ...Array.from(th.off, Math.abs));
      expect(th.off[0]).toBe(0);
      expect(th.off[63]).toBe(0);
    }
    expect(most).toBeGreaterThan(12);
    expect(most).toBeLessThan(160);
    expect(t).toBeLessThan(6);
  });
  it("goes to the hand that holds it, also after long frames", () => {
    const th = createThread(64);
    for (let i = 0; i < 40; i++) moveThread(th, 0.2, { t: 0.5, far: 120, firm: 1 }, null);
    expect(Math.max(...th.off)).toBeGreaterThan(70);
    expect(Math.max(...th.off)).toBeLessThan(150);
    expect(heldShape(0.5, 0.5)).toBe(1);
  });
  it("answers with the same movement upside down, and ends in silence", () => {
    const said = Array.from({ length: 50 }, (_, i) => 100 * Math.sin((i / 49) * Math.PI));
    const list = answerTo(said, 50);
    const mid = list[Math.floor(list.length / 2)];
    expect(mid).toBeLessThan(-8);
    expect(Math.max(...list.map(Math.abs))).toBeLessThan(65);
    expect(Math.abs(list[list.length - 1])).toBeLessThan(1);
    expect(answerTo([1, 2], 50)).toEqual([]);
  });
  it("is as loud after a sentence as before", () => {
    for (const laugh of [true, false]) expect([loudness(0, laugh), loudness(1, laugh)]).toEqual([1, 1]);
  });
});
