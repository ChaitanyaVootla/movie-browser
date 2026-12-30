import { createRng } from "../kit";
import { describe, expect, it } from "vitest";
import { coilTurns, createLine, drag, evenSag, gust, knock, PULL, pullTaut, shed, slackAt, slices, stepLine, stepMotes, type Line } from "./motion";
import { LASSO_DEFAULTS, parseLassoParams } from "./params";

const TIE = { x: 0, y: 260 };
const HELD = { x: 160, y: -20 };
const chord = Math.hypot(160, 280);
const line = () => createLine(TIE, HELD, 0.3, 48);
const run = (l: Line, seconds: number, each?: () => void) => {
  let moving = true;
  for (let i = 0; i < seconds * 60; i++) {
    moving = stepLine(l, 1 / 60);
    each?.();
  }
  return moving;
};
/** Farthest any part is from the straight way between the ends. */
const belly = (l: Line) => Math.max(...l.nodes.map((n) => Math.abs((n.x - TIE.x) * (HELD.y - TIE.y) - (n.y - TIE.y) * (HELD.x - TIE.x)) / chord));

describe("the rope", () => {
  it("hangs slack and asleep, both ends where they are tied", () => {
    const l = line();
    run(l, 2);
    expect(run(l, 0.2)).toBe(false);
    expect(belly(l)).toBeGreaterThan(60);
    expect(l.nodes[0]).toMatchObject(TIE);
    expect(l.nodes[l.nodes.length - 1]).toMatchObject(HELD);
  });
  it("is pulled straight, held, let go, and comes to rest again", () => {
    const l = line();
    const before = belly(l);
    expect(pullTaut(l)).toBe(true);
    expect(pullTaut(l)).toBe(false);
    run(l, 1);
    expect(belly(l)).toBeLessThan(6);
    run(l, 9);
    expect(run(l, 0.1)).toBe(false);
    expect(Math.abs(belly(l) - before)).toBeLessThan(5);
  });
  it("slack goes at once and comes back gently", () => {
    expect(slackAt(Infinity)).toBe(1);
    expect(slackAt(0)).toBe(1);
    expect(slackAt(PULL.taut)).toBe(0);
    expect(slackAt(1)).toBe(0);
    expect(slackAt(PULL.end)).toBe(1);
  });
  it("follows a hand, sways in wind, and settles", () => {
    const l = line();
    const mid = l.nodes[7];
    const from = mid.x;
    for (let i = 0; i < 20; i++) {
      expect(drag(l, { x: from - 24, y: mid.y }, 60, 0.16)).toBe(true);
      stepLine(l, 1 / 60);
    }
    expect(mid.x).toBeLessThan(from - 6);
    expect(drag(l, { x: 900, y: 900 }, 60, 0.16)).toBe(false);
    gust(l, 220);
    knock(l, 60, 0);
    expect(stepLine(l, 1 / 60)).toBe(true);
    expect(run(l, 14)).toBe(false);
  });
  it("is let out into one even sag, never a crumple", () => {
    const at = evenSag(300, 390, 20).map((p) => ({ x: p.u * 300, y: p.off }));
    const steps = at.slice(1).map((p, i) => Math.hypot(p.x - at[i].x, p.y - at[i].y));
    expect(Math.max(...steps) / Math.min(...steps)).toBeLessThan(1.05);
    expect(steps.reduce((a, b) => a + b)).toBeGreaterThan(383);
    const l = line();
    pullTaut(l);
    let worst = 0;
    run(l, 2.4, () => {
      if (l.pull < PULL.hold) return;
      const turns = l.nodes.slice(1, -1).map((n, i) => {
        const [a, b] = [l.nodes[i], l.nodes[i + 2]];
        return Math.sign((n.x - a.x) * (b.y - n.y) - (n.y - a.y) * (b.x - n.x)) * (Math.abs((n.x - a.x) * (b.y - n.y) - (n.y - a.y) * (b.x - n.x)) > 25 ? 1 : 0);
      }).filter(Boolean);
      worst = Math.max(worst, turns.filter((t, i) => i > 0 && t !== turns[i - 1]).length);
    });
    expect(worst).toBeLessThanOrEqual(2);
  });
  it("slices are evenly spaced along it", () => {
    const list = slices(line().nodes, 2.5);
    for (let i = 1; i < list.length; i++) expect(Math.hypot(list[i].x - list[i - 1].x, list[i].y - list[i - 1].y)).toBeLessThan(2.6);
    expect(list[list.length - 1].s).toBeGreaterThan(chord * 1.25);
  });
  it("the coil's turns all pass under the knot, keep to their room, and are not alike", () => {
    const turns = coilTurns({ top: { x: 100, y: 50 }, width: 56, height: 84, turns: 4 }, 2.5);
    expect(turns).toHaveLength(4);
    for (const t of turns) {
      for (const p of [t[0], t[t.length - 1]]) expect(Math.hypot(p.x - 100, p.y - 50)).toBeLessThan(6);
      for (const p of t) expect(p.y > 48 && p.y < 136 && Math.abs(p.x - 108) < 40).toBe(true);
    }
    expect(new Set(turns.map((t) => t.length)).size).toBeGreaterThan(2);
  });
  it("gold dust comes loose as the light passes and is gone in a few seconds", () => {
    let motes = shed(line().nodes, 18, createRng(1));
    expect(motes.filter((m) => m.t < 0).length).toBeGreaterThan(12);
    for (let i = 0; i < 60 * 3.2; i++) motes = stepMotes(motes, 1 / 60);
    expect(motes).toHaveLength(0);
  });
});

it("params fall back to the defaults", () => {
  expect(parseLassoParams({ slack: "x" })).toEqual(LASSO_DEFAULTS);
});
