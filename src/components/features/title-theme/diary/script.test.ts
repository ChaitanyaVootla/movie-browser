import { describe, expect, it } from "vitest";
import { createRng, OWN_LINES, REPLY_LINES, writeScript } from "./script";

const box = { left: 10, top: -40, width: 50 };
const opts = { xh: 4.5, maxLines: 2, nib: 0.95 };

describe("writeScript", () => {
  it("is the same for the same seed", () => {
    const a = writeScript(OWN_LINES[0] ?? "", box, opts, createRng(3));
    const b = writeScript(OWN_LINES[0] ?? "", box, opts, createRng(3));
    expect(a).toEqual(b);
  });

  it("writes at the speed of a hand, stroke by stroke, with times that never go back", () => {
    for (const line of [...OWN_LINES, ...REPLY_LINES]) {
      const s = writeScript(line, box, opts, createRng(11));
      expect(s.strokes.length).toBeGreaterThan(1);
      expect(s.duration).toBeGreaterThan(0.8);
      expect(s.duration).toBeLessThan(9);
      let t = 0;
      for (const st of s.strokes) {
        for (const ti of st.t) {
          expect(ti).toBeGreaterThanOrEqual(t);
          t = ti;
        }
      }
    }
  });

  it("stays on its page: within the box's width (plus slant), at most two lines", () => {
    for (const line of REPLY_LINES) {
      const s = writeScript(line, box, opts, createRng(5));
      expect(s.left).toBeGreaterThan(box.left - opts.xh * 2);
      expect(s.right).toBeLessThan(box.left + box.width + opts.xh * 3);
      expect(s.bottom - box.top).toBeLessThan(opts.xh * 10);
    }
  });

  it("downstrokes are heavier than upstrokes", () => {
    const s = writeScript("hello", box, opts, createRng(1));
    const w = s.strokes.flatMap((st) => st.w);
    expect(Math.max(...w)).toBeGreaterThan(Math.min(...w) * 1.6);
  });
});

describe("scrambled", () => {
  it("never draws a letter as itself, and varies with the word", async () => {
    const { scrambled } = await import("./script");
    for (const ch of "abcdefghijklmnopqrstuvwxyz") {
      for (let i = 0; i < 12; i++) expect(scrambled(ch, i, 17)).not.toBe(ch);
    }
    const a = [..."am"].map((c, i) => scrambled(c, i, 1)).join("");
    const b = [..."am"].map((c, i) => scrambled(c, i, 2)).join("");
    expect(a === "am" || b === "am").toBe(false);
  });
});
