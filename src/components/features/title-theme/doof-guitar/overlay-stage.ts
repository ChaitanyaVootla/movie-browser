/** Everything in front of the page: the fire, what rolls past, loose grains, and the light on the letters. */
import { DOT } from "./bits";
import { createFluid, fluidPrograms, HEAT_UNIT, type Fluid, type FluidLook } from "./fluid";
import { createGpu } from "./gpu";
import { stormNoise, TILE } from "./noise";
import { DOT_FRAG, DOT_VERT, POUR_FRAG, POUR_VERT, SHADE_FRAG, SHADE_VERT, SHOW_FRAG, WIRE_FRAG, WIRE_VERT } from "./overlay-shaders";
import { WIRE, type Body } from "./weed";

/** Floats per source: x, y, rx, ry | heat, smoke, 0, 0 | vx, vy, firm, 0. */
export const SOURCE = 12;
export const MAX_SOURCES = 48;
export const MAX_DOTS = 360;
type Four = readonly [number, number, number, number];

export interface RollShot {
  body: Body;
  /** Middle (hero px), radius, alpha. */
  at: Four;
  /** Rows of the turn, column by column. */
  turn: readonly number[];
  squash: number;
  /** How dark the page is there. */
  dim: number;
  shade: Four;
  shadeK: number;
}
export interface OverlayShot {
  time: number;
  dt: number;
  /** Whether there is gas to move and to show. */
  hot: boolean;
  gust: number;
  blown: number;
  sources: Float32Array;
  sourceCount: number;
  dots: Float32Array;
  dotCount: number;
  fire: Four;
  bolt: Four;
  chrome: Four;
  pile: number;
  roll: RollShot | null;
}
export interface OverlayStage {
  readonly ready: boolean;
  readonly lost: boolean;
  size: (w: number, h: number, dpr: number, phone: boolean) => void;
  /** Red = letters, blue = their upper edges. */
  ink: (data: { w: number; h: number; data: Uint8ClampedArray } | null, box: Four) => void;
  /** Where the picture lies (x, y, scale). */
  lie: (picture: Four) => void;
  draw: (shot: OverlayShot) => void;
  dispose: () => void;
}

const UNIT = { uMask: 1, uNoise: 3, uInk: 4, uHeat: HEAT_UNIT } as const;
const NONE: Four = [0, 0, 0, 0];

