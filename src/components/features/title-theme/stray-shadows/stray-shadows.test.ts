import { describe, expect, it } from "vitest";
import { createRng } from "../kit";
import { stepDust, shed, MOST_MOTES, type Mote } from "./dust";
import { FACE, LAMP_HEIGHT, onWood, PERIOD, placeScene, splitAt, type Measured, type Scene } from "./layout";
import { distances, piecesOf, sheetOf } from "./letters";
import { DEFAULTS, parseStrayShadowsParams } from "./params";
import { createPlay, grab, handAt, knockOn, lampOf, letGo, nextIn, pull, stepPlay, type Play } from "./play";
import { allWrong, caught, createStrays, lightOf, order, stepStrays, type Strays } from "./stray";
import { createSwing, nudge, stepSwing, widthOf, wireOf } from "./swing";

/** As the page measured them: window width, picture, title. */
const PAGES: Record<string, Measured> = Object.fromEntries(
  (
    [
      [390, 431, [0, 0, 390, 219], [65, 187, 260, 44]],
      [820, 708, [-439, 0, 1259, 708], [32, 424, 499, 84]],
      [1024, 461, [205, 0, 819, 461], [48, 161, 499, 84]],
      [1280, 480, [427, 0, 853, 480], [48, 180, 499, 84]],
      [1440, 540, [480, 0, 960, 540], [48, 240, 499, 84]],
      [1920, 648, [768, 0, 1152, 648], [48, 348, 499, 84]],
    ] as const
  ).map(([width, height, p, i]) => {
    const rect = (r: readonly number[]) => ({ left: r[0], top: r[1], width: r[2], height: r[3] });
    return [String(width), { width, height, phone: width < 768, shown: rect(p), ink: rect(i), rows: [] }];
  }),
);
const scene = (width: string): Scene => {
  const s = placeScene(PAGES[width], DEFAULTS.sway);
  if (!s) throw new Error("no scene");
  return s;
};
const STEP = 1 / 60;
const middles = [120, 200, 280, 360, 440, 520].map((x) => ({ x, y: 282 }));
const playOn = (width = "1440", seed = 3) => createPlay(scene(width), middles, createRng(seed), DEFAULTS);
const run = (p: Play, seconds: number, each?: (p: Play) => void) => {
  for (let t = 0; t < seconds; t += STEP) {
    stepPlay(p, STEP);
    each?.(p);
  }
};

describe("stray shadows: places", () => {
  it.each(Object.keys(PAGES))("keeps his face clear of title and lamp at %s", (width) => {
    const s = scene(width);
    const face = { left: s.pic.left + FACE.left * s.pic.width, right: s.pic.left + FACE.right * s.pic.width, chin: s.pic.top + FACE.chin * s.pic.height };
    const beside = s.ink.left + s.ink.width <= face.left;
    // On a phone the picture is the page's own and ends behind the title.
    if (!s.phone) expect(beside || face.chin <= s.ink.top).toBe(true);
    expect(face.right).toBeLessThanOrEqual(s.width);
    expect(s.reach.left + s.reach.width + s.lamp.size).toBeLessThanOrEqual(face.left);
    expect(s.lamp.x - s.lamp.size).toBeGreaterThanOrEqual(0);
    expect(s.lamp.y + s.lamp.size * LAMP_HEIGHT).toBeLessThan(s.ink.top);
  });

  it("knows wood from opening", () => {
    const s = scene("1440");
    const [a, b] = splitAt(0.5);
    const at = (u: number) => s.pic.left + u * s.pic.width;
    expect(onWood(s, at(a) - 4, 270)).toBe(true);
    expect(onWood(s, at((a + b) / 2), 270)).toBe(false);
    expect(onWood(s, at(b) + 4, 270)).toBe(true);
  });

  it("draws nothing where there is no room", () => {
    expect(placeScene({ ...PAGES["390"], width: 200 }, 2)).toBeNull();
  });
});

