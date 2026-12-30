import { describe, expect, it } from "vitest";
import { stand } from "./stand";
import { hung, leaning, onPlate, onScreen, Swing } from "./swing";

const INK = { left: 48, top: 184, width: 500, height: 140 };
/** Right edge of the plate on the screen at height y, or null. */
const edgeAt = (s: ReturnType<typeof stand>, y: number) => {
  let most = -Infinity;
  for (let a = 0; a < 720; a++) {
    const p = onScreen(s.at, { x: Math.cos(a * 0.0087266), y: Math.sin(a * 0.0087266) });
    if (Math.abs(s.y + p.y * s.r - y) < 4) most = Math.max(most, s.x + p.x * s.r);
  }
  return most;
};

describe("the cymbal", () => {
  it("finds the same point back on the plate, also while it leans", () => {
    const b = leaning(hung(0.84, -0.09), 0.12, -0.2);
    const q = onPlate(b, onScreen(b, { x: 0.4, y: -0.3 }));
    expect(q.x).toBeCloseTo(0.4, 6);
    expect(q.y).toBeCloseTo(-0.3, 6);
  });

  it("holds the whole title and leaves his face and body free", () => {
    for (const width of [820, 1024, 1180, 1280, 1440, 1920, 2560]) {
      const ink = width < 1024 ? { ...INK, left: 32, top: 200 } : INK;
      const s = stand(width, ink, false);
      for (const x of [ink.left, ink.left + ink.width])
        for (const y of [ink.top, ink.top + ink.height]) {
          const q = onPlate(s.at, { x: (x - s.x) / s.r, y: (y - s.y) / s.r });
          expect(Math.hypot(q.x, q.y), `${width}`).toBeLessThan(1);
        }
      const at = (u: number) => width - 960 + u * 960 + s.shift;
      expect(edgeAt(s, 92), `face at ${width}`).toBeLessThan(at(0.53));
      expect(edgeAt(s, 160), `body at ${width}`).toBeLessThan(at(0.49));
    }
  });

  it("rocks after a blow and comes to rest by itself", () => {
    const s = new Swing();
    s.hit(0.1, 0.1);
    let most = 0;
    let t = 0;
    for (; t < 20 && s.step(1 / 60); t += 1 / 60) most = Math.max(most, Math.hypot(s.x, s.y));
    expect(most).toBeGreaterThan(0.08);
    expect(t).toBeGreaterThan(2);
    expect(t).toBeLessThan(8);
    expect([s.x, s.y]).toEqual([0, 0]);
  });

  it("goes down under the hand and stays within reach when scribbled on", () => {
    const s = new Swing();
    for (let i = 0; i < 200; i++) {
      s.hold(Math.sin(i) * 3, Math.cos(i * 1.7) * 3);
      s.step(1 / 60);
      expect(Math.hypot(s.x, s.y)).toBeLessThan(0.55);
    }
  });
});
