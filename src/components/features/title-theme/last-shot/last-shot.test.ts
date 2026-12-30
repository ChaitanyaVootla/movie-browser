import { describe, expect, it } from "vitest";
import { createRng } from "../kit";
import { buildingAt, BUILDINGS, LEFT, RIGHT } from "./buildings";
import { charges, chargedFloors, falling, fallTime, firedAt, scaleOf, topOf } from "./collapse";
import { dustFrom, JET, MAX_PUFFS, puff, stepPuffs, STRIDE, writePuffs, type Puff } from "./dust";
import { PANES, people, PIC_H, PIC_W } from "./outline";
import { LAST_SHOT_DEFAULTS, parseLastShotParams } from "./params";
import { createTilt, fromPicture, toPicture, type PictureView } from "../kit";
import { buildPlates } from "./plates";
import { advance, allDown, blow, gate, guest, GUEST_AT, newShow, since, SLIP, slipping, stands, strike } from "./sequence";

const FRAME = 1 / 24;
const all = () => true;

describe("the skyline", () => {
  it("finds the building under a point, the nearest within reach, and none in the sky", () => {
    expect(buildingAt(740, 660, 20, all)).toBe(0);
    expect(buildingAt(1300, 500, 20, all)).toBe(1);
    expect(buildingAt(1788, 640, 60, all)).toBe(3);
    expect(buildingAt(1500, 120, 60, all)).toBe(-1);
  });
  it("skips a building that is down already", () => {
    expect(buildingAt(740, 660, 20, (i) => i !== 0)).toBe(-1);
  });
  it("keeps the traced outline and the panes on the picture", () => {
    const outline = people();
    expect(outline.length).toBeGreaterThan(200);
    for (const [x, y] of outline) {
      expect(x).toBeGreaterThan(700);
      expect(x).toBeLessThan(1720);
      expect(y).toBeGreaterThan(300);
      expect(y).toBeLessThan(PIC_H);
    }
    expect(PANES).toHaveLength(8);
  });
});

