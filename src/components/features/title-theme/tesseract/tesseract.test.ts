import { describe, expect, it } from "vitest";
import { circleHitsRect } from "../kit/geometry";
import { createBody, letGo, pull, stepBody, take } from "./body";
import { FLOATS, CORNER, writeFaces } from "./four";
import { sceneOf, toOutline, type Hero, type Scene } from "./layout";
import { beginOpening, createMood, OPENING, ring, stepMood, unfolding } from "./mood";
import { CELL, createRift, stepRift, tear, writeRift } from "./rift";
import { matrix, nearestRest, REST, towards, turn } from "./spin";

/** The hero as the page lays it out at a few widths. */
const hero = (width: number, height: number, photo: [number, number, number], ink: [number, number, number, number], rows: [number, number, number, number][], phone = false): Hero => {
  const rect = ([left, top, w, h]: [number, number, number, number]) => ({ left, top, width: w, height: h });
  const whole = rect([photo[0], 0, photo[1], photo[2]]);
  const left = Math.max(0, photo[0]);
  return { width, height, phone, ink: rect(ink), photo: whole, shown: { left, top: 0, width: width - left, height: photo[2] }, rows: rows.map(rect), fade: 112, corner: { x: 0, y: 0 } };
};
const HEROES: Record<number, Hero> = {
  390: hero(390, 467, [0, 390, 219], [65, 187, 260, 80], [[16, 278, 374, 40], [96, 326, 194, 20], [38, 353, 314, 32], [84, 393, 222, 42]], true),
  820: hero(820, 708, [-439, 1259, 708], [32, 332, 492, 150], [[32, 510, 560, 46], [32, 566, 200, 20], [32, 598, 312, 32], [32, 641, 222, 42]]),
  1024: hero(1024, 461, [205, 819, 461], [48, 68, 492, 150], [[48, 254, 560, 46], [48, 311, 200, 20], [48, 343, 314, 32], [48, 387, 222, 42]]),
  1440: hero(1440, 540, [480, 960, 540], [48, 148, 492, 150], [[48, 334, 560, 46], [48, 390, 200, 20], [48, 422, 314, 32], [48, 466, 222, 42]]),
  1920: hero(1920, 648, [768, 1152, 648], [48, 256, 492, 150], [[48, 442, 560, 46], [48, 498, 200, 20], [48, 530, 314, 32], [48, 574, 222, 42]]),
};
const scene = (w: number): Scene => {
  const s = sceneOf(HEROES[w], 1);
  if (!s) throw new Error(`no place at ${w}`);
  return s;
};
const run = (b: ReturnType<typeof createBody>, s: Scene, seconds: number) => {
  let moving = true;
  let t = 0;
  for (; t < seconds && moving; t += 1 / 120) moving = stepBody(b, s, 1 / 120);
  return { moving, t };
};

describe("where the block hangs", () => {
  it.each([390, 820, 1024, 1440, 1920])("%i px: clear of everybody, the title and the words, inside the picture", (w) => {
    const s = scene(w);
    const c = { x: s.x, y: s.y, r: s.reach * 0.95 };
    expect(toOutline(s.x, s.y, s.people)).toBeGreaterThanOrEqual(s.reach * 0.95);
    for (const r of [s.ink, ...s.rows]) if (r) expect(circleHitsRect(c, r)).toBe(false);
    expect(s.x - s.reach).toBeGreaterThanOrEqual(0);
    expect(s.y + s.reach).toBeLessThanOrEqual(s.height);
  });

  it("is big at 1440, right beside the title", () => {
    const s = scene(1440);
    expect(2 * s.reach).toBeGreaterThanOrEqual(320);
    expect(s.x - s.reach).toBeGreaterThan(540);
  });
});

describe("torn space", () => {
  const dt = 1 / 60;
  /** Px to the edge at a point of the page; positive where it is open. */
  const at = (r: ReturnType<typeof createRift>, out: Float32Array, x: number, y: number) => out[(Math.floor(y / CELL) * r.cols + Math.floor(x / CELL)) * 4];

  it.each([390, 820, 1024, 1440, 1920])("%i px: at rest it is open round the cube, never on the people or the words", (w) => {
    const s = scene(w);
    const r = createRift(s);
    const out = writeRift(r, s.x, s.y, 0);
    expect(at(r, out, s.x, s.y)).toBeGreaterThan(s.reach * 0.6);
    for (const p of s.people) if (p.x > 0 && p.x < s.width && p.y > 0 && p.y < s.height) expect(at(r, out, p.x, p.y)).toBeLessThan(0);
    for (const t of s.rows) expect(at(r, out, t.left + t.width / 2, t.top + t.height / 2)).toBeLessThan(0);
  });

  it("two events of a fast stroke tear it from end to end; it heals to what it was", () => {
    const s = scene(1440);
    const r = createRift(s);
    const before = writeRift(r, s.x, s.y, 0).slice();
    tear(r, 100, 500, 600, 460, 50);
    for (let i = 0; i < 20; i++) stepRift(r, dt);
    const torn = writeRift(r, s.x, s.y, 0).slice();
    for (const x of [100, 350, 600]) expect(at(r, torn, x, 500 - (x - 100) * 0.08)).toBeGreaterThan(30);
    let t = 0;
    while (stepRift(r, dt) && t < 30) t += dt;
    expect(t).toBeGreaterThan(4);
    expect(t).toBeLessThan(20);
    expect(writeRift(r, s.x, s.y, 0)).toEqual(before);
  });

  it("neither the hand nor the finale opens it over the people; the finale opens all the rest", () => {
    const s = scene(1440);
    const r = createRift(s);
    tear(r, 900, 100, 1400, 400, 60);
    for (let i = 0; i < 20; i++) stepRift(r, dt);
    const out = writeRift(r, s.x, s.y, Math.hypot(s.width, s.height) * 0.8);
    for (let y = 4; y < s.height; y += CELL)
      for (let x = 4; x < s.width; x += CELL) {
        const people = toOutline(x, y, s.people);
        if (people < 0) expect(at(r, out, x, y)).toBeLessThan(0);
        if (x < 900 && people > 40) expect(at(r, out, x, y)).toBeGreaterThan(0);
      }
  });
});

