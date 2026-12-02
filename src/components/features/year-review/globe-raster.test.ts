// @vitest-environment node
import { readFileSync } from "node:fs";
import path from "node:path";
import { geoCentroid, geoContains, geoDistance, geoOrthographic } from "d3-geo";
import { describe, expect, it } from "vitest";
import {
  createView,
  packLines,
  packPolygons,
  projectPoint,
  setView,
  traceFill,
  traceStroke,
  type PathSink,
} from "./globe-raster";
import { parseWorldMap, type CountryFeature } from "./world-map";

/*
 * The globe draws with its own matrix projection (globe-raster.ts) instead of
 * d3's geoPath. These tests hold it to d3: same screen position for every
 * point, and the same filled pixels for whole countries, including when a
 * country is cut by the horizon. The India checks at the end are about what is
 * actually painted, not only what the data file contains.
 */

const SIZE = 560;
const GRID = 24;
const RADIUS = (SIZE / 2) * 0.88;

type Point = [number, number];

const loaded = parseWorldMap(
  JSON.parse(readFileSync(path.resolve(process.cwd(), "public/data/world-ind.json"), "utf8"))
);
if (!loaded) throw new Error("world-ind.json did not parse");
const map = loaded;

function country(code: string): CountryFeature {
  const found = map.byCode.get(code);
  if (!found) throw new Error(`no ${code} on the map`);
  return found;
}

class Recorder implements PathSink {
  parts: number[][] = [];
  closed = 0;

  moveTo(x: number, y: number): void {
    this.parts.push([x, y]);
  }

  lineTo(x: number, y: number): void {
    this.parts[this.parts.length - 1]?.push(x, y);
  }

  closePath(): void {
    this.closed += 1;
  }

  /** Even-odd test against every recorded ring, each closed back to its start. */
  contains(px: number, py: number): boolean {
    let inside = false;
    for (const ring of this.parts) {
      const n = ring.length / 2;
      for (let i = 0, j = n - 1; i < n; j = i++) {
        const xi = ring[i * 2] ?? 0;
        const yi = ring[i * 2 + 1] ?? 0;
        const xj = ring[j * 2] ?? 0;
        const yj = ring[j * 2 + 1] ?? 0;
        if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside;
      }
    }
    return inside;
  }
}

function reference(lambda: number, phi: number) {
  return geoOrthographic()
    .clipAngle(90)
    .translate([SIZE / 2, SIZE / 2])
    .scale(RADIUS)
    .rotate([lambda, phi, 0]);
}

function viewFor(lambda: number, phi: number) {
  const view = createView();
  setView(view, lambda, phi, SIZE / 2, SIZE / 2, RADIUS);
  return view;
}

describe("globe-raster: projection matches d3 geoOrthographic", () => {
  it("puts every visible point where d3 does, and hides the same ones", () => {
    let seed = 7;
    const random = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    let visible = 0;
    for (let i = 0; i < 4000; i++) {
      const lambda = random() * 360 - 180;
      const phi = random() * 150 - 75;
      const point: Point = [random() * 360 - 180, random() * 178 - 89];
      const mine = projectPoint(viewFor(lambda, phi), point[0], point[1]);
      const away = geoDistance(point, [-lambda, -phi]);
      if (Math.abs(away - Math.PI / 2) < 1e-6) continue;
      if (away > Math.PI / 2) {
        expect(mine).toBeNull();
        continue;
      }
      const theirs = reference(lambda, phi)(point);
      expect(mine).not.toBeNull();
      expect(theirs).not.toBeNull();
      if (!mine || !theirs) continue;
      expect(Math.abs(mine[0] - theirs[0])).toBeLessThan(1e-6);
      expect(Math.abs(mine[1] - theirs[1])).toBeLessThan(1e-6);
      visible += 1;
    }
    expect(visible).toBeGreaterThan(1000);
  });
});

