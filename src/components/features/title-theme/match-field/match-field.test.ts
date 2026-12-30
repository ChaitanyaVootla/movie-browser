import { describe, expect, it } from "vitest";
import { circleHitsRect } from "../kit";
import { BURNING, burnt, createCrowd, hissLasts, LAST, light, renew, stepCrowd } from "./crowd";
import { fromWords, MOST, plant, sceneOf, thickness, type Measured } from "./layout";
import { createNet, RISE, stepNet } from "./light";
import { MATCH_FIELD_DEFAULTS, parseMatchFieldParams } from "./params";
import { createPlay, still, stepPlay, strike, stroke, touch, untilNext, type Play } from "./play";

const DESK: Measured = {
  width: 1440, height: 540, phone: false,
  ink: { left: 48, top: 262, width: 497, height: 62 },
  rows: [{ left: 48, top: 356, width: 384, height: 23 }, { left: 48, top: 422, width: 252, height: 32 }, { left: 48, top: 466, width: 257, height: 42 }],
  photo: { left: 480, top: 0, width: 960, height: 540 },
};
const PHONE: Measured = {
  width: 390, height: 400, phone: true,
  ink: { left: 65, top: 187, width: 260, height: 32 },
  rows: [{ left: 30, top: 232, width: 331, height: 20 }, { left: 69, top: 286, width: 252, height: 32 }, { left: 66, top: 326, width: 257, height: 42 }],
  photo: { left: 0, top: 0, width: 390, height: 219 },
};
const playOf = (m: Measured, seed = 7): Play => {
  const scene = sceneOf(m, 1, 1);
  if (!scene) throw new Error("no scene");
  const play = createPlay(scene, plant(scene, seed), seed, MATCH_FIELD_DEFAULTS, scene.height + scene.s * 1.5);
  play.own = false;
  return play;
};
const run = (p: Play, seconds: number, each?: () => void) => {
  for (let i = 0; i < seconds * 60; i++) {
    stepPlay(p, 1 / 60);
    each?.();
  }
};

describe("the crowd's place", () => {
  it.each([["desk", DESK], ["phone", PHONE]])("keeps the words and her face free (%s)", (_, m) => {
    for (const seed of [1, 7, 23]) {
      const { scene: l, crowd } = playOf(m, seed);
      expect(crowd.n).toBeGreaterThan(120);
      expect(crowd.n).toBeLessThanOrEqual(MOST);
      for (const k of crowd.sticks) {
        const box = { left: k.x - 3, top: k.y - k.up * k.tall, width: 6, height: k.up * k.tall };
        expect(circleHitsRect(l.face, box)).toBe(false);
        for (const r of l.rows) expect(box.left < r.left + r.width && k.x + 3 > r.left && box.top < r.top + r.height && k.y > r.top).toBe(false);
      }
    }
  });
  it("draws the farthest first", () => {
    const { sticks } = playOf(DESK).crowd;
    for (let i = 60; i < sticks.length; i++) expect(sticks[i].gz).toBeLessThan(sticks[i - 60].gz + 0.4);
  });
});

describe("the crowd's edges", () => {
  it("thins out toward her, not along one straight line", () => {
    const { scene: l } = playOf(DESK);
    const ends = Array.from({ length: 12 }, (_, i) => {
      for (let x = l.width; x > 0; x -= 4) if (thickness(l, x, 200, 3 + i * 0.9) > 0.5) return x;
      return 0;
    });
    expect(Math.max(...ends) - Math.min(...ends)).toBeGreaterThan(12);
  });
  it("stands shorter and thinner at the words", () => {
    const { scene: l } = playOf(DESK);
    const near = fromWords(l, 60, 380, 60);
    const far = fromWords(l, 640, 140, 60);
    expect(near).toBeLessThan(far);
  });
});

