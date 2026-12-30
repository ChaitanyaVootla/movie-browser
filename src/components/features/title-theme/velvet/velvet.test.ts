import { describe, expect, it } from "vitest";
import { createRng } from "../kit/rng";
import { between, cutCloth, foldsFor, quietAt, ROWS, writeTable } from "./folds";
import { numbersOf, STROKE, Trail, type Hand, type Stroke } from "./hand";
import { parseVelvetParams, VELVET_DEFAULTS } from "./params";
import { Play } from "./play";
import { riseAt, UP } from "./rise";
import { maskOf, moveOf, stageOf, TWO, type Measured, type Stage } from "./stage";
import { Sway } from "./sway";

const rect = (left: number, top: number, width: number, height: number) => ({ left, top, width, height });
/** The page as it was measured at each window. */
const PAGES: Record<string, Measured> = {
  "1440": { width: 1440, height: 540, phone: false, box: rect(480, 0, 960, 540), logo: rect(48, 234, 600, 90), rows: [rect(48, 356, 566, 24), rect(48, 422, 252, 32), rect(48, 466, 256, 42)] },
  "1920": { width: 1920, height: 648, phone: false, box: rect(768, 0, 1152, 648), logo: rect(48, 342, 600, 90), rows: [rect(48, 464, 566, 24), rect(48, 574, 256, 42)] },
  "1280": { width: 1280, height: 432, phone: false, box: rect(512, 0, 768, 432), logo: rect(48, 126, 600, 90), rows: [rect(48, 248, 566, 24), rect(48, 358, 256, 42)] },
  "1024": { width: 1024, height: 461, phone: false, box: rect(205, 0, 819, 461), logo: rect(48, 155, 600, 90), rows: [rect(48, 277, 566, 24), rect(48, 387, 256, 42)] },
  "820": { width: 820, height: 708, phone: false, box: rect(-439, 0, 1259, 708), logo: rect(32, 433, 500, 75), rows: [rect(32, 530, 566, 24), rect(32, 640, 256, 42)] },
  "390": { width: 390, height: 426, phone: true, box: rect(0, 0, 390, 219), logo: rect(65, 187, 260, 39), rows: [rect(16, 238, 358, 40), rect(66, 352, 258, 42)] },
};
const stage = (name: string): Stage => stageOf(PAGES[name]);
const DT = 1 / 60;
const play = (name = "1440", seed = 3, keep = 12) => new Play(stage(name), createRng(seed), keep);
/** Runs the play as the runner does: the laid strokes are taken every frame. */
const run = (p: Play, seconds: number) => {
  let laid = 0;
  for (let t = 0; t < seconds; t += DT) {
    p.step(DT);
    laid += p.strokes.length;
    p.strokes = [];
  }
  return laid;
};
const reach = (p: Play) => Math.max(...Array.from(p.sway.ux, Math.abs));

describe("the stage", () => {
  it.each(Object.keys(PAGES))("%s: the two stand whole and clear of the cloth and the title", (name) => {
    const s = stage(name);
    const { left, top, scale } = s.photo;
    const two = { left: left + TWO.left * 1280 * scale, right: left + TWO.right * 1280 * scale, top: top + TWO.top * 720 * scale, bottom: top + TWO.bottom * 720 * scale };
    expect(two.right).toBeLessThanOrEqual(s.width);
    expect(two.top).toBeGreaterThanOrEqual(s.phone ? 0 : 60);
    if (s.rail) expect(two.bottom).toBeLessThanOrEqual(s.top);
    else {
      expect(two.left).toBeGreaterThan(s.right);
      expect(two.left).toBeGreaterThan(s.far);
      expect(two.bottom).toBeLessThan(s.height);
    }
  });
  it.each(Object.keys(PAGES))("%s: no edge of the still shows, the hem hangs under the text", (name) => {
    const s = stage(name);
    expect(s.photo.left + 1280 * s.photo.scale).toBeGreaterThanOrEqual(s.width - 0.5);
    expect(s.hem + s.fringe).toBeLessThanOrEqual(s.height);
    expect(s.hem).toBeGreaterThan(s.logo.top + s.logo.height + 60);
    if (s.photo.left > 0) expect(maskOf(s)).toContain("90deg");
    expect(moveOf(s, PAGES[name].box)).toMatch(/^translate\(-?[\d.]+px, -?[\d.]+px\) scale\([\d.]+\)$/);
  });
  it("hangs over a rail only where the picture is above the title", () => {
    expect(Object.keys(PAGES).filter((n) => stage(n).rail).sort()).toEqual(["390", "820"]);
  });
});

