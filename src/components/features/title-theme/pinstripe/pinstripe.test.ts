import { describe, expect, it } from "vitest";
import { createRng, type Rect } from "../kit";
import { homeOf } from "./needle";
import { parsePinstripeParams, PINSTRIPE_DEFAULTS } from "./params";
import { Play } from "./play";
import { Ripple } from "./ripple";
import { LINE, PULL, STRAND } from "./scene";
import { holeOf, lastHole, measureFor, Path, stitchesIn } from "./seam";
import { shotAt, shotDone, slugOf, stepShot, turnOf } from "./shots";
import { depthsOf, distances } from "./silk";
import { beyond, HIM, moveOf, stageOf, type Measured } from "./stage";

const rect = (left: number, top: number, width: number, height: number): Rect => ({ left, top, width, height });
const desk = (width: number, height: number): Measured => {
  const box = rect(width - height * 1.78, 0, height * 1.78, height);
  return { width, height, phone: false, box, logo: rect(48, height * 0.225, 500, 180), rows: [rect(62, height * 0.62, 496, 22), rect(48, height * 0.78, 314, 30), rect(48, height * 0.87, 189, 40)] };
};
const PHONE: Measured = { width: 390, height: 487, phone: true, box: rect(0, 0, 390, 219), logo: rect(48, 187, 294, 104), rows: [rect(30, 300, 316, 40), rect(38, 374, 314, 30), rect(100, 414, 190, 40)] };
const run = (p: Play, seconds: number, each?: () => void) => {
  for (let t = 0; t < seconds; t += 1 / 60) {
    if (p.lively) p.step(1 / 60);
    each?.();
  }
};
const drawn = (p: Play, at: [number, number], to: [number, number]) => {
  p.press(...at);
  for (let k = 1; k <= 20; k++) {
    p.drag(at[0] + ((to[0] - at[0]) * k) / 20, at[1] + ((to[1] - at[1]) * k) / 20, 900, 0);
    p.step(1 / 60);
  }
  p.release();
};

describe("where the cloth lies", () => {
  for (const [w, h] of [[1920, 648], [1440, 540], [1280, 540], [1100, 480]] as const) {
    it(`carries title and text and leaves him alone at ${w}`, () => {
      const m = desk(w, h);
      const s = stageOf(m);
      expect(s.side).toBe(true);
      for (const r of [m.logo, ...m.rows]) for (const y of [r.top, r.top + r.height]) expect(beyond(s, r.left + r.width, y)).toBeLessThan(-30);
      const sleeve = s.photo.left + HIM.left * s.photo.scale;
      expect(sleeve).toBeGreaterThan(s.end[0] + s.end[1] * h * 0.75 + s.end[2] * (h * 0.75) ** 2);
      expect(s.photo.left + HIM.right * s.photo.scale).toBeLessThan(w);
      // The picture reaches from under the cloth to the window's end.
      expect(beyond(s, s.photo.left, 0)).toBeLessThan(0);
      expect(s.photo.left + 1280 * s.photo.scale).toBeGreaterThanOrEqual(w - 1);
      expect(s.free.width).toBeGreaterThan(120);
    });
  }
  it("ends above the title and below his face on a phone", () => {
    const s = stageOf(PHONE);
    expect(s.side).toBe(false);
    for (const x of [0, 195, 390]) {
      expect(beyond(s, x, PHONE.logo.top)).toBeLessThan(-6);
      expect(beyond(s, x, s.photo.top + HIM.chin * s.photo.scale)).toBeGreaterThan(20);
    }
    expect(s.photo.left).toBeLessThanOrEqual(0);
    expect(s.photo.left + 1280 * s.photo.scale).toBeGreaterThanOrEqual(390);
    expect(moveOf(s, PHONE.box)).toContain("scale");
  });
  it("keeps the needle on the cloth and off the title", () => {
    for (const m of [desk(1440, 540), desk(1920, 648), PHONE]) {
      const s = stageOf(m);
      const h = homeOf(s);
      expect(beyond(s, h.x, h.y)).toBeLessThan(0);
      expect(h.x).toBeGreaterThan(m.logo.left + m.logo.width);
    }
  });
});

describe("silk", () => {
  it("measures how deep a point lies", () => {
    const [w, h] = [20, 9];
    const alpha = Array.from({ length: w * h }, (_, i) => (i % w >= 5 && i % w < 15 ? 255 : 0));
    const inside = distances(alpha, w, h, true);
    expect(inside[4 * w + 5]).toBeCloseTo(1);
    expect(inside[4 * w + 9]).toBeCloseTo(5);
    const both = depthsOf(alpha, w, h, 1);
    expect(both[(4 * w + 9) * 2]).toBeGreaterThan(both[(4 * w + 6) * 2]);
    expect(both[(4 * w + 9) * 2 + 1]).toBe(0);
    expect(both[4 * w * 2 + 1]).toBeGreaterThan(0);
  });
});