describe("the fire", () => {
  it("a head hisses for 80 to 150 ms", () => {
    for (const size of [0, 0.5, 1]) {
      expect(hissLasts(size)).toBeGreaterThanOrEqual(0.08);
      expect(hissLasts(size)).toBeLessThanOrEqual(0.1501);
    }
  });
  it("the tips go out one by one, never many at once", () => {
    const c = createCrowd(playOf(DESK).crowd.sticks, 3);
    c.mode.fill(2);
    c.glow.fill(1);
    c.front.fill(0.2);
    let before = c.n;
    let most = 0;
    for (let i = 1; i <= (LAST + 0.6) * 60; i++) {
      stepCrowd(c, 1 / 60, null, false, i / 60);
      const now = c.glow.reduce((k, g) => k + (g > 0.3 ? 1 : 0), 0);
      most = Math.max(most, before - now);
      before = now;
    }
    expect(before).toBe(0);
    expect(most).toBeLessThan(c.n * 0.06);
  });
  it("runs through the whole field from one click, then the field is new", () => {
    const p = playOf(DESK);
    expect(touch(p, 640, 250)).toBe(true);
    run(p, 7);
    expect(burnt(p.crowd)).toBeGreaterThan(0.8);
    run(p, 14);
    expect(p.goes).toBe(1);
    expect(burnt(p.crowd)).toBeLessThan(0.05);
  });
  it("the field's own spark lights only a few, which go out", () => {
    const p = playOf(DESK);
    Object.assign(p, { own: true, every: 1000 });
    run(p, 14);
    expect(burnt(p.crowd)).toBeGreaterThan(0);
    expect(burnt(p.crowd) * p.crowd.n).toBeLessThan(10);
    expect(p.crowd.burning).toBe(0);
  });
  it("never lets more than a few catch together, however fast somebody plays", () => {
    const p = playOf(DESK);
    let most = 0;
    let before = 0;
    let x = 0;
    run(p, 3, () => {
      strike(p, x, 180, x + 90, 200);
      touch(p, x, 220);
      x = (x + 90) % 800;
      const now = p.crowd.mode.reduce((k, m) => k + (m === BURNING ? 1 : 0), 0);
      most = Math.max(most, now - before);
      before = now;
    });
    expect(most).toBeLessThan(16);
  });
  it("a fast stroke blows flames out, a slow one does not", () => {
    for (const [speed, out] of [[2600, true], [500, false]] as const) {
      const p = playOf(DESK);
      touch(p, 300, 180);
      run(p, 1.7);
      const lit = p.crowd.burning;
      for (let x = 0; x < 700; x += 40) stroke(p, x, 180, speed, 0);
      stepPlay(p, 1 / 60);
      expect(p.crowd.burning < lit * 0.7).toBe(out);
    }
  });
  it("the third time comes from both ends, stands, and goes out in one gust", () => {
    const p = playOf(DESK);
    p.goes = 2;
    touch(p, 640, 250);
    run(p, 6);
    expect(p.act).toBe("vigil");
    expect(p.crowd.burning).toBeGreaterThan(p.crowd.n * 0.95);
    expect(p.tall.high).toBeGreaterThan(0.6);
    run(p, 2.2);
    expect(p.crowd.burning).toBe(0);
    // Hundreds of tips glow on in the dark, and only a few heads smoke.
    expect(p.crowd.glowing).toBeGreaterThan(p.crowd.n * 0.4);
    expect(p.crowd.smoking).toBeLessThan(p.crowd.n * 0.4);
    run(p, 8);
    expect(p.goes).toBe(3);
  });
  it("comes to rest and says when it wants to go on", () => {
    const p = playOf(PHONE);
    touch(p, 200, 170);
    run(p, 60);
    expect(still(p)).toBe(true);
    expect(untilNext(p)).toBeGreaterThan(0);
  });
  it("blown out half way, the rest burns on when lit again", () => {
    const c = playOf(DESK).crowd;
    const kin = { left: 3 };
    light(c, 40, kin, true);
    for (let i = 0; i < 400; i++) stepCrowd(c, 1 / 60, null);
    expect(kin.left).toBeLessThanOrEqual(2);
    renew(c);
    for (let i = 0; i < 400; i++) stepCrowd(c, 1 / 60, null);
    expect(burnt(c)).toBe(0);
  });
});

describe("the light", () => {
  it("rises no faster than set, even if everything burns at once", () => {
    const c = createCrowd(playOf(DESK).crowd.sticks, 1);
    c.glow.fill(1);
    c.flame.fill(1);
    c.mode.fill(BURNING);
    const net = createNet(1440, 700);
    let before = 0;
    for (let i = 0; i < 90; i++) {
      stepNet(net, c, null, 1 / 60);
      const now = Math.max(...net.now);
      expect(now - before).toBeLessThanOrEqual(RISE / 60 + 1e-6);
      expect(now).toBeLessThanOrEqual(1);
      before = now;
    }
  });
});

describe("params", () => {
  it("clamps", () => {
    expect(parseMatchFieldParams({ size: 9, every: 1 })).toEqual({ ...MATCH_FIELD_DEFAULTS, size: 1.4, every: 8 });
  });
});
