import { describe, expect, it } from "vitest";
import { createRng, type Rect } from "../kit";
import { legPair, LEGS } from "./anatomy";
import { DOWN, stroke, thrust } from "./flight";
import { groundOf, holdAt } from "./ground";
import { darkSpots, ovalAt, perchesOn, type Oval } from "./layout";
import { createMoth, type Moth, type World } from "./moth";
import { parseSilkMothParams, SILK_MOTH_DEFAULTS } from "./params";
import { poseWings, solveLeg } from "./pose";
import { MAX_WINGS, WING_ROW } from "./stage";
import { drawWave, newWave } from "./swarm";
import { len, sub, type V3 } from "./vec";

const ink: Rect = { left: 48, top: 228, width: 500, height: 74 };
const size = 97;
const face: Oval = { x: 941, y: 232, rx: 206, ry: 259 };
/** Letters 20 px wide with gaps of 5, every fourth one tall. */
const tops = Float32Array.from({ length: 500 }, (_, i) => (i % 25 >= 20 ? Infinity : Math.floor(i / 25) % 4 === 0 ? 0 : 13));
const ground = groundOf(ink, tops, size);
const edge = ovalAt(face, ink.top + ink.height * 0.4)?.[0] ?? 0;
const perches = perchesOn(ink, size, edge, face, 1, tops);
const world: World = { ink, size, phone: false, roof: 130, left: 58, right: Math.min(edge - 0.8 * size, 548 + 1.6 * size), perches, home: 0, stir: 4, face };
const eye: V3 = [348, -180, 1100];
const seen = (p: V3) => {
  const k = eye[2] / (eye[2] - p[2]);
  return { x: eye[0] + (p[0] - eye[0]) * k, y: -(eye[1] + (p[1] - eye[1]) * k) };
};
const run = (m: Moth, seconds: number, each?: () => void) => {
  for (let i = 0; i < seconds * 60; i++) {
    m.step(1 / 60, null, false);
    each?.();
  }
};
const moth = (seed: number) => createMoth(world, ground, createRng(seed), true);

describe("silk-moth ground and places", () => {
  it("only holds on where there is a letter", () => {
    for (let x = 40; x < 560; x += 3) {
      const [hx, hy] = holdAt(ground, x, 5, size);
      expect(Number.isFinite(tops[Math.round(hx - ink.left)])).toBe(true);
      expect(-hy).toBeGreaterThanOrEqual(ink.top);
      expect(-hy).toBeLessThan(ink.top + 40);
    }
  });
  it("sits off the face, a step apart", () => {
    expect(perches.length).toBeGreaterThan(2);
    for (const p of perches) expect(p + 0.92 * size).toBeLessThan(edge + 1);
    perches.forEach((p, i) => perches.slice(i + 1).forEach((q) => expect(Math.abs(p - q)).toBeGreaterThan(size)));
  });
  it("keeps the others off the face and the text", () => {
    const text: Rect = { left: 48, top: 334, width: 576, height: 46 };
    const spots = darkSpots(700, 66, 333, 76, face, [ink, text]);
    expect(spots.length).toBeGreaterThan(14);
    for (const s of spots) {
      const at = ovalAt(face, s.y);
      expect(!at || s.x < at[0] || s.x > at[1]).toBe(true);
      expect(s.x > ink.left && s.x < 548 && s.y > ink.top && s.y < 302).toBe(false);
    }
  });
});

describe("silk-moth feet", () => {
  it("never slide while planted, and the legs reach them", () => {
    const m = moth(3);
    m.jumpTo("walk");
    let before = m.posture().feet.map((f) => [...f]);
    let moved = 0;
    let far = 0;
    const lifted = [0, 0, 0, 0, 0, 0];
    run(m, 5, () => {
      const p = m.posture();
      p.feet.forEach((f, i) => {
        const d = len(sub(f, before[i] as V3));
        if (m.planted(i) && lifted[i] === 0) moved = Math.max(moved, d);
        lifted[i] = m.planted(i) ? 0 : 1;
        if (d > 0.01) before[i] = [...f];
        const leg = solveLeg(i, p.at, p.axes, size, f);
        far = Math.max(far, len(sub(leg.claw, leg.ankle)) / (LEGS[legPair(i)].foot * size));
      });
      before = p.feet.map((f) => [...f]);
    });
    expect(m.mode).toBe("sit");
    expect(moved).toBeLessThan(0.01);
    expect(far).toBeLessThan(1.35);
  });
});

