/** A small mesh renderer for one folded sheet: a sun map for its own shadow, the table, a faint reflection, the paper. */
import { fadeIn, normalize3, whenLinked } from "../kit";
import { STRIDE } from "./fold-mesh";
import { PAPER_FRAGMENT, PAPER_VERTEX, SUN_FRAGMENT, TABLE_FRAGMENT } from "./paper.glsl";
import { SHEET } from "./paper-texture";

type Vec3 = [number, number, number];

export interface PaperPose {
  /** Object rotation, column-major mat3. */
  turn: readonly number[];
  move: Vec3;
  /** How far it is off the table: softens the shadow. */
  air: number;
  crease: Vec3;
  /** Draw the table's light and the reflection in it. */
  table: boolean;
}
export interface PaperGl {
  draw: (corners: Float32Array, pose: PaperPose) => void;
  dispose: () => void;
}
/** World units across the canvas at the figure. */
export const SPAN = 1.46;
/** Where the table lies in the picture, from the canvas's middle down (share of its height). */
export const FLOOR = -0.36;
const EYE: Vec3 = [0, 1.15, 5.2];
/** From the search light, high on the right. */
const KEY_DIR = normalize3([0.62, 0.72, 0.5]);
const SUN_SIDE = 768;

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** Column-major look-at times a projection of half-width `half` at the target; `perspective` false = parallel. */
function camera(eye: Vec3, at: Vec3, half: number, perspective: boolean): Float32Array {
  const d = Math.hypot(...sub(eye, at));
  const f = normalize3(sub(at, eye));
  const r = normalize3(cross(f, [0, 1, 0]));
  const u = cross(r, f);
  const view = [r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0, -dot(r, eye), -dot(u, eye), dot(f, eye), 1];
  const [n, z] = [d - 2.2, d + 2.2];
  const proj = perspective
    ? [d / half, 0, 0, 0, 0, d / half, 0, 0, 0, 0, -(z + n) / (z - n), -1, 0, 0, (-2 * z * n) / (z - n), 0]
    : [1 / half, 0, 0, 0, 0, 1 / half, 0, 0, 0, 0, -2 / (z - n), 0, 0, 0, -(z + n) / (z - n), 1];
  const out = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) out[c * 4 + i] += proj[k * 4 + i] * view[c * 4 + k];
  return out;
}

const CONTEXT: WebGLContextAttributes = { alpha: true, premultipliedAlpha: true, antialias: true, preserveDrawingBuffer: true, powerPreference: "low-power" };

/** Draws once its shaders are linked (off the main thread): the last picture asked for before that is kept and fades in. */
export function createPaperGl(canvas: HTMLCanvasElement, sheet: Uint8Array): PaperGl {
  let linked: PaperGl | null = null;
  let queued: Parameters<PaperGl["draw"]> | null = null;
  const pairs = [[PAPER_VERTEX, SUN_FRAGMENT], [PAPER_VERTEX, TABLE_FRAGMENT], [PAPER_VERTEX, PAPER_FRAGMENT]] as const;
  const end = whenLinked(canvas, CONTEXT, pairs, "origami", (gl, ...programs) => {
    linked = build(canvas, gl, sheet, programs);
    if (queued) linked.draw(...queued);
    fadeIn(canvas);
    return linked.dispose;
  });
  return {
    draw: (...picture) => {
      if (linked) linked.draw(...picture);
      else queued = picture;
    },
    dispose: end,
  };
}

