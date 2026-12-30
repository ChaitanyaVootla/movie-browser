import { describe, expect, it } from "vitest";
import { createRng } from "../kit";
import { distances, letterSpans } from "./board";
import { PICTURE_NAME, RIBS, sceneOf, type Hero, type Scene } from "./layout";
import { RIBBED_GLASS_DEFAULTS } from "./params";
import { createPlay, deal, ease, knock, letGo, moving, press, stepPlay, SWING, type Play } from "./play";

const rect = (left: number, top: number, width: number, height: number) => ({ left, top, width, height });
/** Measured on the page: the still, the title, the tagline and the ratings. */
const HEROES: Record<string, Hero> = {
  1920: { width: 1920, height: 648, phone: false, photo: rect(768, 0, 1152, 648), ink: rect(48, 298, 498, 112), rows: [rect(62, 442, 514, 46), rect(48, 530, 314, 32)] },
  1440: { width: 1440, height: 540, phone: false, photo: rect(480, 0, 960, 540), ink: rect(48, 190, 498, 112), rows: [rect(62, 334, 514, 46), rect(48, 422, 314, 32)] },
  1280: { width: 1280, height: 432, phone: false, photo: rect(512, 0, 768, 432), ink: rect(48, 82, 498, 112), rows: [rect(62, 226, 514, 46), rect(48, 314, 314, 32)] },
  1024: { width: 1024, height: 461, phone: false, photo: rect(205, 0, 819, 461), ink: rect(48, 110, 498, 112), rows: [rect(62, 254, 514, 46), rect(48, 343, 314, 32)] },
  820: { width: 820, height: 708, phone: false, photo: rect(-439, 0, 1259, 708), ink: rect(32, 374, 498, 112), rows: [rect(46, 510, 514, 46), rect(32, 598, 314, 32)] },
  390: { width: 390, height: 446, phone: true, photo: rect(0, 0, 390, 219), ink: rect(65, 187, 260, 58), rows: [rect(30, 258, 330, 39), rect(38, 332, 314, 32)] },
};
const scene = (name: string): Scene => {
  const l = sceneOf(HEROES[name]);
  if (!l) throw new Error("no scene");
  return l;
};
const face = (l: Scene) => {
  const { x, y, scale, cut } = l.still;
  const at = (v: number) => l.photo.left + x + v * l.photo.width * scale;
  return { left: at(cut || 0.262), right: at(0.945), top: l.photo.top + y + 0.17 * l.photo.height * scale, chin: l.photo.top + y + 0.7 * l.photo.height * scale };
};

describe("where everything stands", () => {
  it("knows its one picture", () => expect(PICTURE_NAME).toHaveLength(27));

  it.each(Object.keys(HEROES))("keeps the faces whole and clear of the words at %s", (name) => {
    const l = scene(name);
    const f = face(l);
    expect(f.right).toBeLessThanOrEqual(l.width + 4);
    for (const r of [l.ink, ...l.rows]) {
      const beside = r.left + r.width <= f.left + 8;
      expect(beside || r.top >= f.chin - 1).toBe(true);
    }
  });

  it.each(Object.keys(HEROES))("never hangs the glass over a face, the text or the page's links at %s", (name) => {
    const l = scene(name);
    const f = face(l);
    const right = l.max + l.pane.half;
    expect(right <= f.left || l.pane.top >= f.chin - 2).toBe(true);
    expect(l.pane.bottom).toBeLessThan(l.rows[0].top);
    expect(l.pane.top).toBeLessThan(l.ink.top);
    expect(l.pane.bottom).toBeGreaterThan(l.ink.top + l.ink.height);
    if (!l.phone) expect(l.rail.top - 2 * l.wheel.r).toBeGreaterThan(42);
    expect(l.min).toBeLessThan(l.rest);
    expect(l.rest).toBeLessThan(l.max);
  });

  it("covers about a third of the word", () => {
    for (const name of Object.keys(HEROES)) {
      const l = scene(name);
      expect((2 * l.pane.half) / l.ink.width).toBeGreaterThan(0.3);
      expect((2 * l.pane.half) / l.ink.width).toBeLessThan(0.39);
    }
  });

  it("does without a title or a picture that is too small", () => {
    expect(sceneOf({ ...HEROES[1440], ink: rect(48, 190, 60, 12) })).toBeNull();
    expect(sceneOf({ ...HEROES[1440], photo: rect(0, 0, 90, 50) })).toBeNull();
  });
});

describe("the shape of the title", () => {
  it("measures the way to the edge, inside and outside", () => {
    const [w, h] = [40, 30];
    const alpha = Array.from({ length: w * h }, (_, i) => (i % w >= 10 && i % w < 30 && Math.floor(i / w) >= 8 && Math.floor(i / w) < 22 ? 255 : 0));
    const work = distances(alpha, w, h);
    let r = work.next();
    while (!r.done) r = work.next();
    expect(r.value[15 * w + 10]).toBeCloseTo(0.5);
    expect(r.value[15 * w + 14]).toBeCloseTo(4.5);
    expect(r.value[15 * w + 5]).toBeCloseTo(-4.5);
    expect(r.value[0]).toBeCloseTo(0.5 - Math.hypot(10, 8));
  });

  it("finds the letters", () => {
    const [w, h] = [100, 10];
    const on = (x: number) => (x >= 4 && x < 30) || (x >= 40 && x < 60) || (x >= 64 && x < 98);
    const alpha = Array.from({ length: w * h }, (_, i) => (on(i % w) ? 255 : 0));
    expect(letterSpans(alpha, w, h)).toEqual([[4, 30], [40, 60], [64, 98]]);
  });
});