export function createOverlayStage(canvas: HTMLCanvasElement, mask: { w: number; h: number; data: Uint8ClampedArray }, wires: Record<Body, Float32Array>): OverlayStage | null {
  const gpu = createGpu(canvas);
  if (!gpu) return null;
  const { gl } = gpu;
  gpu.picture({ w: TILE, h: TILE, data: stormNoise() }, UNIT.uNoise, true);
  gpu.picture(mask, UNIT.uMask);
  const passes = fluidPrograms(gpu);
  const programs = {
    pour: gpu.program(POUR_FRAG, POUR_VERT, ["aBlob", "aHeat", "aPush"]),
    show: gpu.program(SHOW_FRAG),
    wire: gpu.program(WIRE_FRAG, WIRE_VERT, ["aFrom", "aTo"]),
    shade: gpu.program(SHADE_FRAG, SHADE_VERT),
    dot: gpu.program(DOT_FRAG, DOT_VERT, ["aAt", "aTint"]),
  };
  const instanced = (data: number | Float32Array, stride: number) => {
    const vao = gl.createVertexArray();
    const vbo = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    if (typeof data === "number") gl.bufferData(gl.ARRAY_BUFFER, data * 4, gl.DYNAMIC_DRAW);
    else gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    for (let i = 0; i < stride / 4; i++) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, 4, gl.FLOAT, false, stride * 4, i * 16);
      gl.vertexAttribDivisor(i, 1);
    }
    gl.bindVertexArray(null);
    return { vao, vbo };
  };
  const sources = instanced(MAX_SOURCES * SOURCE, SOURCE);
  const dots = instanced(MAX_DOTS * DOT, DOT);
  const bodies = { weed: instanced(wires.weed, WIRE), wheel: instanced(wires.wheel, WIRE) };
  const quads = (vao: WebGLVertexArrayObject, n: number) => {
    gl.bindVertexArray(vao);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
  };
  const bare = gl.createVertexArray();
  let fluid: Fluid | null = null;
  let hero: readonly [number, number] = [1, 1];
  let [ratio, small] = [1, false];
  let key = "";
  let [inkBox, picture] = [NONE, NONE];
  let letters: WebGLTexture | null = null;
  let clean = true;
  let warm = false;
  let told = false;

  const drawRoll = (r: RollShot, s: OverlayShot) => {
    gl.bindVertexArray(bare);
    programs.shade.use({ uSize: hero, uAt: r.shade, uDark: r.shadeK });
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    const shared = { uSize: hero, uAt: r.at, uSquash: r.squash, uAa: ratio, uFire: s.fire, uBolt: s.bolt, uDim: r.dim, uTime: s.time };
    const n = wires[r.body].length / WIRE;
    for (const half of [-1, 1]) {
      programs.wire.use({ ...shared, uHalf: half });
      programs.wire.turn("uTurn", r.turn);
      quads(bodies[r.body].vao, n);
    }
  };
  return {
    get ready() {
      return gpu.ready;
    },
    get lost() {
      return gpu.lost;
    },
    size(w, h, dpr, phone) {
      hero = [w, h];
      told = false;
      [ratio, small] = [dpr, phone];
      if (key === `${w}x${h}`) return;
      key = `${w}x${h}`;
      fluid?.dispose();
      const cell = Math.max(phone ? 3.4 : 5.5, Math.max(w, h) / 230);
      fluid = createFluid(gpu, passes, hero, cell, cell / 2.6);
      clean = true;
    },
    ink(data, box) {
      inkBox = data ? box : NONE;
      told = false;
      if (letters) gl.deleteTexture(letters);
      letters = data ? gpu.picture(data, UNIT.uInk) : null;
    },
    lie(p) {
      picture = p;
      told = false;
    },
    draw(s) {
      if (gpu.lost || !fluid || canvas.width < 2) return;
      const warmUp = !warm;
      warm = true;
      if (s.sourceCount > 0) {
        gl.bindBuffer(gl.ARRAY_BUFFER, sources.vbo);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, s.sources, 0, s.sourceCount * SOURCE);
      }
      if ((s.hot && s.dt > 0) || warmUp) {
        clean = false;
        const k = small ? 0.5 : 1;
        const look: FluidLook = { rise: 880 * k, curl: 2700 * k, curlPx: 52 * k, cool: 1.75, thin: 0.75, wind: [-(130 + 330 * s.gust) * k, -40 * k], catches: 1.15 };
        fluid.step(Math.max(s.dt, 0.001), s.time, look, (what) => {
          if (s.sourceCount < 1 && !warmUp) return;
          programs.pour.use({ uSize: hero, uWhat: what === "flow" ? 0 : 1 });
          quads(sources.vao, Math.max(1, s.sourceCount));
        });
      }
      if (!s.hot && !clean) {
        clean = true;
        fluid.clear();
      }
      gpu.into(null);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendEquation(gl.FUNC_ADD);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gpu.bind(UNIT.uHeat, fluid.heat.texture);
      const cold: RollShot = { body: "weed", at: [-99, -99, 1, 0], turn: [1, 0, 0, 0, 1, 0, 0, 0, 1], squash: 0, dim: 1, shade: [-99, -99, 1, 1], shadeK: 0 };
      if (s.roll || warmUp) drawRoll(s.roll ?? cold, s);
      // Without a light in the air there is only the sand on the letters to draw.
      const dull = !s.hot && s.fire[2] === 0 && s.bolt[2] === 0 && !warmUp;
      if (dull) {
        const [kx, ky] = [canvas.width / hero[0], canvas.height / hero[1]];
        gl.enable(gl.SCISSOR_TEST);
        gl.scissor(Math.floor(inkBox[0] * kx), Math.floor(canvas.height - (inkBox[1] + inkBox[3]) * ky), Math.ceil(inkBox[2] * kx) + 1, Math.ceil(inkBox[3] * ky) + 1);
      }
      // What only a new layout changes is told once.
      if (!told) {
        told = true;
        programs.show.use({ ...UNIT, uSize: hero, uRes: [canvas.width, canvas.height], uInkBox: inkBox, uPic: picture });
        programs.dot.use({ uSize: hero, uAa: ratio });
      }
      programs.show.use({
        uTime: s.time, uFire: s.fire, uBolt: s.bolt, uChrome: s.chrome,
        uBlown: small ? s.blown * 0.6 : s.blown, uHot: s.hot ? 1 : 0, uPile: s.pile,
      });
      gpu.triangle();
      if (dull) gl.disable(gl.SCISSOR_TEST);
      if (s.dotCount > 0 || warmUp) {
        gl.bindBuffer(gl.ARRAY_BUFFER, dots.vbo);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, s.dots, 0, Math.max(1, s.dotCount) * DOT);
        programs.dot.use({});
        quads(dots.vao, Math.max(1, s.dotCount));
      }
    },
    dispose: () => gpu.dispose(),
  };
}
