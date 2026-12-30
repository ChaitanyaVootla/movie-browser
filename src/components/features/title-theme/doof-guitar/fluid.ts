/**
 * Fire as moving gas: a small fluid on the GPU (as in `fire-bat`, here in a storm). Heat rises, rolls up,
 * tears off and cools; the wind takes it and the smoke along. Coordinates are shares of the hero, y down.
 */
import type { Buffer2, Gpu, Program } from "./gpu";
import { ADVECT_FRAG, DIVERGE_FRAG, FLOW_FRAG, PRESSURE_FRAG, PROJECT_FRAG } from "./fluid-shaders";

/** Texture units the fluid keeps for itself. */
const UNIT = { flow: 8, heat: 9, extra: 10 } as const;

export interface FluidLook {
  /** Lift per unit of heat (px/s2). */
  rise: number;
  /** How hard the heat curls (px/s2) and the size of the curls (px). */
  curl: number;
  curlPx: number;
  /** How fast flames cool, how fast smoke thins. */
  cool: number;
  thin: number;
  /** The storm: px/s, and how fast it takes things along (1/s). */
  wind: readonly [number, number];
  catches: number;
}

export interface Fluid {
  /** Heat (r), smoke (g). */
  readonly heat: Buffer2;
  /** `pour` draws the sources: first into the motion (px/s in rg, how firmly in a), then into the heat. */
  step: (dt: number, time: number, look: FluidLook, pour: (what: "flow" | "heat") => void) => void;
  /** Still air and nothing in it; the next step starts with the wind already blowing. */
  clear: () => void;
  dispose: () => void;
}

export interface FluidPrograms {
  flow: Program;
  diverge: Program;
  pressure: Program;
  project: Program;
  advect: Program;
}

export const fluidPrograms = (gpu: Gpu): FluidPrograms => ({
  flow: gpu.program(FLOW_FRAG),
  diverge: gpu.program(DIVERGE_FRAG),
  pressure: gpu.program(PRESSURE_FRAG),
  project: gpu.program(PROJECT_FRAG),
  advect: gpu.program(ADVECT_FRAG),
});

const ROUNDS = 10;

/** `size` = the area in px; `cell` = px per cell of the motion, `fine` = px per cell of the heat. */
export function createFluid(gpu: Gpu, p: FluidPrograms, size: readonly [number, number], cell: number, fine: number): Fluid {
  const { gl } = gpu;
  const dims = (per: number) => [Math.max(8, Math.round(size[0] / per)), Math.max(8, Math.round(size[1] / per))] as const;
  const [w, h] = dims(cell);
  const [fw, fh] = dims(fine);
  let flow = [gpu.buffer(w, h), gpu.buffer(w, h)];
  let push = [gpu.buffer(w, h), gpu.buffer(w, h)];
  const spread = gpu.buffer(w, h);
  let heat = [gpu.buffer(fw, fh, true), gpu.buffer(fw, fh, true)];
  const px = [1 / w, 1 / h];
  const units = { uFlow: UNIT.flow, uHeat: UNIT.heat, uExtra: UNIT.extra, uPx: px, uSize: size };
  let still = true;
  return {
    get heat() {
      return heat[0];
    },
    step(dt, time, look, pour) {
      gl.disable(gl.BLEND);
      gpu.bind(UNIT.heat, heat[0].texture);
      gpu.bind(UNIT.flow, flow[0].texture);
      p.flow.use({ ...units, uDt: dt, uTime: time, uRise: look.rise, uCurl: look.curl, uCurlPx: look.curlPx, uWind: look.wind, uCatch: still ? 1 : 1 - Math.exp(-dt * look.catches) });
      still = false;
      gpu.into(flow[1]);
      gpu.triangle();
      gl.enable(gl.BLEND);
      gl.blendEquation(gl.FUNC_ADD);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      pour("flow");
      gl.disable(gl.BLEND);

      gpu.bind(UNIT.flow, flow[1].texture);
      p.diverge.use(units);
      gpu.into(spread);
      gpu.triangle();
      gpu.bind(UNIT.extra, spread.texture);
      p.pressure.use(units);
      for (let i = 0; i < ROUNDS; i++) {
        gpu.bind(UNIT.flow, push[0].texture);
        gpu.into(push[1]);
        gpu.triangle();
        push = [push[1], push[0]];
      }
      gpu.bind(UNIT.flow, flow[1].texture);
      gpu.bind(UNIT.extra, push[0].texture);
      p.project.use(units);
      gpu.into(flow[0]);
      gpu.triangle();

      gpu.bind(UNIT.flow, flow[0].texture);
      p.advect.use({ ...units, uFine: [1 / fw, 1 / fh], uDt: dt, uCool: look.cool, uThin: look.thin });
      gpu.into(heat[1]);
      gpu.triangle();
      gl.enable(gl.BLEND);
      gl.blendEquation(gl.MAX);
      pour("heat");
      gl.blendEquation(gl.FUNC_ADD);
      gl.disable(gl.BLEND);
      heat = [heat[1], heat[0]];
      gpu.bind(UNIT.heat, heat[0].texture);
      gl.generateMipmap(gl.TEXTURE_2D);
    },
    clear() {
      still = true;
      for (const b of [...flow, ...push, ...heat]) {
        gpu.into(b);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
      }
    },
    dispose() {
      for (const b of [...flow, ...push, ...heat, spread]) gpu.free(b);
      flow = push = heat = [];
    },
  };
}
export const HEAT_UNIT = UNIT.heat;
