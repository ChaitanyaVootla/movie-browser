import { describe, expect, it } from "vitest";
import type { Point } from "../kit";
import { follow, isStill, modeOf, release, takeUp, work } from "./hand";
import { composeLacquer, onText, outline, PICTURE } from "./layout";
import { lengthOf, letFly, pointAt, SHORTEST, straightSlash, widthAt, type PathPoint } from "./strokes";

const FAST = 780;
/** The hero at 1440, as measured on the page. */
const HERO = composeLacquer({
  w: 1440, h: 540, phone: false,
  picture: { x: 480, y: 0, w: PICTURE.width * 0.25, h: PICTURE.height * 0.25 },
  ink: { left: 48, top: 140, width: 500, height: 184 },
  quiet: { left: 48, top: 356, width: 391, height: 152 },
});
const PLACES: Record<string, Point> = {
  "the logo": { x: 300, y: 215 },
  "the tagline": { x: 230, y: 367 },
  "the ratings": { x: 150, y: 437 },
  "the empty black": { x: 700, y: 250 },
  "the top bar": { x: 560, y: 30 },
};

/** The hand as the page sends it: `events` moves in `ms`, and a frame after every `frames` of them (0: none before it lets go). */
function stroke(from: Point, to: Point, events: number, ms: number, frames: number, rest = 0) {
  let now = 1000;
  const h = takeUp(from.x, from.y, now);
  const cuts: PathPoint[][] = [];
  let shoved = false;
  if (rest > 0) work(h, (now += rest), 0.016, FAST);
  for (let i = 1; i <= events; i++) {
    now += ms / events;
    follow(h, from.x + ((to.x - from.x) * i) / events, from.y + ((to.y - from.y) * i) / events, now);
    if (frames === 0 || i % frames) continue;
    const { mode, ended } = work(h, now, 0.016, FAST);
    if (mode === "shove") shoved = true;
    if (ended) cuts.push(ended);
  }
  const last = release(h, FAST);
  if (last) cuts.push(last);
  return { cuts, shoved, click: isStill(h) };
}
/** Once it has flown on: how much of it opens the black where no text stands. */
function opens(path: PathPoint[]): number {
  const c = { ...straightSlash({ x: 0, y: 0 }, { x: 1, y: 0 }, 0, 5, 1, 3, 1000), path: path.map((p) => ({ ...p })) };
  letFly(c, 900);
  c.head = lengthOf(c.path);
  let open = 0;
  for (let s = 0; s < c.head; s += 2) {
    const p = pointAt(c.path, s);
    if (widthAt(c, s) > 1 && outline(HERO, HERO.drips, p.x, p.y) < 0 && !onText(HERO, p.x, p.y)) open += 2;
  }
  return open;
}

describe("a fast hand always cuts", () => {
  const away = Array.from({ length: 8 }, (_, i) => ({ x: Math.cos((i * Math.PI) / 4) * 260, y: Math.sin((i * Math.PI) / 4) * 260 }));
  for (const [name, p] of Object.entries(PLACES)) {
    it.each([2, 5, 12])(`from and to ${name}, in every direction, in %i events`, (events) => {
      for (const d of away) {
        const q = { x: p.x + d.x, y: p.y + d.y };
        for (const [from, to] of [[p, q], [q, p]]) {
          for (const frames of [0, 1, 2, 5]) {
            const { cuts, click, shoved } = stroke(from, to, events, 90, frames);
            expect(click).toBe(false);
            expect(shoved).toBe(false);
            expect(cuts).toHaveLength(1);
            expect(cuts[0][0]).toMatchObject(from);
            expect(lengthOf(cuts[0])).toBeCloseTo(260, 0);
            // Behind the small texts the black stays; out of the hero there is none.
            const inside = Math.min(to.y, from.y) >= 0 && Math.max(to.y, from.y) < 330;
            if (inside && Math.max(from.x, to.x) < 860) expect(opens(cuts[0])).toBeGreaterThan(SHORTEST);
          }
        }
      }
    });
  }
  it("straight across the title, from beside the top bar", () => {
    for (const frames of [0, 1, 3]) {
      const { cuts, click } = stroke({ x: 560, y: 60 }, { x: 260, y: 330 }, 5, 12, frames);
      expect(click).toBe(false);
      expect(opens(cuts[0])).toBeGreaterThan(250);
    }
  });
  it("also after it has rested on the spot", () => {
    for (const events of [2, 5, 12]) {
      const { cuts, shoved } = stroke({ x: 300, y: 215 }, { x: 560, y: 120 }, events, 90, 1, 700);
      expect(cuts).toHaveLength(1);
      expect(shoved).toBe(false);
    }
  });
  it("also when a slow one turns fast", () => {
    const h = takeUp(600, 200, 0);
    let now = 0;
    for (let i = 1; i <= 20; i++) {
      follow(h, 600 + i * 4, 200, (now += 16));
      expect(work(h, now, 0.016, FAST).mode).not.toBe("cut");
    }
    expect(h.mode).toBe("shove");
    for (let i = 1; i <= 3; i++) follow(h, 680 + i * 70, 200, (now += 16));
    expect(lengthOf(release(h, FAST) ?? [])).toBeGreaterThan(200);
  });
});

describe("a slow hand, and none", () => {
  it("shoves, and leaves no cut", () => {
    const { cuts, shoved } = stroke({ x: 520, y: 120 }, { x: 680, y: 160 }, 40, 800, 1);
    expect(shoved).toBe(true);
    expect(cuts).toHaveLength(0);
  });
  it("is a click only where it stayed", () => {
    for (const [dx, dy] of [[0, 0], [3, 2], [-4, 1]]) expect(stroke({ x: 600, y: 200 }, { x: 600 + dx, y: 200 + dy }, 2, 60, 1)).toMatchObject({ click: true, cuts: [] });
    for (const [dx, dy] of [[11, 0], [0, -11], [-8, 8]]) {
      expect(stroke({ x: 600, y: 200 }, { x: 600 + dx, y: 200 + dy }, 2, 60, 0).click).toBe(false);
      expect(stroke({ x: 600, y: 200 }, { x: 600 + dx, y: 200 + dy }, 12, 900, 1).click).toBe(false);
    }
  });
  it("does not flutter between the two", () => {
    expect(modeOf(null, 1500, FAST)).toBe("cut");
    expect(modeOf(null, 300, FAST)).toBe("shove");
    expect(modeOf("cut", 500, FAST)).toBe("cut");
    expect(modeOf("shove", 500, FAST)).toBe("shove");
    expect(modeOf("cut", 100, FAST)).toBe("shove");
  });
});
