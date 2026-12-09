import { describe, expect, it, vi } from "vitest";
import * as api from "./index";
import { createBlackHoleRenderer, DEFAULT_PARAMS, DEFAULT_SHIFT, resolveParams, type FrameInput } from "./renderer";

/**
 * A fake WebGL2 context: every call is a no-op that returns something usable,
 * uniforms are recorded by name (last value wins), and program/texture
 * creations are counted. Enough to drive the renderer's JS; the shaders are
 * compile-checked in a real browser separately.
 */
function fakeGl() {
  const uniforms = new Map<string, number[]>();
  const counts = { programs: 0, textures: 0 };
  const record =
    (n: number) =>
    (loc: { name: string } | null, ...v: unknown[]) => {
      const first = v[0];
      const vals = ArrayLike(first) ? Array.from(first) : v.slice(0, n).map(Number);
      if (loc) uniforms.set(loc.name, vals);
    };
  const ArrayLike = (x: unknown): x is ArrayLike<number> =>
    typeof x === "object" && x !== null && "length" in x;
  const impl: Record<string, unknown> = {
    getExtension: () => null,
    createShader: () => ({}),
    createProgram: () => {
      counts.programs++;
      return {};
    },
    createTexture: () => {
      counts.textures++;
      return {};
    },
    createBuffer: () => ({}),
    createFramebuffer: () => ({}),
    getProgramParameter: () => true,
    getShaderParameter: () => true,
    isContextLost: () => false,
    getUniformLocation: (_p: unknown, name: string) => ({ name }),
    uniform1f: record(1),
    uniform1i: record(1),
    uniform2f: record(2),
    uniform3f: record(3),
    uniform4f: record(4),
    uniform3fv: record(3),
  };
  const gl = new Proxy(impl, {
    get(target, prop) {
      if (typeof prop !== "string") return undefined;
      if (prop in target) return target[prop];
      if (/^[A-Z0-9_]+$/.test(prop)) return 1; // GL enums
      return () => undefined;
    },
  });
  return { gl, uniforms, counts };
}

function setup(params = DEFAULT_PARAMS) {
  const { gl, uniforms, counts } = fakeGl();
  const canvas = document.createElement("canvas");
  vi.spyOn(canvas, "getContext").mockReturnValue(gl as unknown as WebGL2RenderingContext);
  const r = createBlackHoleRenderer(canvas, params);
  return { r, uniforms, counts };
}

const frame: FrameInput = {
  time: 1,
  width: 64,
  height: 48,
  rsPerPx: 0.1,
  brand: [242, 190, 110],
  band: [0, 0, 0, 0],
};
const u = (m: Map<string, number[]>, name: string) => m.get(name)?.[0];

describe("resolveParams", () => {
  it("keeps the title page's defaults and fills the explainer switches", () => {
    const p = resolveParams(DEFAULT_PARAMS);
    expect(p).toMatchObject(DEFAULT_PARAMS);
    expect(p).toMatchObject({ disk: true, shift: DEFAULT_SHIFT, gravRedshift: true, loopedOnly: false });
  });
  it("makes junk safe", () => {
    const p = resolveParams({ ...DEFAULT_PARAMS, beam: NaN, rIn: 0.2, rOut: 1, shift: 99, spin: 0.3 });
    expect(p.beam).toBe(DEFAULT_PARAMS.beam);
    expect(p.rIn).toBeGreaterThanOrEqual(1.5);
    expect(p.rOut).toBeGreaterThan(p.rIn);
    expect(p.shift).toBe(4);
    expect(p.spin).toBe(1);
  });
});

describe("createBlackHoleRenderer", () => {
  it("uploads the defaults on the first draw (title page unchanged)", () => {
    const { r, uniforms } = setup();
    expect(r.ready()).toBe(true);
    r.draw(frame);
    expect(u(uniforms, "uBeam")).toBeCloseTo(1.3);
    expect(u(uniforms, "uExposure")).toBeCloseTo(1.85);
    expect(u(uniforms, "uDisk")).toBe(1);
    expect(u(uniforms, "uShift")).toBeCloseTo(DEFAULT_SHIFT);
    expect(u(uniforms, "uGrav")).toBe(1);
    expect(u(uniforms, "uLooped")).toBe(0);
    // Default centre = the canvas centre.
    expect(uniforms.get("uCenter")).toEqual([32, 24]);
  });

  it("setParams changes uniforms on the next draw without rebuilding anything", () => {
    const { r, uniforms, counts } = setup();
    r.ready();
    r.draw(frame);
    const built = { ...counts };
    r.setParams({ beam: 4, disk: false, shift: 1, gravRedshift: false, loopedOnly: true, bloom: 0.2 });
    expect(u(uniforms, "uBeam")).toBeCloseTo(1.3); // not before the draw
    r.draw(frame);
    expect(u(uniforms, "uBeam")).toBe(4);
    expect(u(uniforms, "uDisk")).toBe(0);
    expect(u(uniforms, "uShift")).toBe(1);
    expect(u(uniforms, "uGrav")).toBe(0);
    expect(u(uniforms, "uLooped")).toBe(1);
    expect(u(uniforms, "uBloom")).toBeCloseTo(0.2);
    expect(counts).toEqual(built);
    expect(r.params()).toMatchObject({ beam: 4, disk: false, loopedOnly: true, exposure: 1.85 });
  });

  it("setParams before the shaders are ready applies at the first draw", () => {
    const { r, uniforms } = setup();
    r.setParams({ beam: 3 });
    r.ready();
    r.draw(frame);
    expect(u(uniforms, "uBeam")).toBe(3);
  });

  it("takes the explainer switches at creation too", () => {
    const { r, uniforms } = setup({ ...DEFAULT_PARAMS, loopedOnly: true, disk: true });
    r.ready();
    r.draw(frame);
    expect(u(uniforms, "uLooped")).toBe(1);
  });

  it("places the hole and the sky per frame", () => {
    const { r, uniforms } = setup();
    r.ready();
    r.draw({ ...frame, center: [10, 40], sky: { xFull: 5, xZero: 30, rFull: 0, rZero: 0 }, skyAngle: 0.5 });
    expect(uniforms.get("uCenter")).toEqual([10, 40]);
    expect(uniforms.get("uSky")).toEqual([5, 30, 0, 0]);
    expect(uniforms.get("uSkyRot")?.[0]).toBeCloseTo(Math.cos(0.5));
  });
});

describe("index.ts (the public surface)", () => {
  it("exports the supported names", () => {
    for (const name of [
      "createBlackHoleRenderer",
      "cameraBasis",
      "resolveParams",
      "DEFAULT_PARAMS",
      "DEFAULT_SHIFT",
      "SHADOW_RADIUS_RS",
      "targetPose",
      "restingRig",
      "stepRig",
      "rigAtRest",
      "rigSpeed",
      "tiltOffsets",
      "dragAzimuth",
      "attachRigInputs",
      "placeHole",
    ]) {
      expect(api).toHaveProperty(name);
    }
  });
});
