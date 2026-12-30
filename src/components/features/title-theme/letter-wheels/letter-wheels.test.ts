import { describe, expect, it } from "vitest";
import { createRng } from "../kit";
import { CIPHER, drawSheet, findLetters, LETTERS, RING, ringOf, SHEET } from "./alphabet";
import { launch, nearest, newDrum, stepDrum, wayOf, wayTo, type Drum } from "./drums";
import { awayFrom, cellAt, COLUMNS, inFront, lightAt, moveOf, outlineOf, QUESTION, stageOf, TITLE, titleAt, type Measured, type Stage } from "./layout";
import { LETTER_WHEELS_DEFAULTS, parseLetterWheelsParams } from "./params";
import { Play } from "./play";

const page = (width: number, height: number, box: number[], logo: number[], phone = false): Measured => {
  const [left, top, w, h] = box;
  const [x, y, lw, lh] = logo;
  const under = [0, 1, 2].map((i) => ({ left: x, top: y + lh + 33 + i * 45, width: 400, height: 20 }));
  return { width, height, phone, box: { left, top, width: w, height: h }, logo: { left: x, top: y, width: lw, height: lh }, rows: under };
};
const PAGES: Record<string, Measured> = {
  desk: page(1440, 540, [480, 0, 960, 540], [48, 183, 498, 141]),
  wide: page(1920, 648, [768, 0, 1152, 648], [48, 291, 498, 141]),
  small: page(1024, 461, [205, 0, 819, 461], [48, 104, 498, 141]),
  tablet: page(820, 708, [-439, 0, 1259, 708], [32, 367, 498, 141]),
  phone: page(390, 461, [0, 0, 390, 219], [65, 187, 260, 74], true),
};
const each = (run: (s: Stage, name: string) => void) => Object.entries(PAGES).forEach(([name, m]) => run(stageOf(m), name));
const letterOf = (d: Drum) => ((Math.round(d.at) + d.base) % RING + RING) % RING;
const titleStands = (p: Play) => p.drums.filter((d) => d.home).every((d) => Math.abs(nearest(d.at, 0)) < 1e-6 && letterOf(d) === ringOf(d.home));

describe("letters", () => {
  it("draws every letter of the ring inside its place", () => {
    const run = drawSheet();
    let step = run.next();
    while (!step.done) step = run.next();
    expect(LETTERS).toHaveLength(RING);
    for (let k = 0; k < RING; k++) {
      const [ox, oy] = [(k % 8) * 96, Math.floor(k / 8) * 96];
      const at = (x: number, y: number) => (step.value as Uint8Array)[(oy + y) * SHEET.width + ox + x];
      let ink = 0;
      for (let y = 0; y < 96; y++) for (let x = 0; x < 96; x++) ink += at(x, y) < 128 ? 1 : 0;
      expect(ink).toBeGreaterThan(60);
      for (let i = 0; i < 96; i++) expect(Math.min(at(i, 0), at(i, 95), at(0, i), at(95, i))).toBeGreaterThan(200);
    }
  });
  it("finds the title's letters in the logo, or says so when it is another one", () => {
    const alpha = new Uint8Array(40 * 20);
    const fill = (x: number, y: number) => {
      for (let j = 0; j < 5; j++) for (let i = 0; i < 4; i++) alpha[(y + j) * 40 + x + i] = 255;
    };
    [2, 10, 18].forEach((x) => fill(x, 2));
    [2, 10].forEach((x) => fill(x, 12));
    expect(findLetters(alpha, 40, 20, ["ABC", "DE"])?.get("E")).toEqual({ x: 10, y: 12, w: 4, h: 5 });
    expect(findLetters(alpha, 40, 20, ["AB", "DE"])).toBeNull();
    expect(findLetters(alpha, 40, 20, ["ABC"])).toBeNull();
  });
});

