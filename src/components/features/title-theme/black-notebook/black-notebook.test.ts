import { describe, expect, it } from "vitest";
import { CORNER, dot, type Vec3 } from "../kit/mesh/mesh";
import { createRng } from "../kit/rng";
import type { Go, SurfaceScene } from "../kit/surface";
import { Timeline } from "../kit/surface/events";
import { aim, edgeAt, fromBite, leftAt, skinAt } from "./apple";
import { BLACK_NOTEBOOK } from "./black-notebook";
import { Flock, Lift, WIDE_OPEN } from "./motion";
import { INK, ROWS, writing } from "./pen";
import { besideTheBook, HE, LONG, seatOf, seen, under, WIDE, world } from "./seat";

const scene = (width: number, height: number, ink: number[], still: number[], phone = false): SurfaceScene => ({
  width, height, phone, texts: [], people: [], corner: { x: 0, y: 0 },
  ink: { left: ink[0], top: ink[1], width: ink[2], height: ink[3] }, still: { left: still[0], top: still[1], width: still[2], height: still[3] },
});
const DESK = scene(1440, 540, [48, 165, 500, 137], [480, 0, 960, 540]);
const WIDER = scene(1920, 564, [48, 189, 500, 137], [917, 0, 1003, 564]);
const PHONE = scene(390, 487, [13, 187, 364, 100], [0, 0, 390, 219], true);
const TABLET = scene(820, 708, [32, 349, 500, 137], [-439, 0, 1259, 708]);

describe("where the book lies", () => {
  it.each([["1440", DESK, 1], ["1920", WIDER, 1], ["820", TABLET, 1], ["390", PHONE, 0.87]] as const)("puts the title of the cover where the page has its own, %s", (_, s, share) => {
    const seat = seatOf(s);
    const [a, b, w, h] = seat.title;
    const high = seat.thick + 5 * seat.k;
    const left = seen(seat.eye, world(seat, a, b + h / 2, high));
    const right = seen(seat.eye, world(seat, a + w, b + h / 2, high));
    expect(left[0]).toBeCloseTo(s.ink.left, 0);
    expect(left[1]).toBeCloseTo(s.ink.top + s.ink.height / 2, 0);
    expect(right[0] - left[0]).toBeCloseTo(s.ink.width * share, 0);
    // The lower edge of the picture is still on the book.
    expect(under(seat, s.ink.left + 60, s.height, high)[1]).toBeLessThan(seat.long);
    const back = under(seat, right[0], right[1], high);
    expect(back[0]).toBeCloseTo(a + w, 3);
    expect(back[1]).toBeCloseTo(b + h / 2, 3);
  });
  it.each([[1440, 540], [1920, 564], [820, 708]])("has him stand right of the title at %i, and the still reaches the right edge", (width, height) => {
    const at = { left: width - height * 1.78, top: 0, width: height * 1.78, height };
    const { left, scale } = besideTheBook({ width, height }, at, 548);
    expect(left + at.width * scale * HE).toBeGreaterThan(548);
    expect(left + at.width * scale).toBeGreaterThanOrEqual(width - 1);
  });
});

describe("what is written", () => {
  const { marks, blots, firstRows } = writing();
  it("goes on in time, stays on the page and leaves the title alone", () => {
    marks.forEach((m, i) => {
      expect(m.end).toBeGreaterThan(m.start);
      if (i) expect(m.start).toBeGreaterThanOrEqual(marks[i - 1].end - 1e-9);
      for (const [x, y] of [m.from, m.to]) {
        expect(x).toBeGreaterThan(20);
        expect(x).toBeLessThan(WIDE - 14);
        expect(y).toBeGreaterThan(8);
        expect(y).toBeLessThan(LONG);
        // The title stands from 56 to 204.
        expect(y < 52 || y > 206).toBe(true);
      }
    });
    expect(marks[marks.length - 1].end).toBeLessThanOrEqual(1);
    expect(firstRows).toBeGreaterThan(0.1);
    expect(firstRows).toBeLessThan(0.6);
    for (const b of blots) expect(b.when).toBeLessThanOrEqual(1);
    expect(ROWS.length).toBeGreaterThan(5);
  });
});

describe("the bite", () => {
  it("lies inside the apple, has one closed edge and does not reach the stem or the eye", () => {
    for (let i = 0; i < 48; i++) {
      const round = (i / 48) * Math.PI * 2;
      const edge = edgeAt(round);
      expect(edge).toBeGreaterThan(0.2);
      expect(edge).toBeLessThan(0.95);
      for (let t = 0.02; t < edge; t += 0.03) {
        const d = fromBite(round, t);
        expect(leftAt(d)).toBeLessThan(1.1);
        expect(leftAt(d)).toBeGreaterThan(0.3);
      }
    }
    for (const down of [0.02, 0.3, Math.PI - 0.3]) for (let r = 0; r < 6; r++) expect(leftAt(aim(r, down))).toBeGreaterThan(skinAt(r, down));
  });
});

