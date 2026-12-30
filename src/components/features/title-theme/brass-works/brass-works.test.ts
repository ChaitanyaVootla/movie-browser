import { describe, expect, it } from "vitest";
import { labelShapes } from "./letters";
import { placeWorks, PLANS, R, type Kind, type Measured } from "./layout";
import { Movement } from "./movement";
import { GEARS } from "./parts";
import { APART, apartAt, apartTurn, startAngles } from "./pose";
import { smearOf } from "./run-brass-works";
import { depthInside, toothOutline, type Gear } from "./teeth";
import { angleOf, BEAT, coilOf, coilRadius, drive, ESCAPE, FIRST_LOCK, GEARING, LEVER_SWING, leverAt, newTrain, playOf, SPRING, TAU, TEETH, wheelAt, type Wheel } from "./train";
import { restView, toScreen, toWorks } from "./view";

const rad = (deg: number) => (deg * Math.PI) / 180;

/** Deepest point of the teeth of one gear inside the other, and how near their flanks come. */
function meshDepth(g1: Gear, a1: number, g2: Gear, a2: number, dir: number): number {
  const d = g1.r + g2.r;
  const [ox, oy] = [d * Math.cos(dir), d * Math.sin(dir)];
  let worst = 0;
  const check = (from: Gear, turn: number, into: Gear, other: number, sx: number, sy: number) => {
    for (let k = 0; k < from.teeth; k++) {
      for (const [x, y] of toothOutline(from, turn + (k * TAU) / from.teeth)) {
        const [px, py] = [x + sx, y + sy];
        if (Math.hypot(px, py) < into.tip + 0.01) worst = Math.max(worst, depthInside(into, other, px, py));
      }
    }
  };
  check(g1, a1, g2, a2, -ox, -oy);
  check(g2, a2, g1, a1, ox, oy);
  return worst;
}

describe("the teeth", () => {
  const pairs: [string, Wheel, Gear, Wheel, Gear, (k: Kind) => number][] = [
    ["escape pinion and third wheel", "escape", GEARS.leaf2, "third", GEARS.third, (k) => rad(PLANS[k].dirs.escape + 180)],
    ["third pinion and centre wheel", "third", GEARS.leaf2, "centre", GEARS.centre, (k) => rad(PLANS[k].dirs.third + 180)],
    ["centre pinion and barrel", "centre", GEARS.leaf1, "barrel", GEARS.barrel, (k) => rad(PLANS[k].dirs.barrel)],
    ["centre pinion and hour wheel", "centre", GEARS.leaf1, "hour", GEARS.hour, (k) => rad(PLANS[k].dirs.hour)],
    ["hour pinion and far wheel", "hour", GEARS.farLeaf, "far", GEARS.far, (k) => rad(PLANS[k].dirs.far)],
  ];
  it.each(pairs)("%s: never cut into each other, whichever flank carries", (_, w1, g1, w2, g2, dir) => {
    for (const kind of ["wide", "close", "tall"] as const) {
      const from = startAngles(PLANS[kind]);
      const pitch = (TAU / GEARING[w1].teeth) * GEARING[w1].per;
      for (const push of [1, -1]) {
        const t = newTrain();
        for (let i = 0; i <= 40; i++) {
          drive(t, "escape", (i / 40) * pitch * 1.3, push, 1);
          expect(meshDepth(g1, from[w1] + angleOf(t, w1), g2, from[w2] + angleOf(t, w2), dir(kind))).toBeLessThan(0.55);
        }
      }
    }
  });
  it("reach into each other well past the line where they roll", () => {
    for (const [a, b] of [[GEARS.leaf1, GEARS.barrel], [GEARS.leaf2, GEARS.third], [GEARS.farLeaf, GEARS.far]]) {
      expect(a.tip + b.tip).toBeGreaterThan(a.r + b.r + 3);
      expect(a.tip + b.root).toBeLessThan(a.r + b.r);
      expect(a.root + b.tip).toBeLessThan(a.r + b.r);
    }
  });
});

describe("the train", () => {
  it("turns each wheel at the ratio of its teeth, neighbours the other way round", () => {
    const t = newTrain();
    drive(t, "escape", TAU * 40);
    const turn = (w: Wheel) => angleOf(t, w) / TAU;
    expect(turn("third")).toBeCloseTo((-40 * TEETH.leaf) / TEETH.third, 1);
    expect(turn("centre")).toBeCloseTo((40 * TEETH.leaf ** 2) / (TEETH.third * TEETH.centre), 1);
    expect(turn("barrel")).toBeLessThan(0);
  });
  it("takes up the play before the next wheel moves, both ways", () => {
    const t = newTrain();
    drive(t, "third", playOf("third") * 0.9);
    expect(t.escape).toBe(0);
    drive(t, "third", 5);
    expect(t.escape).toBeCloseTo(5 - playOf("third"), 6);
    drive(t, "third", 5 - playOf("third"));
    expect(t.escape).toBeCloseTo(5 - playOf("third"), 6);
    drive(t, "third", 0);
    expect(t.escape).toBeCloseTo(playOf("third"), 6);
  });
});

