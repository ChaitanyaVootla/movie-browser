import { describe, expect, it } from "vitest";
import { TEXTURES } from "@/lib/title-fx/catalog";
import {
  FILM_DEFAULT,
  filmTuning,
  isFilmOff,
  mixCoefficients,
  overlayVars,
  scaleDelay,
  treatmentFilter,
} from "./settings";

const ID = "film-x";

describe("filmTuning", () => {
  it("is today's tuning when there are no settings", () => {
    expect(filmTuning(undefined)).toEqual(FILM_DEFAULT);
    expect(filmTuning({})).toEqual({ intensity: 1, speed: 1 });
  });

  it("clamps to the authored ranges and ignores non-numbers", () => {
    expect(filmTuning({ intensity: 2, speed: 5 })).toEqual({ intensity: 1.5, speed: 2 });
    expect(filmTuning({ intensity: -1, speed: 0 })).toEqual({ intensity: 0, speed: 0.25 });
    expect(filmTuning({ intensity: Number.NaN, speed: Number.POSITIVE_INFINITY })).toEqual({ intensity: 1, speed: 1 });
  });
});

describe("treatmentFilter", () => {
  it("is exactly today's filter at default settings", () => {
    const t = filmTuning(undefined);
    expect(treatmentFilter("grain", ID, true, t)).toBe(`url(#${ID})`);
    expect(treatmentFilter("halftone", ID, true, t)).toBe(`url(#${ID})`);
    expect(treatmentFilter("sepia", ID, true, t)).toBe("sepia(0.4) saturate(0.8) contrast(0.94) brightness(1.04)");
    expect(treatmentFilter("vhs", ID, false, t)).toBe("saturate(0.8) contrast(0.95) brightness(1.03)");
    expect(treatmentFilter("glitch", ID, true, t)).toBe("");
    expect(treatmentFilter("vignette", ID, true, t)).toBe("");
  });

  it("intensity 0 is an identity (no-op) filter for every kind", () => {
    const t = filmTuning({ intensity: 0 });
    expect(isFilmOff(t)).toBe(true);
    for (const kind of TEXTURES) {
      for (const svg of [true, false]) {
        expect(treatmentFilter(kind, ID, svg, t)).toBe("none");
      }
    }
  });

  it("scales the CSS-function treatments with intensity", () => {
    expect(treatmentFilter("sepia", ID, true, filmTuning({ intensity: 0.5 }))).toBe(
      "sepia(0.2) saturate(0.9) contrast(0.97) brightness(1.02)",
    );
  });
});

describe("mixCoefficients", () => {
  it("adds nothing at intensity 1 and mixes with the source otherwise", () => {
    expect(mixCoefficients(1)).toBeNull();
    expect(mixCoefficients(0.5)).toEqual({ k2: 0.5, k3: 0.5 });
    expect(mixCoefficients(1.5)).toEqual({ k2: 1.5, k3: -0.5 });
    // Alpha stays 1: k2 + k3 = 1.
    for (const i of [0, 0.3, 1.2, 1.5]) {
      const m = mixCoefficients(i);
      expect(m ? m.k2 + m.k3 : 1).toBeCloseTo(1);
    }
  });
});

describe("overlay and timing", () => {
  it("sets no CSS variables at default settings (markup unchanged)", () => {
    expect(overlayVars(filmTuning(undefined))).toBeUndefined();
  });

  it("passes intensity and speed to the overlays", () => {
    expect(overlayVars(filmTuning({ intensity: 0.5, speed: 2 }))).toEqual({ "--film-o": "0.5", "--film-boost": "1", "--film-speed": "2" });
    expect(overlayVars(filmTuning({ intensity: 1.5 }))).toEqual({ "--film-o": "1", "--film-boost": "1.5", "--film-speed": "1" });
  });

  it("scales delays by speed without dividing by zero", () => {
    expect(scaleDelay(1000, filmTuning(undefined))).toBe(1000);
    expect(scaleDelay(1000, filmTuning({ speed: 0.25 }))).toBe(4000);
    expect(scaleDelay(1000, filmTuning({ speed: 0 }))).toBe(4000);
    expect(Number.isFinite(scaleDelay(1000, filmTuning({ speed: 2 })))).toBe(true);
  });
});
