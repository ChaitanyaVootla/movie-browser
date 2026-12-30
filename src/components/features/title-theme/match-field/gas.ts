/** Keeps the fire's gas going: its motion on a coarse grid every other picture, its heat on a finer one in every picture. */
import { clamp } from "../kit";
import type { Play } from "./play";
import type { SetUniform } from "./uniforms";

/** Texture units the gas keeps for itself; 0..3 belong to the renderer. */
export const HEAT_UNIT = 4;
export const FLOW_UNIT = 5;
const EXTRA_UNIT = 6;
const SPARE_UNIT = 7;
const ROUNDS = 4;

interface Target {
  texture: WebGLTexture | null;
  frame: WebGLFramebuffer | null;
}
export interface Area {
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface Gas {
  area: Area;
  /** Some of it is still there to be seen. */
  readonly alive: boolean;
  step: (p: Play, dt: number) => void;
  dispose: () => void;
}

/** Number of the gas passes in the list of the fire's programs. */
export const PASS = { flow: 0, diverge: 1, pressure: 2, project: 3, advect: 4, pour: 5 } as const;

/** Where flames can be: over the crowd, a good deal higher than its heads. */
export function areaOf(p: Play): Area {
  const l = p.scene;
  let [from, to, top] = [l.width, 0, l.height];
  p.crowd.sticks.forEach((k, i) => {
    from = Math.min(from, k.x - k.s * 0.6);
    to = Math.max(to, k.x + k.s * 0.6);
    top = Math.min(top, p.crowd.hy[i] - k.s * 1.7);
  });
  const x = clamp(from, -40, l.width - 60);
  const y = Math.max(-20, top);
  return { x, y, w: Math.max(60, Math.min(l.width + 40, to) - x), h: Math.max(60, (l.phone ? l.feet + 20 : l.height + 10) - y) };
}

export function createGas(gl: WebGL2RenderingContext, programs: readonly WebGLProgram[], area: Area, unit: number, set: SetUniform, pour: () => void): Gas {
  const target = (w: number, h: number): Target => {
    const texture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + SPARE_UNIT);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, w, h);
    const frame = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    return { texture, frame };
  };
  const cell = Math.max(7.5 * unit, area.w / 150);
  const [w, h] = [Math.round(area.w / cell), Math.round(area.h / cell)];
  const fine = Math.max(1.6, cell / 3.2);
  const [fw, fh] = [Math.round(area.w / fine), Math.round(area.h / fine)];
  let flow = [target(w, h), target(w, h)];
  let push = [target(w, h), target(w, h)];
  const spread = target(w, h);
  let heat = [target(fw, fh), target(fw, fh)];
  const all = [...flow, ...push, spread, ...heat];
  let owed = 0;
  let last = -9;

  const bind = (at: number, t: Target) => {
    gl.activeTexture(gl.TEXTURE0 + at);
    gl.bindTexture(gl.TEXTURE_2D, t.texture);
  };
  /** Runs pass `program` over the whole of `to`. */
  const run = (program: number, to: Target) => {
    gl.useProgram(programs[program]);
    gl.bindFramebuffer(gl.FRAMEBUFFER, to.frame);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  for (const i of [PASS.flow, PASS.diverge, PASS.pressure, PASS.project, PASS.advect]) {
    gl.useProgram(programs[i]);
    for (const [name, at] of [["uHeat", HEAT_UNIT], ["uFlow", FLOW_UNIT], ["uExtra", EXTRA_UNIT], ["uNoise", 2]] as const) gl.uniform1i(gl.getUniformLocation(programs[i], name), at);
    const fineOne = i === PASS.advect;
    gl.uniform2f(gl.getUniformLocation(programs[i], "uPx"), 1 / (fineOne ? fw : w), 1 / (fineOne ? fh : h));
    gl.uniform2f(gl.getUniformLocation(programs[i], "uSize"), area.w, area.h);
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);

  const move = (p: Play, dt: number) => {
    const { hand, blow, sweep } = p;
    const hush = p.tall.hush;
    gl.useProgram(programs[PASS.flow]);
    set(PASS.flow, "uLook", dt, (p.scene.phone ? 1350 : 1650) * unit * (1 - 0.7 * hush), (p.scene.phone ? 6200 : 4500) * unit * (1 - 0.9 * hush), 34 * unit);
    set(PASS.flow, "uAir", blow * 420 * unit, blow ? 2.6 : 0.5, p.time % 400, 0);
    // The one soft gust of the quiet fire, else the pointer's draught.
    if (sweep > -1e3) set(PASS.flow, "uHand", sweep - area.x, area.h * 0.45, area.h * 0.7, 1);
    else set(PASS.flow, "uHand", hand.x - area.x, hand.y - area.y, 120 * unit, hand.on * Math.min(1, Math.hypot(hand.vx, hand.vy) / 500));
    if (sweep > -1e3) set(PASS.flow, "uPush", -620 * unit, -40, 0, 0);
    else set(PASS.flow, "uPush", clamp(hand.vx, -900, 900) * 0.75, clamp(hand.vy, -500, 500) * 0.5, 0, 0);
    gl.viewport(0, 0, w, h);
    bind(FLOW_UNIT, flow[0]);
    run(PASS.flow, flow[1]);
    bind(FLOW_UNIT, flow[1]);
    run(PASS.diverge, spread);
    bind(EXTRA_UNIT, spread);
    gl.useProgram(programs[PASS.pressure]);
    gl.activeTexture(gl.TEXTURE0 + FLOW_UNIT);
    for (let i = 0; i < ROUNDS; i++) {
      gl.bindTexture(gl.TEXTURE_2D, push[0].texture);
      gl.bindFramebuffer(gl.FRAMEBUFFER, push[1].frame);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      push = [push[1], push[0]];
    }
    bind(FLOW_UNIT, flow[1]);
    bind(EXTRA_UNIT, push[0]);
    run(PASS.project, flow[0]);
  };

  return {
    area,
    get alive() {
      return last > -8;
    },
    step(p, dt) {
      if (p.crowd.burning > 0) last = 0;
      else if (last < -8) return;
      else if ((last -= dt * 5) < -8) return;
      gl.disable(gl.BLEND);
      gl.bindVertexArray(null);
      bind(HEAT_UNIT, heat[0]);
      owed += dt;
      if (owed > 0.028) {
        move(p, Math.min(owed, 0.05));
        owed = 0;
      }
      bind(FLOW_UNIT, flow[0]);
      gl.viewport(0, 0, fw, fh);
      gl.useProgram(programs[PASS.advect]);
      set(PASS.advect, "uCool", dt, (p.scene.phone ? 5 : 3.85) * (1 + 0.4 * p.tall.hush), p.tall.hush, p.time % 400);
      run(PASS.advect, heat[1]);
      if (p.crowd.burning > 0) {
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE);
        gl.useProgram(programs[PASS.pour]);
        set(PASS.pour, "uArea", area.x, area.y, area.w, area.h);
        set(PASS.pour, "uGive", dt, p.scene.phone ? 7 : 10.5, p.tall.hush, 0);
        pour();
      }
      heat = [heat[1], heat[0]];
      bind(HEAT_UNIT, heat[0]);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    },
    dispose() {
      for (const t of all) {
        gl.deleteTexture(t.texture);
        gl.deleteFramebuffer(t.frame);
      }
      flow = push = heat = [];
    },
  };
}
