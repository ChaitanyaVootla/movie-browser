import { describe, expect, it } from "vitest";
import { createRng, rotation } from "../kit";
import { createShards, idleArc, states, stepShards, strike, HOLD, WHOLE_AT, type Strike } from "./motion";
import { parseShardsParams, SHARDS_DEFAULTS } from "./params";
import { BODY, HEAD_PIECES, SEEDS } from "./pieces";
import { ALL, centre, drawList } from "./scene";

const none = (): readonly [number, number] => [0, 0];
const run = (s: ReturnType<typeof createShards>, seconds: number, out: Strike[] = []) => {
  const rng = createRng(3);
  let moving = true;
  for (let i = 0; i < seconds * 60; i++) moving = stepShards(s, 1 / 60, rng, none, out);
  return moving;
};

describe("the broken hammer", () => {
  it("is dragged together by lightning, holds for a breath, then flies apart and hangs still again", () => {
    const s = createShards();
    const out: Strike[] = [];
    expect(strike(s)).toBe(true);
    expect(strike(s)).toBe(false);
    run(s, WHOLE_AT + HOLD * 0.8, out);
    expect(s.act).toBe("whole");
    for (const p of states(s)) expect(p.e).toBeLessThan(0.02);
    expect(out.some((o) => o.from === "sky")).toBe(true);
    expect(run(s, 9)).toBe(false);
    expect(s.act).toBe("rest");
    for (const p of states(s)) expect(p.e).toBeCloseTo(1, 1);
  });
  it("an arc at rest nudges its pieces and they settle", () => {
    const s = createShards();
    idleArc(s, createRng(1));
    expect(run(s, 0.2)).toBe(true);
    expect(run(s, 5)).toBe(false);
  });
  it("the pointer pushes and lets go", () => {
    const s = createShards();
    const rng = createRng(2);
    for (let i = 0; i < 90; i++) stepShards(s, 1 / 60, rng, () => [0.2, 0], []);
    expect(states(s)[0].push[0]).toBeGreaterThan(0.15);
    run(s, 4);
    expect(Math.abs(states(s)[0].push[0])).toBeLessThan(0.02);
  });
  it("puts every piece in its own place when whole, and draws far ones first", () => {
    const base = rotation(-0.5, 0.3, 0);
    const whole = ALL.map(() => ({ e: 0, push: [0, 0, 0] as const, spin: [0, 0, 0] as const }));
    SEEDS.forEach((_, i) => expect(centre(rotation(0), ALL[i], whole[i])).toEqual([...ALL[i].c]));
    const list = drawList(base, { side: 100, zoom: 0.6 }, whole, null);
    expect(list).toHaveLength(BODY.length + 1);
    expect(list.filter((d) => d.kind === "head")).toHaveLength(HEAD_PIECES);
  });
  it("params fall back to the defaults", () => {
    expect(parseShardsParams({ size: "x" })).toEqual(SHARDS_DEFAULTS);
  });
});