describe("the escapement", () => {
  it("lets half a tooth go for each swing of the lever", () => {
    expect(wheelAt(0)).toBe(0);
    expect(wheelAt(1)).toBeCloseTo(1, 6);
    for (let u = 0; u < 1; u += 0.05) expect(wheelAt(u + 0.05)).toBeGreaterThanOrEqual(wheelAt(u));
    for (const u of [0.3, 0.6, 0.9]) expect(leverAt(wheelAt(u) / 2)).toBeCloseTo(1 - 2 * u, 2);
    expect(BEAT * TEETH.escape * 2).toBeCloseTo(TAU, 6);
  });
  it("has a tooth lying on a stone after every beat", () => {
    const tooth = TAU / TEETH.escape;
    const near = (angle: number) => Math.abs(((((angle - FIRST_LOCK) % tooth) + tooth * 1.5) % tooth) - tooth / 2);
    expect(near(ESCAPE.entry - ESCAPE.stone)).toBeLessThan(1e-6);
    // One beat on, a tooth has come to the other stone.
    expect(near(ESCAPE.exit - ESCAPE.stone - BEAT)).toBeLessThan(1e-6);
    // The stone that holds stands in the way of the tips, the other one clear of them.
    const depth = Math.tan(Math.PI / 6) * LEVER_SWING;
    expect(ESCAPE.lockAt - depth).toBeLessThan(0.99);
    expect(ESCAPE.lockAt - depth).toBeGreaterThan(ESCAPE.root + 0.1);
    expect(ESCAPE.liftAt + depth).toBeGreaterThan(1);
  });
});

describe("the mainspring", () => {
  it("keeps its length and moves from the wall to the arbor as it is wound", () => {
    const length = (w: number) => {
      const c = coilOf(w);
      let sum = 0;
      for (let i = 0; i < 400; i++) sum += coilRadius(((i + 0.5) / 400) * c.turns * TAU, c);
      return (sum * c.turns * TAU) / 400;
    };
    expect(length(1) / length(0)).toBeCloseTo(1, 1);
    expect(length(0.5) / length(0)).toBeCloseTo(1, 1);
    expect(coilOf(1).middle).toBeGreaterThan(coilOf(0).middle + TAU);
    for (const w of [0, 0.5, 1]) {
      const c = coilOf(w);
      for (let i = 1; i < 60; i++) {
        const [a, b] = [coilRadius(((i - 1) / 60) * c.turns * TAU, c), coilRadius((i / 60) * c.turns * TAU, c)];
        expect(b).toBeGreaterThanOrEqual(a - 1e-9);
        expect(b).toBeLessThanOrEqual(SPRING.outer + 1e-9);
      }
    }
  });
});

describe("its life", () => {
  const run = (m: Movement, from: number, ms: number, seen?: (now: number, moved: number) => void) => {
    let now = from;
    while (now < from + ms) {
      now += 16;
      const moved = m.step(now, 0.016);
      seen?.(now, moved);
    }
    return now;
  };
  it("beats step by step, runs down, stands, winds itself and goes on", () => {
    let ticks = 0;
    const m = new Movement({ tick: () => ticks++, caught: () => undefined });
    m.start(0);
    const modes: string[] = [];
    let still = 0;
    let frames = 0;
    run(m, 0, 110_000, (now, moved) => {
      if (modes.at(-1) !== m.mode) modes.push(m.mode);
      if (now < 30_000) {
        frames++;
        if (!moved) still++;
      }
    });
    expect(modes.slice(0, 4)).toEqual(["beat", "spent", "wind", "beat"]);
    expect(ticks).toBeGreaterThan(50);
    expect(still / frames).toBeGreaterThan(0.4);
    expect(m.wound).toBeGreaterThan(0.2);
  });
  it("knocked free it runs one way, is caught on a lock, and backwards comes back", () => {
    let caught = 0;
    const m = new Movement({ tick: () => undefined, caught: () => caught++ });
    m.start(0);
    expect(m.knock(0, 1)).toBe(true);
    expect(m.knock(10, 1)).toBe(false);
    let now = run(m, 0, 2600);
    const far = m.train.escape;
    expect(caught).toBe(1);
    expect(far).toBeGreaterThan(9);
    expect(m.mode).toBe("beat");
    m.knock(now, -1);
    now = run(m, now, 2600);
    expect(caught).toBe(2);
    expect(m.train.escape).toBeLessThan(far - 9);
  });
  it("a hand turns the whole train through one wheel, and it runs on when let go", () => {
    const m = new Movement({ tick: () => undefined, caught: () => undefined });
    m.start(0);
    m.grab("third");
    let now = 0;
    for (let i = 0; i < 60; i++) {
      m.pull(-0.04);
      m.step((now += 16), 0.016);
    }
    now = run(m, now, 1500);
    expect(angleOf(m.train, "third")).toBeCloseTo(-2.4, 1);
    expect(m.train.escape).toBeGreaterThan(8);
    m.release();
    run(m, now, 3000);
    expect(m.mode).toBe("beat");
  });
  it("winds only one way, and never past tight", () => {
    const m = new Movement({ tick: () => undefined, caught: () => undefined });
    m.start(0);
    m.wound = 0.3;
    m.windBy(1);
    run(m, 0, 100);
    expect(m.ratchet).toBe(0);
    for (let i = 0; i < 100; i++) m.windBy(-0.5);
    run(m, 100, 6000);
    expect(m.wound).toBeLessThanOrEqual(1);
    expect(m.wound).toBeGreaterThan(0.85);
  });
});