describe("layout", () => {
  it("keeps the title on the page, over the text and left of the faces", () =>
    each((s, name) => {
      const text = Math.min(...PAGES[name].rows.map((r) => r.top));
      expect(s.x).toBeGreaterThanOrEqual(0);
      expect(s.y).toBeGreaterThan(40);
      expect(s.x + COLUMNS * s.cw).toBeLessThanOrEqual(s.width);
      expect(s.y + 3 * s.rh).toBeLessThanOrEqual(text - 7);
      if (!s.above) expect(s.photo.left + 619 * s.photo.scale).toBeGreaterThan(s.x + COLUMNS * s.cw);
      else expect(s.photo.top + 482 * s.photo.scale).toBeLessThanOrEqual(s.y + s.rh);
      expect(s.photo.left + 1096 * s.photo.scale).toBeLessThan(s.width);
    }));
  it("has a drum for every letter of the title and of the question", () =>
    each((s) => {
      expect(s.grid.c).toBeLessThan(0);
      expect(s.grid.c + s.grid.cols).toBeGreaterThanOrEqual(COLUMNS);
      expect(s.grid.r + s.grid.rows).toBeGreaterThanOrEqual(3);
    }));
  it("never draws a drum over a face", () =>
    each((s) => {
      const outline = outlineOf(s);
      for (const [px, py] of [[760, 250], [980, 320], [700, 420], [980, 440]]) {
        const [x, y] = [s.photo.left + px * s.photo.scale, s.photo.top + py * s.photo.scale];
        expect(awayFrom(outline, x, y)).toBe(0);
        const { c, r } = cellAt(s, x, y);
        expect(inFront(s, c, r)).toBe(false);
      }
    }));
  it("is dark behind the text and lit at the title", () => {
    const s = stageOf(PAGES.desk);
    const o = outlineOf(s);
    expect(lightAt(s, o, s.x + 2 * s.cw, s.y + 1.5 * s.rh)).toBeGreaterThan(0.6);
    expect(lightAt(s, o, 200, s.text.top + 30)).toBeLessThan(0.12);
  });
  it("leaves a still alone that already lies right", () => {
    const s = stageOf(PAGES.desk);
    expect(moveOf({ ...s, photo: { left: 480, top: 0, scale: 0.75 } }, PAGES.desk.box)).toBe("");
    expect(moveOf({ ...s, photo: { left: 500, top: 0, scale: 0.75 } }, PAGES.desk.box)).toContain("translate(20.00px");
  });
  it("says two things of the same shape", () => {
    expect(TITLE.map((_, r) => titleAt(0, r)).join("")).toBe("TIG");
    QUESTION.forEach((q) => expect(q.length).toBeLessThanOrEqual(COLUMNS));
  });
});

describe("a drum", () => {
  it("runs its way evenly from 0 to 1", () => {
    let last = 0;
    for (let i = 1; i <= 100; i++) {
      const { way, speed } = wayOf(i / 100, 0.2, 0.5);
      expect(way).toBeGreaterThanOrEqual(last);
      expect(speed).toBeGreaterThanOrEqual(0);
      last = way;
    }
    expect(last).toBe(1);
  });
  it("finds the way to a letter, on and back", () => {
    expect(wayTo(0, 5, 1)).toBe(5);
    expect(wayTo(0, 0, 20)).toBe(27);
    expect(wayTo(3, 0, -1)).toBe(-3);
    expect(nearest(26, 0)).toBe(1);
  });
  it("ends every step, whatever is left of the time by rounding", () => {
    const rng = createRng(4);
    for (let k = 0; k < 400; k++) {
      const d = newDrum(0, 0, "T", 19, 0.5);
      d.plan = [{ wait: rng() * 0.05, time: 0.1 + rng(), by: 3 }, { wait: rng() * 0.1, time: 0.1 + rng(), to: 0, least: 5 }];
      let steps = 0;
      while (stepDrum(d, 0.001 + rng() * 0.05)) expect(++steps).toBeLessThan(6000);
      expect(nearest(d.at, 0)).toBeCloseTo(0, 6);
    }
  });
  it("comes home within two seconds from any throw", () => {
    for (const v of [-60, -20, -6, -1, 0, 1, 4, 12, 34, 90]) {
      for (const at of [-7.4, 0.3, 11.8]) {
        const d = newDrum(0, 0, "T", 19, 0.5);
        d.at = at;
        launch(d, v);
        for (let t = 0; t < 1.75; t += 1 / 60) stepDrum(d, 1 / 60);
        expect(nearest(d.at, 0)).toBeCloseTo(0, 6);
      }
    }
  });
});

