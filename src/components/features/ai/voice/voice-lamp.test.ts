import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, it, expect } from "vitest";
import { AISparkIcon } from "../ai-icon";
import { CUE_SPARK_CENTER, CUE_SPARK_DIAGONAL_OPACITY, CUE_SPARK_RAYS, CUE_SPARK_REACH } from "../cue-spark";
import { rayLevels, rayMatrix, rayStretch, VoiceLamp } from "./voice-lamp";

/** Every `<path>` in a server-rendered SVG, with its d / data-ray / opacity attributes. */
function paths(html: string) {
  return [...html.matchAll(/<path\b[^>]*>/g)].map(([tag]) => ({
    d: /\sd="([^"]*)"/.exec(tag)?.[1],
    ray: /\sdata-ray="(\d+)"/.exec(tag)?.[1],
    opacity: /\sopacity="([^"]*)"/.exec(tag)?.[1] ?? /opacity:\s*([\d.]+)/.exec(tag)?.[1],
  }));
}

function apply(m: readonly number[], x: number, y: number): [number, number] {
  const [a, b, c, d, e, f] = m;
  return [a * x + c * y + e, b * x + d * y + f];
}

/** A ray's tip in icon units: `reach` out from the centre along `angle`. */
function tip(angle: number, reach = CUE_SPARK_REACH): [number, number] {
  const r = (angle * Math.PI) / 180;
  return [CUE_SPARK_CENTER + reach * Math.sin(r), CUE_SPARK_CENTER - reach * Math.cos(r)];
}

describe("the voice star is Cue's icon", () => {
  const lampHtml = renderToStaticMarkup(
    createElement(VoiceLamp, { size: 168, phase: "listening", layout: "hero", pressLabel: "x" })
  );

  it("contains the AISparkIcon markup itself (the same component, not a copy)", () => {
    // The icon at the size the lamp uses: 0.8 of the 168px box.
    const icon = renderToStaticMarkup(createElement(AISparkIcon, { size: 134, animated: false }));
    expect(lampHtml).toContain(icon);
    // And it is the only graphic: one svg, nothing drawn around it.
    expect(lampHtml.match(/<svg\b/g)).toHaveLength(1);
  });

  it("the icon's paths are the shared spark, one per ray, diagonals at the icon's opacity", () => {
    const lamp = paths(lampHtml);
    expect(lamp).toHaveLength(CUE_SPARK_RAYS.length);
    for (const p of lamp) {
      const ray = CUE_SPARK_RAYS[Number(p.ray)];
      expect(p.d).toBe(ray.d);
      expect(p.opacity).toBe(ray.kind === "diagonal" ? String(CUE_SPARK_DIAGONAL_OPACITY) : undefined);
    }
    expect(new Set(lamp.map((p) => p.ray)).size).toBe(CUE_SPARK_RAYS.length);
  });

  it("draws no glow, halo or beam", () => {
    expect(lampHtml).not.toMatch(/halo|core|beam|gradient|filter/i);
  });

  it("every ray's tip lies at the reach along its declared axis", () => {
    for (const ray of CUE_SPARK_RAYS) {
      const [x, y] = tip(ray.angle);
      const start = /^M([\d.]+) ([\d.]+)/.exec(ray.d);
      expect(Number(start?.[1])).toBeCloseTo(x, 1);
      expect(Number(start?.[2])).toBeCloseTo(y, 1);
    }
  });
});

describe("ray stretch", () => {
  it("at rest the transform is the identity, so the star is the icon", () => {
    for (const ray of CUE_SPARK_RAYS) {
      rayMatrix(ray.angle, rayStretch(0)).forEach((v, i) => expect(v).toBeCloseTo([1, 0, 0, 1, 0, 0][i], 9));
    }
  });

  it("a louder level lengthens a ray along its own axis, from the centre", () => {
    for (const ray of CUE_SPARK_RAYS) {
      const [tx, ty] = tip(ray.angle);
      const quiet = apply(rayMatrix(ray.angle, rayStretch(0.1)), tx, ty);
      const loud = apply(rayMatrix(ray.angle, rayStretch(0.9)), tx, ty);
      const dist = ([x, y]: [number, number]) => Math.hypot(x - CUE_SPARK_CENTER, y - CUE_SPARK_CENTER);
      expect(dist(loud)).toBeGreaterThan(dist(quiet) + 2);
      // Still on the ray's axis: the tip moved straight outward.
      const [ex, ey] = tip(ray.angle, dist(loud));
      expect(loud[0]).toBeCloseTo(ex, 6);
      expect(loud[1]).toBeCloseTo(ey, 6);
      // The centre (the ray's base) stays put.
      const c = apply(rayMatrix(ray.angle, rayStretch(0.9)), CUE_SPARK_CENTER, CUE_SPARK_CENTER);
      expect(c[0]).toBeCloseTo(CUE_SPARK_CENTER, 9);
      expect(c[1]).toBeCloseTo(CUE_SPARK_CENTER, 9);
    }
  });

  it("keeps the ray's width: a point beside the axis moves only along it", () => {
    // Cardinal up ray: x is across the ray, so x must not change.
    const [x] = apply(rayMatrix(0, rayStretch(1)), 13, 8);
    expect(x).toBeCloseTo(13, 9);
  });

  it("full speech is clearly longer but bounded (about 1.45x)", () => {
    expect(rayStretch(0.8)).toBeGreaterThan(1.4);
    expect(rayStretch(0.8)).toBeLessThan(1.5);
    expect(rayStretch(5)).toBe(rayStretch(1));
  });
});

describe("rayLevels", () => {
  it("each ray reads the voice from a different moment, so speech ripples round the star", () => {
    const history = new Array<number>(24).fill(0);
    history[0] = 1; // a burst right now
    const now = rayLevels("hearing", history, 0);
    expect(now[0]).toBeGreaterThan(0.5);
    expect(now[1]).toBeLessThan(0.2);
    history.unshift(0); // three frames later the burst has reached ray 1
    history.unshift(0);
    history.unshift(0);
    const later = rayLevels("hearing", history, 0);
    expect(later[1]).toBeGreaterThan(0.5);
    expect(later[0]).toBeLessThan(0.2);
  });

  it("breathes at rest instead of freezing", () => {
    const silent = new Array<number>(24).fill(0);
    const a = rayLevels("listening", silent, 0);
    const b = rayLevels("listening", silent, 1);
    expect(a.every((l) => l > 0)).toBe(true);
    expect(a).not.toEqual(b);
  });

  it("while thinking, a pulse chases around the rays whatever the mic does", () => {
    const loud = new Array<number>(24).fill(1);
    const levels = rayLevels("thinking", loud, 0.3);
    const peak = levels.indexOf(Math.max(...levels));
    const later = rayLevels("thinking", loud, 0.45);
    expect(later.indexOf(Math.max(...later))).not.toBe(peak);
  });
});