describe("a fall", () => {
  it("fires every charge before the building lets go, starting at the touched floor", () => {
    for (const b of BUILDINGS) {
      const floors = chargedFloors(b);
      const plan = charges(b, { x: b.faces[0].quad[0][0] + 20, y: floors[floors.length - 1] });
      expect(plan).toHaveLength(floors.length * 3);
      expect(plan[0]).toMatchObject({ at: 0, y: floors[floors.length - 1] });
      expect(Math.max(...plan.map((c) => c.at))).toBeLessThan(b.at + 0.06);
      expect(firedAt(b, plan)[floors.length - 1]).toBe(0);
    }
  });
  it("gains speed, ends in its own foot and stays there", () => {
    expect(falling(LEFT, 0.5)).toEqual({ by: 0, speed: 0 });
    expect(falling(LEFT, 1.6).by).toBeGreaterThan(falling(LEFT, 1.2).by * 2);
    expect(falling(LEFT, fallTime(LEFT) + 1)).toEqual({ by: LEFT.ground - topOf(LEFT), speed: 0 });
    expect(fallTime(RIGHT)).toBeLessThan(3);
  });
  it("makes less dust the farther away it stands, and all of it settles", () => {
    expect(scaleOf(LEFT)).toBeGreaterThan(scaleOf(BUILDINGS[2]));
    expect(scaleOf(BUILDINGS[2])).toBeGreaterThan(scaleOf(BUILDINGS[3]));
    const rng = createRng(1);
    const list: Puff[] = [];
    const floors = firedAt(LEFT, charges(LEFT, { x: 0, y: 0 }));
    let most = 0;
    for (let t = 0; t < 10; t += FRAME) {
      dustFrom(rng, list, LEFT, t, FRAME, floors);
      stepPuffs(list, FRAME, t);
      most = Math.max(most, list.length);
    }
    expect(most).toBeGreaterThan(150);
    expect(most).toBeLessThan(MAX_PUFFS);
    expect(list).toHaveLength(0);
  });
  it("shoots thin jets out of both walls that are gone in a third of a second", () => {
    const rng = createRng(3);
    const list: Puff[] = [];
    const floors = firedAt(LEFT, charges(LEFT, { x: 0, y: 0 }));
    let [left, right] = [Infinity, -Infinity];
    for (let t = 0; t < 1.6; t += FRAME) {
      dustFrom(rng, list, LEFT, t, FRAME, floors);
      stepPuffs(list, FRAME, t);
      for (const p of list.filter((q) => q.thin === JET)) {
        expect(p.life).toBeLessThan(0.4);
        left = Math.min(left, p.x - p.r);
        right = Math.max(right, p.x + p.r);
      }
    }
    expect(left).toBeLessThan(LEFT.faces[0].quad[3][0] - 60);
    expect(right).toBeGreaterThan(LEFT.faces[0].quad[1][0] + 60);
  });
  it("runs along the street first, then climbs, and thins from the top", () => {
    const rng = createRng(4);
    const list: Puff[] = [];
    const floors = firedAt(LEFT, charges(LEFT, { x: 0, y: 0 }));
    const seen = new Map<string, { wide: number; high: number }>();
    for (let f = 0; f < 6.5 / FRAME; f++) {
      const t = f * FRAME;
      dustFrom(rng, list, LEFT, t, FRAME, floors);
      stepPuffs(list, FRAME, t);
      const body = list.filter((p) => p.foot > 0 && p.age < p.life * 0.8);
      if (f % 12 === 0 && body.length) seen.set((f / 24).toFixed(1), { wide: Math.max(...body.map((p) => Math.abs(p.x - 740))), high: LEFT.ground - Math.min(...body.map((p) => p.y)) });
    }
    const at = (t: string) => seen.get(t) ?? { wide: 0, high: 0 };
    expect(at("1.5").wide).toBeGreaterThan(300);
    expect(at("3.0").high).toBeGreaterThan(200);
    expect(at("6.0").high).toBeLessThan(at("3.5").high * 0.75);
  });
  it("writes smoke, dust and flashes far to near and never more than fit", () => {
    const rng = createRng(2);
    const list: Puff[] = [puff(rng, { kind: 2, z: 9, age: 0.1, life: 0.5 }), puff(rng, { kind: 1, z: -1, age: 1 })];
    for (let t = 0; t < 1.8; t += FRAME) dustFrom(rng, list, RIGHT, t, FRAME, firedAt(RIGHT, charges(RIGHT, { x: 0, y: 0 })));
    list.forEach((p) => (p.age = Math.max(p.age, 0.1)));
    const out = new Float32Array(MAX_PUFFS * STRIDE);
    const [smoke, dust, flashes] = writePuffs(list, out, () => 0);
    expect([smoke, flashes]).toEqual([1, 1]);
    expect(dust).toBeGreaterThan(50);
    expect(out[11]).toBe(1);
    expect(out[STRIDE + 11]).toBe(0);
    expect(out[(smoke + dust) * STRIDE + 11]).toBe(2);
    const crowd = Array.from({ length: MAX_PUFFS + 50 }, () => puff(rng, { age: 0.5, life: 1 }));
    expect(writePuffs(crowd, out, () => 0).reduce((m, n) => m + n)).toBe(MAX_PUFFS);
  });
});

