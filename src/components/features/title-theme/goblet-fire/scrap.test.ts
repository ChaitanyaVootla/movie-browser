import { describe, expect, it } from "vitest";
import { mulberry32 } from "./flame";
import {
  renderScrap,
  SCRAP_LIFE,
  SCRAP_TOTAL,
  scrapDone,
  scrapField,
  scrapFront,
  scrapPose,
  stepScrap,
  throwScrap,
} from "./scrap";

/** A plain rectangle of paper with a 2px transparent margin. */
function paper(w: number, h: number): Uint8ClampedArray {
  const a = new Uint8ClampedArray(w * h * 4);
  for (let y = 2; y < h - 2; y++) {
    for (let x = 2; x < w - 2; x++) {
      const o = (y * w + x) * 4;
      a[o] = 220;
      a[o + 1] = 200;
      a[o + 2] = 160;
      a[o + 3] = 255;
    }
  }
  return a;
}

describe("scrap flight", () => {
  it("is thrown up, arcs, and flutters down near the landing spot", () => {
    const rng = mulberry32(4);
    const f = throwScrap(300, 200, 86, { x: 560, y: 360 }, 30, rng, 0);
    let minY = f.y;
    let now = 0;
    const xs: number[] = [];
    while (now < SCRAP_LIFE.burn + SCRAP_LIFE.out) {
      now += 1 / 60;
      stepScrap(f, 1 / 60);
      const p = scrapPose(f, now);
      minY = Math.min(minY, p.y);
      xs.push(p.x);
    }
    expect(minY).toBeLessThan(200 - 60); // it rises well above where it left the fire
    expect(Math.abs(f.x - 560)).toBeLessThan(80); // beside the title
    expect(f.y).toBeGreaterThan(220); // and has come down
    expect(f.y).toBeLessThan(420);
    // Smooth: no jump of more than ~a scrap width a frame.
    for (let i = 1; i < xs.length; i++) expect(Math.abs(xs[i] - xs[i - 1])).toBeLessThan(30);
  });

  it("goes out, darkens and fades, then is done", () => {
    const f = throwScrap(0, 0, 80, { x: 100, y: 100 }, 30, mulberry32(1), 0);
    expect(scrapPose(f, 0.1).heat).toBeGreaterThan(0);
    expect(scrapPose(f, SCRAP_LIFE.burn + SCRAP_LIFE.out).heat).toBe(0);
    expect(scrapPose(f, SCRAP_LIFE.burn + SCRAP_LIFE.out).dark).toBe(1);
    expect(scrapPose(f, SCRAP_TOTAL).alpha).toBe(0);
    expect(scrapDone(f, SCRAP_TOTAL)).toBe(true);
    expect(scrapDone(f, 1)).toBe(false);
  });
});

describe("scrap burn", () => {
  it("burns from the edges inward and leaves a core", () => {
    const w = 60;
    const h = 44;
    const art = paper(w, h);
    const field = scrapField(art, w, h, 3);
    const out = new Uint8ClampedArray(art);
    const at = (buf: Uint8ClampedArray, x: number, y: number) => buf[(y * w + x) * 4 + 3];
    // Early: an edge pixel is touched (char or line), the centre is still paper.
    renderScrap(out, art, field, scrapFront(0.35, field), 1, 0, 0);
    const edgeChanged = out[(4 * w + 4) * 4] !== 220 || at(out, 4, 4) === 0;
    expect(edgeChanged).toBe(true);
    expect(at(out, 30, 22)).toBe(255);
    expect(out[(22 * w + 30) * 4]).toBeGreaterThan(100);
    // At the end: the edges are gone, something remains in the middle.
    renderScrap(out, art, field, scrapFront(1, field), 0, 1, 0);
    expect(at(out, 3, 3)).toBe(0);
    let left = 0;
    for (let i = 3; i < out.length; i += 4) if (out[i] > 0) left++;
    expect(left).toBeGreaterThan(20);
    expect(left).toBeLessThan(w * h * 0.6);
  });

  it("reports the glowing line while it burns", () => {
    const w = 40;
    const h = 30;
    const art = paper(w, h);
    const field = scrapField(art, w, h, 9);
    const out = new Uint8ClampedArray(art);
    const g = renderScrap(out, art, field, scrapFront(0.4, field), 1, 0, 0.5);
    expect(g.amount).toBeGreaterThan(0);
    expect(g.x).toBeGreaterThanOrEqual(0);
    expect(g.x).toBeLessThan(w);
  });
});
