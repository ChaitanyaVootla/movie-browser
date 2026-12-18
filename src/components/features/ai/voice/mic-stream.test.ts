import { describe, it, expect } from "vitest";
import { toPcm16 } from "./mic-stream";

describe("toPcm16", () => {
  it("downsamples 48 kHz to 16 kHz (3:1)", () => {
    const input = new Float32Array(4800).fill(0.5);
    const out = toPcm16(input, 48_000);
    expect(out.length).toBe(1600);
    expect(out[0]).toBe(Math.floor(0.5 * 0x7fff));
  });

  it("averages each window and clips to the 16-bit range", () => {
    const input = new Float32Array([1, 1, 1, -1, -1, -1, 2, 2, 2]);
    expect(Array.from(toPcm16(input, 48_000))).toEqual([0x7fff, -0x8000, 0x7fff]);
  });

  it("passes 16 kHz through one to one", () => {
    expect(toPcm16(new Float32Array([0, 0.25, -0.25]), 16_000).length).toBe(3);
  });
});
