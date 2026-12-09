import { describe, expect, it } from "vitest";
import { buildNoiseVolume } from "./noise";

describe("buildNoiseVolume", () => {
  it("is RGBA, seeded, and uses the full range in every channel", () => {
    const n = 8;
    const a = buildNoiseVolume(5, n);
    expect(a.length).toBe(n * n * n * 4);
    expect(buildNoiseVolume(5, n)).toEqual(a);
    expect(buildNoiseVolume(6, n)).not.toEqual(a);
    for (let ch = 0; ch < 4; ch++) {
      let lo = 255;
      let hi = 0;
      for (let i = ch; i < a.length; i += 4) {
        lo = Math.min(lo, a[i] ?? 0);
        hi = Math.max(hi, a[i] ?? 0);
      }
      expect(lo).toBe(0);
      expect(hi).toBe(255);
    }
  });

  it("is smooth: neighbours differ far less than independent random values", () => {
    const n = 16;
    const v = buildNoiseVolume(9, n);
    let sum = 0;
    let count = 0;
    for (let z = 0; z < n; z++)
      for (let y = 0; y < n; y++)
        for (let x = 0; x < n; x++) {
          const i = ((z * n + y) * n + x) * 4;
          const j = ((z * n + y) * n + ((x + 1) % n)) * 4;
          sum += Math.abs((v[i] ?? 0) - (v[j] ?? 0));
          count++;
        }
    // Independent uniform values differ by ~85 on average (255 / 3).
    expect(sum / count).toBeLessThan(35);
  });
});