describe("the folds", () => {
  it.each(Object.keys(PAGES))("%s: the valleys keep their order from the top to the hem, however hard they are pushed", (name) => {
    const cut = cutCloth(stage(name));
    const cols = cut.n + 1;
    const all = cols * ROWS;
    const rng = createRng(9);
    const push = Float32Array.from({ length: all }, () => (rng() - 0.3) * 700);
    const out = new Float32Array(all * 8);
    writeTable(cut, push, push, new Float32Array(cols), out);
    for (let r = 0; r < ROWS; r++) for (let i = 1; i < cols; i++) expect(out[(i + r * cols) * 4] - out[(i - 1 + r * cols) * 4]).toBeGreaterThan(12.9);
    expect(out.every(Number.isFinite)).toBe(true);
  });
  it.each(["1024", "1280", "1440", "1920"])("%s: swings out into the sky, but never as far as the two", (name) => {
    const s = stage(name);
    const cut = cutCloth(s);
    const cols = cut.n + 1;
    const out = new Float32Array(cols * ROWS * 8);
    writeTable(cut, new Float32Array(cols * ROWS).fill(900), new Float32Array(cols * ROWS), new Float32Array(cols), out);
    for (let r = 0; r < ROWS; r++) expect(out[(cut.n + r * cols) * 4]).toBeLessThanOrEqual(s.far + 1);
  });
  it("has folds of different width and depth, shallower behind the words", () => {
    const s = stage("1440");
    const cut = cutCloth(s);
    const cols = cut.n + 1;
    const wide = Array.from({ length: cut.n }, (_, i) => cut.x[i + 1 + 3 * cols] - cut.x[i + 3 * cols]);
    expect(cut.n).toBe(foldsFor(s));
    expect(Math.max(...wide) / Math.min(...wide)).toBeGreaterThan(1.8);
    expect(quietAt(s, 300, 280)).toBe(1);
    expect(quietAt(s, 300, 60)).toBe(0);
  });
  it("reads a value between the valleys", () => {
    const cut = cutCloth(stage("1440"));
    const field = new Float32Array((cut.n + 1) * ROWS).fill(4);
    expect(between(cut, field, 333, 222)).toBeCloseTo(4);
  });
});

describe("how it moves", () => {
  it("swings, passes on to the neighbours a little later, and comes to rest", () => {
    const sway = new Sway(cutCloth(stage("1440")));
    const cols = sway.cut.n + 1;
    const at = 6 + 7 * cols;
    const [mine, next] = [[] as number[], [] as number[]];
    for (let i = 0; i < 90; i++) {
      if (i < 10) sway.push(sway.cut.x[at], sway.cut.y[7], 20, 40, 5200, 0);
      sway.step(DT);
      mine.push(Math.abs(sway.ux[at]));
      next.push(Math.abs(sway.ux[at + 1]));
    }
    const peak = (a: number[]) => a.indexOf(Math.max(...a));
    expect(Math.max(...mine)).toBeGreaterThan(3);
    expect(peak(next)).toBeGreaterThan(peak(mine));
    let still = 99;
    for (let i = 0; i < 900; i++) still = sway.step(DT);
    expect(still).toBeLessThan(1.1);
    // Once it hangs still nobody has to look at it again.
    const { moves } = sway;
    for (let i = 0; i < 60; i++) sway.step(DT);
    expect(sway.moves).toBe(moves);
  });
  it("opens, stands, comes down heavily and bounces once", () => {
    expect(riseAt(0)).toEqual({ lift: 0, foot: 1, night: 0 });
    expect(riseAt(4).lift).toBeGreaterThan(0.98);
    expect(riseAt(UP.floor - 0.01).lift).toBeLessThan(0.05);
    let bumps = 0;
    for (let t = UP.floor; t < UP.end; t += 0.01) if (riseAt(t).lift > riseAt(t - 0.01).lift && riseAt(t).lift > riseAt(t + 0.01).lift) bumps++;
    expect(bumps).toBe(1);
    expect(UP.fall - UP.up).toBeGreaterThan(2.9);
    expect(riseAt(UP.end)).toEqual({ lift: 0, foot: 1, night: 0 });
    for (let t = 0; t < UP.end; t += 0.02) expect(Math.abs(riseAt(t + 0.02).foot - riseAt(t).foot)).toBeLessThan(0.03);
  });
});

