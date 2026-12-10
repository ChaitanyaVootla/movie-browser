import { describe, expect, it } from "vitest";
import { createRng } from "../kit/rng";
import { createPortal, lookOf, openNow } from "./portal";
import { burst, createPool, emit, heatBucket, poolBounds, shedRing, stepPool } from "./sparks";

const air = { drag: 2, gravity: 200, ceiling: -1000 };

describe("spark pool", () => {
  it("ages, moves with drag and gravity, and removes burnt-out sparks", () => {
    const pool = createPool(8);
    emit(pool, 0, 0, 100, 0, 0.5);
    emit(pool, 0, 0, 0, 0, 0.05);
    stepPool(pool, 0.1, air);
    expect(pool.n).toBe(1);
    expect(pool.x[0]).toBeGreaterThan(0);
    expect(pool.x[0]).toBeLessThan(10);
    expect(pool.vy[0]).toBeGreaterThan(0);
  });

  it("drops sparks when full, never grows", () => {
    const pool = createPool(2);
    expect(emit(pool, 0, 0, 0, 0, 1)).toBe(true);
    expect(emit(pool, 0, 0, 0, 0, 1)).toBe(true);
    expect(emit(pool, 0, 0, 0, 0, 1)).toBe(false);
    expect(pool.n).toBe(2);
  });

  it("burns out fast above the ceiling", () => {
    const pool = createPool(4);
    emit(pool, 0, 10, 0, 0, 1);
    stepPool(pool, 0.15, { ...air, gravity: 0, ceiling: 64 });
    stepPool(pool, 0.06, { ...air, gravity: 0, ceiling: 64 });
    expect(pool.n).toBe(0);
  });

  it("cools from the hottest bucket to the coldest", () => {
    expect([0, 0.3, 0.6, 0.9].map(heatBucket)).toEqual([0, 1, 2, 3]);
  });
});

describe("shedding", () => {
  it("sends sparks along the tangent in the direction the ring turns", () => {
    for (const spin of [1, -1] as const) {
      const rng = createRng(4);
      const p = createPortal({ id: 1, x: 0, y: 0, r: 70, spin, now: 0, openFor: 10, byVisitor: false }, rng);
      openNow(p, 0);
      const pool = createPool(400);
      shedRing(pool, p, lookOf(p, 0), 0, 1, 200, rng);
      expect(pool.n).toBeGreaterThan(150);
      let along = 0;
      for (let i = 0; i < pool.n; i++) {
        // Tangent for the turning direction at the spark's angle: (-sin, cos) * spin.
        const a = Math.atan2(pool.y[i], pool.x[i]);
        along += Math.sign((-Math.sin(a) * pool.vx[i] + Math.cos(a) * pool.vy[i]) * spin);
      }
      expect(along / pool.n).toBeGreaterThan(0.95);
    }
  });

  it("sheds nothing while closed", () => {
    const rng = createRng(1);
    const p = createPortal({ id: 1, x: 0, y: 0, r: 70, spin: 1, now: 0, openFor: 10, byVisitor: false }, rng);
    p.phase = "gone";
    const pool = createPool(50);
    expect(shedRing(pool, p, lookOf(p, 0), 0, 1, 200, rng)).toBe(0);
  });

  it("bounds the sparks with their streaks", () => {
    const pool = createPool(10);
    burst(pool, 100, 100, 1, 0, 0, 0, 5, createRng(2));
    const b = poolBounds(pool, 0.05);
    expect(b?.left).toBeLessThan(100);
    expect(b?.right).toBeGreaterThanOrEqual(100);
    expect(poolBounds(createPool(2), 0.05)).toBeNull();
  });
});
