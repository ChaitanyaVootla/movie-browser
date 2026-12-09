import { describe, expect, it } from "vitest";
import { FLAG_EDGE, FLAG_TOP, buildCells, chooseCellSize } from "./cells";
import { EASE_IN_OUT, createPool, spawnFree, spawnPath, stepFlakes, type WindEnv } from "./flakes";
import { canvasRegion, containedBox } from "./layout";
import { segmentLetters, upsampleLetters } from "./letters";
import { createRng, pickHalf, pickHalfByRow, scrollThresholds, snapTimes, sortedByTime } from "./order";
import { SNAP_DEFAULTS, parseSnapParams } from "./params";

/** An RGBA bitmap with filled rectangles: [x0, y0, x1, y1, alpha, luminance]. */
function bitmap(w: number, h: number, rects: readonly (readonly number[])[]): Uint8ClampedArray {
  const data = new Uint8ClampedArray(w * h * 4);
  for (const [x0, y0, x1, y1, a = 255, l = 230] of rects) {
    for (let y = y0; y < y1; y += 1) {
      for (let x = x0; x < x1; x += 1) {
        const p = (y * w + x) * 4;
        data[p] = l;
        data[p + 1] = l;
        data[p + 2] = l;
        data[p + 3] = a;
      }
    }
  }
  return data;
}

describe("parseSnapParams", () => {
  it("defaults to the Infinity War snap", () => {
    expect(parseSnapParams(undefined)).toEqual(SNAP_DEFAULTS);
    expect(parseSnapParams({})).toEqual({ variant: "snap", flakes: 1 });
  });
  it("reads the Endgame variant, loosely", () => {
    expect(parseSnapParams({ variant: "return" }).variant).toBe("return");
    expect(parseSnapParams({ variant: " Return " }).variant).toBe("return");
    expect(parseSnapParams({ variant: "reverse" }).variant).toBe("snap");
    expect(parseSnapParams({ variant: 3 }).variant).toBe("snap");
  });
  it("clamps the flake multiplier and never throws on junk", () => {
    expect(parseSnapParams({ flakes: 9 }).flakes).toBe(1.5);
    expect(parseSnapParams({ flakes: "0.1" }).flakes).toBe(0.5);
    expect(parseSnapParams({ flakes: "abc" }).flakes).toBe(1);
    expect(parseSnapParams({ flakes: NaN }).flakes).toBe(1);
  });
});

describe("segmentLetters", () => {
  it("splits separate shapes into letters, left to right", () => {
    const data = bitmap(60, 20, [
      [40, 2, 50, 18],
      [2, 2, 12, 18],
      [16, 2, 26, 18],
      [28, 2, 38, 18],
    ]);
    const map = segmentLetters(data, 60, 20);
    expect(map.letters).toHaveLength(4);
    expect(map.letters.map((b) => b.x0)).toEqual([2, 16, 28, 40]);
    expect(map.labels[5 * 60 + 5]).toBe(0);
    expect(map.labels[5 * 60 + 45]).toBe(3);
  });

  it("splits letters that touch through a dark outline (the Avengers case)", () => {
    // Four bright faces joined by a dark, opaque band along the bottom.
    const data = bitmap(60, 24, [
      [0, 16, 60, 22, 255, 30],
      [2, 2, 12, 18],
      [16, 2, 26, 18],
      [30, 2, 40, 18],
      [44, 2, 54, 18],
    ]);
    const map = segmentLetters(data, 60, 24);
    expect(map.method).toBe("cores");
    expect(map.letters).toHaveLength(4);
    // The dark band is shared out: its left end goes to the first letter, its right end to the last.
    expect(map.labels[20 * 60 + 1]).toBe(0);
    expect(map.labels[20 * 60 + 58]).toBe(3);
  });

  it("folds a speck into its letter and gives every visible pixel a letter", () => {
    const data = bitmap(60, 20, [
      [2, 2, 12, 18],
      [16, 2, 26, 18],
      [28, 2, 38, 18],
      [40, 2, 50, 18],
      [13, 0, 14, 1], // a one-pixel speck
      [51, 10, 53, 11, 20], // faint glow, below the solid alpha
    ]);
    const map = segmentLetters(data, 60, 20);
    expect(map.letters).toHaveLength(4);
    for (let p = 0; p < 60 * 20; p += 1) if (data[p * 4 + 3] > 0) expect(map.labels[p]).toBeGreaterThanOrEqual(0);
  });

  it("falls back to slices for one solid plate", () => {
    const data = bitmap(60, 20, [[2, 2, 58, 18]]);
    const map = segmentLetters(data, 60, 20);
    expect(map.method).toBe("slices");
    expect(map.letters.length).toBeGreaterThanOrEqual(4);
  });

  it("brings a half-size map to full size without losing a pixel", () => {
    const rects = [
      [4, 4, 24, 36],
      [32, 4, 52, 36],
      [60, 4, 80, 36],
      [88, 4, 108, 36],
    ];
    const big = bitmap(112, 40, rects);
    const small = bitmap(56, 20, rects.map(([a, b, c, d]) => [a / 2, b / 2, c / 2, d / 2]));
    const map = upsampleLetters(segmentLetters(small, 56, 20), 56, 20, big, 112, 40);
    expect(map.letters).toHaveLength(4);
    for (let p = 0; p < 112 * 40; p += 1) if (big[p * 4 + 3] > 0) expect(map.labels[p]).toBeGreaterThanOrEqual(0);
    expect(map.letters[3].x0).toBe(88);
  });
});

