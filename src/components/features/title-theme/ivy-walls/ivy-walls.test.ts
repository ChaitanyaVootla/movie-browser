import { describe, expect, it } from "vitest";
import { createRng } from "../kit";
import { growIvy, LEAF, PARTS, STEM, type Part } from "./ivy";
import { GAP, limitsOf, sceneOf, toScreen, type Measured, type Scene } from "./layout";
import { IVY_WALLS_DEFAULTS, parseIvyWallsParams } from "./params";
import { Play } from "./play";

const row = (left: number, top: number, width: number, height: number) => ({ left, top, width, height });
/** The hero as measured in the page at five widths. */
const HEROES: Record<string, Measured> = {
  1440: { width: 1440, height: 540, phone: false, photo: row(480, 0, 960, 540), logo: row(48, 122, 494, 180), rows: [row(48, 334, 576, 46), row(48, 392, 100, 18), row(48, 422, 313, 32), row(48, 466, 188, 42)] },
  1920: { width: 1920, height: 648, phone: false, photo: row(768, 0, 1152, 648), logo: row(48, 230, 494, 180), rows: [row(48, 442, 576, 46), row(48, 574, 188, 42)] },
  1024: { width: 1024, height: 461, phone: false, photo: row(205, 0, 819, 461), logo: row(48, 42, 494, 180), rows: [row(48, 254, 576, 46), row(48, 386, 188, 42)] },
  820: { width: 820, height: 708, phone: false, photo: row(-439, 0, 1259, 708), logo: row(32, 326, 439, 160), rows: [row(32, 510, 576, 46), row(32, 642, 188, 42)] },
  390: { width: 390, height: 467, phone: true, photo: row(0, 0, 390, 219), logo: row(85, 187, 219, 80), rows: [row(16, 279, 358, 46), row(100, 390, 190, 42)] },
};
const scenes = Object.entries(HEROES).map(([w, m]) => [w, sceneOf(m) as Scene] as const);
const play = (l: Scene, seed = 1) => new Play(l, growIvy(l, 1), createRng(seed), 17);
const run = (p: Play, seconds: number, each?: (p: Play) => void) => {
  for (let t = 0; t < seconds; t += 0.016) {
    p.step(0.016);
    each?.(p);
  }
};

describe("where the walls stand", () => {
  it.each(scenes)("leaves the man clear of the words at %s", (_, l) => {
    const left = l.photo.left + GAP.left[0] * l.photo.width;
    const right = l.photo.left + GAP.right[1] * l.photo.width;
    expect(right).toBeLessThanOrEqual(l.width);
    if (!l.phone) for (const r of [l.logo, ...l.rows]) expect(r.left + r.width).toBeLessThanOrEqual(left);
  });
  it.each(scenes)("never lets a near wall or its ivy reach him at %s", (_, l) => {
    const lim = limitsOf(l);
    // Measured on the leaves that really grew there, laid flat towards him, each block pushed as far as it goes.
    const ivy = growIvy(l, 1);
    const reach = (parts: readonly Part[], side: 1 | -1, moved: number) =>
      Math.max(...parts.flatMap((part) => {
        const { start, count } = ivy.leafSpans[part];
        return Array.from({ length: count }, (_, i) => {
          const [x, y, z, size] = ivy.leaves.slice((start + i) * LEAF, (start + i) * LEAF + 4);
          return side * toScreen(l, x + moved + side * 1.0 * size, y, z).x;
        });
      }));
    const mine: readonly Part[] = l.hasDoor ? ["door", "doorEnd"] : ["wall", "wallEnd"];
    expect(reach(mine, 1, l.hasDoor ? lim.door[1] : lim.wall[1])).toBeLessThanOrEqual(l.cam.x + l.gap.left + 1);
    expect(-reach(["other", "otherEnd"], -1, lim.other[0])).toBeGreaterThanOrEqual(l.cam.x + l.gap.right - 1);
    for (const [min, max] of Object.values(lim)) expect(min).toBeLessThanOrEqual(max);
  });
  it("has no place without a logo", () => {
    expect(sceneOf({ ...HEROES[1440], logo: row(0, 0, 0, 0) })).toBeNull();
  });
});

