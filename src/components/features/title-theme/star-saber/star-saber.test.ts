import { describe, expect, it } from "vitest";
import { createRng, type Rect } from "../kit";
import { COOL, Marks, MOST_SPARKS } from "./cuts";
import { ribbons } from "./gl";
import { buildHilt, HILT_FLOATS } from "./hilt";
import { landHeight, landTop, onRock, ridgeAt, sceneOf, spared, type HeroBox, type StarScene } from "./layout";
import { parseStarSaberParams, STAR_SABER_DEFAULTS } from "./params";
import { near, Play, THROW } from "./play";

const r = (left: number, top: number, width: number, height: number): Rect => ({ left, top, width, height });
/** The hero as it was measured at these widths. */
const HEROES: Record<string, HeroBox> = {
  "1440": { width: 1440, height: 540, phone: false, ink: r(48, 122, 336, 180), rows: [r(62, 334, 495, 46), r(48, 390, 200, 22), r(48, 422, 314, 32), r(48, 466, 222, 42)], photo: r(480, 0, 960, 540) },
  "1920": { width: 1920, height: 648, phone: false, ink: r(48, 230, 336, 180), rows: [r(62, 442, 495, 46), r(48, 530, 314, 32), r(48, 574, 222, 42)], photo: r(768, 0, 1152, 648) },
  "1280": { width: 1280, height: 432, phone: false, ink: r(48, 14, 336, 180), rows: [r(62, 226, 495, 46), r(48, 314, 314, 32), r(48, 358, 222, 42)], photo: r(512, 0, 768, 432) },
  "1024": { width: 1024, height: 461, phone: false, ink: r(48, 42, 336, 180), rows: [r(62, 254, 495, 46), r(48, 343, 314, 32), r(48, 387, 222, 42)], photo: r(205, 0, 819, 461) },
  "820": { width: 820, height: 708, phone: false, ink: r(32, 326, 299, 160), rows: [r(46, 510, 495, 46), r(32, 598, 314, 32), r(32, 642, 222, 42)], photo: r(-439, 0, 1259, 708) },
  "390": { width: 390, height: 467, phone: true, ink: r(120, 187, 150, 80), rows: [r(16, 279, 358, 39), r(38, 353, 314, 32), r(83, 393, 222, 42)], photo: r(0, 0, 390, 219) },
};
const at = (w: string): StarScene => {
  const s = sceneOf(HEROES[w], 1);
  if (!s) throw new Error(`no place at ${w}`);
  return s;
};
const run = (p: Play, seconds: number, each?: () => void) => {
  for (let t = 0; t < seconds; t += 1 / 60) {
    p.step(1 / 60);
    each?.();
  }
};
const awake = (w = "1440", seed = 3) => {
  const p = new Play(at(w), createRng(seed), 11);
  p.own = false;
  p.settle();
  return p;
};
const ends = (s: StarScene) => {
  const [c, d] = [Math.cos(s.rest.angle), -Math.sin(s.rest.angle)];
  const back = s.hilt / 2;
  return { pommel: [s.rest.x - c * back, s.rest.y - d * back], tip: [s.rest.x + c * (back + s.blade), s.rest.y + d * (back + s.blade)] };
};

describe("star-saber place", () => {
  it.each(Object.keys(HEROES))("at %s it is big and stands clear of title, words and people", (w) => {
    const s = at(w);
    const { pommel, tip } = ends(s);
    expect(s.hilt + s.blade).toBeGreaterThan(w === "390" ? 110 : Math.min(300, s.height * 0.5));
    for (let k = 0; k <= 1; k += 0.02) {
      const [x, y] = [pommel[0] + (tip[0] - pommel[0]) * k, pommel[1] + (tip[1] - pommel[1]) * k];
      for (const b of [s.ink, ...s.rows]) expect(x > b.left && x < b.left + b.width && y > b.top && y < b.top + b.height).toBe(false);
      const [u, v] = [(x - s.photo.left) / s.photo.width, (y - s.photo.top) / s.photo.height];
      expect(u > 0.64 && u < 0.92 && v > 0 && v < 0.7).toBe(false);
      expect(x > 0 && x < s.width && y > 0 && y < s.height).toBe(true);
    }
  });
  it("cuts rock beside the words, never under them", () => {
    const s = at("1440");
    expect(onRock(s, 800, 480)).toBe(true);
    expect(onRock(s, 200, 440)).toBe(false);
    expect(onRock(s, 800, ridgeAt(s, 800) - 10)).toBe(false);
    expect(landTop(s) + landHeight(s)).toBeGreaterThanOrEqual(s.foot);
  });
  it("gives up when there is no room", () => {
    expect(sceneOf({ ...HEROES["1440"], width: 200, height: 90 }, 1)).toBeNull();
  });
});