describe("cells", () => {
  const data = bitmap(80, 20, [
    [0, 0, 16, 16],
    [20, 0, 36, 16],
    [40, 0, 56, 16],
    [60, 0, 76, 16],
  ]);
  const map = segmentLetters(data, 80, 20);

  it("chooses the finest cell that fits the cap", () => {
    expect(chooseCellSize(map.labels, data, 80, 20, 10000, 2)).toBe(2);
    expect(chooseCellSize(map.labels, data, 80, 20, 80, 2)).toBeGreaterThan(2);
  });

  it("groups cells by letter with depth and open tops", () => {
    expect(map.letters).toHaveLength(4);
    const cells = buildCells(data, 80, 20, map.labels, map.letters.length, 4);
    expect(cells.count).toBeGreaterThan(0);
    for (let k = 0; k < map.letters.length; k += 1) {
      for (let i = cells.start[k]; i < cells.start[k + 1]; i += 1) expect(cells.letter[i]).toBe(k);
    }
    expect(cells.start[map.letters.length]).toBe(cells.count);
    // The first letter's top-left cell: on the edge, top open. Its middle: deeper, top closed.
    const at = (x: number, y: number) => {
      for (let i = 0; i < cells.count; i += 1) if (cells.x[i] === x && cells.y[i] === y && cells.letter[i] === 0) return i;
      return -1;
    };
    const corner = at(0, 0);
    expect(cells.flags[corner] & FLAG_TOP).toBeTruthy();
    expect(cells.flags[corner] & FLAG_EDGE).toBeTruthy();
    const middle = at(4, 4);
    expect(cells.depth[middle]).toBeGreaterThan(0);
    expect(cells.flags[middle] & FLAG_TOP).toBeFalsy();
    expect(cells.a[middle]).toBe(255);
  });
});

describe("order", () => {
  it("pickHalf takes exactly half, whole letters, never all or none", () => {
    const rng = createRng(7);
    for (const n of [2, 3, 8, 9, 19]) {
      for (let t = 0; t < 20; t += 1) {
        const picked = pickHalf(n, rng).reduce((s, v) => s + v, 0);
        expect([Math.floor(n / 2), Math.ceil(n / 2)]).toContain(picked);
        expect(picked).toBeGreaterThan(0);
        expect(picked).toBeLessThan(n);
      }
    }
    expect(pickHalf(1, rng).reduce((s, v) => s + v, 0)).toBe(0);
  });

  it("pickHalfByRow halves the title and the subtitle apart and keeps rules", () => {
    const big = Array.from({ length: 8 }, (_, k) => ({ x0: k * 50, y0: 0, x1: k * 50 + 40, y1: 100 }));
    const small = Array.from({ length: 10 }, (_, k) => ({ x0: k * 30, y0: 110, x1: k * 30 + 20, y1: 140 }));
    const rule = { x0: 0, y0: 105, x1: 400, y1: 108 };
    const boxes = [...big, ...small, rule];
    const rng = createRng(5);
    for (let t = 0; t < 20; t += 1) {
      const mask = pickHalfByRow(boxes, rng);
      expect(mask.slice(0, 8).reduce((s, v) => s + v, 0)).toBe(4);
      expect(mask.slice(8, 18).reduce((s, v) => s + v, 0)).toBe(5);
      expect(mask[18]).toBe(0);
    }
  });

  it("snapTimes covers only the chosen letters, 0..1, left before right", () => {
    const data = bitmap(80, 20, [
      [0, 0, 16, 16],
      [20, 0, 36, 16],
      [40, 0, 56, 16],
      [60, 0, 76, 16],
    ]);
    const map = segmentLetters(data, 80, 20);
    const cells = buildCells(data, 80, 20, map.labels, 4, 4);
    const chosen = Uint8Array.from([1, 0, 0, 1]);
    const times = snapTimes(cells, map.letters, chosen, createRng(3));
    let lo = Infinity;
    let hi = -Infinity;
    const mean = [0, 0, 0, 0];
    const n = [0, 0, 0, 0];
    for (let i = 0; i < cells.count; i += 1) {
      const k = cells.letter[i];
      if (!chosen[k]) {
        expect(times[i]).toBe(Infinity);
        continue;
      }
      lo = Math.min(lo, times[i]);
      hi = Math.max(hi, times[i]);
      mean[k] += times[i];
      n[k] += 1;
    }
    expect(lo).toBeCloseTo(0, 6);
    expect(hi).toBeCloseTo(1, 6);
    expect(mean[0] / n[0]).toBeLessThan(mean[3] / n[3]);
    const order = sortedByTime(times);
    expect(order.length).toBe(n[0] + n[3]);
    for (let j = 1; j < order.length; j += 1) expect(times[order[j]]).toBeGreaterThanOrEqual(times[order[j - 1]]);
  });

  it("scroll thresholds never fire at the very top and stay under 1", () => {
    const data = bitmap(80, 20, [[0, 0, 80, 16]]);
    const labels = new Int32Array(80 * 20).fill(-1);
    for (let p = 0; p < 80 * 16; p += 1) labels[p] = 0;
    const cells = buildCells(data, 80, 20, labels, 1, 4);
    const t = scrollThresholds(cells, 80, 11);
    for (const v of t) {
      expect(v).toBeGreaterThan(0.05);
      expect(v).toBeLessThan(1);
    }
  });
});