describe("stray shadows: the lamp", () => {
  it("keeps time for its cord", () => {
    const s = scene("1440");
    const w = createSwing(s.lamp);
    nudge(w, s.lamp.size * DEFAULTS.sway);
    const zero: number[] = [];
    let was = 0;
    for (let t = 0; t < 9; t += 1 / 240) {
      stepSwing(w, 1 / 240, s);
      if (was < 0 && w.x >= 0) zero.push(t);
      was = w.x;
    }
    const period = (zero[zero.length - 1] - zero[0]) / (zero.length - 1);
    expect(Math.abs(period - PERIOD)).toBeLessThan(0.05);
  });

  it("goes round in a narrow oval, never stretches its cord, and comes to rest", () => {
    const s = scene("1440");
    const w = createSwing(s.lamp);
    nudge(w, s.lamp.size * DEFAULTS.sway);
    let [deep, seconds] = [0, 0];
    while (stepSwing(w, STEP, s) && seconds < 90) {
      seconds += STEP;
      deep = Math.max(deep, Math.abs(w.z));
      expect(Math.hypot(w.x, w.y + s.lamp.cord, w.z)).toBeLessThan(s.lamp.cord * 1.001);
    }
    expect(deep).toBeGreaterThan(2);
    expect(deep).toBeLessThan(s.lamp.size);
    expect(seconds).toBeGreaterThan(8);
    expect(seconds).toBeLessThan(60);
  });

  it.each(Object.keys(PAGES))("cannot be thrown into his face at %s", (width) => {
    const p = playOn(width);
    const s = p.scene;
    const face = s.pic.left + FACE.left * s.pic.width;
    grab(p, s.lamp.x, s.lamp.y);
    let most = 0;
    const seen = () => (most = Math.max(most, p.swing.hang.x + p.swing.x));
    pull(p, 0, 0);
    run(p, 0.8, seen);
    pull(p, 4000, -500);
    run(p, 0.25, seen);
    letGo(p);
    run(p, 6, seen);
    expect(most + s.lamp.size).toBeLessThan(face);
  });

  it("leans away from who comes near", () => {
    const p = playOn();
    p.nextPush = 1e9;
    const { x, y } = lampOf(p);
    handAt(p, x + 50, y, true);
    run(p, 6);
    expect(p.swing.x).toBeLessThan(-1);
    handAt(p, x + 50, y, false);
    expect(p.swing.push.x).toBeCloseTo(0);
  });
});

describe("stray shadows: the letters", () => {
  it("takes a title apart and measures to its edges", () => {
    const [w, h] = [40, 24];
    const alpha = new Uint8Array(w * h);
    for (let y = 4; y < 20; y++) for (let x = 0; x < w; x++) if ((x > 3 && x < 14) || (x > 20 && x < 36)) alpha[y * w + x] = 255;
    expect(piecesOf(alpha, w, h).pieces).toHaveLength(2);
    const d = distances(Uint8Array.from(alpha, (a) => (a ? 1 : 0)), w, h);
    expect(d[10 * w + 8]).toBe(0);
    expect(d[10 * w + 17]).toBeCloseTo(4);
    const making = sheetOf(alpha, w, h);
    let step = making.next();
    while (!step.done) step = making.next();
    expect(step.value.letters).toHaveLength(2);
  });

  const lamp = { x: 283, y: 200, z: 110 };
  const go = (s: Strays, from: number, seconds: number) => {
    for (let t = from; t < from + seconds; t += STEP) stepStrays(s, STEP, t, lamp, null, 45);
  };

  it("lets every shadow fall from the lamp as long as they obey", () => {
    const s = createStrays(middles, 0);
    expect(stepStrays(s, STEP, 0, lamp, null, 45)).toBe(false);
    for (const a of s.shades) expect(lightOf(a, lamp, null)).toEqual([lamp.x, lamp.y, lamp.z, 1]);
  });

  it("lets one stand still while the lamp goes on", () => {
    const s = createStrays(middles, 0);
    const at = { x: 200, y: 200, z: 110 };
    order(s.shades[0], { kind: "held", at }, 9);
    go(s, 0, 1.5);
    expect(lightOf(s.shades[0], lamp, null)[0]).toBeCloseTo(at.x, 0);
    expect(lightOf(s.shades[1], lamp, null)[0]).toBe(lamp.x);
  });

  it("turns them all towards the light and sends them home when they are caught", () => {
    const s = createStrays(middles, 0.5);
    allWrong(s, 0, 30, 126);
    go(s, 0, 2);
    // Light from below a letter: its shadow stands above.
    for (const a of s.shades) expect(lightOf(a, lamp, null)[1]).toBeGreaterThan(a.cy + 60);
    expect(caught(s, createRng(1))).toBe(true);
    go(s, 2, 1.6);
    for (const a of s.shades) expect(Math.abs(lightOf(a, lamp, null)[1] - lamp.y)).toBeLessThan(4);
    expect(caught(s, createRng(1))).toBe(false);
  });

  it("shrinks one back from a hand's shadow, and only the near one", () => {
    const s = createStrays(middles, 0);
    const near = middles[4];
    const hand = { x: near.x + (near.x - lamp.x) * 0.2, y: near.y + (near.y - lamp.y) * 0.2 };
    for (let t = 0; t < 1.5; t += STEP) stepStrays(s, STEP, t, lamp, hand, 45);
    expect(lightOf(s.shades[4], lamp, hand)[3]).toBeLessThan(0.6);
    expect(lightOf(s.shades[0], lamp, hand)[3]).toBeCloseTo(1, 1);
  });
});

