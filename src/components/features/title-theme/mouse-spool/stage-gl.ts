/** The mice, the crumbs, the lamp and the title they run on, on the GPU: one canvas. */
import type { Rect } from "../kit";
import { buildMouse, HAIR_SIZES, SOLID_SIZES } from "./body";
import { openGl, type Program, type Setter } from "./gl";
import { piecemeal } from "./piecemeal";
import { HAIR_FS, HAIR_VS, SOLID_FS, SOLID_VS } from "./shaders";
import { LETTERS_FS, LETTERS_VS } from "./letters.glsl";
import { BALL, LAMP, turn, TURNED_SIZES, type TurnedMesh } from "./turned";
import { TURNED_FS, TURNED_VS } from "./turned.glsl";
import { LAMP_TILT, TILT } from "./tilt";
import type { M3, V3 } from "./vec";

export interface Light {
  lamp: V3;
  color: V3;
  /** Distance at which the lamp has lost half its strength, px. */
  reach: number;
  sky: V3;
  bounce: V3;
  glint: V3;
}
export interface MouseDraw {
  rows: Float32Array;
  /** The floor under it, world. */
  foot: V3;
  /** Raised coat, 0..1. */
  wild: number;
  /** Share of the hairs, and how much thicker each is for that. */
  share: number;
  full: number;
  /** World z of what counts as behind the letters. */
  back: number;
}
/** The lamp hangs from `at`. */
export interface LampDraw {
  at: V3;
  size: number;
  turn: M3;
  glow: number;
}
export interface CrumbDraw {
  at: V3;
  /** Radius, px. */
  size: number;
  turn: M3;
  seed: number;
  /** What is bitten off: four balls (x, y, z, radius), in radii of the crumb. */
  bites: Float32Array;
  /** Height of the floor there. */
  floor: V3;
}
export interface StageFrame {
  win: Rect;
  px: number;
  /** Middle of the lens (world x, y) and its distance. */
  lens: V3;
  light: Light;
  mice: readonly MouseDraw[];
  crumbs: readonly CrumbDraw[];
  /** What throws shadows: up to 8 balls, 4 numbers each. */
  balls: Float32Array;
  /** The letters in layer px, to pass behind them. */
  ink: Rect | null;
  /** How far the letters go back, px on the screen. */
  deep: number;
  lamp: LampDraw;
}
export interface Stage {
  readonly ready: boolean;
  readonly lost: boolean;
  draw: (f: StageFrame) => void;
  setInk: (mask: HTMLCanvasElement) => void;
  dispose: () => void;
}
interface Geometry {
  vao: WebGLVertexArrayObject;
  count: number;
  instances: number;
}

const NOWHERE: Rect = { left: 0, top: 0, width: 0, height: 0 };

