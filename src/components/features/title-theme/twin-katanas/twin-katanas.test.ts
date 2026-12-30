import { describe, expect, it } from "vitest";
import { createRng, type LogoLedge, type PictureView } from "../kit";
import { WHOLE } from "./bullet";
import { cutInTwo, middleOf, planeIn } from "./halves";
import { layOut, type Scene } from "./layout";
import { crossed, DONE, letterAt, pieceNow, slope, stepDamage, wound, type Damage } from "./letters";
import { hanging } from "./shots";
import { bladeNow, DRAW, newSlash, STROKE, timeScale } from "./slash";
import { depthFor, dot, fromScreen, qRotate, toScreen, type Camera, type V3 } from "./space";
import { dragCut, hover, invite, newWorld, step, tap, volley, type World } from "./world";

const ledgeOf = (width: number, height: number, ink: LogoLedge["ink"], phone = false) => ({ width, height, phone, ink, tops: new Float32Array(0) }) as unknown as LogoLedge;
const viewOf = (x: number, scale: number) => ({ x, y: 0, scale, width: 1280 * scale, height: 720 * scale }) as unknown as PictureView;
const DESK = layOut(ledgeOf(1440, 540, { left: 48, top: 218, width: 500, height: 84 }), viewOf(480, 0.75), null, 1.12) as Scene;
const LAPTOP = layOut(ledgeOf(1280, 480, { left: 48, top: 158, width: 500, height: 84 }), viewOf(427, 0.6666), null, 1.12) as Scene;
const WIDE = layOut(ledgeOf(1920, 648, { left: 48, top: 326, width: 500, height: 84 }), viewOf(768, 0.9), null, 1.12) as Scene;
const PHONE = layOut(ledgeOf(390, 431, { left: 65, top: 187, width: 260, height: 44 }, true), viewOf(0, 0.3047), null, 1.12) as Scene;

function world(scene: Scene): World {
  const w = newWorld(7, scene, (x) => (x > scene.ink.left && x < scene.ink.left + scene.ink.width ? scene.ink.top : Infinity), () => false);
  volley(w, true);
  return w;
}
const run = (w: World, seconds: number) => {
  let busy = true;
  for (let i = 0; i < seconds * 60; i++) busy = step(w, 1 / 60);
  return busy;
};
const seen = (w: World, i: number) => toScreen(w.scene.cam, w.shots[i].hang);

describe("the air in front of the photo", () => {
  it("finds the same place on the screen and in the air", () => {
    const cam: Camera = { cx: 700, cy: 250, p: 1100 };
    const p = toScreen(cam, fromScreen(cam, 120, 400, depthFor(cam, 0.5)));
    expect([p.x, p.y, p.s].map((v) => Math.round(v * 100) / 100)).toEqual([120, 400, 0.5]);
  });
  it("hangs no far bullet in front of the title, at any width", () => {
    for (const s of [DESK, LAPTOP, WIDE, PHONE]) {
      for (const slot of s.slots) {
        const p = toScreen(s.cam, slot.hang);
        if (p.s >= 1) continue;
        const r = s.size * p.s * 0.5;
        const over = p.x + r > s.ink.left && p.x - r < s.ink.left + s.ink.width && p.y + r * 0.6 > s.ink.top && p.y - r * 0.6 < s.ink.top + s.ink.height;
        expect(over).toBe(false);
      }
    }
  });
});

describe("a wide screen", () => {
  it("has a bullet over the title, however low the title stands", () => {
    const over = WIDE.slots.map((o) => toScreen(WIDE.cam, o.hang)).filter((p) => p.x < 560 && p.y < WIDE.ink.top);
    expect(over.length).toBeGreaterThan(0);
  });
});

describe("a cut", () => {
  const blow = { n: [0, 1, 0] as V3, along: [1, 0, 0] as V3, through: [0, 0, 0] as V3 };
  it("leaves two halves that part, each with its own mass", () => {
    const [a, b] = cutInTwo(createRng(3), { at: [0, 0, 0], q: [0, 0, 0, 1], size: 100, v: [0, 0, 0], seed: 0.4 }, blow);
    expect(a.com[1]).toBeGreaterThan(5);
    expect(b.com[1]).toBeLessThan(-5);
    expect(a.v[1] - b.v[1]).toBeGreaterThan(300);
    expect(dot(a.a.slice(0, 3) as V3, b.a.slice(0, 3) as V3)).toBeCloseTo(-1);
  });
  it("always goes well through the slug, however far off the line is", () => {
    const p = planeIn([0, 0, 0, 1], [0, 0, 0], 100, [0, 1, 0], [0, 400, 0]);
    expect(Math.abs(p[3])).toBeLessThan(0.21);
    expect(middleOf(p, WHOLE)).not.toEqual([0, 0, 0]);
  });
  it("lets the blade reach the place as it is drawn, then hold, then go", () => {
    const s = newSlash(0, { x: 700, y: 300 }, { x: -0.6, y: -0.8 }, { x: 300, y: 120 }, { x: 0.6, y: 0.8 }, 380, 1000, 1);
    s.t = DRAW;
    expect(bladeNow(s)?.tip).toBeGreaterThan(s.to);
    expect(s.strip.every(Number.isFinite)).toBe(true);
    s.t = STROKE + 0.01;
    expect(bladeNow(s)).toBeNull();
  });
  it("slows the scene and gives the time back within a second", () => {
    expect(timeScale(0.2)).toBeLessThan(0.2);
    expect(timeScale(0.95)).toBe(1);
  });
});

