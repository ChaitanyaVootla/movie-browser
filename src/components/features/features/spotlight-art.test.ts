/**
 * The pre-composed knockout walls: the pure layout and filters the composer uses,
 * and that the committed images are in step with the snapshot (same images, same
 * word, files on disk). A failure here means: run
 *   npx tsx scripts/compose-spotlight-art.ts
 */
import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { FEATURE_PREVIEWS } from "@/lib/features/links.generated";
import { FEATURES } from "@/lib/features/registry";
import { SPOTLIGHT_ART } from "@/lib/features/spotlight-art.generated";
import {
  ART_HEIGHT_1X,
  artKey,
  artPath,
  artSlug,
  filterRgb,
  knockoutFor,
  multiplyPrepWash,
  prepFaceFilter,
  prepKnockout,
  prepWashAt,
  wallSize,
  wallTiles,
  yearKnockout,
  yearStillFilter,
} from "./spotlight-art";

describe("wall layout", () => {
  it("year: a 4 x 2 sheet filled column by column, covering the wall exactly", () => {
    const tiles = wallTiles("year", 8, 625, 288);
    expect(tiles.map((tile) => [tile.left, tile.top])).toEqual([
      [0, 0],
      [0, 144],
      [156, 0],
      [156, 144],
      [313, 0],
      [313, 144],
      [469, 0],
      [469, 144],
    ]);
    const area = tiles.reduce((sum, tile) => sum + tile.width * tile.height, 0);
    expect(area).toBe(625 * 288);
  });

  it("year: missing stills leave their cells to the wall colour", () => {
    expect(wallTiles("year", 3, 400, 200)).toHaveLength(3);
    expect(wallTiles("year", 20, 400, 200)).toHaveLength(8);
  });

  it("prep: one row of equal columns, one per face, at most twelve", () => {
    const tiles = wallTiles("prep", 12, 1404, 288);
    expect(tiles).toHaveLength(12);
    expect(tiles.reduce((sum, tile) => sum + tile.width, 0)).toBe(1404);
    expect(new Set(tiles.map((tile) => tile.height))).toEqual(new Set([288]));
    expect(wallTiles("prep", 5, 500, 100).map((tile) => tile.width)).toEqual([
      100, 100, 100, 100, 100,
    ]);
    expect(wallTiles("prep", 0, 500, 100)).toEqual([]);
  });

  it("the image has the art's own shape (the word's width over the plate's height)", () => {
    const spec = yearKnockout(2026);
    const { width, height } = wallSize(spec, ART_HEIGHT_1X);
    expect(height).toBe(144);
    expect(width / height).toBeCloseTo(spec.word.width / spec.height, 2);
  });
});

describe("CSS filters", () => {
  it("year still: brightness, then contrast, then saturate, each clamped", () => {
    expect(yearStillFilter([0, 0, 0]).map((v) => +v.toFixed(3))).toEqual([0.04, 0.04, 0.04]);
    // contrast(0.92) pulls white in to 0.96.
    for (const channel of yearStillFilter([1, 1, 1])) expect(channel).toBeCloseTo(0.96, 6);
    // A grey stays grey under saturate.
    const [r, g, b] = yearStillFilter([0.5, 0.5, 0.5]);
    expect(r).toBeCloseTo(g, 6);
    expect(g).toBeCloseTo(b, 6);
    expect(r).toBeCloseTo((0.5 * 1.28 - 0.5) * 0.92 + 0.5, 6);
  });

  it("prep face: grayscale with Rec. 709 weights, then contrast, then brightness", () => {
    const [r, g, b] = prepFaceFilter([1, 0, 0]);
    expect(r).toBe(g);
    expect(g).toBe(b);
    expect(r).toBeCloseTo(((0.2126 - 0.5) * 1.02 + 0.5) * 1.6, 6);
    expect(prepFaceFilter([1, 1, 1])).toEqual([1, 1, 1]);
  });

  it("filterRgb works on packed 8-bit RGB in place", () => {
    const data = new Uint8Array([0, 0, 0, 255, 255, 255]);
    filterRgb(data, prepFaceFilter);
    expect([...data]).toEqual([0, 0, 0, 255, 255, 255]);
  });

  it("the prep wash runs through its three stops and multiplies", () => {
    expect(prepWashAt(0)).toEqual([0xa4, 0xf2, 0xc3]);
    expect(prepWashAt(0.45)).toEqual([0x39, 0xb5, 0x6a]);
    expect(prepWashAt(1)).toEqual([0x14, 0x61, 0x3a]);
    const white = new Uint8Array(1 * 2 * 3).fill(255);
    multiplyPrepWash(white, 1, 2);
    // Row centres at 0.25 and 0.75: lighter on top, darker below.
    expect(white[1] ?? 0).toBeGreaterThan(white[4] ?? 0);
    const black = new Uint8Array(3);
    multiplyPrepWash(black, 1, 1);
    expect([...black]).toEqual([0, 0, 0]);
  });
});

describe("keys and paths", () => {
  it("the key follows the images the wall uses, the word and nothing else", () => {
    const spec = prepKnockout("Doomsday");
    const faces = Array.from({ length: 14 }, (_, index) => `/f${index}.jpg`);
    expect(artKey(spec, faces)).toMatch(/^[0-9a-f]{8}$/);
    // Faces past the twelfth are not in the wall.
    expect(artKey(spec, faces)).toBe(artKey(spec, faces.slice(0, 12)));
    expect(artKey(spec, faces)).not.toBe(artKey(spec, faces.slice(1)));
    expect(artKey(yearKnockout(2026), faces)).not.toBe(artKey(yearKnockout(2025), faces));
  });

  it("paths live under /images/spotlight (cached by the /images rule)", () => {
    expect(artSlug("universe:avengers-doomsday")).toBe("universe-avengers-doomsday");
    expect(artPath("year:2026", "0123abcd", 2)).toBe(
      "/images/spotlight/year-2026.0123abcd@2x.webp"
    );
  });
});

describe("the committed walls are in step with the snapshot", () => {
  const knockouts = FEATURES.flatMap((feature) => {
    const spec = knockoutFor(feature);
    return spec ? [{ feature, spec }] : [];
  });

  it("covers the year pages and the prep page, and only them", () => {
    expect(knockouts.map(({ feature }) => feature.id).sort()).toEqual(
      FEATURES.filter((feature) => (FEATURE_PREVIEWS[feature.id]?.images.length ?? 0) > 0)
        .map((feature) => feature.id)
        .sort()
    );
    expect(Object.keys(SPOTLIGHT_ART).sort()).toEqual(
      knockouts.map(({ feature }) => feature.id).sort()
    );
  });

  it.each(knockouts.map(({ feature, spec }) => [feature.id, spec] as const))(
    "%s: key matches the snapshot's images, files exist, size is the art's shape",
    (id, spec) => {
      const art = SPOTLIGHT_ART[id];
      expect(art, `${id}: no composed wall`).toBeDefined();
      if (!art) return;
      expect(art.key, `${id}: wall is stale`).toBe(
        artKey(spec, FEATURE_PREVIEWS[id]?.images ?? [])
      );
      expect(art).toMatchObject(wallSize(spec, ART_HEIGHT_1X));
      for (const scale of [1, 2] as const) {
        expect(
          existsSync(join(process.cwd(), "public", artPath(id, art.key, scale))),
          `${id} @${scale}x`
        ).toBe(true);
      }
    }
  );
});
