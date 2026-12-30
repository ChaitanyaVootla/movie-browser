import { describe, expect, it } from "vitest";
import { createRope, ropeSpeed, springAtRest, stepPendulum, stepRope, stepSpring } from "./physics";
import { litFragment, litSurface } from "./glsl";
import { rotation } from "./gl-prop";

describe("kit physics", () => {
  it("a spring settles on its target and gives the same answer at 60 and 30 fps", () => {
    const run = (fps: number) => {
      const s = { x: 0, v: 0 };
      for (let i = 0; i < fps * 0.4; i++) stepSpring(s, 1, 1 / fps, 2, 0.4);
      return s.x;
    };
    expect(run(60)).toBeCloseTo(run(30), 2);
    const s = { x: 0, v: 0 };
    for (let i = 0; i < 600; i++) stepSpring(s, 1, 1 / 60, 2, 0.5);
    expect(springAtRest(s, 1)).toBe(true);
  });
  it("a pendulum loses its swing", () => {
    const p = { x: 0.6, v: 0 };
    for (let i = 0; i < 1200; i++) stepPendulum(p, 1 / 60, 200);
    expect(Math.abs(p.x)).toBeLessThan(0.02);
  });
  it("a hung rope keeps its length, stays pinned and comes to rest", () => {
    const rope = createRope(0, 0, 120, 0, 12);
    rope[0].pin = true;
    for (let i = 0; i < 900; i++) stepRope(rope, 1 / 60, { segment: 10, iterations: 24 });
    expect(rope[0]).toMatchObject({ x: 0, y: 0 });
    expect(rope[12].y).toBeGreaterThan(112);
    expect(rope[12].y).toBeLessThan(132);
    expect(ropeSpeed(rope, 1 / 60)).toBeLessThan(3);
  });
  it("a rope does not sink through its floor", () => {
    const rope = createRope(0, 0, 120, 0, 12);
    for (let i = 0; i < 300; i++) stepRope(rope, 1 / 60, { segment: 10, floorY: 40 });
    for (const n of rope) expect(n.y).toBeLessThanOrEqual(40.001);
  });
});

describe("kit lit object", () => {
  it("wraps the object between the header and the light", () => {
    const src = litFragment("float map(vec3 p){return 1.;} Mat material(vec3 p,vec3 n){return Mat(vec3(1),.5,0.,vec3(0));}", 1);
    expect(src.startsWith("#version 300 es")).toBe(true);
    expect(src.indexOf("float map(")).toBeLessThan(src.indexOf("vec3 lit("));
    expect(src).toContain("#define AA 1");
  });
  it("calls map at one place only: Windows compiles a copy of it for every call", () => {
    const object = "float map(vec3 p){return 1.;} Mat material(vec3 p,vec3 n){return Mat(vec3(1),.5,0.,vec3(0));}";
    const calls = (src: string) => (src.replace(/\/\/.*$/gm, "").match(/\bmap\(/g) ?? []).length - 1;
    for (const src of [litFragment(object), litFragment(object, 2, { ground: false, keep: "a=b;" }), litSurface(object)]) expect(calls(src)).toBe(1);
  });
  it("rotation is orthonormal", () => {
    const m = rotation(0.7, -0.3, 0.2);
    for (let r = 0; r < 3; r++) expect(Math.hypot(m[r * 3], m[r * 3 + 1], m[r * 3 + 2])).toBeCloseTo(1, 6);
  });
});
