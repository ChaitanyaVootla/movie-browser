import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { whenLinked, whenPainted } from "./link";

/** A context that records every question that would wait for the compiler. */
function fakeGl({ parallel = true, links = true } = {}) {
  const state = { done: false, asked: 0, deleted: 0, made: 0 };
  const gl = {
    VERTEX_SHADER: 1, FRAGMENT_SHADER: 2, LINK_STATUS: 3,
    getExtension: () => (parallel ? { COMPLETION_STATUS_KHR: 4 } : null),
    createProgram: () => ({ id: state.made++ }),
    createShader: () => ({}),
    shaderSource: vi.fn(), compileShader: vi.fn(), attachShader: vi.fn(), linkProgram: vi.fn(), deleteShader: vi.fn(),
    deleteProgram: () => void state.deleted++,
    getProgramParameter: (_: unknown, what: number) => {
      if (what === 4) return state.done;
      state.asked++;
      return links;
    },
    getShaderInfoLog: () => "bad", getProgramInfoLog: () => "", isContextLost: () => false,
  };
  return { state, gl, canvas: { getContext: () => gl } as unknown as HTMLCanvasElement };
}
const PAIRS = [["v1", "f1"], ["v2", "f2"]] as const;

describe("whenPainted", () => {
  let frames: ((now: number) => void)[] = [];
  const frame = (now: number) => frames.splice(0).forEach((f) => f(now));
  beforeEach(() => {
    frames = [];
    vi.stubGlobal("requestAnimationFrame", (f: (now: number) => void) => frames.push(f));
    vi.stubGlobal("cancelAnimationFrame", () => void (frames = []));
  });
  afterEach(() => void vi.unstubAllGlobals());

  it("waits for the long first frames to be over", () => {
    const done = vi.fn();
    whenPainted(done);
    for (const now of [100, 116, 520, 700, 716, 733]) frame(now);
    expect(done).not.toHaveBeenCalled();
    frame(750);
    expect(done).toHaveBeenCalledTimes(1);
    expect(frames).toEqual([]);
  });

  it("does not wait for ever on a slow machine, and can be called off", () => {
    const done = vi.fn();
    whenPainted(done);
    for (let now = 100; now < 2300; now += 60) frame(now);
    expect(done).toHaveBeenCalledTimes(1);
    whenPainted(done)();
    expect(frames).toEqual([]);
  });
});

describe("whenLinked", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it("asks for no status until every program is done, then starts once", () => {
    const { canvas, gl, state } = fakeGl();
    const start = vi.fn(() => () => {});
    whenLinked(canvas, {}, PAIRS, "t", start);
    vi.advanceTimersByTime(1000);
    expect([state.asked, start.mock.calls.length]).toEqual([0, 0]);
    state.done = true;
    vi.advanceTimersByTime(1000);
    expect(start).toHaveBeenCalledTimes(1);
    expect(start).toHaveBeenCalledWith(gl, { id: 0 }, { id: 1 });
  });

  it("starts without the extension too, but never inside the call", () => {
    const { canvas } = fakeGl({ parallel: false });
    const start = vi.fn(() => () => {});
    whenLinked(canvas, {}, PAIRS, "t", start);
    expect(start).not.toHaveBeenCalled();
    vi.advanceTimersByTime(300);
    expect(start).toHaveBeenCalledTimes(1);
  });

  it("never starts after it was ended, and frees the programs", () => {
    const { canvas, state } = fakeGl();
    const start = vi.fn(() => () => {});
    const end = whenLinked(canvas, {}, PAIRS, "t", start);
    vi.advanceTimersByTime(300);
    end();
    state.done = true;
    vi.advanceTimersByTime(1000);
    expect(start).not.toHaveBeenCalled();
    expect(state.deleted).toBe(2);
  });

  it("runs the teardown of what it started", () => {
    const { canvas, state } = fakeGl();
    state.done = true;
    const stop = vi.fn();
    const end = whenLinked(canvas, {}, PAIRS, "t", () => stop);
    vi.advanceTimersByTime(300);
    end();
    expect(stop).toHaveBeenCalledTimes(1);
  });

  it("leaves the prop out when a shader fails", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { canvas, state } = fakeGl({ links: false });
    state.done = true;
    const start = vi.fn(() => () => {});
    whenLinked(canvas, {}, PAIRS, "t", start);
    vi.advanceTimersByTime(1000);
    expect(start).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });
});
