import { describe, expect, it } from "vitest";
import type { SurfaceScene } from "../kit/surface";
import { between } from "./cape";
import { CORNER, cutOf, hemAt, netOf } from "./cut";

const none = { left: 0, top: 0, width: 0, height: 0 };
const scene = (width: number, height: number, left: number, wide: number, phone = false): SurfaceScene => ({ width, height, phone, ink: none, texts: [], still: { left, top: 0, width: wide, height: (wide * 9) / 16 }, people: [], corner: { x: 0, y: 0 } });
const LAYOUTS = [
  ["1440", scene(1440, 540, 480, 960)],
  ["1920", scene(1920, 564, 917, 1003)],
  ["2560", scene(2560, 750, 1227, 1333)],
  ["1024", scene(1024, 461, 204, 820)],
  ["tablet", scene(820, 708, -263, 1259)],
  ["phone", scene(390, 413, 0, 390, true)],
] as const;
const [NU, NV] = [81, 41];

describe.each(LAYOUTS)("the cape as one cloth, %s", (_name, s) => {
  const cut = cutOf(s);
  const net = netOf(cut, s, NU, NV);
  const corner = (i: number, j: number) => net.subarray((j * NU + i) * CORNER, (j * NU + i + 1) * CORNER);
  const k = 1280 / s.still.width;

  it("has a place everywhere", () => {
    expect(net.every(Number.isFinite)).toBe(true);
    expect(cut.seam).toBeGreaterThan(0.1);
    expect(cut.seam).toBeLessThan(0.7);
    expect(cut.long).toBeGreaterThan(s.phone ? 400 : 500);
  });

  it("lies on the still's own cape to the pixel, up to where the still's part ends", () => {
    for (let i = 0; i / (NU - 1) <= cut.seam; i++) for (let j = 0; j < NV; j++) {
      const [, , beyond, x, y, fx, fy] = corner(i, j);
      expect(beyond).toBe(0);
      expect(fx).toBeCloseTo(x, 3);
      // Only under the corner of the hem does it show something else than what lies there: cape instead of sky.
      if ((x - s.still.left) * k > 125) expect(fy).toBeCloseTo(y, 3);
      else expect(fy).toBeLessThanOrEqual(y + 0.01);
    }
  });

  it("carries on what is cape, never the sky under the hem", () => {
    for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) {
      const [, , beyond, , , fx, fy] = corner(i, j);
      if (beyond > 0) expect(((fy - s.still.top) / s.still.height) * 720).toBeLessThan(hemAt((fx - s.still.left) * k));
    }
  });

  it("runs on without a kink or a jump where the still's part ends", () => {
    const step = 0.004;
    for (const q of [0, 0.2, 0.4, 0.6, 0.8, 1]) {
      const [a, b, c] = [-1, 0, 1].map((n) => cut.rest(cut.seam + n * step, q));
      const [one, two] = [Math.atan2(b[1] - a[1], b[0] - a[0]), Math.atan2(c[1] - b[1], c[0] - b[0])];
      const turn = Math.abs(Math.atan2(Math.sin(two - one), Math.cos(two - one)));
      expect(turn).toBeLessThan(0.12);
      expect(Math.hypot(b[0] - a[0], b[1] - a[1])).toBeLessThan(12);
    }
  });

  it.runIf(s.phone)("comes home from below on phones, never across him", () => {
    const { hang, home } = cut;
    if (!hang) throw new Error("phones need the hanging pose");
    for (let t = 0; t <= 1; t += 0.1) {
      const { low } = between(hang, home, t);
      // The free part of the hem stays under the line it has at rest, and left of him while it is over the picture.
      low.slice(3).forEach(([x, y], i) => expect(y >= home.low[i + 3][1] - 1 || x < 0.4 * s.width).toBe(true));
    }
  });

  it("holds his shoulder in every pose", () => {
    for (const pose of [cut.up, cut.gone, ...(cut.hang ? [cut.hang] : [])]) {
      expect(Math.hypot(pose.low[0][0] - cut.home.low[0][0], pose.low[0][1] - cut.home.low[0][1])).toBeLessThan(0.01);
      expect(pose.top[0][0]).toBeCloseTo(cut.home.top[0][0], 3);
    }
  });
});