describe("play", () => {
  const start = (m = PAGES.desk) => new Play(stageOf(m), createRng(7));
  const run = (p: Play, seconds: number) => {
    for (let t = 0; t < seconds; t += 1 / 60) p.step(1 / 60);
  };
  const middle = (p: Play): [number, number] => [p.stage.x + 4.5 * p.stage.cw, p.stage.y + 1.5 * p.stage.rh];

  it("solves the title within two seconds of opening, on every page", () => {
    for (const m of Object.values(PAGES)) {
      const p = start(m);
      p.open();
      run(p, 2);
      expect(titleStands(p)).toBe(true);
    }
  });
  it("answers three clicks differently and always gives the title back", () => {
    const p = start();
    const said: string[] = [];
    for (let go = 0; go < 6; go++) {
      p.click(...middle(p));
      let lost = 0;
      let longest = 0;
      for (let t = 0; t < 5; t += 1 / 60) {
        p.step(1 / 60);
        lost = titleStands(p) ? 0 : lost + 1 / 60;
        longest = Math.max(longest, lost);
        if (go % 3 === 2 && Math.abs(t - 1.7) < 0.009) said.push([0, 1, 2].map((r) => p.drums.filter((d) => d.r === r && d.c >= 0 && d.c < QUESTION[r].length).map((d) => "ABCDEFGHIJKLMNOPQRSTUVWXYZ?"[letterOf(d)]).join("")).join(" "));
      }
      expect(titleStands(p)).toBe(true);
      expect(longest).toBeLessThan(2);
    }
    expect(said).toContain(QUESTION.join(" "));
  });
  it("turns the drum in the hand with the hand and lets it run on", () => {
    const p = start();
    const [x, y] = middle(p);
    p.press(x, y);
    p.drag(x, y + 40, 0, 900);
    const d = p.drumAt(4, 1);
    expect(d?.held).toBe(true);
    expect(d?.at ?? 0).toBeGreaterThan(0.5);
    p.release(0);
    expect(d?.held).toBe(false);
    p.step(1 / 60);
    expect(d?.v ?? 0).toBeGreaterThan(5);
    run(p, 2);
    expect(titleStands(p)).toBe(true);
  });
  it("strikes every drum a stroke crosses, however fast", () => {
    const p = start();
    const y = p.stage.y + 1.5 * p.stage.rh;
    p.press(p.stage.x + 5, y);
    p.drag(p.stage.x + 8.5 * p.stage.cw, y, 6000, 0);
    p.release(0);
    p.step(1 / 60);
    for (let c = 0; c < COLUMNS; c++) expect(p.drumAt(c, 1)?.v).not.toBe(0);
    run(p, 2);
    expect(titleStands(p)).toBe(true);
  });
  it("leaves only cipher beside the title, whatever ran", () => {
    const p = start();
    p.open();
    run(p, 3);
    for (let go = 0; go < 6; go++) {
      p.click(...middle(p));
      run(p, 6);
      p.stir();
      run(p, 4);
      const beside = p.drums.filter((d) => !d.home).map((d) => "ABCDEFGHIJKLMNOPQRSTUVWXYZ?"[letterOf(d)]);
      expect(beside.filter((l) => !CIPHER.includes(l))).toEqual([]);
    }
  });
  it("comes to rest", () => {
    const p = start();
    p.click(...middle(p));
    run(p, 6);
    expect(p.step(1 / 60)).toBe(false);
  });
});

describe("params", () => {
  it("clamps", () => {
    expect(parseLetterWheelsParams({})).toEqual(LETTER_WHEELS_DEFAULTS);
    expect(parseLetterWheelsParams({ every: 1, lamp: 9 })).toEqual({ every: 6, lamp: 1.4 });
  });
});