describe("the title", () => {
  it("knows its letters", () => {
    const { ink } = DESK;
    expect(letterAt(ink, 60, 260, 0)).toBe(0);
    expect(letterAt(ink, 540, 260, 0)).toBe(8);
    expect(letterAt(ink, 60, 400, 6)).toBe(-1);
    expect(crossed(ink, { x: 80, y: 200 }, { x: 80, y: 330 })?.letter).toBe(0);
    expect(crossed(ink, { x: 80, y: 100 }, { x: 400, y: 100 })).toBeNull();
  });
  it("always cuts down hill, never level or upright", () => {
    for (const d of [{ x: 1, y: 0 }, { x: -1, y: 0.01 }, { x: 0, y: 1 }, { x: 0.3, y: -0.9 }]) {
      const s = slope(d);
      expect(s.y).toBeGreaterThan(0.2);
      expect(Math.abs(s.x)).toBeGreaterThan(0.5);
    }
  });
  it("waits a beat, slides, and is taped back crooked within two seconds", () => {
    const d: Damage = { letter: 4, kind: "slice", x: 10, y: 10, dir: { x: 0.8, y: 0.6 }, tape: "tape", seed: 0.5, t: 0.3, off: -1 };
    expect(pieceNow(d).along).toBe(0);
    expect(pieceNow({ ...d, t: 0.86 }).along).toBeGreaterThan(0.3);
    const held = pieceNow({ ...d, t: DONE });
    expect(held.tape).toBe(1);
    expect(held.along).toBeLessThan(0.08);
    expect(held.turn).not.toBe(0);
    expect(DONE).toBeLessThan(2);
  });
  it("never carries more wounds than it can be read with", () => {
    const list: Damage[] = [];
    for (let i = 0; i < 7; i++) {
      wound(list, { letter: i, kind: "slice", x: 0, y: 0, dir: { x: 0.8, y: 0.6 }, tape: "tape", seed: 0.1 }, 2);
      for (let k = 0; k < 120; k++) stepDamage(list, 1 / 60);
    }
    expect(list.length).toBe(2);
  });
});

describe("playing", () => {
  it("cuts the bullet nearest to a click, also from beside it", () => {
    const w = world(DESK);
    const p = seen(w, 0);
    tap(w, p.x + 60, p.y + 20);
    run(w, 0.15);
    expect(w.halves.length).toBe(2);
    expect(w.cuts).toBe(1);
  });
  it("answers a click on nothing with a shot at that very place", () => {
    const w = world(DESK);
    tap(w, 700, 470);
    run(w, 0.6);
    expect(w.cuts).toBe(1);
    const half = toScreen(w.scene.cam, w.halves[0].com);
    expect(Math.hypot(half.x - 700, half.y - 470)).toBeLessThan(140);
  });
  it("cuts along the drag", () => {
    const w = world(DESK);
    const p = seen(w, 0);
    expect(dragCut(w, { x: p.x - 60, y: p.y }, { x: p.x + 60, y: p.y }, { x: 1, y: 0 }, true)).toBe("bullet");
    run(w, 0.1);
    const face = qRotate(w.halves[0].q, w.halves[0].a.slice(0, 3) as V3);
    expect(Math.abs(face[0])).toBeLessThan(0.2);
  });
  it("shows the line before the click, and cuts along that very line", () => {
    const w = world(DESK);
    const p = seen(w, 0);
    hover(w, p.x, p.y);
    const line = w.mark?.dir;
    if (!line) throw new Error("no line over the bullet");
    run(w, 1);
    expect(w.ready).toContain(1);
    tap(w, p.x, p.y);
    expect(w.mark).toBeNull();
    const cut = w.slashes[0].dir;
    expect(Math.abs(cut.x * line.y - cut.y * line.x)).toBeLessThan(0.02);
  });
  it("lets the sword back down when the hand leaves", () => {
    const w = world(DESK);
    const p = seen(w, 0);
    hover(w, p.x, p.y);
    run(w, 1);
    hover(w, p.x, p.y + 400);
    expect(run(w, 5)).toBe(false);
    expect([w.mark, ...w.ready]).toEqual([null, 0, 0]);
  });
  it("invites, moves every bullet a little, and goes back to sleep", () => {
    const w = world(DESK);
    run(w, 5);
    const before = w.shots.map((s) => s.u);
    invite(w);
    run(w, 0.4);
    expect(w.mark).not.toBeNull();
    expect(Math.max(...w.ready)).toBeGreaterThan(0.9);
    expect(run(w, 2.6)).toBe(false);
    expect(w.shots.every((s, i) => s.u > before[i])).toBe(true);
  });
  it("makes the title pay for the third cut", () => {
    const w = world(PHONE);
    for (let i = 0; i < 3; i++) {
      const s = w.shots.find(hanging);
      if (!s) throw new Error("no bullet hangs");
      const p = toScreen(w.scene.cam, s.hang);
      tap(w, p.x, p.y);
      run(w, 2.4);
    }
    expect(w.damage.length).toBe(1);
    expect(w.damage[0].letter).toBeLessThan(8);
  });
  it("brings a new bullet for each that was cut, and comes to rest", () => {
    const w = world(DESK);
    const p = seen(w, 0);
    tap(w, p.x, p.y);
    expect(run(w, 7)).toBe(false);
    expect(w.shots.length).toBe(DESK.slots.length);
    expect(w.halves.filter((h) => !h.rest).length).toBe(0);
  });
});