describe("taken apart", () => {
  it("every part leaves and comes home, the last screw last, once round", () => {
    for (const h of [-13, 40, 101]) {
      expect(apartAt(0, h, false)).toBe(0);
      expect(apartAt(2000, h, false)).toBeCloseTo(1, 2);
      expect(apartAt(APART.shut, h, false)).toBeLessThan(0.01);
      expect(apartAt(APART.ms, h, true)).toBe(0);
    }
    expect(apartAt(APART.shut, 112, true)).toBeGreaterThan(0.9);
    expect(apartTurn(0)).toBe(0);
    expect(apartTurn(APART.ms)).toBeCloseTo(TAU, 6);
  });
});

describe("where it stands", () => {
  const at = (width: number, height: number, ink: [number, number, number, number], phone = false): Measured => {
    const pw = phone ? width : (height * 16) / 9;
    const left = phone ? 0 : width - pw;
    return {
      dx: 0, dy: 0, width, height, phone, ink: { left: ink[0], top: ink[1], width: ink[2], height: ink[3] },
      words: { left: ink[0], top: ink[1] + ink[3] + 32, width: 576, height: 200 }, sleeve: left + 0.465 * pw, hair: left + 0.6 * pw,
    };
  };
  const pages: [string, Kind, Measured][] = [
    ["1440", "wide", at(1440, 540, [48, 156, 500, 146])],
    ["1920", "wide", at(1920, 648, [48, 264, 500, 146])],
    ["1280", "wide", at(1280, 480, [48, 96, 500, 146])],
    ["1024", "close", at(1024, 461, [48, 76, 500, 146])],
    ["820", "tall", at(820, 708, [32, 340, 500, 146])],
    ["390", "tall", at(390, 463, [65, 187, 260, 76], true)],
  ];
  it.each(pages)("%s: ends before the man's face and inside the hero", (_, kind, m) => {
    const s = placeWorks(m);
    expect(s.kind).toBe(kind);
    const v = restView(s);
    const plan = PLANS[kind];
    const edge = (c: readonly [number, number], r: number) => Array.from({ length: 24 }, (_, i) => toScreen(v, [c[0] + r * Math.cos((i / 24) * TAU), c[1] + r * Math.sin((i / 24) * TAU), 60]));
    const bright = [...edge(plan.at.balance, R.balance + 5), ...edge(plan.at.escape, R.escape), ...edge(plan.at.barrel, R.barrel)];
    expect(Math.max(...bright.map((p) => p[0]))).toBeLessThan(m.hair);
    if (kind === "wide") expect(Math.max(...edge(plan.at.balance, R.balance).map((p) => p[1]), ...edge(plan.feet.balance, 21).map((p) => p[1]))).toBeLessThan(m.height);
  });
  it("finds the wheel under the pointer: there and back", () => {
    const v = restView(placeWorks(pages[0][2]));
    const [x, y] = toScreen(v, [120, -60, 45]);
    const [a, b] = toWorks(v, x, y, 45);
    expect(a).toBeCloseTo(120, 6);
    expect(b).toBeCloseTo(-60, 6);
  });
});

describe("small things", () => {
  it("cuts a picture into its shapes from left to right, soft edges with their letter", () => {
    const w = 30;
    const alpha = new Uint8Array(w * 10);
    for (let y = 2; y < 8; y++) for (const [from, to] of [[18, 26], [3, 12]]) for (let x = from; x < to; x++) alpha[y * w + x] = x === to - 1 ? 60 : 255;
    const { id, count } = labelShapes(alpha, w, 10);
    expect(count).toBe(2);
    expect(id[4 * w + 5]).toBe(1);
    expect(id[4 * w + 11]).toBe(1);
    expect(id[4 * w + 20]).toBe(2);
    expect(id[0]).toBe(0);
  });
  it("blurs only what turns too fast to follow", () => {
    expect(smearOf(0.02)).toEqual([]);
    expect(smearOf(0.4).length).toBe(2);
  });
});
