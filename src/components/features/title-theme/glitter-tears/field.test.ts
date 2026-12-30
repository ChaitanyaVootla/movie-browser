import { describe, expect, it } from "vitest";
import { createRng } from "../kit";
import { burst, createField, DROP_FLAKES, DROPS, LIVE, shed, SPARE, stepField, weep, wipe, type Field } from "./field";
import { makeFlake, type Flake } from "./flakes";
import { GLITTER_TEARS_DEFAULTS, parseGlitterTearsParams } from "./params";
import type { Track } from "./trace";

const setup = (): Field => {
  const rng = createRng(5);
  const track: Track = { points: Array.from({ length: 60 }, (_, i) => ({ x: 20, y: i })), free: 40, half: 2 };
  const flakes: Flake[] = Array.from({ length: 200 }, (_, i) => ({ ...makeFlake(rng, 1, 20 + rng() * 4, i * 0.3), track: i < 100 ? -1 : 0, at: i < 100 ? 0 : (i - 100) * 0.6, when: 0.2 }));
  const dropsAt = flakes.length;
  for (let i = 0; i < DROPS * DROP_FLAKES + SPARE; i++) flakes.push({ ...makeFlake(rng, 1), track: -2 });
  return createField(flakes, [track], dropsAt, dropsAt + DROPS * DROP_FLAKES, 1, 80);
};
const run = (f: Field, seconds: number): number => {
  let i = 0;
  while (i < seconds * 60 && stepField(f, 1 / 60)) i++;
  return i / 60;
};
const shown = (f: Field) => Array.from({ length: f.dropsAt }, (_, i) => f.live[i * LIVE + 2]);

describe("glitter-tears field", () => {
  it("at rest nothing moves and nothing is sent", () => {
    const f = setup();
    expect(stepField(f, 1 / 60)).toBe(false);
    expect(f.changed).toHaveLength(0);
  });
  it("comes down over the letters and stays", () => {
    const f = setup();
    shed(f);
    expect(Math.max(...shown(f))).toBe(0);
    expect(run(f, 5)).toBeLessThan(2);
    expect(Math.min(...shown(f))).toBe(1);
  });
  it("a tear runs down its track, hangs, falls and is over", () => {
    const f = setup();
    weep(f, 0);
    const t = run(f, 20);
    expect(t).toBeGreaterThan(1.5);
    expect(t).toBeLessThan(9);
    expect(f.drops.some((d) => d.on)).toBe(false);
  });
  it("a burst throws the glitter off and it all comes home", () => {
    const f = setup();
    burst(f, 20, 30, 120, createRng(8));
    run(f, 1);
    expect(shown(f).filter((a, i) => a > 0 && Math.abs(f.live[i * LIVE]) > 5).length).toBeGreaterThan(80);
    expect(run(f, 12)).toBeLessThan(6);
    expect(Math.min(...shown(f))).toBe(1);
    for (let i = 0; i < f.dropsAt; i++) expect(Math.abs(f.live[i * LIVE])).toBe(0);
  });
  it("the pointer smears only what it crosses", () => {
    const f = setup();
    expect(wipe(f, 0, 200, 40, 200, 8, createRng(9))).toBe(false);
    expect(wipe(f, 0, 30, 40, 30, 8, createRng(9))).toBe(true);
    expect(f.astray).toBeLessThan(80);
  });
  it("params fall back to their defaults", () => {
    expect(parseGlitterTearsParams({ tears: "many" })).toEqual(GLITTER_TEARS_DEFAULTS);
  });
});