describe("silk-moth flight", () => {
  it("pushes as much as it weighs, on the way down", () => {
    let sum = 0;
    for (let i = 0; i < 1000; i++) sum += thrust((i + 0.5) / 1000) / 1000;
    expect(sum).toBeGreaterThan(0.9);
    expect(sum).toBeLessThan(1.1);
    expect(stroke(0)).toBeCloseTo(1);
    expect(stroke(DOWN)).toBeCloseTo(-1);
  });
  it("always comes home, off the face and above the text", () => {
    const wings = new Float32Array(MAX_WINGS * WING_ROW);
    let right = 0;
    let low = 0;
    for (let seed = 1; seed <= 24; seed++) {
      const m = moth(seed);
      run(m, 0.5);
      for (let go = 0; go < 2; go++) {
        m.knock();
        let air = 0;
        run(m, 9.5, () => {
          if (!m.flying) return;
          air++;
          const p = m.posture();
          low = Math.max(low, seen(p.at).y);
          poseWings(p, eye, wings, 0);
          for (let i = 0; i < 4; i++) {
            const w = i * WING_ROW;
            const tip = seen([0, 1, 2].map((j) => wings[w + j * 4 + 3] + wings[w + j * 4] * 0.95) as V3);
            const at = ovalAt(face, tip.y);
            if (at) right = Math.max(right, tip.x - at[0]);
          }
        });
        expect(air).toBeGreaterThan(90);
        expect(m.flying).toBe(false);
      }
    }
    expect(right).toBeLessThan(12);
    expect(low).toBeLessThan(334);
  });
  it("comes to rest and sleeps", () => {
    const m = moth(8);
    let asleep = false;
    for (let i = 0; i < 60 * 12 && !asleep; i++) asleep = !m.step(1 / 60, null, false);
    expect(asleep).toBe(true);
    expect(m.rest).toBeGreaterThan(0);
  });
});

describe("silk-moth and the hand", () => {
  const near = (m: Moth, vx = 0) => ({ x: m.at[0] - 10, y: -m.at[1] - 15, vx, vy: 0 });
  it("climbs onto a slow one and flies home when it is flung or taken away", () => {
    for (const away of ["flung", "taken"]) {
      const m = moth(5);
      run(m, 0.5);
      let h = near(m);
      for (let i = 0; i < 90; i++) m.step(1 / 60, h, true);
      expect(m.mode).toBe("hand");
      for (let i = 0; i < 120; i++) m.step(1 / 60, (h = { ...h, x: h.x - 1, vx: -60 }), true);
      expect(Math.abs(m.at[0] - h.x)).toBeLessThan(0.3 * size);
      m.step(1 / 60, away === "flung" ? { ...h, vx: -1200 } : null, true);
      run(m, 0.6);
      expect(m.flying).toBe(true);
      run(m, 9);
      expect(m.mode).toBe("sit");
    }
  });
  it("never jumps when it lets go, and keeps off the man on a phone", () => {
    const s = 51;
    const small: Rect = { left: 65, top: 187, width: 260, height: 38 };
    const him: Oval = { x: 187, y: 94, rx: 84, ry: 105 };
    const flat = new Float32Array(260);
    const g = groundOf(small, flat, s);
    const w: World = { ink: small, size: s, phone: true, roof: 30, left: 31, right: 362, perches: perchesOn(small, s, 390, him, 1, flat), home: 0, stir: 4, face: him };
    for (let seed = 1; seed < 12; seed++) {
      const m = createMoth(w, g, createRng(seed), true);
      run(m, 0.4);
      m.grip(m.at[0], -m.at[1]);
      let was = [...m.at];
      let [step, over] = [0, 0];
      const look = () => {
        step = Math.max(step, len(sub(m.at, was as V3)));
        was = [...m.at];
        const at = ovalAt({ ...him, ry: him.ry * 0.72 }, -m.at[1]);
        if (at) over = Math.max(over, Math.min(m.at[0] - at[0], at[1] - m.at[0]));
      };
      for (let i = 0; i < 180; i++) {
        m.step(1 / 60, { x: m.at[0] - (i > 40 ? 5 : 0), y: 172, vx: -80, vy: 0 }, true);
        look();
      }
      m.letGo(true);
      run(m, 8, look);
      expect(m.mode).toBe("sit");
      expect(step).toBeLessThan(0.17 * s);
      expect(over).toBeLessThan(1);
    }
  });
  it("warns a quick one and stays", () => {
    const m = moth(6);
    run(m, 0.5);
    for (let i = 0; i < 24; i++) m.step(1 / 60, near(m, 1500), true);
    expect(m.glow).toBeGreaterThan(0.5);
    expect(m.mode).toBe("sit");
  });
});

describe("silk-moth third go", () => {
  it("opens in a wave and goes out completely", () => {
    const spots = darkSpots(700, 66, 333, 76, face, [ink]);
    const w = newWave(spots, [468, -190, 0], size, createRng(4));
    const out = new Float32Array(MAX_WINGS * WING_ROW);
    let most = 0;
    for (w.t = 0; w.t < w.long; w.t += 0.05) most = Math.max(most, drawWave(w, out));
    expect(most).toBeGreaterThan(40);
    expect(most).toBeLessThanOrEqual(MAX_WINGS - 4);
    expect(drawWave(w, out)).toBe(0);
  });
});

describe("silk-moth params", () => {
  it("clamps what a look asks for", () => {
    expect(parseSilkMothParams()).toEqual(SILK_MOTH_DEFAULTS);
    expect(parseSilkMothParams({ size: 9 }).size).toBe(1.4);
  });
});
