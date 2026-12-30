/** At every width of the real page: where it sits every letter stays whole, and where it flies it stays in the picture. */
import { describe, expect, it, vi } from "vitest";
import { createRng } from "../kit";
import { B_RING, legPair, LEGS, RINGS } from "./anatomy";
import { groundOf } from "./ground";
import type { Oval } from "./layout";
import { createMoth, type World } from "./moth";
import { newBones, poseBones, poseWings, solveLeg } from "./pose";
import { EYE, eyeX } from "./routes";
import { MAX_WINGS, WING_ROW } from "./stage";
import { len, sub, type V3 } from "./vec";
import { outline, WINGS } from "./wing-shape";

// Long simulations: seconds alone, more with every other test beside them.
vi.setConfig({ testTimeout: 30_000 });

/** Measured on the page of The Silence of the Lambs. */
const PAGES: [number, number, number, number, number, number, boolean, number, number, number[], number, number, number, number][] = [
  [360, 76, 170.5, 208, 30.8, 47, true, 27.5, 315, [272], 172.8, 87.1, 77.4, 97.2],
  [390, 91, 187.4, 208, 30.8, 51, true, 29.5, 341.5, [286], 187.2, 94.3, 83.9, 105.3],
  [768, 32, 332.7, 400, 59.2, 84, false, 121.4, 566, [411], 200, 264.2, 234.8, 294.9],
  [820, 32, 426.3, 400, 59.2, 90, false, 125.4, 576, [409], 165.5, 304.4, 270.6, 339.8],
  [1024, 48, 151.3, 480, 71, 83, false, 120.8, 356, [82, 180, 273], 598, 198.1, 176.1, 221.2],
  [1180, 48, 182.5, 480, 71, 89, false, 124.7, 466, [85, 186, 287, 388], 725.2, 211.6, 188.1, 236.2],
  [1280, 48, 170.5, 480, 71, 86, false, 122.8, 584, [506, 400, 296, 197, 99], 836.3, 206.4, 183.5, 230.4],
  [1440, 48, 230.5, 480, 71, 97, false, 130, 658, [504, 395, 286, 136], 940.8, 232.2, 206.4, 259.2],
  [1920, 48, 338.5, 480, 71, 117, false, 143.2, 715, [469, 290, 134], 1321, 278.6, 247.7, 311],
];
/** Letters as narrow as the title's, with small gaps, a stem or a dot standing out of every fourth one. */
const lettersOf = (width: number, height: number) => Float32Array.from({ length: width }, (_, i) => {
  const x = i / height;
  return x % 0.34 >= 0.28 ? Infinity : x % 1.36 < 0.11 ? 0 : 0.17 * height;
});
const pages = PAGES.map(([width, left, top, w, h, size, phone, roof, right, perches, x, y, rx, ry]) => {
  const ink = { left, top, width: w, height: h };
  const face: Oval = { x, y, rx, ry };
  const tops = lettersOf(w, h);
  const world: World = { ink, size, phone, roof, left: 0.8 * size, right, perches, home: 0, stir: 60, face };
  const eye: V3 = [eyeX(ink), -(top - 0.5 * size), EYE];
  const seen = (p: V3) => {
    const k = eye[2] / (eye[2] - p[2]);
    return { x: eye[0] + (p[0] - eye[0]) * k, y: -(eye[1] + (p[1] - eye[1]) * k) };
  };
  return { width, size, ink, tops, world, eye, seen, ground: groundOf(ink, tops, size) };
});

describe("silk-moth resting places", () => {
  const edges = WINGS.map((s) => outline(s.points, 6));
  it("leaves every letter whole, also with its wings low and with its rings shown", () => {
    for (const { size, ink, tops, world, eye, seen, ground, width } of pages) world.perches.forEach((_, home) => {
      for (const what of ["wait", "pump", "show"]) {
        const m = createMoth({ ...world, home }, ground, createRng(3), true);
        m.jumpTo("wait");
        for (let i = 0; i < 90; i++) m.step(1 / 60, null, false);
        if (what !== "wait") m.jumpTo(what);
        const over = (x: number, y: number) => {
          const top = tops[Math.round(x - ink.left)] ?? Infinity;
          return Number.isFinite(top) ? (y - ink.top - top) / ink.height : -1;
        };
        let [body, wing, foot] = [-1, -1, 0];
        const [bones, wings] = [newBones(), new Float32Array(MAX_WINGS * WING_ROW)];
        for (let i = 0; i < 120; i++) {
          m.step(1 / 60, null, false);
          const p = m.posture();
          poseBones(p, bones);
          RINGS.forEach((r, k) => {
            const b = (B_RING + k) * 12;
            const s = seen([bones[b + 3], bones[b + 7], bones[b + 11]]);
            for (let a = -1.5; a <= 1.5; a += 0.25) body = Math.max(body, over(s.x + Math.sin(a) * r * size, s.y + Math.cos(a) * r * size));
          });
          poseWings(p, eye, wings, 0);
          for (let k = 0; k < 4; k++) for (const q of edges[wings[k * WING_ROW + 12]]) {
            const o = k * WING_ROW;
            const s = seen([0, 1, 2].map((j) => wings[o + j * 4 + 3] + wings[o + j * 4] * q.x + wings[o + j * 4 + 1] * q.y) as V3);
            wing = Math.max(wing, over(s.x, s.y));
          }
          p.feet.forEach((f, k) => {
            const leg = solveLeg(k, p.at, p.axes, size, f);
            foot = Math.max(foot, len(sub(leg.claw, leg.ankle)) / (LEGS[legPair(k)].foot * size));
          });
        }
        expect(body, `body ${width} ${home} ${what}`).toBeLessThan(0.02);
        expect(wing, `wing ${width} ${home} ${what}`).toBeLessThan(what === "show" ? 0.17 : 0.1);
        expect(foot, `feet ${width} ${home} ${what}`).toBeLessThan(1.55);
      }
    });
  });
});

describe("silk-moth routes", () => {
  it("stay inside the hero at every width; a wing tip leaves for a moment at most", () => {
    const wings = new Float32Array(MAX_WINGS * WING_ROW);
    for (const { size, world, eye, seen, ground, width } of pages) for (const go of [1, 2]) {
      let [near, high, long] = [9, -999, 0];
      for (let seed = 1; seed <= 10; seed++) {
        const m = createMoth(world, ground, createRng(seed), true);
        for (let k = 1; k <= go; k++) {
          for (let i = 0; i < 30; i++) m.step(1 / 60, null, false);
          m.knock();
          let out = 0;
          for (let i = 0; i < 480; i++) {
            m.step(1 / 60, null, false);
            if (!m.flying || k < go) continue;
            const p = m.posture();
            const at = seen(p.at);
            near = Math.min(near, at.x / size, (width - at.x) / size);
            high = Math.max(high, -at.y);
            poseWings(p, eye, wings, 0);
            const tips = [0, 1, 2, 3].map((q) => seen([0, 1, 2].map((j) => wings[q * WING_ROW + j * 4 + 3] + wings[q * WING_ROW + j * 4] * 0.95) as V3).x);
            out = tips.some((x) => x < 0 || x > width) ? out + 1 : 0;
            long = Math.max(long, out);
          }
          expect(m.flying).toBe(false);
        }
      }
      expect(near, `body ${width} go ${go}`).toBeGreaterThan(0.6);
      expect(high, `top ${width} go ${go}`).toBeLessThan(0);
      expect(long / 60, `tips ${width} go ${go}`).toBeLessThan(0.3);
    }
  });
});
