// @vitest-environment node
import { readFileSync, statSync } from "node:fs";
import path from "node:path";
import { geoArea, geoContains } from "d3-geo";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import { describe, expect, it } from "vitest";
import { countLevel, oklchToRgb, parseOklch, parseWorldMap, rampColor } from "./world-map";

/*
 * The globe on /year/[year] must draw India as India officially does: all of
 * Jammu and Kashmir, Ladakh including Aksai Chin, and Arunachal Pradesh. This
 * pins the shipped, simplified file. If it fails after a data refresh, simplify
 * less or fix the data prep. Do not loosen an assertion.
 */

const FILE = path.resolve(process.cwd(), "public/data/world-ind.json");

type Point = [number, number];

// [lon, lat]
const INDIA_POINTS: Record<string, Point> = {
  Srinagar: [74.8, 34.08],
  Gilgit: [74.31, 35.92],
  Muzaffarabad: [73.47, 34.37],
  "Aksai Chin": [79.5, 35.2],
  Leh: [77.58, 34.15],
  "Tawang area, Arunachal Pradesh": [91.86, 27.59],
  Itanagar: [93.61, 27.08],
  "New Delhi": [77.21, 28.61],
};

const NOT_PAKISTAN_OR_CHINA: Record<string, Point> = {
  Gilgit: [74.31, 35.92],
  Muzaffarabad: [73.47, 34.37],
  "Aksai Chin": [79.5, 35.2],
  Tawang: [91.86, 27.59],
};

// Every country year-review.ts asks TMDB about must exist on the map.
const REVIEW_COUNTRIES =
  "US IN JP KR GB FR CN ES DE IT BR MX TH ID PH NG CA AU RU TR IR EG ZA AR CO CL SE DK NO FI NL BE PL PT GR IE HK TW VN MY BD PK SA AE IL NZ KE".split(
    " "
  );

const raw: unknown = JSON.parse(readFileSync(FILE, "utf8"));

/** Decoded straight from the file with topojson-client, independent of the app's loader. */
function featureFor(code: string) {
  const topology = raw as Topology<{
    countries: GeometryCollection<{ iso: string; name: string }>;
  }>;
  const collection = feature(topology, topology.objects.countries);
  const matches = collection.features.filter((item) => item.properties.iso === code);
  expect(matches, `exactly one feature for ${code}`).toHaveLength(1);
  const [match] = matches;
  if (!match) throw new Error(`no feature for ${code}`);
  return match;
}

describe("world-ind.json: India's outline", () => {
  const india = featureFor("IN");
  const pakistan = featureFor("PK");
  const china = featureFor("CN");

  it.each(Object.entries(INDIA_POINTS))("India contains %s", (_name, point) => {
    expect(geoContains(india, point)).toBe(true);
  });

  it.each(Object.entries(NOT_PAKISTAN_OR_CHINA))("Pakistan does not contain %s", (_name, point) => {
    expect(geoContains(pakistan, point)).toBe(false);
  });

  it.each(Object.entries(NOT_PAKISTAN_OR_CHINA))("China does not contain %s", (_name, point) => {
    expect(geoContains(china, point)).toBe(false);
  });

  it("no other feature on the map claims any of those points", () => {
    const map = parseWorldMap(raw);
    expect(map).not.toBeNull();
    for (const [name, point] of Object.entries(INDIA_POINTS)) {
      const owners = (map?.countries ?? [])
        .filter((country) => geoContains(country, point))
        .map((country) => country.properties.iso);
      expect(owners, name).toEqual(["IN"]);
    }
  });

  it("is a real outline, not an inverted ring (control points outside India)", () => {
    // A ring wound the wrong way makes d3 treat the rest of the globe as inside.
    expect(geoContains(india, [-0.12, 51.5])).toBe(false); // London
    expect(geoContains(india, [116.4, 39.9])).toBe(false); // Beijing
    expect(geoContains(india, [73.05, 33.69])).toBe(false); // Islamabad
    expect(geoContains(india, [91.1, 29.65])).toBe(false); // Lhasa
    expect(geoContains(pakistan, [73.05, 33.69])).toBe(true);
    expect(geoContains(china, [116.4, 39.9])).toBe(true);
    // Area with the full claimed territory is about 3.29M km2 (0.081 sr).
    const km2 = geoArea(india) * 6371 * 6371;
    expect(km2).toBeGreaterThan(3.2e6);
    expect(km2).toBeLessThan(3.4e6);
  });
});

describe("world-ind.json: file and loader", () => {
  it("stays under the 350 KB budget", () => {
    expect(statSync(FILE).size).toBeLessThan(350 * 1024);
  });

  it("parses through the app's guard with unique two-letter codes", () => {
    const map = parseWorldMap(raw);
    expect(map).not.toBeNull();
    const codes = (map?.countries ?? []).map((c) => c.properties.iso).filter(Boolean);
    expect(new Set(codes).size).toBe(codes.length);
    for (const code of codes) expect(code).toMatch(/^[A-Z]{2}$/);
    expect(map?.borders.type).toBe("MultiLineString");
  });

  it("has every country the year review counts", () => {
    const map = parseWorldMap(raw);
    for (const code of REVIEW_COUNTRIES) expect(map?.byCode.has(code), code).toBe(true);
  });

  it("rejects anything that is not the expected topology", () => {
    expect(parseWorldMap(null)).toBeNull();
    expect(parseWorldMap({ type: "Topology", arcs: [], objects: {} })).toBeNull();
    expect(parseWorldMap({ type: "FeatureCollection", features: [] })).toBeNull();
  });
});

describe("globe colour ramp", () => {
  it("converts the chart blue from oklch to its sRGB value", () => {
    const base = parseOklch("oklch(0.622 0.161 255.1)");
    expect(base).toEqual({ l: 0.622, c: 0.161, h: 255.1 });
    if (!base) return;
    // globals.css documents this token as #3987e5.
    const [r, g, b] = oklchToRgb(base);
    expect(Math.abs(r - 0x39)).toBeLessThanOrEqual(3);
    expect(Math.abs(g - 0x87)).toBeLessThanOrEqual(3);
    expect(Math.abs(b - 0xe5)).toBeLessThanOrEqual(3);
    expect(parseOklch("#3987e5")).toBeNull();
  });

  it("gets lighter as the count rises", () => {
    const base = { l: 0.622, c: 0.161, h: 255.1 };
    const luma = (level: number) => {
      const [r, g, b] = rampColor(base, level);
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    expect(luma(0)).toBeLessThan(luma(0.5));
    expect(luma(0.5)).toBeLessThan(luma(1));
    expect(countLevel(10, 10, 5000)).toBe(0);
    expect(countLevel(5000, 10, 5000)).toBe(1);
    expect(countLevel(200, 10, 5000)).toBeGreaterThan(countLevel(50, 10, 5000));
    // The globe is coloured by cinema releases per country. With the largest
    // count at about 1,300 and the smallest in single figures, a country a
    // fifth the size of the largest must still sit in the upper half of the
    // ramp (a linear scale would put it at 0.2 and leave the map dark).
    expect(countLevel(250, 5, 1300)).toBeGreaterThan(0.6);
    expect(countLevel(40, 5, 1300)).toBeGreaterThan(0.3);
  });
});
