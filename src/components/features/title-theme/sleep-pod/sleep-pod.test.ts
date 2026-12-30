import { describe, expect, it } from "vitest";
import { bayOf, EYE, lidAt, Mist, MOST_BREATH, placeOf, project, viewOf, waveAt, Wiped } from "./bay";
import { CORNER, dome, LID, OPENING, outline, podMesh } from "./pod";

const random = () => {
  let n = 11;
  return () => (n = (n * 16807) % 2147483647) / 2147483647;
};
const view = viewOf({ left: 480, top: 0, width: 960, height: 540 });

describe("the pod's shape", () => {
  it("is a sound mesh with unit normals, near and far", () => {
    for (const fine of [40, 128]) {
      const { body, glass } = podMesh(fine);
      for (const mesh of [body, glass]) {
        const n = mesh.points.length / CORNER;
        expect(n).toBeLessThan(16000);
        expect(mesh.order.reduce((a, b) => Math.max(a, b), 0)).toBeLessThan(n);
        for (let i = 0; i < n; i += 13) {
          const o = i * CORNER;
          expect([...mesh.points.subarray(o, o + CORNER)].every(Number.isFinite)).toBe(true);
          expect(Math.hypot(mesh.points[o + 3], mesh.points[o + 4], mesh.points[o + 5])).toBeCloseTo(1, 3);
        }
      }
    }
  });
  it("has all of its glass on the lid, bent outwards, inside the frame", () => {
    const { glass } = podMesh(128);
    for (let o = 0; o < glass.points.length; o += CORNER) {
      expect(glass.points[o + 8]).toBe(LID);
      expect(Math.abs(glass.points[o])).toBeLessThan(OPENING.wide * 1.06);
    }
    expect(dome(0)).toBeGreaterThan(dome(0.9));
    expect(outline(Math.PI / 2)[1]).toBeCloseTo(OPENING.middle + OPENING.high, 5);
  });
});

describe("the hall", () => {
  it("puts the floor under the still's horizon and what is far nearer to it", () => {
    const [near, far] = [project(view, -1.66, 0, 4.7), project(view, -1.66, 0, 12)];
    expect(near[1]).toBeGreaterThan(far[1]);
    expect(far[1]).toBeGreaterThan(view.y);
    expect(project(view, 0, EYE, 7)).toEqual([view.x, view.y]);
  });
  it("draws the farthest pods first and mirrors the sides", () => {
    const pods = bayOf([{ side: -1, first: 5, ranks: 3 }, { side: 1, first: 5, ranks: 3 }], random());
    expect(pods.length).toBeGreaterThan(20);
    expect(pods.length).toBeLessThan(90);
    for (let i = 1; i < pods.length; i++) expect(pods[i].z).toBeLessThanOrEqual(pods[i - 1].z);
    const [left, right] = [-1, 1].map((side) => pods.find((p) => p.side === side && p.rank === 0) ?? pods[0]);
    expect(placeOf(left, [0.3, 1, 0.2])[0]).toBeCloseTo(-placeOf(right, [0.3, 1, 0.2])[0], 5);
    expect(waveAt(left, left)).toBe(0);
  });
});

describe("what it does", () => {
  it("unlocks, opens, holds and closes a lid without a jump", () => {
    expect(lidAt(0, 0.3, 0.7)).toBe(0);
    expect(lidAt(1, 0.3, 0.7)).toBe(0);
    expect(lidAt(0.5, 0.3, 0.7)).toBe(1);
    for (let k = 0; k < 1; k += 0.005) expect(Math.abs(lidAt(k + 0.005, 0.3, 0.7) - lidAt(k, 0.3, 0.7))).toBeLessThan(0.06);
  });
  it("lets the wiped glass freeze over again and then rests", () => {
    const glass = new Wiped();
    expect(glass.step(0.1)).toBe(false);
    glass.wipe(0.5, 0.5, 0.17, 1);
    expect(glass.step(0.016)).toBe(true);
    expect(Math.max(...glass.bytes)).toBeGreaterThan(200);
    let seconds = 0;
    while (glass.step(0.05) && seconds < 30) seconds += 0.05;
    expect(seconds).toBeLessThan(12);
    expect(Math.max(...glass.bytes)).toBe(0);
  });
  it("lets the breath fall to the floor, never through it, and end", () => {
    const mist = new Mist(random());
    for (let i = 0; i < 20; i++) mist.pour(10, [-1.6, 1.7, 5], [0.3, 0.95], 0.8);
    expect(mist.list.length).toBe(MOST_BREATH);
    let seconds = 0;
    while (mist.step(0.05) && seconds < 20) {
      seconds += 0.05;
      for (const b of mist.list) expect(b.y > 0 && b.z >= 1.6 && Number.isFinite(b.x)).toBe(true);
    }
    expect(seconds).toBeLessThan(8);
  });
});
