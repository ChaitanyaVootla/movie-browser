import { describe, expect, it } from "vitest";
import { createRng, type Rect } from "../kit";
import { gather, knock, readCaps } from "./caps";
import { buildField, fill, lineAt, pick, plough, REPOSE, RIM_MAX, type Field } from "./field";
import { asideOf, groundY, MEN, sceneOf, type Hero, type Scene } from "./layout";
import { parseSnowFieldParams, SNOW_FIELD_DEFAULTS } from "./params";
import { createPlay, HELD_S, kick, SLAM_S, stepPlay, stroke, type Play } from "./play";

const box = (left: number, top: number, width: number, height: number): Rect => ({ left, top, width, height });
/** As measured on the real page. */
const HEROES: Record<string, Hero> = {
  "1920": { width: 1920, height: 648, phone: false, ink: box(48, 252, 395, 180), rows: [box(48, 464, 536, 23)], photo: box(768, 0, 1152, 648) },
  "1440": { width: 1440, height: 540, phone: false, ink: box(48, 144, 395, 180), rows: [box(48, 356, 536, 23)], photo: box(480, 0, 960, 540) },
  "1024": { width: 1024, height: 461, phone: false, ink: box(48, 65, 395, 180), rows: [box(48, 277, 536, 23)], photo: box(205, 0, 819, 461) },
  "820": { width: 820, height: 708, phone: false, ink: box(32, 348, 351, 160), rows: [box(32, 532, 536, 23)], photo: box(-439, 0, 1259, 708) },
  "768": { width: 768, height: 614, phone: false, ink: box(32, 255, 351, 160), rows: [box(32, 439, 536, 23)], photo: box(-324, 0, 1092, 614) },
  "390": { width: 390, height: 467, phone: true, ink: box(107, 187, 175, 80), rows: [box(16, 279, 358, 39)], photo: box(0, 0, 390, 219) },
};
const at = (name: string): Scene => {
  const l = sceneOf(HEROES[name]);
  if (!l) throw new Error(`no scene at ${name}`);
  return l;
};
const built = (l: Scene): Field => {
  const g = buildField(l, 3);
  for (;;) {
    const r = g.next();
    if (r.done) return r.value;
  }
};
const quiet = (l: Scene): Play => Object.assign(createPlay(l, built(l), null, createRng(4), SNOW_FIELD_DEFAULTS), { nextGust: 1e9, gust: null, wind: 0, density: 0 });
const settle = (p: Play, most = 30): number => {
  let t = 0;
  do {
    stepPlay(p, 1 / 60);
    t += 1 / 60;
  } while (p.busy && t < most);
  return t;
};
const deepest = (f: Field): number => f.base.reduce((most, b, i) => Math.max(most, b - f.data[i * 2]), 0);

describe("the place", () => {
  it.each(Object.keys(HEROES))("keeps both heads clear of the title and of the snow at %s", (name) => {
    const l = at(name);
    for (const man of MEN) {
      const head = man.filter(([, y]) => y < 435).map(([x, y]) => [l.photo.left + (x / 1920) * l.photo.width, l.photo.top + (y / 1080) * l.photo.height]);
      for (const [x, y] of head) {
        expect(x).toBeGreaterThan(0);
        expect(x).toBeLessThan(l.width + 1);
        expect(y).toBeLessThan(l.low);
        const under = x > l.ink.left && x < l.ink.left + l.ink.width && y > l.ink.top && y < l.ink.top + l.ink.height;
        expect(under).toBe(false);
      }
    }
  });

  it("moves the still only where the left man would stand under the title", () => {
    expect(asideOf(HEROES["1440"]).scale).toBe(1);
    expect(asideOf(HEROES["390"]).scale).toBe(1);
    expect(at("820").scale).toBeLessThan(0.8);
  });

  it.each(Object.keys(HEROES))("the title stands on the snow, only its foot in it, at %s", (name) => {
    const l = at(name);
    const f = built(l);
    const foot = l.ink.top + l.ink.height;
    for (let x = l.ink.left + 4; x < l.ink.left + l.ink.width - 4; x += 9) {
      let top = Infinity;
      for (let w = Math.max(0, l.stand - 34 * f.cell); w <= l.stand; w += f.cell) top = Math.min(top, lineAt(f, x, w));
      expect(top).toBeGreaterThan(foot - 0.14 * l.ink.height);
      expect(top).toBeLessThan(foot + 9);
    }
  });

  it("stays small enough for 16-bit corners", () => {
    for (const name of Object.keys(HEROES)) expect(at(name).ground.cols * at(name).ground.rows).toBeLessThan(65_536);
  });
});