describe("a seam", () => {
  it("has even points and goes straight on beyond its ends", () => {
    const p = Path.of([{ x: 0, y: 0 }, { x: 103, y: 0 }]);
    expect(p.length).toBe(100);
    expect(p.at(50)).toMatchObject({ x: 50, y: 0, tx: 1, ty: 0 });
    expect(p.at(-10).x).toBeCloseTo(-10);
    expect(p.at(110).x).toBeCloseTo(110);
  });
  it("ends with a whole stitch", () => {
    const m = measureFor(1);
    for (const l of [40, 133, 400]) {
      const last = lastHole(m, l);
      expect(last).toBeLessThanOrEqual(l + 0.01);
      expect(last).toBeCloseTo(holeOf(m, stitchesIn(m, l) - 1) + m.stitch);
    }
  });
});

describe("the cloth", () => {
  it("swings and comes to rest", () => {
    const r = new Ripple(0, 0, 12, 60, 40);
    r.knock(300, 200, 40, -900);
    r.ring(300, 200, 74, 30, 1100);
    let most = 0;
    for (let k = 0; k < 60; k++) {
      r.step(1 / 60);
      most = Math.max(most, ...r.z.map(Math.abs));
    }
    expect(most).toBeGreaterThan(5);
    expect(most).toBeLessThan(140);
    for (let k = 0; k < 600; k++) r.step(1 / 60);
    expect(r.calm).toBe(true);
    expect(Math.max(...r.z)).toBe(0);
  });
});

describe("a shot", () => {
  it("strikes, is held, drops and is gone", () => {
    const s = shotAt(400, 300, 0, true, createRng(1));
    const seen: string[] = [];
    for (let k = 0; k < 900 && !shotDone(s); k++) {
      const r = stepShot(s, 1 / 60, 1, 540);
      if (r.hit) seen.push("hit");
      if (r.thrown) seen.push("thrown");
    }
    expect(seen).toEqual(["hit", "thrown"]);
    expect(shotDone(s)).toBe(true);
    expect(slugOf(s, 1)).toBeNull();
  });
  it("turns without stretching", () => {
    const m = turnOf([0.4, -1.1, 2.3]);
    for (const k of [0, 3, 6]) expect(Math.hypot(m[k], m[k + 1], m[k + 2])).toBeCloseTo(1);
    expect(m[0] * m[3] + m[1] * m[4] + m[2] * m[5]).toBeCloseTo(0);
  });
});

describe("the play", () => {
  const fresh = (m = desk(1440, 540)) => {
    const p = new Play(stageOf(m), createRng(4));
    p.begin();
    run(p, 6);
    return p;
  };
  it("sews its own line and rests", () => {
    for (const m of [desk(1440, 540), PHONE]) {
      const p = fresh(m);
      expect(p.seams).toHaveLength(1);
      expect(p.needle.mode).toBe("rest");
      expect(p.lively).toBe(false);
      expect(p.picture.strandCount).toBeGreaterThan(20);
      for (const [list, n] of [[p.picture.strands, p.picture.strandCount * STRAND], [p.picture.pulls, p.picture.pullCount * PULL], [p.picture.lines, p.picture.lineCount * LINE]] as const) for (let i = 0; i < n; i++) expect(Number.isFinite(list[i])).toBe(true);
    }
  });
  it("sews what a hand draws, and clears the title again within two seconds", () => {
    const p = fresh();
    drawn(p, [420, 480], [600, 440]);
    expect(p.seams).toHaveLength(2);
    run(p, 5);
    expect(p.seams).toHaveLength(2);
    drawn(p, [100, 170], [500, 170]);
    run(p, 2.6);
    expect(p.seams).toHaveLength(2);
    run(p, 5);
    expect(p.lively).toBe(false);
  });
  it("threads the needle to the seam that stays", () => {
    const p = fresh(PHONE);
    const strands = p.picture.strandCount;
    drawn(p, [60, 340], [330, 350]);
    run(p, 9);
    expect(p.seams).toHaveLength(1);
    expect(p.picture.strandCount).toBe(strands);
    expect(p.lively).toBe(false);
  });
  it("keeps at most three seams and takes a wild hand", () => {
    const p = fresh();
    for (let k = 0; k < 6; k++) drawn(p, [390 + k * 12, 400 + k * 14], [600, 470 - k * 9]);
    drawn(p, [1200, 300], [300, 60]);
    run(p, 12);
    expect(p.seams.length).toBeLessThanOrEqual(3);
    expect(p.lively).toBe(false);
  });
  it("pulls tight, then opens and sews again, then stops shots", () => {
    const p = fresh();
    p.poke(500, 470);
    let most = 0;
    run(p, 4, () => (most = Math.max(most, p.seams[0].gather.x)));
    expect(most).toBeGreaterThan(0.9);
    p.poke(500, 470);
    let least = Infinity;
    run(p, 6, () => (least = Math.min(least, p.seams[0].open)));
    expect(least).toBe(0);
    expect(p.seams[0].sewn).toBeGreaterThan(1e5);
    p.poke(500, 470);
    expect(p.shots).toHaveLength(3);
    run(p, 9);
    expect(p.shots).toHaveLength(0);
    expect(p.lively).toBe(false);
    expect(p.go).toBe(0);
  });
});

describe("params", () => {
  it("are clamped", () => {
    expect(parsePinstripeParams({})).toEqual(PINSTRIPE_DEFAULTS);
    expect(parsePinstripeParams({ every: 1, stripe: 900 })).toEqual({ every: 5, stripe: 60 });
  });
});