function build(canvas: HTMLCanvasElement, gl: WebGL2RenderingContext, sheet: Uint8Array, programs: WebGLProgram[]): PaperGl {
  let lost = false;
  const onLost = (e: Event) => {
    e.preventDefault();
    lost = true;
  };
  canvas.addEventListener("webglcontextlost", onLost);
  const [sunProgram, tableProgram, paperProgram] = programs;

  const vertexArray = (data: Float32Array, usage: number) => {
    const vao = gl.createVertexArray();
    const buffer = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data, usage);
    for (const [i, size, offset] of [[0, 3, 0], [1, 3, 3], [2, 2, 6], [3, 2, 8]] as const) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, size, gl.FLOAT, false, STRIDE * 4, offset * 4);
    }
    return { vao, buffer };
  };
  const paper = vertexArray(new Float32Array(STRIDE * 3 * 100), gl.DYNAMIC_DRAW);
  const R = 1.25;
  const corner = (x: number, z: number) => [x * R, FLOOR * SPAN * 0.5, z * R, 0, 1, 0, 0, 0, 1, 1];
  const table = vertexArray(new Float32Array([[-1, -1], [1, -1], [-1, 1], [1, 1]].flatMap(([x, z]) => corner(x, z))), gl.STATIC_DRAW);

  gl.activeTexture(gl.TEXTURE0);
  const skin = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, skin);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, SHEET, SHEET, 0, gl.RGBA, gl.UNSIGNED_BYTE, sheet);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.activeTexture(gl.TEXTURE1);
  const sun = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, sun);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, SUN_SIDE, SUN_SIDE, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  const target = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, target);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, sun, 0);
  gl.drawBuffers([gl.NONE]);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);

  const view = camera(EYE, [0, 0, 0], SPAN / 2, true);
  const light = camera([KEY_DIR[0] * 4, KEY_DIR[1] * 4, KEY_DIR[2] * 4], [0, 0, 0], 1.0, false);
  const floorY = FLOOR * SPAN * 0.5;
  const where = new Map<string, WebGLUniformLocation | null>();
  const loc = (p: WebGLProgram, name: string) => {
    const key = `${programs.indexOf(p)}${name}`;
    if (!where.has(key)) where.set(key, gl.getUniformLocation(p, name));
    return where.get(key) ?? null;
  };
  const IDENTITY = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  const bind = (p: WebGLProgram, turn: readonly number[], move: Vec3, eye: Float32Array) => {
    gl.useProgram(p);
    gl.uniformMatrix3fv(loc(p, "uTurn"), false, turn);
    gl.uniform3fv(loc(p, "uMove"), move);
    gl.uniform1f(loc(p, "uMirror"), 99);
    gl.uniformMatrix4fv(loc(p, "uView"), false, eye);
    gl.uniformMatrix4fv(loc(p, "uLight"), false, light);
    gl.uniform1i(loc(p, "uSheet"), 0);
    gl.uniform1i(loc(p, "uSun"), 1);
    gl.uniform1f(loc(p, "uFloor"), floorY);
    gl.uniform3f(loc(p, "uKey"), 1.72, 1.5, 1.32);
  };

  return {
    draw(corners, pose) {
      if (lost || canvas.width < 2) return;
      const count = corners.length / STRIDE;
      gl.bindVertexArray(paper.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, paper.buffer);
      gl.bufferData(gl.ARRAY_BUFFER, corners, gl.DYNAMIC_DRAW);
      gl.enable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);

      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, null); // it is the target now, not a source
      gl.bindFramebuffer(gl.FRAMEBUFFER, target);
      gl.viewport(0, 0, SUN_SIDE, SUN_SIDE);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      bind(sunProgram, pose.turn, pose.move, light);
      gl.drawArrays(gl.TRIANGLES, 0, count);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.bindTexture(gl.TEXTURE_2D, sun);

      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.disable(gl.DEPTH_TEST);
      bind(tableProgram, IDENTITY, [0, 0, 0], view);
      gl.uniform3f(loc(tableProgram, "uCentre"), pose.move[0], 0, pose.move[2]);
      gl.uniform1f(loc(tableProgram, "uAir"), pose.air);
      gl.bindVertexArray(table.vao);
      if (pose.table) gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      gl.enable(gl.DEPTH_TEST);
      bind(paperProgram, pose.turn, pose.move, view);
      gl.uniform3fv(loc(paperProgram, "uEye"), EYE);
      gl.uniform3fv(loc(paperProgram, "uKeyDir"), KEY_DIR);
      gl.uniform3f(loc(paperProgram, "uSkyLight"), 0.17, 0.125, 0.13);
      gl.uniform3f(loc(paperProgram, "uBounce"), 0.24, 0.045, 0.035);
      gl.uniform3f(loc(paperProgram, "uPaper"), 0.43, 0.0125, 0.013);
      gl.uniform3fv(loc(paperProgram, "uCrease"), pose.crease);
      gl.bindVertexArray(paper.vao);
      gl.uniform1f(loc(paperProgram, "uMirror"), floorY);
      gl.uniform1f(loc(paperProgram, "uFade"), 0.3);
      if (pose.table) gl.drawArrays(gl.TRIANGLES, 0, count);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.uniform1f(loc(paperProgram, "uMirror"), 99);
      gl.uniform1f(loc(paperProgram, "uFade"), -1);
      gl.drawArrays(gl.TRIANGLES, 0, count);
      gl.bindVertexArray(null);
    },
    dispose() {
      lost = true;
      canvas.removeEventListener("webglcontextlost", onLost);
      gl.deleteTexture(skin);
      gl.deleteTexture(sun);
      gl.deleteFramebuffer(target);
      gl.deleteBuffer(paper.buffer);
      gl.deleteBuffer(table.buffer);
    },
  };
}
