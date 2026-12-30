import { describe, expect, it } from "vitest";
import { PIECES, Slats, TOUCH } from "./slats";
import { windowFor } from "./window";

const run = (b: Slats, seconds: number, finger: Parameters<Slats["step"]>[1] = null) => {
  let moves = false;
  for (let t = 0; t < seconds; t += 1 / 60) moves = b.step(1 / 60, finger);
  return moves;
};

describe("the blind", () => {
  it("opens where the hand is, and no slat goes through its neighbour", () => {
    const b = new Slats(20, 0.7);
    run(b, 1, { u: 30, v: 9.5, wide: 9, open: 2.3 });
    const at = (i: number) => b.lift[i * PIECES + 30];
    expect(at(10) - at(9)).toBeGreaterThan(2.5);
    for (let i = 0; i < 19; i++) expect(1 + at(i + 1) - at(i), `slat ${i}`).toBeGreaterThan(TOUCH - 0.12);
  });

  it("comes to rest after the wildest scribbling", () => {
    const b = new Slats(20, 0.7);
    for (let n = 0; n < 120; n++) {
      b.hit((n * 13) % PIECES, (n * 7) % 20, 5, 1.3, n % 2 ? 5 : -5, n % 3 ? 6 : -6);
      b.step(1 / 60, null);
    }
    expect(run(b, 5)).toBe(false);
    expect(Math.max(...b.lift.map(Math.abs))).toBeLessThan(0.05);
  });

  it("ends the window before her on every screen", () => {
    for (const width of [768, 820, 1024, 1440, 1920]) {
      const she = [{ x: width * 0.55, y: 80 }];
      expect(windowFor(width, 540, { left: 48, top: 190, width: 500, height: 160 }, she, false).end).toBeLessThan(width * 0.55);
    }
  });
});