describe("globe-raster: filled pixels match d3 geoContains", () => {
  // Big, awkward shapes: a polar cap, a country across the antimeridian, an
  // archipelago, and the ones that must not be wrong.
  const codes = ["IN", "RU", "AQ", "US", "ID"];
  const rotations: Point[] = [];
  for (let lambda = -180; lambda < 180; lambda += 60) {
    rotations.push([lambda, -55], [lambda, 0], [lambda, 50]);
  }
  // India right at the limb, several ways round.
  rotations.push([-160, -20], [-165, 5], [10, -25], [5, 15], [-80, 68], [-78, -62]);

  it.each(codes)("%s is painted where d3 says it is, at every rotation", (code) => {
    const feature = country(code);
    const shape = packPolygons([feature.geometry]);
    // d3's test is slow; a point farther from the centroid than any vertex is outside.
    const centroid = geoCentroid(feature);
    let reach = 0;
    const polygons =
      feature.geometry.type === "Polygon"
        ? [feature.geometry.coordinates]
        : feature.geometry.coordinates;
    for (const polygon of polygons) {
      for (const [lon = 0, lat = 0] of polygon[0] ?? []) {
        reach = Math.max(reach, geoDistance(centroid, [lon, lat]));
      }
    }
    let samples = 0;
    let wrong = 0;
    let painted = 0;

    for (const [lambda, phi] of rotations) {
      const recorder = new Recorder();
      traceFill(shape, viewFor(lambda, phi), recorder);
      const projection = reference(lambda, phi);
      for (let gy = 0; gy < GRID; gy++) {
        for (let gx = 0; gx < GRID; gx++) {
          const px = SIZE / 2 + ((gx + 0.5) / GRID - 0.5) * 2 * RADIUS;
          const py = SIZE / 2 + ((gy + 0.5) / GRID - 0.5) * 2 * RADIUS;
          if (Math.hypot(px - SIZE / 2, py - SIZE / 2) > RADIUS - 1.5) continue;
          const lonLat = projection.invert?.([px, py]);
          if (!lonLat) continue;
          const expected =
            geoDistance(centroid, lonLat) <= reach + 1e-9 && geoContains(feature, lonLat);
          const actual = recorder.contains(px, py);
          samples += 1;
          if (actual) painted += 1;
          if (actual !== expected) wrong += 1;
        }
      }
    }
    expect(samples).toBeGreaterThan(8000);
    expect(painted).toBeGreaterThan(0);
    // Edges are straight on screen here and great arcs in d3, so a sample that
    // lands on a border could differ (none did when this was written). Anything
    // structural, such as a wrong limb arc or a flipped ring, would be far past this.
    expect(wrong / samples).toBeLessThan(0.002);
  });

  it("draws nothing for a country on the far side", () => {
    const shape = packPolygons([country("IN").geometry]);
    const recorder = new Recorder();
    // India is centred near 79E 23N; look from the opposite side.
    expect(traceFill(shape, viewFor(101, 23), recorder)).toBe(0);
    expect(recorder.parts).toHaveLength(0);
  });

  it("strokes only the near side of a line", () => {
    const equator: Point[] = [];
    for (let lon = -180; lon <= 180; lon += 5) equator.push([lon, 0]);
    const recorder = new Recorder();
    traceStroke(packLines([equator]), viewFor(0, 0), recorder);
    const xs = recorder.parts.flatMap((part) => part.filter((_, index) => index % 2 === 0));
    expect(Math.min(...xs)).toBeCloseTo(SIZE / 2 - RADIUS, 3);
    expect(Math.max(...xs)).toBeCloseTo(SIZE / 2 + RADIUS, 3);
    for (const part of recorder.parts) {
      for (let i = 1; i < part.length; i += 2) expect(part[i]).toBeCloseTo(SIZE / 2, 6);
    }
  });
});

describe("globe-raster: India as painted", () => {
  const places: Record<string, Point> = {
    Srinagar: [74.8, 34.08],
    Gilgit: [74.31, 35.92],
    Muzaffarabad: [73.47, 34.37],
    "Aksai Chin": [79.5, 35.2],
    Leh: [77.58, 34.15],
    Tawang: [91.86, 27.59],
    Itanagar: [93.61, 27.08],
    "New Delhi": [77.21, 28.61],
  };
  // Facing India, off to each side, and tilted: wherever it is in view.
  const rotations: Point[] = [
    [-79, -23],
    [-79, -34],
    [-40, -10],
    [-120, -30],
    [-85, 20],
    [-60, -60],
  ];

  it.each(rotations)(
    "at rotation [%d, %d] the pixels of J&K, Ladakh and Arunachal are India's",
    (lambda, phi) => {
      const view = viewFor(lambda, phi);
      const india = new Recorder();
      const pakistan = new Recorder();
      const china = new Recorder();
      traceFill(packPolygons([country("IN").geometry]), view, india);
      traceFill(packPolygons([country("PK").geometry]), view, pakistan);
      traceFill(packPolygons([country("CN").geometry]), view, china);

      for (const [name, [lon, lat]] of Object.entries(places)) {
        const pixel = projectPoint(view, lon, lat);
        expect(pixel, `${name} should be in view`).not.toBeNull();
        if (!pixel) continue;
        expect(india.contains(pixel[0], pixel[1]), `${name} painted as India`).toBe(true);
        expect(pakistan.contains(pixel[0], pixel[1]), `${name} painted as Pakistan`).toBe(false);
        expect(china.contains(pixel[0], pixel[1]), `${name} painted as China`).toBe(false);
      }
    }
  );
});