export function createStage(canvas: HTMLCanvasElement, hairs: number, onReady: () => void): Stage | null {
  const g = openGl(canvas, "mouse-spool", true, onReady);
  if (!g) return null;
  const { gl } = g;
  const solid = g.program(SOLID_VS, SOLID_FS);
  const hair = g.program(HAIR_VS, HAIR_FS);
  const turned = g.program(TURNED_VS, TURNED_FS);
  const letters = g.program(LETTERS_VS, LETTERS_FS);

  const buffer = (target: number, data: ArrayBufferView) => {
    const b = gl.createBuffer();
    gl.bindBuffer(target, b);
    gl.bufferData(target, data, gl.STATIC_DRAW);
  };
  const floats = (sizes: readonly number[], first: number, divisor = 0) => {
    const stride = sizes.reduce((a, b) => a + b, 0) * 4;
    let offset = 0;
    sizes.forEach((n, i) => {
      gl.enableVertexAttribArray(first + i);
      gl.vertexAttribPointer(first + i, n, gl.FLOAT, false, stride, offset);
      gl.vertexAttribDivisor(first + i, divisor);
      offset += n * 4;
    });
  };
  const holds = (skin: Uint8Array, divisor = 0) => {
    buffer(gl.ARRAY_BUFFER, skin);
    gl.enableVertexAttribArray(6);
    gl.vertexAttribIPointer(6, 4, gl.UNSIGNED_BYTE, 8, 0);
    gl.enableVertexAttribArray(7);
    gl.vertexAttribPointer(7, 4, gl.UNSIGNED_BYTE, true, 8, 4);
    gl.vertexAttribDivisor(6, divisor);
    gl.vertexAttribDivisor(7, divisor);
  };
  const vao = (fill: () => void, count: number, instances = 0): Geometry => {
    const v = gl.createVertexArray();
    gl.bindVertexArray(v);
    fill();
    gl.bindVertexArray(null);
    return { vao: v, count, instances };
  };
  function strip(steps: number): Float32Array {
    const out: number[] = [];
    for (let i = 0; i <= steps; i++) for (const s of [-1, 1]) out.push(i / steps, s);
    return Float32Array.from(out);
  }
  const strands = (m: { data: Float32Array; skin: Uint8Array; count: number }, steps: number) =>
    vao(() => {
      buffer(gl.ARRAY_BUFFER, strip(steps));
      floats([2], 0);
      buffer(gl.ARRAY_BUFFER, m.data);
      floats(HAIR_SIZES, 1, 1);
      holds(m.skin, 1);
    }, (steps + 1) * 2, m.count);
  let mouse: { body: Geometry; coat: Geometry; whiskers: Geometry } | null = null;
  const stop = piecemeal(buildMouse(hairs), (m) => {
    const body = vao(() => {
      buffer(gl.ARRAY_BUFFER, m.solid.data);
      floats(SOLID_SIZES, 0);
      holds(m.solid.skin);
      buffer(gl.ELEMENT_ARRAY_BUFFER, m.solid.index);
    }, m.solid.index.length);
    mouse = { body, coat: strands(m.hair, 3), whiskers: strands(m.whisker, 9) };
    g.go();
  });
  const lathe = (m: TurnedMesh) =>
    vao(() => {
      buffer(gl.ARRAY_BUFFER, m.data);
      floats(TURNED_SIZES, 0);
      buffer(gl.ELEMENT_ARRAY_BUFFER, m.index);
    }, m.index.length);
  const crumb = lathe(turn(BALL, 26));
  const lamp = lathe(turn(LAMP, 60));
  const card = vao(() => {
    buffer(gl.ARRAY_BUFFER, strip(1));
    floats([2], 0);
  }, 4);
  let inked = false;
  /** What every program here needs, in the order of VIEW in shaders.ts. */
  const pack = new Float32Array(17 * 4);
  const four = (at: number, r: Rect) => {
    pack[at] = r.left;
    pack[at + 1] = r.top;
    pack[at + 2] = r.width;
    pack[at + 3] = r.height;
  };
  const ink = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, ink);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));

  return {
    get ready() {
      return g.ready;
    },
    get lost() {
      return g.lost;
    },
    setInk(mask) {
      if (g.lost) return;
      gl.bindTexture(gl.TEXTURE_2D, ink);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, mask);
      inked = true;
      for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
      for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
    },
    draw(f) {
      if (!g.ready || g.lost || canvas.width < 2) return;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, ink);
      const common = (p: Program, foot: V3, balls: number, back = -f.deep / Math.sin(TILT), tilt = TILT): Setter => {
        const set = p.use();
        const { light } = f;
        pack.set(f.lens, 4);
        pack[7] = balls;
        pack[8] = Math.cos(tilt);
        pack[9] = Math.sin(tilt);
        pack[10] = 0;
        pack[11] = back;
        pack.set(foot, 12);
        pack[15] = f.deep;
        pack.set(light.lamp, 16);
        pack[19] = light.reach;
        pack.set(light.color, 20);
        pack.set(light.sky, 24);
        pack.set(light.bounce, 28);
        set("uC", pack);
        return set;
      };
      four(0, f.win);
      four(32, f.ink && inked ? f.ink : NOWHERE);
      pack.set(f.balls.length > 32 ? f.balls.subarray(0, 32) : f.balls, 36);
      const balls = f.balls.length / 4;
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.disable(gl.DEPTH_TEST);
      if (f.ink && inked) {
        const s = common(letters, [0, 0, 0], balls);
        gl.bindVertexArray(card.vao);
        s("uAwake", 1);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      gl.enable(gl.DEPTH_TEST);
      {
        const s = common(turned, f.lamp.at, 0, -1e5, LAMP_TILT);
        s("uTurn", f.lamp.turn);
        s("uAt", [...f.lamp.at, f.lamp.size]);
        s("uBulb", f.lamp.glow);
        s("uCrumb", [0, 0]);
        gl.bindVertexArray(lamp.vao);
        gl.drawElements(gl.TRIANGLES, lamp.count, gl.UNSIGNED_SHORT, 0);
      }
      for (const c of f.crumbs) {
        const s = common(turned, c.floor, balls);
        s("uTurn", c.turn);
        s("uAt", [...c.at, c.size]);
        s("uCrumb", [1, c.seed]);
        s("uBite", c.bites);
        gl.bindVertexArray(crumb.vao);
        gl.drawElements(gl.TRIANGLES, crumb.count, gl.UNSIGNED_SHORT, 0);
      }
      if (mouse)
        for (const m of f.mice) {
          const s = common(solid, m.foot, balls, m.back);
          s("uBone", m.rows);
          s("uGlint", f.light.glint);
          gl.bindVertexArray(mouse.body.vao);
          gl.drawElements(gl.TRIANGLES, mouse.body.count, gl.UNSIGNED_SHORT, 0);
          const h = common(hair, m.foot, balls, m.back);
          h("uBone", m.rows);
          h("uPx", f.px);
          h("uWild", m.wild);
          h("uAir", [0, 0]);
          h("uThin", 1);
          h("uFull", m.full);
          gl.bindVertexArray(mouse.coat.vao);
          gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, mouse.coat.count, Math.round(mouse.coat.instances * m.share));
          gl.depthMask(false);
          h("uThin", 0.6);
          h("uFull", 1);
          gl.bindVertexArray(mouse.whiskers.vao);
          gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, mouse.whiskers.count, mouse.whiskers.instances);
          gl.depthMask(true);
        }
      gl.bindVertexArray(null);
    },
    dispose() {
      stop();
      g.dispose();
    },
  };
}