describe("the play", () => {
  it("costs nothing at rest", () => {
    const p = play();
    run(p, 0.5);
    expect(p.lively).toBe(false);
  });
  it.each(["1440", "390"])("%s: wave, own stroke, breath and every click come to rest again", (name) => {
    for (const act of [(p: Play) => p.wave(), (p: Play) => p.stroke(), (p: Play) => p.stir(), ...[0, 1, 2].map((go) => (p: Play) => { p.go = go; p.click(name === "390" ? 330 : 400, name === "390" ? 330 : 120); })]) {
      const p = play(name);
      act(p);
      p.step(DT);
      expect(p.lively).toBe(true);
      run(p, 22);
      expect(p.lively).toBe(false);
      expect(reach(p)).toBeLessThan(1.5);
    }
  });
  it("answers three clicks in three ways, and not on the open sky", () => {
    const p = play();
    expect(p.click(1200, 200)).toBe(false);
    expect(p.go).toBe(0);
    p.click(400, 120);
    expect(p.dust).toHaveLength(1);
    run(p, 4);
    p.click(300, 120);
    run(p, 1.2);
    expect(reach(p)).toBeGreaterThan(20);
    run(p, 6);
    p.click(300, 120);
    expect(p.open).toBe(true);
    expect(p.click(300, 120)).toBe(false);
    run(p, 3);
    expect(p.rise.lift).toBeGreaterThan(0.95);
    expect(p.on(300, 120)).toBe(false);
    run(p, 5);
    expect(p.open).toBe(false);
  });
  it("keeps what was drawn until the breath goes down the folds", () => {
    const p = play("1440", 3, 12);
    p.press(200, 80);
    for (let i = 0; i < 40; i++) {
      p.drag(200 + i * 4, 80 + i, 240, 60);
      p.step(DT);
    }
    expect(p.strokes.length).toBeGreaterThan(20);
    p.strokes = [];
    p.release();
    run(p, 9);
    expect(p.clean).toBe(false);
    expect(p.front).toBeLessThan(0);
    expect(p.next).toBeGreaterThan(0);
    run(p, 10);
    expect(p.clean).toBe(true);
    expect(p.lively).toBe(false);
  });
  it("leaves standing what the breath has raised when the hand comes back, and draws on", () => {
    const p = play("1440", 3, 3);
    const line = () => {
      p.press(200, 80);
      for (let i = 0; i < 20; i++) p.drag(200 + i * 5, 80, 300, 0);
      p.release();
    };
    line();
    run(p, 5.2);
    expect(p.front).toBeGreaterThan(0);
    p.hover(300, 100, 200, 0);
    p.hover(320, 100, 200, 0);
    expect(p.strokes).toHaveLength(0);
    line();
    expect(p.front).toBe(-1);
    expect(p.raised).toBeGreaterThan(0);
    expect(p.strokes.length).toBeGreaterThan(5);
  });
  it("strokes itself slowly, and leaves the cloth to a hand that comes", () => {
    const p = play();
    p.stroke();
    run(p, 3);
    expect(p.live).not.toBeNull();
    p.press(300, 100);
    p.release();
    expect(p.live).toBeNull();
    expect(run(p, 2)).toBeLessThan(3);
  });
  it("draws a thin trail under the bare hand, a broad one when pressed", () => {
    const p = play();
    for (let i = 0; i < 12; i++) p.hover(200 + i * 8, 100, 480, 0);
    const thin = p.strokes[p.strokes.length - 1];
    p.press(200, 100);
    for (let i = 0; i < 12; i++) p.drag(200 + i * 8, 100, 480, 0);
    const broad = p.strokes[p.strokes.length - 1];
    expect(broad.r1).toBeGreaterThan(thin.r1);
    expect(broad.f1).toBeGreaterThan(thin.f1 * 1.5);
    expect(broad.until).toBeGreaterThan(thin.until + 50);
  });
  it("takes a whole fold along when it is pulled hard, only strokes it when not", () => {
    const pull = (speed: number) => {
      const p = play();
      p.press(300, 160);
      for (let i = 0; i < 24; i++) {
        p.drag(300 + Math.min(160, (i * speed) / 60), 160, i * speed < 9600 ? speed : 0, 0);
        p.step(DT);
        p.strokes = [];
      }
      return reach(p);
    };
    expect(pull(1600)).toBeGreaterThan(40);
    expect(pull(1600)).toBeGreaterThan(pull(300) * 1.8);
  });
});