describe("star-saber lines", () => {
  it("count up only when a line changes or goes, not while it cools", () => {
    const m = new Marks(createRng(1));
    for (let i = 0; i < 5; i++) m.cut("rock", 100 + i * 8, 400, 1, 1, 500);
    const { rock, ink } = m.changed;
    m.step(1 / 60, 5, 1);
    expect(m.changed).toEqual({ rock, ink });
    m.step(1 / 60, 1 + COOL.rock.gone + 0.1, 1);
    expect(m.cuts).toHaveLength(0);
    expect(m.changed.rock).toBeGreaterThan(rock);
    expect(m.changed.ink).toBe(ink);
  });
});

describe("star-saber play", () => {
  it("wakes, burns, shows what it can do once, and sleeps", () => {
    const p = new Play(at("1440"), createRng(5), 11);
    p.begin();
    run(p, 2.4);
    expect(p.len).toBeCloseTo(1, 1);
    run(p, 3.4);
    expect(p.marks.cuts.some((c) => c.stuff === "rock" && c.points.length > 10)).toBe(true);
    run(p, 3);
    expect(p.still()).toBe(true);
    expect(p.untilOwn()).toBeGreaterThan(1);
  });
  it("brings the tip along the visitor's stroke, wherever it starts and however fast", () => {
    for (const [x0, y0, x1, y1, ms] of [[640, 470, 1000, 470, 400], [100, 200, 380, 160, 120], [1000, 60, 600, 500, 90], [560, 500, 860, 60, 150]]) {
      const p = awake();
      p.press(x0, y0);
      const n = Math.max(2, Math.round(ms / 16));
      let [a, b] = [1e9, 1e9];
      const look = () => {
        const [x, y] = p.tip();
        a = Math.min(a, Math.hypot(x - spared(p.scene, x0, y0), y - y0));
        b = Math.min(b, Math.hypot(x - spared(p.scene, x1, y1), y - y1));
      };
      for (let i = 1; i <= n; i++) {
        p.drag(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, true);
        p.step(1 / 60);
        look();
      }
      p.release();
      run(p, 1.2, look);
      expect(a).toBeLessThan(62);
      expect(b).toBeLessThan(30);
      expect(p.act).toBe("rest");
    }
  });
  it.each(["1440", "820"])("never lays the blade over the people at %s, whatever one does", (w) => {
    const p = awake(w);
    const { photo, floor } = p.scene;
    const over = () => {
      const [mx, my] = p.mouth();
      const [tx, ty] = p.tip();
      for (let k = 0; k <= 1; k += 0.1) {
        const [u, v, y] = [(mx + (tx - mx) * k - photo.left) / photo.width, (my + (ty - my) * k - photo.top) / photo.height, my + (ty - my) * k];
        if (u > 0.66 && u < 0.9 && v > 0.02 && v < 0.6 && y < floor) return true;
      }
      return false;
    };
    let bad = 0;
    for (const [x, y] of [[photo.left + photo.width * 0.75, 200], [300, 300], [photo.left + photo.width * 0.8, 60], [500, p.scene.height - 40]]) {
      for (const go of [0, 1, 2]) {
        p.goes = go;
        p.click(x, y);
        run(p, go === 2 ? 4 : 1.5, () => (bad += over() ? 1 : 0));
      }
      p.press(x, y);
      for (let i = 1; i <= 20; i++) {
        p.drag(x - i * 15, y + i * 6, true);
        p.step(1 / 60);
        bad += over() ? 1 : 0;
      }
      p.release();
      run(p, 1.5, () => (bad += over() ? 1 : 0));
    }
    expect(bad).toBeLessThan(3);
  });
  it("cuts the letters: once from below, then across from above", () => {
    const p = awake();
    const slope = () => {
      const c = p.marks.cuts.filter((k) => k.stuff === "ink").at(-1)?.points ?? [];
      const [a, b] = [c[0], c[c.length - 1]];
      return Math.atan2(b.y - a.y, b.x - a.x);
    };
    p.click(290, 212);
    run(p, 0.9);
    const first = slope();
    run(p, 3);
    p.click(290, 212);
    run(p, 0.9);
    const turn = Math.abs(((((slope() - first) % Math.PI) + Math.PI) % Math.PI));
    expect(Math.min(turn, Math.PI - turn)).toBeGreaterThan(0.5);
  });
  it("is thrown the third time, goes behind the title and comes back", () => {
    const p = awake();
    p.goes = 2;
    p.click(700, 200);
    expect(p.act).toBe("throw");
    let behind = 0;
    let fastest = 0;
    let last = p.pose;
    run(p, THROW.end + 0.05, () => {
      behind += p.behind;
      fastest = Math.max(fastest, Math.hypot(p.pose.x - last.x, p.pose.y - last.y));
      last = { ...p.pose };
    });
    expect(behind).toBeGreaterThan(30);
    expect(fastest).toBeLessThan(80);
    run(p, 2.5);
    expect(p.act).toBe("rest");
    const { rest } = p.scene;
    expect(Math.hypot(p.pose.x - rest.x, p.pose.y - rest.y)).toBeLessThan(8);
    expect(Math.abs(near(p.pose.th, rest.angle) - rest.angle)).toBeLessThan(0.1);
  });
  it("goes out when its hilt is clicked, and lights again by itself", () => {
    const p = awake();
    p.click(p.pose.x, p.pose.y);
    run(p, 1);
    expect(p.len).toBe(0);
    run(p, 3.5);
    expect(p.len).toBeCloseTo(1, 1);
  });
});

