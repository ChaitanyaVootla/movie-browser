import { describe, expect, it } from "vitest";
import {
  AU_KM,
  ergosphereRadius,
  GARGANTUA_SUNS,
  horizonKm,
  horizonRadius,
  horizonTideG,
  iscoRadius,
  orbitSlowdownKerr,
  progradeImpact,
  shadowRim,
  SPINS,
} from "./kerr";
import { dilationFactor, orbitSlowdown } from "./time-dilation";

describe("a spinning black hole", () => {
  it("has the textbook radii with no spin and at the film's 0.6", () => {
    expect(horizonRadius(SPINS.none)).toBe(2);
    expect(iscoRadius(SPINS.none)).toBeCloseTo(6, 9);
    expect(horizonRadius(SPINS.film)).toBeCloseTo(1.8, 9);
    expect(iscoRadius(SPINS.film)).toBeCloseTo(3.829, 3);
    expect(horizonRadius(SPINS.gargantua)).toBeCloseTo(1, 6);
    expect(iscoRadius(SPINS.gargantua) - 1).toBeCloseTo(3.76e-5, 6);
  });

  it("has an ergosphere that reaches 2 M at the equator and the horizon at the poles", () => {
    expect(ergosphereRadius(SPINS.film, Math.PI / 2)).toBe(2);
    expect(ergosphereRadius(SPINS.film, 0)).toBeCloseTo(horizonRadius(SPINS.film), 9);
    expect(ergosphereRadius(SPINS.none, 0.7)).toBe(2);
  });

  it("agrees with the non-spinning formula when the spin is zero", () => {
    for (const rs of [3, 4.5, 10]) {
      expect(orbitSlowdownKerr(rs * 2, SPINS.none)).toBeCloseTo(orbitSlowdown(rs) ?? 0, 9);
    }
    expect(orbitSlowdownKerr(2.9, SPINS.none)).toBeNull();
  });

  it("gives the film's hour-for-seven-years at Gargantua's innermost stable orbit", () => {
    const slow = orbitSlowdownKerr(iscoRadius(SPINS.gargantua), SPINS.gargantua) ?? 0;
    const film = dilationFactor(7); // 61,362
    expect(slow).toBeGreaterThan(film * 0.999);
    expect(slow).toBeLessThan(film * 1.001);
    // The spins the film did not need: 1.41x with none, 1.76x at 0.6.
    expect(orbitSlowdownKerr(iscoRadius(SPINS.film), SPINS.film)).toBeCloseTo(1.76, 2);
  });

  it("draws a round shadow with no spin and a D at the maximum", () => {
    const round = shadowRim(SPINS.none);
    expect(round.right).toBeCloseTo(Math.sqrt(27), 9);
    expect(round.left).toBeCloseTo(-Math.sqrt(27), 9);
    const d = shadowRim(SPINS.gargantua);
    expect(d.left).toBeCloseTo(-2, 1);
    expect(d.right).toBeCloseTo(7, 1);
    const film = shadowRim(SPINS.film);
    expect(film.left).toBeGreaterThan(round.left);
    expect(film.right).toBeGreaterThan(round.right);
    for (const [x, y] of film.points) expect(Number.isFinite(x) && Number.isFinite(y)).toBe(true);
  });

  it("puts light grazing the horizon of a maximal hole on the shadow's flat edge", () => {
    expect(progradeImpact(iscoRadius(SPINS.gargantua), SPINS.gargantua)).toBeCloseTo(2, 2);
    expect(progradeImpact(6, SPINS.none)).toBeCloseTo(6 / Math.sqrt(1 - 2 / 6), 9);
    expect(progradeImpact(2, SPINS.film)).toBeCloseTo(progradeImpact(2.0001, SPINS.film), 2);
  });

  it("sizes Gargantua's horizon at about Earth's distance from the Sun", () => {
    const km = horizonKm(GARGANTUA_SUNS, SPINS.gargantua);
    expect(km / AU_KM).toBeGreaterThan(0.95);
    expect(km / AU_KM).toBeLessThan(1.02);
  });

  it("makes the tide at a big hole's horizon tiny", () => {
    expect(horizonTideG(GARGANTUA_SUNS)).toBeLessThan(1e-6);
    expect(horizonTideG(10)).toBeGreaterThan(1e7);
    expect(horizonTideG(10) / horizonTideG(1e8)).toBeCloseTo(1e14, -10);
  });
});