describe("in the hand", () => {
  it("follows, turns, runs on when thrown, comes home and shows three faces", () => {
    const s = scene(1440);
    const b = createBody();
    take(b, s, s.x, s.y);
    for (let i = 1; i <= 12; i++) {
      pull(b, s.x - i * 12, s.y, -1200, 0);
      stepBody(b, s, 1 / 60);
    }
    expect(b.x).toBeLessThan(-20);
    expect(b.w[1]).toBeLessThan(-2);
    const at = b.x;
    expect(letGo(b)).toBeGreaterThan(1000);
    for (let i = 0; i < 10; i++) stepBody(b, s, 1 / 60);
    expect(b.x).toBeLessThan(at);
    const { moving, t } = run(b, s, 12);
    expect(moving).toBe(false);
    expect(t).toBeLessThan(9);
    expect(Math.hypot(b.x, b.y)).toBeLessThan(1);
    expect(Math.hypot(...towards(b.q, nearestRest(b.q)))).toBeLessThan(0.03);
  });

  it.each([390, 820, 1024, 1440, 1920])("%i px: dragged and thrown as hard as a hand can, it stays off the people", (w) => {
    const s = scene(w);
    for (let way = 0; way < 16; way++) {
      const [dx, dy] = [Math.cos((way * Math.PI) / 8), Math.sin((way * Math.PI) / 8)];
      const b = createBody();
      take(b, s, s.x, s.y);
      for (let i = 0; i < 260; i++) {
        if (i < 20) pull(b, s.x + dx * i * 25, s.y + dy * i * 25, dx * 9000, dy * 9000);
        if (i === 20) letGo(b);
        stepBody(b, s, 1 / 60);
        expect(toOutline(b.x + s.x, b.y + s.y, s.people)).toBeGreaterThan(s.reach * 0.93);
      }
    }
  });

  it("knows the rest poses that look alike", () => {
    const q = turn([0, 1, 0], Math.PI / 2);
    expect(Math.hypot(...towards(REST, nearestRest(REST)))).toBeLessThan(1e-6);
    expect(Math.hypot(...towards(q, nearestRest(q)))).toBeLessThan(1.2);
  });
});

describe("clicks", () => {
  it("no more than two rings a second, however fast one taps", () => {
    const m = createMood();
    let rings = 0;
    for (let i = 0; i < 20; i++) {
      if (ring(m, 0, 0, 1)) rings++;
      stepMood(m, 0.05, () => undefined);
    }
    expect(rings).toBeLessThanOrEqual(2);
  });

  it("opens, turns through the fourth dimension and folds back exactly once, without a jump", () => {
    const m = createMood();
    let folds = 0;
    beginOpening(m);
    let widest = 0;
    let wide = 0;
    let before = unfolding(m).solid;
    for (let t = 0; t < OPENING + 0.5; t += 1 / 60) {
      stepMood(m, 1 / 60, () => folds++);
      const u = unfolding(m);
      widest = Math.max(widest, u.open);
      if (u.wide > 0.9) wide += 1 / 60;
      expect(Math.abs(u.solid - before)).toBeLessThan(0.2);
      before = u.solid;
    }
    expect(widest).toBeGreaterThan(0.99);
    expect(wide).toBeGreaterThan(2);
    expect(unfolding(m).wide).toBe(0);
    expect(folds).toBe(1);
    expect(m.open).toBeNull();
    expect(before).toBe(1);
  });

  it("after its turns the open figure looks as it did: quarter turns in four dimensions", () => {
    const m = matrix(REST);
    const corners = (xw: number, yw: number) => {
      const out = new Float32Array(FLOATS);
      writeFaces(out, m, xw, yw);
      const set = new Set<string>();
      for (let i = 0; i < FLOATS; i += CORNER) set.add([out[i + 5], out[i + 6], out[i + 7]].map((v) => (Math.round(v * 100) / 100 + 0).toFixed(2)).join());
      return [...set].sort();
    };
    expect(corners(0, 0)).toHaveLength(16);
    expect(corners(Math.PI * 2, Math.PI)).toEqual(corners(0, 0));
    expect(corners(0.6, 0)).not.toEqual(corners(0, 0));
  });
});