describe("the snow", () => {
  it("is found under the pointer", () => {
    const l = at("1440");
    const f = built(l);
    const w = pick(f, 900, 490);
    expect(w).not.toBeNull();
    expect(Math.abs(groundY(l.ground, w ?? 0) - 490)).toBeLessThan(60);
    expect(pick(f, 900, 200)).toBeNull();
  });

  it("is ploughed, and filled by the wind", () => {
    const f = built(at("1440"));
    for (let x = 800; x < 1000; x += 6) plough(f, x, 100, 30, 15, 1, 0);
    expect(deepest(f)).toBeGreaterThan(9);
    for (let i = 0; i < 900 && f.scar; i++) fill(f, 1 / 40, -1e6, -1);
    expect(f.scar).toBeNull();
    expect(deepest(f)).toBe(0);
  });

  it("cannot be scribbled into spikes: two seconds on one spot leave a soft hollow with a low rim", () => {
    const p = quiet(at("1440"));
    const { f } = p;
    Object.assign(p, { pressed: true, last: { x: 760, y: 480 } });
    for (let k = 0; k < 120; k++) {
      stroke(p, 760 + 70 * Math.sin(k * 0.9) + 30 * Math.sin(k * 2.3), 480 + 40 * Math.cos(k * 1.4), 1400 * Math.cos(k * 0.9), 600);
      stepPlay(p, 1 / 60);
    }
    const moved = (at: number) => f.data[at * 2] - f.base[at];
    let [steep, high, deep] = [0, 0, 0];
    for (let j = 1; j < f.rows - 1; j++) {
      for (let i = 1; i < f.cols - 1; i++) {
        const at = j * f.cols + i;
        steep = Math.max(steep, Math.abs(moved(at + 1) - moved(at)), Math.abs(moved(at + f.cols) - moved(at)));
        high = Math.max(high, moved(at));
        deep = Math.max(deep, -moved(at));
      }
    }
    expect(deep).toBeGreaterThan(9);
    expect(high).toBeLessThanOrEqual(RIM_MAX * p.l.s);
    expect(steep / f.cell).toBeLessThan(REPOSE);
  });

  it("a stroke leaves one trench however fast it was", () => {
    for (const steps of [2, 30]) {
      const p = quiet(at("1440"));
      Object.assign(p, { pressed: true, last: { x: 760, y: 485 } });
      for (let i = 1; i <= steps; i++) stroke(p, 760 + (400 * i) / steps, 485, 1200, 0);
      const w = pick(p.f, 960, 485) ?? 0;
      for (let x = 790; x < 1140; x += 12) {
        const i = Math.round((x - p.l.ground.x0) / p.f.cell);
        let cut = 0;
        for (let j = 0; j < p.f.rows; j++) cut = Math.max(cut, p.f.base[j * p.f.cols + i] - p.f.data[(j * p.f.cols + i) * 2]);
        expect(cut).toBeGreaterThan(8);
      }
      expect(w).toBeGreaterThanOrEqual(0);
    }
  });
});

describe("the letters", () => {
  /** One bar of 60 x 12 with room above. */
  const caps = () => {
    const [w, h] = [60, 40];
    const alpha = Uint8Array.from({ length: w * h }, (_, i) => (Math.floor(i / w) >= 20 && Math.floor(i / w) < 32 ? 255 : 0));
    return readCaps(alpha, w, h, box(100, 100, w, h), 1, 2);
  };
  it("carry snow, lose it, get it back", () => {
    const c = caps();
    expect(c.ledges.length).toBeGreaterThan(40);
    expect(Math.max(...c.ledges.map((o) => o.cap))).toBeLessThan(14);
    let fell = 0;
    knock(c, () => true, () => fell++);
    expect(fell).toBeGreaterThan(8);
    expect(c.ledges.every((o) => c.now[o.at] === 0)).toBe(true);
    for (let i = 0; i < 40; i++) gather(c, 0.1);
    expect(c.ledges.every((o) => c.now[o.at] === 1)).toBe(true);
  });
});

describe("the goes", () => {
  it("each comes to rest, and the third stands still in between", () => {
    const p = quiet(at("1440"));
    for (const most of [8, 14]) {
      kick(p, 950, 480);
      p.nextGust = 1e9;
      expect(settle(p)).toBeLessThan(most);
    }
    kick(p, 950, 480);
    p.nextGust = 1e9;
    for (let t = 0; t < SLAM_S + HELD_S * 0.6; t += 1 / 60) stepPlay(p, 1 / 60);
    expect(p.still).toBeGreaterThan(0.95);
    expect(Math.abs(p.wind)).toBeLessThan(5);
    expect(settle(p)).toBeLessThan(9);
    expect(p.density).toBe(0);
    expect(deepest(p.f)).toBeLessThan(6);
  });

  it("clamps its params", () => {
    expect(parseSnowFieldParams({ depth: 9, wind: -1 })).toMatchObject({ depth: 1.4, wind: 0.5, every: 15 });
  });
});
