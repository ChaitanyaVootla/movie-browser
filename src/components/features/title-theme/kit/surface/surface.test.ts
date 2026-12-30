import { describe, expect, it } from "vitest";
import { createRng } from "../rng";
import { cutLetters, letterDistance } from "./bake";
import { Bits } from "./bits";
import { Alone, goOf, Timeline } from "./events";
import { Field } from "./field";
import { Hand, type StrokeStep } from "./hand";

const lengthOf = (steps: StrokeStep[]) => steps.reduce((sum, s) => sum + Math.hypot(s.to.x - s.from.x, s.to.y - s.from.y), 0);

describe("the hand", () => {
  it.each([1, 2, 5, 12])("a stroke of %i events is drawn from its first point to its last", (n) => {
    const hand = new Hand({ x: 100, y: 100 }, 0, false);
    const steps: StrokeStep[] = [];
    for (let i = 1; i <= n; i++) steps.push(...hand.move(100 + (300 * i) / n, 100, i * 8));
    steps.push(...hand.end(400, 100, n * 8 + 1));
    expect(hand.mode).toBe("stroke");
    expect(steps[0].from).toEqual({ x: 100, y: 100 });
    expect(steps[steps.length - 1].to.x).toBeCloseTo(400);
    expect(lengthOf(steps)).toBeCloseTo(300);
    steps.slice(1).forEach((s, i) => expect(s.from).toEqual(steps[i].to));
    expect(Math.max(...steps.map((s) => Math.hypot(s.to.x - s.from.x, s.to.y - s.from.y)))).toBeLessThan(30);
  });
  it("a jump that only the release tells of is a stroke too", () => {
    const hand = new Hand({ x: 0, y: 0 }, 0, false);
    expect(lengthOf(hand.end(60, 0, 20))).toBeCloseTo(60);
    expect(hand.mode).toBe("stroke");
  });
  it("up to 10 px is a click, more is none", () => {
    const click = new Hand({ x: 0, y: 0 }, 0, false);
    expect(click.move(6, 7, 10)).toEqual([]);
    expect(click.end(1, 0, 20)).toEqual([]);
    expect(click.mode).toBe("still");
    const stroke = new Hand({ x: 0, y: 0 }, 0, false);
    stroke.move(11, 0, 10);
    stroke.end(0, 0, 20);
    expect(stroke.mode).toBe("stroke");
  });
  it("a finger that goes up scrolls and draws nothing, one that goes sideways draws", () => {
    const up = new Hand({ x: 0, y: 0 }, 0, true);
    expect(up.move(4, -14, 10)).toEqual([]);
    expect(up.move(200, -14, 20)).toEqual([]);
    expect(up.mode).toBe("page");
    expect(new Hand({ x: 0, y: 0 }, 0, true).move(14, -4, 10).length).toBeGreaterThan(0);
  });
});

describe("the field", () => {
  it("keeps the depth of a stroke, heaps a lip beside it and heals until nothing is left", () => {
    const field = new Field(1440, 600, 4, 0.3);
    field.stroke(200, 300, 420, 300, 14, 8);
    expect(field.at(300, 300)).toBeLessThan(-6);
    expect(field.at(300, 320)).toBeGreaterThan(0.8);
    expect(field.at(300, 360)).toBe(0);
    field.step(1.5);
    expect(field.at(300, 300)).toBeLessThan(-2);
    let steps = 0;
    while (field.step(0.1) && steps < 200) steps++;
    expect(steps).toBeLessThan(80);
    expect(field.used).toBeNull();
    expect(field.data.every((v) => v === 0)).toBe(true);
  });
  it("without healing the mark stays and the surface comes to rest", () => {
    const field = new Field(390, 600, 0, 0);
    field.press(100, 100, 14, 6);
    for (let i = 0; i < 100; i++) field.step(0.1);
    expect(field.step(0.1)).toBe(false);
    expect(field.at(100, 100)).toBeLessThan(-4);
  });
});

describe("the schedule", () => {
  it("clicks go round in threes", () => {
    expect([1, 2, 3, 4, 5, 6, 7].map(goOf)).toEqual([1, 2, 3, 1, 2, 3, 1]);
  });
  it("by itself: soon at first, later rarely, never right after a hand, never when calm", () => {
    const alone = new Alone(createRng(3), [1, 10, 20]);
    alone.restart(5);
    expect(alone.ready(5.9)).toBe(false);
    expect(alone.ready(6)).toBe(true);
    expect(alone.in(6)).toBeGreaterThanOrEqual(10);
    expect(alone.in(6)).toBeLessThan(20);
    alone.touched(15);
    expect(alone.in(15)).toBeGreaterThanOrEqual(10);
    alone.calm();
    alone.touched(16);
    expect(alone.ready(1e6)).toBe(false);
  });
  it("a timeline runs each part to its end, also after a long sleep, and tells how long nothing happens", () => {
    const time = new Timeline();
    const seen: number[] = [];
    let later = 0;
    time.over(2, (k) => seen.push(k), 1);
    time.after(5, () => {
      later++;
      time.after(1, () => later++);
    });
    expect(time.next()).toBe(1);
    time.step(2);
    expect(seen).toEqual([0.5]);
    expect(time.next()).toBe(0);
    time.step(60);
    expect(seen).toEqual([0.5, 1]);
    expect(later).toBe(1);
    time.step(61);
    expect(later).toBe(2);
    expect(time.next()).toBe(Infinity);
  });
});

describe("loose bits", () => {
  it("come to rest, wait without a frame, and go", () => {
    const bits = new Bits(createRng(5));
    bits.floor = () => 300;
    bits.throw({ kind: "crumb", n: 40, x: 100, y: 100, size: [2, 5], speed: 90, angle: -1.5, spread: 1, color: [1, 1, 1] });
    for (let t = 0; t < 3; t += 1 / 60) bits.step(1 / 60, 600);
    // Some lie on the floor, the others fell out of the picture.
    expect(bits.list.length).toBeGreaterThan(5);
    expect(bits.list.length).toBeLessThan(35);
    expect(bits.list.every((b) => b.lies && b.y <= 300)).toBe(true);
    expect(bits.next()).toBeGreaterThan(0);
    bits.skip(20);
    bits.step(1 / 60, 600);
    expect(bits.next()).toBe(Infinity);
  });
});

describe("the cut", () => {
  it("measures to the letters, negative inside", () => {
    const [w, h] = [100, 40];
    const alpha = Array.from({ length: w * h }, (_, i) => (i % w >= 20 && i % w < 60 && i >= 10 * w && i < 30 * w ? 255 : 0));
    const work = cutLetters(alpha, w, h);
    let r = work.next();
    while (!r.done) r = work.next();
    const ink = { left: 50, top: 100, width: 200, height: 80 };
    expect(letterDistance(r.value, ink, 130, 140)).toBeLessThan(-15);
    expect(Math.abs(letterDistance(r.value, ink, 90, 140))).toBeLessThan(3);
    expect(letterDistance(r.value, ink, 80, 140)).toBeCloseTo(10, 0);
  });
});