describe("a stroke", () => {
  const hand: Hand = { slow: { r: 20, force: 1 }, quick: { r: 10, force: 0.4 }, until: 9 };
  const drawn = (points: [number, number][], pace = 200) => {
    const all: Stroke[] = [];
    const trail = new Trail((k) => all.push(k));
    for (const [x, y] of points) trail.go(x, y, pace, hand);
    trail.lift();
    return all;
  };
  const bow = Array.from({ length: 40 }, (_, i): [number, number] => [i * 9, Math.sin(i / 5) * 40]);

  it("is made of pieces that meet without a seam: place, direction, width and force go on", () => {
    const all = drawn(bow);
    expect(all.length).toBeGreaterThan(30);
    for (let i = 1; i < all.length; i++) {
      const [a, b] = [all[i - 1], all[i]];
      expect([b.x0, b.y0, b.ax, b.ay, b.r0, b.f0]).toEqual([a.x1, a.y1, a.bx, a.by, a.r1, a.f1]);
      expect(Math.hypot(b.bx, b.by)).toBeCloseTo(1);
      expect(b.along).toBeGreaterThan(a.along);
    }
  });
  it("begins and ends with nothing", () => {
    const all = drawn(bow);
    expect(all[0].f0).toBe(0);
    expect(all[all.length - 1].f1).toBe(0);
    expect(Math.max(...all.map((k) => k.f1))).toBeCloseTo(1, 1);
  });
  it("is wide and firm when slow, narrow and light when quick", () => {
    const [slow, quick] = [drawn(bow, 100)[20], drawn(bow, 2500)[20]];
    expect(quick.r1).toBeLessThan(slow.r1 * 0.6);
    expect(quick.f1).toBeLessThan(slow.f1 * 0.5);
  });
  it("lays the pile anew when the hand turns back", () => {
    const there = Array.from({ length: 12 }, (_, i): [number, number] => [i * 10, 0]);
    const all = drawn([...there, ...there.slice(0, -1).reverse()]);
    expect(all.filter((k) => k.f0 === 0)).toHaveLength(2);
    expect(all[2].bx).toBeCloseTo(1);
    expect(all[all.length - 2].bx).toBeCloseTo(-1);
  });
  it("hands the brush as many numbers as it reads", () => {
    expect(numbersOf(drawn(bow)[0])).toHaveLength(STROKE);
  });
});

describe("the params", () => {
  it("clamps what a spec says", () => {
    expect(parseVelvetParams({})).toEqual(VELVET_DEFAULTS);
    expect(parseVelvetParams({ every: 1, keep: 900 })).toEqual({ every: 5, keep: 40 });
  });
});
