import { describe, expect, it, vi } from "vitest";
import type { SurfaceScene } from "../kit/surface/measure";
import { add, Bow, DRAW, FLIGHT, seenFrom, standOf } from "./bow";
import { arrowMesh, bowMesh, vaneMesh, VERTEX } from "./meshes";

const scene = (width: number, height: number, still: SurfaceScene["still"], phone = false): SurfaceScene => ({
  width, height, phone, still, ink: { left: 48, top: 236, width: 500, height: 97 }, texts: [], people: [], corner: { x: 0, y: 0 },
});
const scenes = [
  scene(1440, 540, { left: 480, top: 0, width: 960, height: 540 }),
  scene(820, 660, { left: -353, top: 0, width: 1173, height: 660 }),
  scene(390, 411, { left: 0, top: 0, width: 390, height: 219 }, true),
];
const bowOf = () => {
  const on = { shot: vi.fn(), hit: vi.fn(), laid: vi.fn() };
  return { on, bow: new Bow(on) };
};
const run = (bow: Bow, seconds: number) => {
  let moving = true;
  for (let t = 0; t < seconds; t += 1 / 60) moving = bow.step(1 / 60);
  return moving;
};

describe("the bow close by", () => {
  it("keeps the nock clear of the archer, also drawn, and points away from us", () => {
    for (const s of scenes) {
      const st = standOf(s);
      const see = seenFrom(st);
      const quiver = s.still.left + s.still.width * 0.632;
      expect(see(st.nock)[0]).toBeLessThan(quiver);
      expect(see(add(st.nock, st.along, -DRAW * st.mm))[0]).toBeLessThan(quiver + 36);
      expect(st.along[2]).toBeLessThan(-0.5);
      // Far out it is where the lamp is.
      const far = see(add(st.nock, st.along, 60000 * st.size));
      expect(Math.hypot(far[0] - st.far[0], far[1] - st.far[1])).toBeLessThan(25);
    }
  });

  it("shoots what lies there, hits once and lays a new one on", () => {
    const { bow, on } = bowOf();
    bow.draw(1);
    bow.loose();
    run(bow, 0.5);
    expect(on.shot).toHaveBeenCalledTimes(1);
    run(bow, FLIGHT + 0.1);
    expect(on.hit).toHaveBeenCalledTimes(1);
    expect(run(bow, 6)).toBe(false);
    expect(bow.ready).toBe(true);
    expect(bow.arrows).toHaveLength(1);
  });

  it("only rings when it was hardly drawn", () => {
    const { bow, on } = bowOf();
    bow.draw(0.15);
    bow.loose();
    expect(run(bow, 5)).toBe(false);
    expect(on.shot).not.toHaveBeenCalled();
  });

  it("shoots three at once and rests with one", () => {
    const { bow, on } = bowOf();
    bow.three();
    run(bow, 0.8);
    bow.draw(1.1);
    bow.loose();
    expect(run(bow, 7)).toBe(false);
    expect(on.shot).toHaveBeenCalledWith(expect.any(Number), 3);
    expect(on.hit).toHaveBeenCalledTimes(3);
    expect(bow.arrows).toHaveLength(1);
  });

  it("has sound meshes", () => {
    for (const m of [bowMesh(), arrowMesh(), vaneMesh(0.4)]) {
      expect(m.points.every(Number.isFinite)).toBe(true);
      expect(Math.max(...m.order)).toBeLessThan(Math.min(65536, m.points.length / VERTEX));
    }
  });
});
