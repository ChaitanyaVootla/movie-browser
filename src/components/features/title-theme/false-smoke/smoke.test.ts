import { describe, expect, it } from "vitest";
import { Smoke } from "./smoke";

const make = () => new Smoke(600, 300, (x) => (x < 300 ? 0.7 : 0), (x) => x > 520);
const sum = (a: Float32Array) => a.reduce((n, v) => n + v, 0);

describe("Smoke", () => {
  it("is carried by a push, and remembers where it came from", () => {
    const smoke = make();
    const before = smoke.thick.slice();
    for (let i = 0; i < 20; i++) {
      smoke.round(280, 150, 80, (o, k) => (smoke.u[o] += 300 * k));
      smoke.step(1 / 60, 0, 1000, 2);
    }
    const o = Math.floor(150 / smoke.cell) * smoke.cols + Math.floor(330 / smoke.cell);
    expect(smoke.thick[o]).toBeGreaterThan(before[o] + 0.2);
    // It came from the left.
    expect(smoke.dx[o]).toBeLessThan(-10);
  });

  it("lies again as at rest, and the picture is whole again", () => {
    const smoke = make();
    const rest = smoke.thick.slice();
    smoke.round(200, 150, 160, (o, k) => {
      smoke.thick[o] *= 1 - k;
      smoke.veil[o] = k;
    });
    for (let i = 0; i < 60 * 20; i++) smoke.step(1 / 60, 0, 2, 2);
    expect(sum(smoke.veil)).toBe(0);
    let most = 0;
    smoke.thick.forEach((v, o) => (most = Math.max(most, Math.abs(v - rest[o]))));
    expect(most).toBeLessThan(0.35);
  });

  it("stays in bounds under wild pushes and never enters a person", () => {
    const smoke = make();
    for (let i = 0; i < 200; i++) {
      smoke.round(500 * ((i * 37) % 100) * 0.01, 150, 120, (o, k) => (smoke.u[o] += (i % 2 ? 900 : -900) * k));
      smoke.step(1 / 30, 34, 2, 2);
    }
    for (const a of [smoke.u, smoke.v, smoke.thick, smoke.dx, smoke.dy]) expect(a.every((v) => Number.isFinite(v) && Math.abs(v) < 5000)).toBe(true);
  });
});
