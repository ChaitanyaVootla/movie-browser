/** Everything that burns over the page: the flare, the trail, sparks and their light on the title. */
import { createFluid, fluidPrograms, HEAT_UNIT, type Fluid, type FluidLook } from "./fluid";
import { createGpu } from "./gpu";
import { noiseTile, TILE } from "./noise";
import { BODY_FRAG, BODY_VERT, DOT_FRAG, DOT_VERT, POUR_FRAG, POUR_VERT, SHOW_FRAG } from "./overlay-shaders";

/** Floats per source of heat: x, y, rx, ry | heat, smoke, red, 0 | vx, vy, firm, 0. */
export const SOURCE = 12;
export const MAX_SOURCES = 260;
/** Floats per spark: x, y, dx, dy | r, g, b, radius. */
export const DOT = 8;
export const MAX_DOTS = 420;

export interface OverlayShot {
  time: number;
  dt: number;
  alive: boolean;
  sources: Float32Array;
  sourceCount: number;
  dots: Float32Array;
  dotCount: number;
  /** The flare: centre, angle, how it shows; its size, power, turn about its axis. */
  body: { x: number; y: number; a: number; length: number; width: number; power: number; turn: number; alpha: number; fire: readonly [number, number, number] };
  tip: readonly [number, number, number];
  /** The burning bat as a lamp: x, y, strength, reach. */
  bat: readonly [number, number, number, number];
  flash: number;
}

export interface OverlayStage {
  readonly ready: boolean;
  readonly lost: boolean;
  /** New hero size, and the pictures that belong to it. */
  size: (w: number, h: number, dpr: number, phone: boolean) => void;
  ink: (canvas: HTMLCanvasElement | null, box: readonly [number, number, number, number]) => void;
  trail: (canvas: HTMLCanvasElement, box: readonly [number, number, number, number]) => void;
  draw: (shot: OverlayShot) => void;
  dispose: () => void;
}

const UNIT = { uNoise: 3, uInk: 4, uTrail: 5, uHeat: HEAT_UNIT } as const;
const LOOK: FluidLook = { rise: 780, curl: 1500, curlPx: 26, cool: 3.6, thin: 0.85, wind: 26 };
const NONE = [0, 0, 0, 0] as const;

export function createOverlayStage(canvas: HTMLCanvasElement): OverlayStage | null {
  const gpu = createGpu(canvas);
  if (!gpu) return null;
  const { gl } = gpu;
  gpu.picture({ w: TILE, h: TILE, data: noiseTile(27) }, UNIT.uNoise, true);
  const passes = fluidPrograms(gpu);
  const programs = {
    pour: gpu.program(POUR_FRAG, POUR_VERT, ["aBlob", "aHeat", "aPush"]),
    show: gpu.program(SHOW_FRAG),
    body: gpu.program(BODY_FRAG, BODY_VERT),
    dot: gpu.program(DOT_FRAG, DOT_VERT, ["aAt", "aTint"]),
  };
  const instanced = (floats: number, stride: number) => {
    const vao = gl.createVertexArray();
    const vbo = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, floats * 4, gl.DYNAMIC_DRAW);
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
  const quads = (vao: WebGLVertexArrayObject, n: number) => {
    gl.bindVertexArray(vao);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
  };
  const bare = gl.createVertexArray();
  let fluid: Fluid | null = null;
  let hero: readonly [number, number] = [1, 1];
  let ratio = 1;
  let key = "";
  const boxes = { ink: NONE as readonly number[], trail: NONE as readonly number[] };
  const pictures: Partial<Record<"uInk" | "uTrail", WebGLTexture>> = {};
  const swap = (name: "uInk" | "uTrail", source: HTMLCanvasElement) => {
    const old = pictures[name];
    if (old) gl.deleteTexture(old);
    pictures[name] = gpu.picture(source, UNIT[name]);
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
      ratio = dpr;
      if (key === `${w}x${h}`) return;
      key = `${w}x${h}`;
      fluid?.dispose();
      const cell = Math.max(phone ? 4 : 5.5, Math.max(w, h) / 230);
      fluid = createFluid(gpu, passes, hero, cell, cell / 2.6);
    },
    ink(source, box) {
      boxes.ink = source ? box : NONE;
      if (source) swap("uInk", source);
    },
    trail(source, box) {
      boxes.trail = box;
      swap("uTrail", source);
    },
    draw(s) {
      if (gpu.lost || !fluid || canvas.width < 2) return;
      if (s.sourceCount > 0) {
        gl.bindBuffer(gl.ARRAY_BUFFER, sources.vbo);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, s.sources, 0, s.sourceCount * SOURCE);
      }
      if (s.dt > 0) {
        fluid.step(s.dt, s.time, LOOK, (what) => {
          if (s.sourceCount < 1) return;
          programs.pour.use({ uSize: hero, uWhat: what === "flow" ? 0 : 1 });
          quads(sources.vao, s.sourceCount);
        });
      }
      gpu.into(null);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendEquation(gl.FUNC_ADD);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gpu.bind(UNIT.uHeat, fluid.heat.texture);
      const shared = { ...UNIT, uSize: hero, uTime: s.time };
      const b = s.body;
      if (b.alpha > 0.004) {
        programs.body.use({ ...shared, uPose: [b.x, b.y, b.a, 0], uBody: [b.length, b.width], uPower: b.power, uTurn: b.turn, uAlpha: b.alpha, uAa: ratio, uFire: b.fire });
        gl.bindVertexArray(bare);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      programs.show.use({ ...shared, uRes: [canvas.width, canvas.height], uInkBox: boxes.ink, uTrailBox: boxes.trail, uFlare: [...s.tip, 0], uPose: [b.x, b.y, b.a, b.alpha], uBody: [b.length, b.width], uBat: s.bat, uFlash: s.flash, uGlow: s.bat[2] });
      gpu.triangle();
      if (s.dotCount > 0) {
        gl.bindBuffer(gl.ARRAY_BUFFER, dots.vbo);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, s.dots, 0, s.dotCount * DOT);
        programs.dot.use({ uSize: hero });
        quads(dots.vao, s.dotCount);
      }
    },
    dispose: () => gpu.dispose(),
  };
}
