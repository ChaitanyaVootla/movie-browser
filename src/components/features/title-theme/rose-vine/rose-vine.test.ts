import { describe, expect, it } from "vitest";
import { brush, createGame, flowerSize, gild, go, idle, isShut, letGo, step, take, type Game } from "./game";
import { asideOf, sceneOf, type Hero, type Scene } from "./layout";
import { fromPage, onPage } from "./light";

const desk: Hero = { width: 1440, height: 540, phone: false, ink: { left: 48, top: 174, width: 500, height: 128 }, rows: [], photo: { left: 480, top: 0, width: 960, height: 540 } };
const tall: Hero = { ...desk, width: 820, height: 708, ink: { left: 32, top: 358, width: 500, height: 128 }, photo: { left: -439, top: 0, width: 1259, height: 708 } };
const phone: Hero = { width: 390, height: 454, phone: true, ink: { left: 65, top: 187, width: 260, height: 67 }, rows: [], photo: { left: 0, top: 0, width: 390, height: 219 } };

const scene = (h: Hero): Scene => {
  const s = sceneOf(h);
  if (!s) throw new Error("no scene");
  return s;
};
const grownGame = (h: Hero = desk): Game => {
  const g = createGame(scene(h), null, 5, 15, true);
  g.nextIdle = 1e6;
  run(g, 0.5);
  return g;
};
function run(g: Game, seconds: number): void {
  for (let t = 0; t < seconds; t += 0.009) step(g, 0.009);
}
const flowerOnPage = (g: Game, i: number) => onPage(g.sway.flowerAt[i], g.eye);

describe("the still", () => {
  it("moves off the title on a wide screen and stands above it in a tall hero", () => {
    expect(asideOf(desk).shift).toBeGreaterThan(20);
    expect(asideOf(desk).scale).toBe(1);
    const t = asideOf(tall);
    expect(t.scale * 0.745 * tall.photo.height).toBeLessThan(tall.ink.top);
    expect(asideOf(phone)).toEqual({ shift: 0, scale: 1 });
  });
  it("keeps the big rose off both faces and off his back", () => {
    for (const h of [desk, { ...desk, width: 1280, height: 480, ink: { ...desk.ink, top: 114 }, photo: { left: 427, top: 0, width: 853, height: 480 } }, { ...desk, width: 1024, height: 461, ink: { ...desk.ink, top: 94 }, photo: { left: 205, top: 0, width: 819, height: 461 } }]) {
      const g = grownGame(h);
      const [x] = flowerOnPage(g, 0);
      const back = h.photo.left + g.l.shift + 0.385 * h.photo.width;
      expect(x + flowerSize(g, 0)).toBeLessThan(back + 12);
    }
  });
});

describe("the hand", () => {
  it("goes from the page into the plant's space and back", () => {
    const g = grownGame();
    const [x, y] = onPage(fromPage(300, 200, 60, g.eye), g.eye);
    expect(x).toBeCloseTo(300, 4);
    expect(y).toBeCloseTo(200, 4);
  });
  it("bends a rose, plucks a petal when it pulls on, and throws it", () => {
    const g = grownGame();
    const [x, y] = flowerOnPage(g, 0);
    expect(take(g, x, y)).toBe(true);
    for (let i = 1; i <= 60; i++) {
      brush(g, x - i * 4, y - i, -480, -120);
      step(g, 0.009);
    }
    expect(g.hold?.on).toBe("petal");
    expect(g.fliers).toHaveLength(1);
    letGo(g, -400, -200);
    expect(g.fliers[0].way).toBe("air");
    run(g, 12);
    // The branch is quiet again and the petal has grown anew.
    expect(Math.max(...g.sway.u.map(Math.abs))).toBeLessThan(1);
    expect(Math.min(...g.blooms[0].grown)).toBe(1);
  });
  it("does not take the empty air", () => {
    expect(take(grownGame(), 1200, 300)).toBe(false);
  });
});

describe("by itself", () => {
  it("opens a bud and lets one petal sail for a while before it lies down", () => {
    const g = grownGame();
    idle(g);
    run(g, 2.2);
    expect(g.blooms[3].open).toBeGreaterThan(0.75);
    expect(g.fliers.map((f) => f.way)).toEqual(["air"]);
    // Clear of the rose it came from, to be seen, before it lies down.
    let far = 0;
    for (let t = 0; t < 8 && g.fliers[0]?.way === "air"; t += 0.05) {
      run(g, 0.05);
      far = Math.max(far, g.sway.flowerAt[1][0] - g.fliers[0].at[0]);
    }
    expect(far).toBeGreaterThan(g.plant.flowers[1].size * 1.3);
    expect(g.fliers.map((f) => f.way)).toEqual(["rest"]);
  });
});

describe("the three goes", () => {
  it("opens the nearest bud, then shakes petals down, then turns to gold and back", () => {
    const g = grownGame();
    const [x, y] = flowerOnPage(g, 4);
    expect(isShut(g, 4)).toBe(true);
    go(g, x, y);
    run(g, 3);
    expect(g.blooms[4].open).toBeGreaterThan(0.95);
    go(g, x, y);
    run(g, 0.9);
    expect(g.fliers.length).toBeGreaterThan(8);
    run(g, 30);
    go(g, x, y);
    expect(g.gold).not.toBeNull();
    run(g, 3.6);
    expect(g.fliers.some((f) => f.gold && f.way === "ring")).toBe(true);
    for (let t = 0; t < 8; t += 0.1) {
      run(g, 0.1);
      // The gold never flies across the two of them.
      for (const f of g.fliers) {
        const [px, py] = onPage(f.at, g.eye);
        // What is above the hero's edge is out of sight.
        if (f.way === "ring" && py > -f.size) expect(px).toBeLessThan(g.l.back ?? 0);
      }
    }
    run(g, 12);
    expect(g.gold).toBeNull();
    expect(g.fliers).toHaveLength(0);
    expect(g.busy).toBe(false);
  });
  it("keeps the gold off the faces where they dance above the title", () => {
    for (const h of [tall, phone]) {
      const g = grownGame(h);
      gild(g, [...g.sway.flowerAt[0]]);
      for (let t = 0; t < 9; t += 0.05) {
        run(g, 0.05);
        for (const f of g.fliers) for (const face of g.l.faces) {
          const [x, y] = onPage(f.at, g.eye);
          expect(Math.hypot((x - face.x) / face.rx, (y - face.y) / face.ry)).toBeGreaterThan(1);
        }
      }
    }
  });
});