describe("the ivy", () => {
  it.each(scenes)("keeps off the words and off him at %s", (_, l) => {
    const ivy = growIvy(l, 1);
    const inside = { words: 0, him: 0 };
    for (const part of PARTS.filter((p) => !p.startsWith("over"))) {
      const { start, count } = ivy.leafSpans[part];
      for (let i = start; i < start + count; i++) {
        const [x, y, z] = ivy.leaves.subarray(i * LEAF, i * LEAF + 3);
        const p = toScreen(l, x, y, z);
        // Shoots may cross a line with a leaf or two; the thicket may not.
        if (!l.phone && l.rows.some((r) => p.x > r.left && p.x < r.left + r.width && p.y > r.top && p.y < r.top + r.height)) inside.words++;
        const down = (p.y - l.photo.top) / l.photo.height;
        if (down > 0.2 && down < 0.7 && p.x > l.cam.x + l.gap.left + 8 * l.s && p.x < l.cam.x + l.gap.right - 8 * l.s) inside.him++;
      }
    }
    expect(inside.him).toBe(0);
    expect(inside.words).toBeLessThan(110);
  });
  it.each(scenes)("is whole numbers and a bearable crowd at %s", (_, l) => {
    const ivy = growIvy(l, 1);
    expect(ivy.leaves.every(Number.isFinite) && ivy.stems.every(Number.isFinite)).toBe(true);
    expect(ivy.leaves.length / LEAF).toBeGreaterThan(1500);
    expect(ivy.leaves.length / LEAF).toBeLessThan(26000);
    expect(ivy.stems.length / STEM).toBeLessThan(13000);
  });
  it("grows the same twice", () => {
    expect(growIvy(scenes[0][1], 1).leaves).toEqual(growIvy(scenes[0][1], 1).leaves);
  });
});

describe("the walls at play", () => {
  const l = sceneOf(HEROES[1440]) as Scene;
  it("opens, comes back to rest and goes quiet", () => {
    const p = play(l);
    p.opening();
    let [far, home, quiet] = [0, 0, 0];
    run(p, 25, () => {
      far = Math.max(far, p.door.x);
      if (p.time > 4 && !home && p.slabs().every((s) => s.x === 0 && s.v === 0)) home = p.time;
      if (home && !quiet && !p.moving) quiet = p.time;
    });
    expect(far).toBeGreaterThan(20);
    // Back at rest soon; quiet once the leaves that were shaken off have grown again.
    expect(home).toBeGreaterThan(0);
    expect(home).toBeLessThan(9);
    expect(quiet).toBeGreaterThan(0);
    expect(quiet).toBeLessThan(17);
  });
  it.each(scenes)("stays within its bounds however hard it is thrown at %s", (_, scene) => {
    for (const dir of [-1, 1])
      for (const from of [0.05, 0.4, 0.62, 0.95]) {
        const p = play(scene);
        const x = from * scene.width;
        p.press(x, scene.height / 2);
        run(p, 0.3, () => p.point(x + dir * 900, scene.height / 2, dir * 4000, 0));
        p.release(dir * 4000);
        run(p, 9, () => p.slabs().forEach((s) => expect(s.x >= s.min && s.x <= s.max).toBe(true)));
        expect(p.slabs().every((s) => s.x === 0)).toBe(true);
      }
  });
  it("never lets the door pass through the wall with the title", () => {
    const p = play(l);
    p.press(700, 250);
    run(p, 0.8, () => {
      p.point(200, 250, -2500, 0);
      expect(p.door.x).toBeGreaterThanOrEqual(p.wall.x - 1e-6);
    });
    expect(p.wall.x).toBeLessThan(0);
  });
  it("tears the nearest leaves off and lets them grow again", () => {
    const p = play(l);
    p.click(700, 250);
    const gone = () => Array.from({ length: p.life.length / 4 }, (_, i) => p.life[i * 4 + 1]).filter((t) => t < 1e9).length;
    run(p, 0.1);
    expect(gone()).toBeGreaterThan(60);
    run(p, 20);
    expect(gone()).toBe(0);
  });
  it("lets the year pass on the third click, and takes no other click meanwhile", () => {
    const p = play(l);
    p.click(700, 250);
    run(p, 1);
    p.click(700, 250);
    run(p, 1);
    expect(p.season[0]).toBe(0);
    p.click(700, 250);
    run(p, 1.7);
    expect(p.season[0]).toBe(1);
    p.click(700, 250);
    expect(p.goes).toBe(3);
    run(p, 15);
    expect(p.season.slice(0, 2)).toEqual([0, 0]);
    run(p, 12);
    expect(p.slabs().every((s) => s.x === 0)).toBe(true);
  });
  it("lets day into the passage only when it is open", () => {
    const p = play(l);
    expect(p.slit[2]).toBe(0);
    p.door.x = p.door.max;
    expect(p.slit[2]).toBe(1);
  });
});

describe("what the look may set", () => {
  it("keeps to its bounds", () => {
    expect(parseIvyWallsParams(undefined)).toEqual(IVY_WALLS_DEFAULTS);
    expect(parseIvyWallsParams({ growth: 99, every: 1 })).toEqual({ growth: 1.4, every: 8 });
  });
});

