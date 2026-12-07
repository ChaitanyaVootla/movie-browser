import { describe, expect, it } from "vitest";
import { drawLightFrame, lightTuning } from "./settings";
import { createLightRenderer, type LightKind } from "./engine";
import { buildArt, type Scene } from "./scene";

/** A 2D context that records drawImage calls and ignores everything else. */
function recordingContext() {
  const calls: string[] = [];
  const grad = { addColorStop: () => {} };
  const target: Record<string, unknown> = {
    drawImage: () => calls.push("drawImage"),
    createRadialGradient: () => grad,
    createLinearGradient: () => grad,
    createPattern: () => null,
    getTransform: () => ({ a: 1 }),
  };
  const g = new Proxy(target, {
    get: (t, k: string) => (k in t ? t[k] : () => {}),
    set: (t, k: string, v: unknown) => {
      t[k] = v;
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;
  return { g, calls };
}

function scene(): Scene {
  const w = 720;
  const h = 270;
  return {
    w,
    h,
    px: 0.5,
    mobile: false,
    art: buildArt(w, h, false),
    colors: { accent: [234, 36, 52], secondary: [120, 170, 240], base: [10, 10, 12] },
    hot: null,
    tint: null,
  };
}

const KINDS: LightKind[] = ["god-rays", "lens-flare", "projector", "neon", "police", "lightning", "candle", "aurora", "sunset", "searchlight", "spotlight"];

describe("lightTuning", () => {
  it("undefined settings are today's tuning", () => {
    expect(lightTuning(undefined)).toEqual({ intensity: 1, speed: 1, scale: 1, tint: null, seed: null });
  });

  it("clamps every value to its range", () => {
    const t = lightTuning({ intensity: 9, speed: 0, scale: 5, seed: 3.7 });
    expect(t.intensity).toBe(1.5);
    expect(t.speed).toBe(0.25);
    expect(t.scale).toBe(2);
    expect(t.seed).toBe(3);
    expect(lightTuning({ intensity: -1 }).intensity).toBe(0);
    expect(lightTuning({ scale: 0.1 }).scale).toBe(0.5);
  });

  it("maps colour names to a tint", () => {
    const colors = scene().colors;
    expect(lightTuning({ color: "white" }).tint).toEqual([255, 255, 255]);
    expect(lightTuning({ color: "accent" }, colors).tint).toEqual(colors.accent);
    expect(lightTuning({ color: "secondary" }, colors).tint).toEqual(colors.secondary);
    expect(lightTuning({ color: "warm" }).tint).not.toBeNull();
    expect(lightTuning({ color: "cool" }).tint).not.toBeNull();
  });
});

describe("drawLightFrame", () => {
  it.each(KINDS)("intensity 0 draws nothing for %s", (kind) => {
    const { g, calls } = recordingContext();
    const render = createLightRenderer(kind);
    for (const t of [0.1, 2.3, 4.6, 9]) drawLightFrame(g, kind, render, scene(), t, 1 / 30, lightTuning({ intensity: 0 }));
    expect(calls).toEqual([]);
  });

  it("intensity 1 still draws (police during a flash)", () => {
    const { g, calls } = recordingContext();
    const render = createLightRenderer("police");
    drawLightFrame(g, "police", render, scene(), 0.05, 1 / 30, lightTuning(undefined));
    expect(calls.length).toBeGreaterThan(0);
  });

  it("speed 0.25 and scale 0.5 render without errors", () => {
    for (const kind of KINDS) {
      const { g } = recordingContext();
      const render = createLightRenderer(kind);
      expect(() => drawLightFrame(g, kind, render, scene(), 3, 1 / 30, lightTuning({ speed: 0.25, scale: 0.5, color: "cool", seed: 7 }))).not.toThrow();
    }
  });
});