describe("stray shadows: what answers", () => {
  /** Knocks that came from the other side while `seconds` went by. */
  const answers = (p: Play, seconds: number) => {
    const heard = new Set<object>();
    const at: { t: number; x: number; y: number }[] = [];
    run(p, seconds, () => {
      for (const k of p.knocks) {
        if (k.force >= 0 || heard.has(k)) continue;
        heard.add(k);
        at.push({ t: p.time, x: k.x, y: k.y });
      }
    });
    return at;
  };

  it("knocks back twice elsewhere, then comes along the wall, then puts the light out", () => {
    const p = playOn();
    knockOn(p, 480, 170);
    const first = answers(p, 6);
    expect(first).toHaveLength(2);
    expect(first[0].t).toBeGreaterThan(1);
    expect(Math.hypot(first[0].x - 480, first[0].y - 170)).toBeGreaterThan(90);
    expect(onWood(p.scene, first[0].x, first[0].y)).toBe(true);

    knockOn(p, 480, 170);
    const second = answers(p, 7);
    expect(second).toHaveLength(3);
    expect(Math.hypot(second[2].x - 480, second[2].y - 170)).toBeLessThan(2);

    knockOn(p, 480, 170);
    let least = 1;
    run(p, 3.5, () => (least = Math.min(least, p.power)));
    expect(least).toBeLessThan(0.05);
    run(p, 3.5);
    expect(p.wrong).toBe(true);
    expect(p.power).toBe(1);
    handAt(p, 500, 180, true);
    expect(p.wrong).toBe(false);
  });

  it("answers once, however quickly somebody knocks, and never flickers", () => {
    const p = playOn();
    let [rises, was, way] = [0, p.power, 0];
    for (let i = 0; i < 60 * 40; i++) {
      if (i % 7 === 0) knockOn(p, 300 + (i % 200), 170);
      stepPlay(p, STEP);
      expect(Math.abs(p.power - was)).toBeLessThan(0.02);
      const now = Math.sign(p.power - was);
      if (now > 0 && way <= 0) rises++;
      if (now) way = now;
      was = p.power;
    }
    expect(rises).toBeLessThan(8);
    expect(p.motes.length).toBeLessThanOrEqual(MOST_MOTES);
  });

  it("grows bolder with every go", () => {
    const p = playOn();
    const seen = [p.strays.unrest];
    for (let i = 0; i < 4; i++) {
      knockOn(p, 480, 170);
      run(p, 9);
      seen.push(p.strays.unrest);
    }
    for (let i = 1; i < seen.length; i++) expect(seen[i]).toBeGreaterThanOrEqual(seen[i - 1]);
    expect(seen[4]).toBeGreaterThan(seen[0] + 0.5);
  });

  it("sleeps between swings, and one shadow stirs while the lamp hangs still", () => {
    const p = playOn();
    let [asleep, alone] = [0, 0];
    const all = 90;
    run(p, all, () => {
      if (!p.swing.still) return;
      if (p.strays.shades.some((a) => a.mood.kind === "alone")) alone++;
      else asleep++;
    });
    expect(alone * STEP).toBeGreaterThan(1.5);
    expect(asleep * STEP).toBeGreaterThan(5);
    expect(nextIn(p)).toBeLessThan(60);
  });

  it("lets its dust fall and go", () => {
    let motes: Mote[] = [];
    shed(motes, createRng(2), 100, 100, 1, 1);
    expect(motes.length).toBeGreaterThan(20);
    for (let t = 0; t < 6; t += STEP) motes = stepDust(motes, STEP);
    expect(motes).toHaveLength(0);
  });

  it("puts the light where the wire is", () => {
    const p = playOn();
    const { x, y } = wireOf(p.swing);
    expect(x).toBeCloseTo(p.scene.lamp.x);
    expect(y).toBeGreaterThan(p.scene.lamp.y);
    expect(widthOf(p.swing)).toBe(0);
  });

  it("reads its params", () => {
    expect(parseStrayShadowsParams()).toEqual(DEFAULTS);
    expect(parseStrayShadowsParams({ sway: 99 }).sway).toBe(3.5);
  });
});
