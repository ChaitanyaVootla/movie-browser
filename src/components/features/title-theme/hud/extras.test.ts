import { describe, expect, it } from "vitest";
import { altitude, headingTicks } from "./extras";
import { hudScene } from "./layout";
import { REACTOR, createHud, createRng, fire, stepHud } from "./motion";
import { HUD_DEFAULTS } from "./params";

describe("heading tape", () => {
  it("ticks every 10 degrees across the tape, majors every 30, and slides with the heading", () => {
    const a = headingTicks(0);
    expect(a.length).toBe(13);
    expect(a.find((t) => t.u === 0)).toMatchObject({ major: true, deg: 0 });
    expect(a.find((t) => t.deg === 350)?.major).toBe(false);
    const b = headingTicks(5);
    expect(b[0].u).toBeCloseTo(-55 / 60, 5);
    for (const t of b) expect(Math.abs(t.u)).toBeLessThanOrEqual(1);
  });
});

describe("altitude", () => {
  it("ticks at 8 Hz and stays in a plausible band", () => {
    expect(altitude(1.0)).toBe(altitude(1.1));
    for (let t = 0; t < 120; t += 0.7) {
      expect(altitude(t)).toBeGreaterThan(360);
      expect(altitude(t)).toBeLessThan(465);
    }
  });
});

describe("arc reactor", () => {
  it("drains on each blast, never below the floor, and recharges", () => {
    const scene = hudScene({
      width: 1425,
      height: 612,
      sectionHeight: 540,
      phone: false,
      params: HUD_DEFAULTS,
      logo: null,
      column: null,
      controls: [],
      suitLeft: 916,
      pictureBottom: 540,
    });
    const h = createHud(scene, 0, createRng(1), 10, false);
    expect(h.reactor).toBe(REACTOR.full);
    let t = 100;
    for (let i = 0; i < 10; i++) {
      expect(fire(h, t, { x: 300, y: 200 }, i)).toBe("blast");
      t += 700;
    }
    expect(h.reactor).toBe(REACTOR.floor);
    const rng = createRng(2);
    for (let i = 0; i < 60 * 20; i++) stepHud(h, 1 / 60, t + i * 16.7, scene, { pointer: null, touch: null }, rng, 10);
    expect(h.reactor).toBe(REACTOR.full);
  });
});