describe("layout", () => {
  it("contains the image left-aligned and centred vertically", () => {
    expect(containedBox({ left: 10, top: 20, width: 400, height: 200 }, 500, 100)).toEqual({
      left: 10,
      top: 80,
      width: 400,
      height: 80,
    });
  });

  it("desktop: room above and to the right, ash fades by 0.55 of the hero", () => {
    const r = canvasRegion(
      { width: 1440, height: 540 },
      { left: 60, top: 230, width: 420, height: 150 },
      { left: 0, top: 0, width: 1440, height: 540 },
      false
    );
    expect(r.left).toBeLessThanOrEqual(60);
    expect(r.top).toBe(0);
    expect(r.left + r.width).toBeGreaterThan(1440 * 0.55);
    expect(r.fadeX1).toBeCloseTo(1440 * 0.55, 0);
    expect(r.fadeX0).toBeLessThan(r.fadeX1);
  });

  it("phone: full width, ash leaves by the right edge", () => {
    const r = canvasRegion(
      { width: 390, height: 700 },
      { left: 24, top: 260, width: 300, height: 100 },
      { left: 0, top: 0, width: 390, height: 700 },
      true
    );
    expect(r.left).toBe(0);
    expect(r.width).toBe(390);
    expect(r.fadeX1).toBeGreaterThan(390);
  });
});

describe("flakes", () => {
  const env: WindEnv = { dt: 1 / 60, time: 0, windX: 60, windY: -25, turb: 0, grip: 1, fadeX0: 1e6, fadeX1: 2e6, ashTime: 1 };

  it("free flakes drift up and right with the wind, lose colour, and die", () => {
    const pool = createPool(4);
    spawnFree(pool, 0, 0, 0, 0, 4, 0, 1, 0.1, 1, createRng(1));
    for (let f = 0; f < 30; f += 1) stepFlakes(pool, env);
    expect(pool.x[0]).toBeGreaterThan(0);
    expect(pool.y[0]).toBeLessThan(0);
    expect(pool.ashNow[0]).toBeGreaterThan(0.1);
    for (let f = 0; f < 60; f += 1) stepFlakes(pool, env);
    expect(pool.count).toBe(0);
  });

  it("path flakes always come home and report their cell", () => {
    const pool = createPool(4);
    spawnPath(
      pool,
      { x0: 10, y0: 10, cx: 30, cy: -30, x1: 10, y1: 10, delay: 0.1, duration: 0.5, ease: EASE_IN_OUT, wobble: 2 },
      4,
      0,
      0.2,
      0.2,
      createRng(2),
      42
    );
    stepFlakes(pool, env);
    expect(pool.alpha[0]).toBe(0); // still waiting for its delay
    let landed = -1;
    for (let f = 0; f < 60 && pool.count; f += 1) {
      stepFlakes(pool, env);
      if (pool.landedCount) landed = pool.landed[0];
    }
    expect(landed).toBe(42);
    expect(pool.count).toBe(0);
  });

  it("refuses new flakes when full", () => {
    const pool = createPool(1);
    const rng = createRng(3);
    expect(spawnFree(pool, 0, 0, 0, 0, 4, 0, 1, 0, 1, rng)).toBe(0);
    expect(spawnFree(pool, 0, 0, 0, 0, 4, 0, 1, 0, 1, rng)).toBe(-1);
  });
});
