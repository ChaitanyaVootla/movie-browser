import { describe, expect, it } from "vitest";
import { Cubes, mul, rotate, turn, type Pose } from "./bodies";

const ROOM = { left: -4, right: 4, back: -3, front: 1 };
const stand = (x: number, y: number): Pose => ({ p: [x, y, 0], q: [0, 0, 0, 1] });
const run = (cubes: Cubes, seconds: number) => {
  for (let t = 0; t < seconds; t += 1 / 60) cubes.step(1 / 60);
};

describe("wooden cubes", () => {
  it("turns a vector and back", () => {
    const q = mul(turn([0, 1, 0], 0.7), turn([1, 0, 0], -1.1));
    const back = rotate(q, rotate(q, [0.3, -0.4, 0.5]), true);
    [0.3, -0.4, 0.5].forEach((v, i) => expect(back[i]).toBeCloseTo(v, 6));
  });

  it("a thrown cube comes to rest flat on the floor and inside the room", () => {
    const cubes = new Cubes([stand(0, 0.5)], ROOM);
    cubes.push(cubes.list[0], [2.4, 7, -2], [6, 3, -8]);
    run(cubes, 5);
    const { p, q } = cubes.list[0];
    expect(p[1]).toBeGreaterThan(0.45);
    expect(p[1]).toBeLessThan(0.56);
    // One of its faces looks up.
    expect(Math.max(...[rotate(q, [0, 1, 0], true)].flat().map(Math.abs))).toBeGreaterThan(0.995);
    expect(Math.abs(p[0])).toBeLessThan(4);
    expect(p[2]).toBeGreaterThan(-3);
    expect(cubes.step(1 / 60)).toBe(false);
  });

  it("a cube dropped on another one stays on top, and a hard blow wakes one that stands", () => {
    const cubes = new Cubes([stand(0, 0.5), stand(0, 1.5)], ROOM);
    const [low, top] = cubes.list;
    cubes.free(top);
    run(cubes, 2);
    expect(low.mode).toBe("home");
    expect(top.p[1]).toBeGreaterThan(1.44);
    top.p = [-2.4, 0.6, 0];
    cubes.push(top, [14, 1, 0], [0, 0, 0]);
    run(cubes, 0.5);
    expect(low.mode).toBe("free");
    expect(low.p[0]).toBeGreaterThan(0.2);
  });

  it("jumps home exactly, over both ends", () => {
    const cubes = new Cubes([stand(1, 1.5)], ROOM);
    const [c] = cubes.list;
    c.p = [-2, 0.5, -1];
    cubes.move(c, c.home, { long: 0.5, over: 1 });
    let high = 0;
    for (let i = 0; i < 40; i++) {
      cubes.step(1 / 60);
      high = Math.max(high, c.p[1]);
    }
    expect(high).toBeGreaterThan(2.3);
    expect(c.p).toEqual([1, 1.5, 0]);
    expect(c.mode).toBe("home");
  });
});