describe("lifted and let go", () => {
  it("falls shut, never through the block, and rests", () => {
    const lift = new Lift();
    lift.v = 3;
    let [most, hit] = [0, 0];
    for (let i = 0; i < 600; i++) {
      lift.step(1 / 60);
      expect(lift.x).toBeGreaterThanOrEqual(0);
      most = Math.max(most, lift.x);
      hit = Math.max(hit, lift.hit);
    }
    expect(most).toBeGreaterThan(0.2);
    expect(hit).toBeGreaterThan(0.8);
    expect(lift.step(1 / 60)).toBe(false);
  });
  it("sends every leaf over and lies still again", () => {
    const flock = new Flock();
    for (let i = 0; i < 26; i++) flock.send(1, 0.4, i * 0.055);
    for (let i = 0; i < 240; i++) {
      flock.step(1 / 60);
      for (const b of flock.bends(0, 0, 0, WIDE_OPEN)) if (b) expect(b.open <= WIDE_OPEN + 0.05 && b.open >= 0).toBe(true);
    }
    expect(flock.turned).toBe(26);
    expect(flock.bends(0, 1, 0, 0).every((b) => b === null)).toBe(true);
  });
  it("keeps the leaves under the board while it shuts", () => {
    const flock = new Flock();
    for (let i = 0; i < 8; i++) flock.send(i % 2 ? 1 : -1, 0.5, i * 0.03);
    for (let i = 0; i <= 30; i++) {
      flock.step(1 / 60);
      const roof = WIDE_OPEN * (1 - i / 30);
      for (const b of flock.bends(0, 0, 0, roof)) if (b) expect(b.open).toBeLessThan(roof);
    }
    expect(flock.bends(0, 0, 0, 0).every((b) => b === null)).toBe(true);
  });
});

const start = (s: SurfaceScene) => {
  const time = new Timeline();
  let now = 0;
  const p = BLACK_NOTEBOOK.play({ scene: s, time, rng: createRng(7), now: () => now, tops: null });
  const look = () => ({ points: Float32Array.from(p.points?.() ?? []), bones: [...p.bones()], values: JSON.stringify(p.values()) });
  const run = (seconds: number, each: () => void = () => {}) => {
    let moving = false;
    for (let i = 0; i < seconds * 60; i++) {
      now += 1 / 60;
      time.step(now);
      moving = p.step(1 / 60);
      each();
    }
    return moving;
  };
  return { p, look, run };
};
const apple = (bones: readonly number[]): Vec3 => {
  const at = bones[31] ? 16 : 32;
  return [bones[at + 12], bones[at + 13], bones[at + 14]];
};

describe("the whole thing", () => {
  it.each([["desktop", DESK], ["phone", PHONE]] as const)("comes back to the same rest after every click, %s", (_, s) => {
    const { p, look, run } = start(s);
    run(1);
    const rest = look();
    const numbers = (JSON.stringify(rest.values).match(/-?[\d.]+(e-?\d+)?/g) ?? []).map(Number);
    for (const go of [1, 2, 3] as Go[]) {
      p.click(go, s.ink.left + 100, s.ink.top + 40);
      expect(run(0.5)).toBe(true);
      expect(run(go === 2 ? 16 : 12)).toBe(false);
      const now = look();
      (JSON.stringify(now.values).match(/-?[\d.]+(e-?\d+)?/g) ?? []).forEach((v, i) => expect(Number(v)).toBeCloseTo(numbers[i], 4));
      now.bones.forEach((b, i) => expect(b).toBeCloseTo(rest.bones[i], 4));
      if (now.points.length) for (let i = 0; i < now.points.length; i += 7) expect(Math.abs(now.points[i] - rest.points[i])).toBeLessThan(0.02);
    }
  });
  it("has the apple away while the book is open, and it falls back on its place", () => {
    const { p, look, run } = start(DESK);
    run(1);
    const home = apple(look().bones);
    p.click(1, 300, 200);
    run(1.6);
    run(1.6, () => {
      const b = p.bones();
      // Hidden, or above the picture.
      expect(b[31] === 0 || b[29] < -60).toBe(true);
    });
    run(8);
    apple(look().bones).forEach((v, i) => expect(v).toBeCloseTo(home[i], 3));
  });
  it("rolls when it is pushed, stays on the board and comes home", () => {
    const { p, look, run } = start(DESK);
    run(1);
    const home = apple(look().bones);
    const n = seatOf(DESK).n;
    const [x, y] = seen(seatOf(DESK).eye, home);
    p.stroke({ from: { x: x + 40, y }, to: { x: x - 20, y: y + 5 }, speed: 1500, way: -60 } as never);
    let far = 0;
    run(1.5, () => {
      const at = apple(p.bones());
      far = Math.max(far, Math.hypot(...at.map((v, i) => v - home[i])));
      expect(Math.abs(dot(at, n) - dot(home, n))).toBeLessThan(12);
    });
    expect(far).toBeGreaterThan(25);
    // The title's last letters stay free.
    expect(far).toBeLessThan(85);
    run(10);
    apple(p.bones()).forEach((v, i) => expect(v).toBeCloseTo(home[i], 3));
  });
  it("never makes a mess of two seconds of scribbling, open or shut", () => {
    for (const open of [false, true]) {
      const { p, run } = start(DESK);
      run(1);
      if (open) p.click(3, 300, 200);
      let [i, most] = [0, 0];
      run(2, () => {
        i++;
        p.stroke({ from: { x: 250 + (i % 2) * 330, y: 180 + ((i * 37) % 260) }, to: { x: 250 + ((i + 1) % 2) * 330, y: 180 + (((i + 1) * 37) % 260) }, speed: 6000, way: 330 } as never);
        const points = p.points?.();
        if (points && i % 6 === 0) for (let c = 0; c < points.length; c += CORNER) for (const m of [0, 1, 2]) most = Math.max(most, Number.isFinite(points[c + m]) ? Math.abs(points[c + m]) : 1e9);
      });
      expect(most).toBeLessThan(1800);
      expect(run(14)).toBe(false);
    }
  }, 20_000);
  it("has ink only on its own bone", () => {
    const { points } = BLACK_NOTEBOOK.mesh();
    expect(points.length / CORNER).toBeLessThan(65_536);
    for (let c = 0; c < points.length; c += CORNER) expect(points[c + 6] === INK).toBe(points[c + 10] === 3);
  });
});