const run = (s: Play, seconds: number, each?: () => void) => {
  for (let t = 0; t < seconds; t += 1 / 120) {
    stepPlay(s, 1 / 120);
    each?.();
  }
};
const fresh = (name = "1440", seed = 3) => createPlay(scene(name), RIBBED_GLASS_DEFAULTS, createRng(seed));

describe("how it moves", () => {
  it("starts late and runs out long", () => {
    expect([ease(0), ease(1)]).toEqual([0, 1]);
    expect(ease(0.1)).toBeLessThan(0.06);
    expect(ease(0.5)).toBeGreaterThan(0.6);
    for (let t = 0; t < 1; t += 0.02) expect(ease(t + 0.02)).toBeGreaterThan(ease(t));
  });

  it("glides over the title by itself, then sleeps", () => {
    const s = fresh();
    expect(s.x).toBe(s.l.max);
    run(s, 9);
    expect(s.x).toBeCloseTo(s.l.rest, 0);
    expect(moving(s)).toBe(false);
  });

  it("follows a hand late, runs on when thrown and stops in rubber", () => {
    const s = fresh();
    run(s, 9);
    press(s, s.x);
    s.hand.x += 80;
    run(s, 0.05);
    expect(s.x - s.l.rest).toBeLessThan(20);
    run(s, 0.6);
    expect(s.x - s.l.rest).toBeGreaterThan(60);
    letGo(s, 1500);
    const from = s.x;
    let most = 0;
    run(s, 4, () => (most = Math.max(most, s.x)));
    expect(most).toBeGreaterThan(from + 200);
    expect(most).toBeLessThan(s.l.max + 40);
    expect(s.x).toBeLessThanOrEqual(s.l.max);
    expect(Math.abs(s.swing.x)).toBeLessThanOrEqual(SWING);
  });
});

it("swings two or three degrees when somebody knocks, and is still again soon", () => {
  const s = fresh();
  run(s, 9);
  knock(s, s.x + 20);
  let most = 0;
  run(s, 1, () => (most = Math.max(most, Math.abs(s.swing.x))));
  expect((most * 180) / Math.PI).toBeGreaterThan(2);
  expect((most * 180) / Math.PI).toBeLessThan(3);
  run(s, 5);
  expect(moving(s)).toBe(false);
});

it.each(Object.keys(HEROES))("keeps its corners off the text and the faces at the widest swing at %s", (name) => {
  const l = scene(name);
  const low = l.pane.bottom - l.wheel.y;
  expect(l.wheel.y + low * Math.cos(SWING) + l.pane.half * Math.sin(SWING)).toBeLessThan(l.rows[0].top);
  const side = l.max + l.pane.half * Math.cos(SWING) + low * Math.sin(SWING);
  const f = face(l);
  expect(side <= f.left || l.pane.top >= f.chin - 2).toBe(true);
});

it("is not thrown by a knock", () => {
  const s = fresh();
  run(s, 9);
  press(s, s.x);
  letGo(s, 1400);
  run(s, 2);
  expect(s.x).toBeCloseTo(s.l.rest, 0);
});

describe("who writes", () => {
  it("deals different hands, none twice in the same rib", () => {
    const random = createRng(5);
    for (let k = 0; k < 40; k++) {
      const now = deal(random, RIBS);
      const next = deal(random, RIBS, now);
      expect(new Set(next).size).toBe(RIBS);
      next.forEach((h, i) => expect(h).not.toBe(now[i]));
    }
  });

  it("keeps the pale hands apart", () => {
    const random = createRng(9);
    let close = 0;
    let now: number[] = [];
    for (let k = 0; k < 200; k++) {
      now = deal(random, RIBS, now);
      close += now.filter((h, i) => i && [h, now[i - 1]].every((v) => [1, 3, 9, 10].includes(v))).length;
    }
    expect(close / 200).toBeLessThan(0.05);
  });

  it("changes at most twice in any second, however fast one knocks", () => {
    const s = fresh();
    run(s, 9);
    const waves: number[] = [];
    let last = s.free;
    run(s, 40, () => {
      knock(s, s.x + 10);
      if (s.free !== last) waves.push(s.time);
      last = s.free;
    });
    expect(waves.length).toBeGreaterThan(6);
    for (const t of waves) expect(waves.filter((o) => o >= t && o < t + 1).length).toBeLessThanOrEqual(2);
  });

  it.each(["1440", "820", "390"])("answers three knocks in three ways and gives the word back at %s", (name) => {
    const s = fresh(name);
    run(s, 9);
    expect(knock(s, s.x)).toBe("trade");
    run(s, 3);
    expect(new Set(s.ribs.map((r) => r.now)).size).toBe(RIBS);
    expect(knock(s, s.x)).toBe("voice");
    run(s, 1.2);
    expect(new Set(s.ribs.map((r) => r.now)).size).toBe(1);
    run(s, 6);
    expect(new Set(s.ribs.map((r) => r.now)).size).toBe(RIBS);
    expect(knock(s, s.x)).toBe("run");
    let [from, to] = [Infinity, 0];
    run(s, 14, () => {
      if (s.swept) [from, to] = [Math.min(from, s.swept[0]), Math.max(to, s.swept[1])];
    });
    // Every letter was in another hand, and none is now.
    expect(from).toBeLessThanOrEqual(s.l.ink.left);
    expect(to).toBeGreaterThanOrEqual(s.l.ink.left + 0.8 * s.l.ink.width);
    expect(s.swept).toBeNull();
    expect(s.act).toBe("none");
    expect(s.x).toBeCloseTo(s.l.rest, 0);
    expect(s.ribs.every((r) => r.now > 0)).toBe(true);
  });
});