describe("star-saber marks", () => {
  it("cools, closes and forgets", () => {
    const m = new Marks(createRng(1));
    for (let i = 0; i < 40; i++) m.cut("rock", 600 + i * 6, 480, i / 60, 1, 400);
    expect(m.cuts).toHaveLength(1);
    expect(ribbons(m.cuts, 15, new Float32Array(48 * 100))).toBe(39 * 48);
    expect(ribbons(m.cuts, 15, new Float32Array(48 * 10))).toBeLessThanOrEqual(480);
    expect(m.heat(0.7)).toBeLessThan(0.1);
    m.step(0.016, COOL.rock.gone + 1, 1);
    expect(m.cuts).toHaveLength(0);
  });
  it("never has more sparks than are drawn", () => {
    const m = new Marks(createRng(1));
    for (let i = 0; i < 100; i++) m.spray(1, 1, 0, 0, 900, 0.016, 0, 99, 1);
    expect(m.sparks.length).toBeLessThanOrEqual(MOST_SPARKS);
  });
});

describe("star-saber hilt and params", () => {
  it("is a sound mesh, one unit long", () => {
    const m = buildHilt();
    expect(m.length % (HILT_FLOATS * 3)).toBe(0);
    let [lo, hi] = [9, -9];
    for (let i = 0; i < m.length; i += HILT_FLOATS) {
      lo = Math.min(lo, m[i + 1]);
      hi = Math.max(hi, m[i + 1]);
      expect(Math.hypot(m[i + 3], m[i + 4], m[i + 5])).toBeCloseTo(1, 3);
    }
    expect(lo).toBeCloseTo(0, 2);
    expect(hi).toBeGreaterThan(1);
    expect(hi).toBeLessThan(1.05);
  });
  it("clamps what a spec says", () => {
    expect(parseStarSaberParams(undefined)).toEqual(STAR_SABER_DEFAULTS);
    expect(parseStarSaberParams({ size: 9, every: 1 })).toEqual({ size: 1.15, every: 5 });
  });
});
