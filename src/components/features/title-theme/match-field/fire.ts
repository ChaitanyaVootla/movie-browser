/** The fire over the field: the gas, how it is shown, and the tall flame. Its shaders come after the field's own, so opening the page never waits for them. */
import { SPENT } from "./crowd";
import { AREA_VERT } from "./common.glsl";
import { CANDLE_FRAG, FIRE_FRAG } from "./fire.glsl";
import { ADVECT_FRAG, DIVERGE_FRAG, FLOW_FRAG, FULL_VERT, POUR_FRAG, POUR_VERT, PRESSURE_FRAG, PROJECT_FRAG } from "./gas.glsl";
import { areaOf, createGas, FLOW_UNIT, HEAT_UNIT, PASS, type Area, type Gas } from "./gas";
import type { Play } from "./play";
import { uniformsOf } from "./uniforms";

/** In the order of `PASS`, then how it is shown. */
export const FIRE_PROGRAMS = [
  [FULL_VERT, FLOW_FRAG],
  [FULL_VERT, DIVERGE_FRAG],
  [FULL_VERT, PRESSURE_FRAG],
  [FULL_VERT, PROJECT_FRAG],
  [FULL_VERT, ADVECT_FRAG],
  [POUR_VERT, POUR_FRAG],
  [AREA_VERT, FIRE_FRAG],
  [AREA_VERT, CANDLE_FRAG],
] as const;
const SHOW = 6;
const CANDLE = 7;

export interface Fire {
  /** Where the gas is and whether there is any: matches in front of it are drawn over it. */
  readonly area: Area | null;
  readonly alive: boolean;
  place: (p: Play) => void;
  /** The gas moves on. Leaves the page's own canvas bound. */
  step: (p: Play, dt: number) => void;
  /** `late`: s since the last step; the picture drifts on by that much. */
  show: (p: Play, late: number) => void;
  /** The tall flame, in front of everything. */
  candle: (p: Play) => void;
  dispose: () => void;
}

/** `pour` draws one instance per match from the state the renderer has sent. */
export function createFire(gl: WebGL2RenderingContext, programs: readonly WebGLProgram[], pour: () => void): Fire {
  const set = uniformsOf(gl, programs);
  for (const i of [PASS.pour, SHOW, CANDLE]) {
    gl.useProgram(programs[i]);
    for (const [name, at] of [["uState", 0], ["uNet", 1], ["uNoise", 2], ["uHeat", HEAT_UNIT], ["uFlow", FLOW_UNIT]] as const) gl.uniform1i(gl.getUniformLocation(programs[i], name), at);
  }
  const bare = gl.createVertexArray();
  let gas: Gas | null = null;
  const view = (i: number, p: Play) => set(i, "uView", p.scene.width, p.scene.height, p.net.height, p.time % 400);

  return {
    get area() {
      return gas?.area ?? null;
    },
    get alive() {
      return gas?.alive ?? false;
    },
    place(p) {
      gas?.dispose();
      gas = createGas(gl, programs, areaOf(p), p.scene.s / 105, set, () => {
        view(PASS.pour, p);
        set(PASS.pour, "uFire", 0, 0, p.crowd.n, p.scene.s);
        pour();
      });
    },
    step(p, dt) {
      gl.bindVertexArray(bare);
      gas?.step(p, dt);
    },
    show(p, late) {
      const l = p.scene;
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.bindVertexArray(bare);
      if (gas?.alive) {
        gl.useProgram(programs[SHOW]);
        view(SHOW, p);
        set(SHOW, "uRect", gas.area.x, gas.area.y, gas.area.w, gas.area.h);
        set(SHOW, "uLate", late / gas.area.w, late / gas.area.h, 0, 0);
        set(SHOW, "uFace", l.face.x, l.face.y, l.face.r, l.s / 105);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
    },
    candle(p) {
      const { at, high } = p.tall;
      if (at < 0 || p.crowd.mode[at] === SPENT || p.crowd.flame[at] < 0.01) return;
      const k = p.crowd.sticks[at];
      gl.bindVertexArray(bare);
      const h = k.s * (0.62 + 0.62 * high) * p.crowd.flame[at];
      const w = k.s * (0.085 + 0.055 * high);
      gl.useProgram(programs[CANDLE]);
      view(CANDLE, p);
      set(CANDLE, "uRect", p.crowd.hx[at] - w * 7, p.crowd.hy[at] - h * 1.3, w * 14, h * 1.55);
      set(CANDLE, "uFlame", p.crowd.hx[at], p.crowd.hy[at] + k.s * 0.02, h, w);
      set(CANDLE, "uBreath", p.crowd.gust[at], Math.min(1, p.crowd.flame[at] * 1.4), 0, 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
    dispose() {
      gas?.dispose();
      gas = null;
      gl.deleteVertexArray(bare);
    },
  };
}
