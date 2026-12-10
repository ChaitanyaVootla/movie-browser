import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createPropLoop } from "./loop";

/** Manual rAF + observer stubs: the test drives time and visibility. */
let rafQueue: Map<number, FrameRequestCallback>;
let rafId = 0;
let ioCallback: ((entries: { isIntersecting: boolean }[]) => void) | null = null;

function flushFrame(now: number): void {
  const due = [...rafQueue.values()];
  rafQueue.clear();
  due.forEach((cb) => cb(now));
}

beforeEach(() => {
  rafQueue = new Map();
  vi.useFakeTimers();
  vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => {
    rafQueue.set(++rafId, cb);
    return rafId;
  });
  vi.stubGlobal("cancelAnimationFrame", (id: number) => rafQueue.delete(id));
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(cb: (entries: { isIntersecting: boolean }[]) => void) {
        ioCallback = cb;
      }
      observe(): void {}
      disconnect(): void {}
    }
  );
  delete document.documentElement.dataset.fxQuality;
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function setup(frame: (now: number, dt: number) => boolean, reducedMotion = false) {
  const section = document.createElement("section");
  const stats = { frames: 0, workMs: 0 };
  const loop = createPropLoop({ section, article: null, reducedMotion, frame, stats });
  return { loop, stats };
}

describe("createPropLoop", () => {
  it("runs frames, caps at 60 fps, and stops when the prop rests", () => {
    let left = 3;
    const steps: number[] = [];
    const { loop, stats } = setup((_now, dt) => {
      steps.push(dt);
      return --left > 0;
    });
    loop.start();
    flushFrame(1000);
    flushFrame(1005); // too soon: skipped, re-queued
    flushFrame(1017);
    flushFrame(1034);
    expect(stats.frames).toBe(3);
    expect(steps[0]).toBeCloseTo(1 / 60);
    expect(steps[1]).toBeCloseTo(0.017);
    expect(loop.queued()).toBe(false);
    loop.dispose();
  });

  it("wakes from a sleep, and `then` can veto the start", () => {
    const { loop } = setup(() => false);
    let veto = true;
    loop.sleepFor(10, () => !veto);
    expect(loop.sleeping()).toBe(true);
    vi.advanceTimersByTime(60); // min sleep 50 ms
    expect(loop.sleeping()).toBe(false);
    expect(loop.queued()).toBe(false);
    veto = false;
    loop.sleepFor(100, () => !veto);
    vi.advanceTimersByTime(100);
    expect(loop.queued()).toBe(true);
    loop.dispose();
  });

  it("pauses off screen and never runs under reduced motion", () => {
    const { loop } = setup(() => true);
    loop.start();
    expect(loop.queued()).toBe(true);
    ioCallback?.([{ isIntersecting: false }]);
    expect(loop.queued()).toBe(false);
    loop.start();
    expect(loop.queued()).toBe(false);
    ioCallback?.([{ isIntersecting: true }]);
    expect(loop.queued()).toBe(true);
    loop.dispose();
    const still = setup(() => true, true).loop;
    still.start();
    expect(still.queued()).toBe(false);
    expect(still.running()).toBe(false);
    still.dispose();
  });

  it("follows the governor: 30 fps at level 2, stopped at 3", async () => {
    const section = document.createElement("section");
    const levels: number[] = [];
    const stats = { frames: 0, workMs: 0 };
    const loop = createPropLoop({ section, article: null, reducedMotion: false, frame: () => true, stats, onLevel: (l) => levels.push(l) });
    document.documentElement.dataset.fxQuality = "2";
    await vi.waitFor(() => expect(loop.level()).toBe(2));
    loop.start();
    flushFrame(1000);
    flushFrame(1017); // under the 33 ms budget
    expect(stats.frames).toBe(1);
    flushFrame(1034);
    expect(stats.frames).toBe(2);
    document.documentElement.dataset.fxQuality = "3";
    await vi.waitFor(() => expect(loop.level()).toBe(3));
    expect(loop.queued()).toBe(false);
    expect(levels).toEqual([2, 3]);
    loop.dispose();
  });
});