describe("the reel", () => {
  const run = (hits: readonly (readonly [number, number])[], seconds: number, each: (now: number, back: boolean) => void) => {
    const s = newShow();
    const queue = [...hits];
    for (let now = 0; now < seconds; now += FRAME) {
      while (queue.length && queue[0][1] <= now) strike(s, (queue.shift() as readonly [number, number])[0], now);
      each(now, advance(s, now));
    }
    return s;
  };

  it("a building falls once, and none while the film slips", () => {
    const s = newShow();
    expect(strike(s, 0, 1)).toBe(true);
    expect(strike(s, 0, 2)).toBe(false);
    expect(since(s, 0, 3)).toBe(2);
    s.slip = 4;
    expect(strike(s, 1, 4)).toBe(false);
  });
  it("brings the rest down after both towers, slips once and gives the city back", () => {
    const backs: number[] = [];
    const s = run([[0, 0.5], [1, 1]], 30, (now, back) => back && backs.push(now));
    expect(backs).toHaveLength(1);
    expect(backs[0]).toBeGreaterThan(8);
    expect(backs[0]).toBeLessThan(11.5);
    expect(s.rounds).toBe(1);
    expect(slipping(s)).toBe(false);
    expect(BUILDINGS.every((_, i) => stands(s, i))).toBe(true);
    expect(allDown(s)).toBe(false);
  });
  it("comes back by itself when only one was hit and nobody goes on", () => {
    let at = 0;
    run([[2, 0]], 40, (now, back) => (at = back ? now : at));
    expect(at).toBeGreaterThan(20);
  });
  it("shows the odd picture for one frame of film", () => {
    const s = newShow();
    s.slip = 0;
    const shown = Array.from({ length: 24 * 3 }, (_, i) => gate(s, i * FRAME + 0.001).other).filter(Boolean);
    expect(shown).toHaveLength(1);
    expect(SLIP.back - SLIP.other).toBeLessThanOrEqual(FRAME + 0.001);
  });
  it("has a stranger in the room for one frame, from the second reel on", () => {
    const s = newShow();
    strike(s, 0, 0);
    const seen = () => Array.from({ length: 60 }, (_, i) => guest(s, i * FRAME, (i + 1) * FRAME)).filter(Boolean).length;
    expect(seen()).toBe(0);
    s.rounds = 1;
    expect(seen()).toBe(1);
    expect(guest(s, GUEST_AT - 0.01, GUEST_AT)).toBe(true);
  });
  it("the light of the blasts never flickers: at most three swells a second, however fast one clicks", () => {
    const swells: number[] = [];
    const s = newShow();
    let before = 0;
    let rising = false;
    for (let now = 0; now < 9; now += FRAME) {
      BUILDINGS.forEach((_, i) => now >= i * 0.12 && stands(s, i) && now < 2 && strike(s, i, now));
      const { light } = blow(s, now);
      if (light > before + 0.02 && !rising) swells.push(now);
      rising = light > before + 0.001 || (rising && light >= before);
      before = light;
      expect(light).toBeLessThanOrEqual(1);
    }
    for (const t of swells) expect(swells.filter((u) => u >= t && u < t + 1).length).toBeLessThanOrEqual(3);
  });
});

describe("the picture", () => {
  const view: PictureView = { x: 480, y: 0, scale: 0.375, crop: [0, 0, 1, 1] };
  it("goes from screen to picture and back", () => {
    const p = toPicture(view, 757.5, 247.5);
    expect(p).toEqual({ x: 740, y: 660 });
    expect(fromPicture(view, p.x, p.y)).toEqual({ x: 757.5, y: 247.5 });
  });
  it("tilts toward the pointer, never past the edge, and comes to rest", () => {
    const t = createTilt();
    let at: readonly [number, number] = [0, 0];
    for (let i = 0; i < 80; i++) at = t.step(FRAME, i * FRAME, { x: 9, y: -0.5 });
    expect(at[0]).toBeCloseTo(1, 1);
    expect(at[0]).toBeLessThanOrEqual(1);
    expect(at[1]).toBeCloseTo(-0.5, 1);
    expect(t.moving).toBe(false);
  });
  it("fills the room out of the plates without black or streaks, and takes the towers out of the clean one", () => {
    const [w, h] = [320, 180];
    const photo = new Uint8ClampedArray(w * h * 4).fill(255);
    const room = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        const [px, py] = [(x / w) * PIC_W, (y / h) * PIC_H];
        const bar = Math.abs(px - 1280) < 12;
        const tower = px > 574 && px < 900 && py > 360 && py < 920;
        room[i] = bar ? 255 : 0;
        photo.set(bar ? [0, 0, 0] : tower ? [90, 40, 30] : [10, 60, 80], i * 4);
      }
    }
    const steps = buildPlates(photo, room, w, h);
    let step = steps.next();
    while (!step.done) step = steps.next();
    const { stand, clean } = step.value;
    const at = (px: Uint8ClampedArray, x: number, y: number) => [...px.slice((Math.round((y / PIC_H) * h) * w + Math.round((x / PIC_W) * w)) * 4).slice(0, 3)];
    expect(at(stand, 1280, 200)[2]).toBeGreaterThan(70);
    expect(at(stand, 740, 660)).toEqual([90, 40, 30]);
    const [r, g, b] = at(clean, 740, 660);
    expect(Math.abs(r - 10) + Math.abs(g - 60) + Math.abs(b - 80)).toBeLessThan(12);
  });
});

describe("params", () => {
  it("fall back to the defaults and stay in range", () => {
    expect(parseLastShotParams({ fire: "x" })).toEqual(LAST_SHOT_DEFAULTS);
    expect(parseLastShotParams({ first: 99 }).first).toBe(20);
  });
});
