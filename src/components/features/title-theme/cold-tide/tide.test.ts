import { describe, expect, it } from "vitest";
import type { SurfaceScene } from "../kit/surface";
import { Pool, shoreAt, shoreOf, waveAt } from "./surf";

const scene = (over: Partial<SurfaceScene>) => over as SurfaceScene;
const desk = scene({ width: 1440, height: 540, phone: false, ink: { left: 48, top: 246, width: 499, height: 55 } });
const phone = scene({ width: 390, height: 419, phone: true, ink: { left: 52, top: 186, width: 286, height: 32 } });

describe.each([["desk", desk], ["phone", phone]])("the shore (%s)", (_name, s) => {
  const w = shoreOf(s);

  it("lets the letters stand in the water, with room to run up the sand", () => {
    expect(w.horizon).toBeLessThan(s.ink.top);
    // Away from us: letters, resting water line, where a wave ends, our feet.
    expect(w.letters).toBeGreaterThan(w.rest);
    expect(w.rest).toBeGreaterThan(w.reach);
    expect(w.reach).toBeGreaterThan(w.zOf(s.height));
  });

  it("ends every round in the picture it started from", () => {
    const [a, b] = [shoreAt(0, w, waveAt(2, w, 1).z), shoreAt(1, w, waveAt(3, w, 1).z)];
    for (const key of ["edge", "foam", "wet", "line"] as const) expect(b[key]).toBeCloseTo(a[key], 3);
  });

  it("comes to rest after a hard push", () => {
    const pool = new Pool(s.width, w, () => false);
    for (let i = 0; i < 20; i++) pool.push(0, 4, 1, 0, 0.5, 0.4, 0.5);
    let t = 0;
    while (pool.step(1 / 60, w.rest) && t < 40) t += 1 / 60;
    expect(t).toBeLessThan(20);
    expect(pool.data.every((v) => Number.isFinite(v))).toBe(true);
  });
});
