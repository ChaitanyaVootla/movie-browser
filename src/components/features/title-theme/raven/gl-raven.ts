/** WebGL2 for the raven: any number of birds as instanced feathers over a bent tube, the horn, soft shadows and snow. */
import { buildHorn, capsuleGrid, HORN_FLOATS } from "./horn";
import { featherGrid, layPlumage, skinGrid, TUFT_FLOATS } from "./plumage";
import { BONE_FLOATS, BONES, QUILL_FLOATS, type Rig } from "./rig";
import { FEATHER_FRAG, HORN_FRAG, HORN_VERT, POINT_FRAG, POINT_VERT, QUILL_VERT, TUFT_VERT } from "./shaders";
import type { Basis } from "./vec";
import { QUILLS } from "./wing";

export type Vec4 = readonly [number, number, number, number];

/** Where the canvas sits in the hero and where the eye stands; css px, y down. */
/** Make a new one when anything in it changes: the same object is not sent again. */
export interface View {
  rect: { left: number; top: number; width: number; height: number };
  /** Middle of the picture and the eye's distance. */
  cx: number;
  cy: number;
  far: number;
  width: number;
  height: number;
  /** Where the photo lies, for the mask of the blades. */
  picture: { x: number; y: number; width: number; height: number } | null;
}

export interface Bird {
  rig: Rig;
  /** Feet, css px, z towards us; and px per standing height. */
  x: number;
  y: number;
  z: number;
  unit: number;
  ruffle: number;
  hackle: number;
  blink: number;
  white: number;
  gape: number;
  /** Light on him, 1 = full. */
  dim: number;
  /** The red glow: x, y, z (css) and strength. */
  red: Vec4;
  /** One of the flock: no legs, turned as a whole, and `same` when its rig is the one sent last. */
  flock?: { turn: Basis; same: boolean };
}

/** x, y, z, size, alpha, kind (0 snow, 1 shadow, 2 breath) */
export const POINT_FLOATS = 6;

export interface RavenGl {
  readonly ready: boolean;
  readonly lost: boolean;
  mask: (rgba: Uint8ClampedArray, width: number, height: number) => void;
  begin: (view: View) => void;
  bird: (b: Bird) => void;
  points: (data: Float32Array, count: number, flat: boolean) => void;
  dispose: () => void;
}

/** Deeper than this he is behind the blades. */
const BEHIND_Z = -90;

interface Program {
  use: () => void;
  at: (name: string) => WebGLUniformLocation | null;
  /** What it was sent last. */
  view: View | null;
  unit: number;
  dim: number;
}
interface Mesh {
  vao: WebGLVertexArrayObject;
  count: number;
}

const FEATHER_ROWS = [0, 0.25, 0.55, 0.8, 0.94, 1];
const LONG_ROWS = [0, 0.12, 0.26, 0.4, 0.5, 0.6, 0.72, 0.84, 0.93, 0.98, 1];
const FLAT = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);

export function createRavenGl(canvas: HTMLCanvasElement, whenReady: () => void): RavenGl | null {
  const found = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: true, depth: true, powerPreference: "low-power" });
  if (!found) return null;
  const gl: WebGL2RenderingContext = found;
  // Asked before compiling: a question to the GPU process waits for all the work already sent.
  const parallel = gl.getExtension("KHR_parallel_shader_compile");
  let lost = false;
  let ready = false;
  let poll = 0;
  const programs: WebGLProgram[] = [];
  const buffers: WebGLBuffer[] = [];
  const vaos: WebGLVertexArrayObject[] = [];

  const program = (vert: string, frag: string): Program => {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]] as const) {
      const s = gl.createShader(type);
      if (!s) continue;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      gl.attachShader(p, s);
      gl.deleteShader(s);
    }
    gl.linkProgram(p);
    programs.push(p);
    const where = new Map<string, WebGLUniformLocation | null>();
    return {
      use: () => gl.useProgram(p),
      at: (name) => {
        if (!where.has(name)) where.set(name, gl.getUniformLocation(p, name));
        return where.get(name) ?? null;
      },
      view: null,
      unit: -1,
      dim: -1,
    };
  };
  const tuft = program(TUFT_VERT, FEATHER_FRAG);
  const quill = program(QUILL_VERT, FEATHER_FRAG);
  const horn = program(HORN_VERT, HORN_FRAG);
  const point = program(POINT_VERT, POINT_FRAG);

  const buffer = (data: Float32Array | Uint16Array | number, target: number, usage: number): WebGLBuffer => {
    const b = gl.createBuffer();
    buffers.push(b);
    gl.bindBuffer(target, b);
    if (typeof data === "number") gl.bufferData(target, data, usage);
    else gl.bufferData(target, data, usage);
    return b;
  };
  const mesh = (points: Float32Array, size: number, index: Uint16Array, more?: () => void): Mesh => {
    const vao = gl.createVertexArray();
    vaos.push(vao);
    gl.bindVertexArray(vao);
    buffer(points, gl.ARRAY_BUFFER, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, size, gl.FLOAT, false, 0, 0);
    buffer(index, gl.ELEMENT_ARRAY_BUFFER, gl.STATIC_DRAW);
    more?.();
    gl.bindVertexArray(null);
    return { vao, count: index.length };
  };
  /** Per-instance floats in groups: [location, size]. */
  const instanced = (b: WebGLBuffer, stride: number, groups: readonly (readonly [number, number])[]) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    let offset = 0;
    for (const [at, size] of groups) {
      gl.enableVertexAttribArray(at);
      gl.vertexAttribPointer(at, size, gl.FLOAT, false, stride * 4, offset * 4);
      gl.vertexAttribDivisor(at, 1);
      offset += size;
    }
  };

  const plumage = layPlumage();
  const small = featherGrid(FEATHER_ROWS);
  const tufts = mesh(small.points, 2, small.index, () => instanced(buffer(plumage, gl.ARRAY_BUFFER, gl.STATIC_DRAW), TUFT_FLOATS, [[1, 4], [2, 4]]));
  const skinData = skinGrid(36, 18);
  const skin = mesh(skinData.points, 2, skinData.index);
  const long = featherGrid(LONG_ROWS);
  const quillBuffer = buffer(QUILLS * QUILL_FLOATS * 4, gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW);
  const quills = mesh(long.points, 2, long.index, () => instanced(quillBuffer, QUILL_FLOATS, [[1, 4], [2, 4], [3, 4], [4, 4]]));
  const hornData = buildHorn();
  const hard = mesh(new Float32Array(0), 4, hornData.index, () => {
    buffer(hornData.points, gl.ARRAY_BUFFER, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, HORN_FLOATS * 4, 0);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, HORN_FLOATS * 4, 12);
    gl.enableVertexAttribArray(5);
    gl.vertexAttribPointer(5, 1, gl.FLOAT, false, HORN_FLOATS * 4, 24);
  });
  const boneBuffer = buffer(BONES * BONE_FLOATS * 4, gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW);
  const capsule = capsuleGrid();
  const caps = mesh(capsule.points, 4, capsule.index, () => instanced(boneBuffer, BONE_FLOATS, [[2, 4], [3, 4], [4, 1]]));
  const pointVao = gl.createVertexArray();
  vaos.push(pointVao);
  gl.bindVertexArray(pointVao);
  const pointBuffer = buffer(4, gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 4, gl.FLOAT, false, POINT_FLOATS * 4, 0);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 2, gl.FLOAT, false, POINT_FLOATS * 4, 16);
  gl.bindVertexArray(null);

  const maskTexture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, maskTexture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
  for (const [key, value] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, key, value);

  const linked = () => {
    if (lost) return;
    if (parallel && !programs.every((p) => gl.getProgramParameter(p, parallel.COMPLETION_STATUS_KHR))) {
      poll = window.setTimeout(linked, 60);
      return;
    }
    const bad = programs.find((p) => !gl.getProgramParameter(p, gl.LINK_STATUS));
    if (bad) {
      if (process.env.NODE_ENV !== "production") console.error("[raven]", gl.getProgramInfoLog(bad), ...(gl.getAttachedShaders(bad) ?? []).map((s) => gl.getShaderInfoLog(s)));
      return;
    }
    ready = true;
    whenReady();
  };
  poll = window.setTimeout(linked, 60);
  const onLost = (event: Event) => {
    event.preventDefault();
    lost = true;
    ready = false;
  };
  canvas.addEventListener("webglcontextlost", onLost);

  const viewMatrix = new Float32Array(16);
  const model = new Float32Array(16);
  const pic = new Float32Array(4);
  let now: View | null = null;

  /** World = css px with y up; the eye stands `far` px before the picture. */
  const setView = (v: View) => {
    const { left, top, width, height } = v.rect;
    const [near, deep] = [0.12, 2.6];
    const [a, b] = [(deep + near) / (deep - near), (-2 * deep * near) / (deep - near)];
    // w = 1 - z / far; columns: x, y, z, 1.
    const wz = -1 / v.far;
    const [sx, sy] = [2 / width, 2 / height];
    const [mx, my] = [(v.cx - left) * sx - 1, 1 - (v.cy - top) * sy];
    viewMatrix.set([sx, 0, 0, 0, 0, sy, 0, 0, mx * wz, my * wz, a * wz, wz, mx - v.cx * sx, my + v.cy * sy, a + b, 1]);
    const p = v.picture ?? { x: 1e6, y: 1e6, width: 1, height: 1 };
    pic.set([width / canvas.width / p.width, -height / canvas.height / p.height, (left - p.x) / p.width, (top + height - p.y) / p.height]);
  };
  const common = (p: Program, b: Bird) => {
    if (!now) return;
    p.use();
    // Standing, the view stays the same for minutes: sent once.
    if (p.view !== now) {
      p.view = now;
      gl.uniformMatrix4fv(p.at("uView"), false, viewMatrix);
      gl.uniform3f(p.at("uEye"), now.cx, -now.cy, now.far);
      gl.uniform4f(p.at("uBehind"), BEHIND_Z, now.picture ? 1 : 0, 0, 0);
      gl.uniform4fv(p.at("uPic"), pic);
    }
    gl.uniformMatrix4fv(p.at("uModel"), false, model);
    gl.uniform4f(p.at("uRed"), b.red[0], -b.red[1], b.red[2], b.red[3]);
    if (p.unit !== b.unit || p.dim !== b.dim) {
      gl.uniform1f(p.at("uDim"), (p.dim = b.dim));
      gl.uniform1f(p.at("uUnit"), (p.unit = b.unit));
    }
  };
  const upload = (b: WebGLBuffer, data: Float32Array) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    // A new store each time: birds of one frame must not wait for one another.
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
  };

  return {
    get ready() {
      return ready;
    },
    get lost() {
      return lost;
    },
    mask: (rgba, width, height) => {
      gl.bindTexture(gl.TEXTURE_2D, maskTexture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, rgba);
    },
    begin: (view) => {
      if (now !== view) setView(view);
      now = view;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.bindTexture(gl.TEXTURE_2D, maskTexture);
    },
    bird: (b) => {
      const u = b.unit;
      if (b.flock) {
        const { f, u: up, r } = b.flock.turn;
        model.set([f[0] * u, f[1] * u, f[2] * u, 0, up[0] * u, up[1] * u, up[2] * u, 0, r[0] * u, r[1] * u, r[2] * u, 0, b.x, -b.y, b.z, 1]);
      } else model.set([u, 0, 0, 0, 0, u, 0, 0, 0, 0, u, 0, b.x, -b.y, b.z, 1]);
      common(tuft, b);
      gl.uniform4fv(tuft.at("uRing"), b.rig.rings);
      gl.uniform1f(tuft.at("uRuffle"), Math.max(0, b.ruffle));
      gl.uniform1f(tuft.at("uHackle"), b.hackle);
      gl.uniform1f(tuft.at("uSkin"), 1);
      gl.bindVertexArray(skin.vao);
      gl.drawElements(gl.TRIANGLES, skin.count, gl.UNSIGNED_SHORT, 0);
      gl.uniform1f(tuft.at("uSkin"), 0);
      gl.bindVertexArray(tufts.vao);
      gl.drawElementsInstanced(gl.TRIANGLES, tufts.count, gl.UNSIGNED_SHORT, 0, plumage.length / TUFT_FLOATS);
      common(quill, b);
      if (!b.flock?.same) upload(quillBuffer, b.rig.quills);
      gl.bindVertexArray(quills.vao);
      gl.drawElementsInstanced(gl.TRIANGLES, quills.count, gl.UNSIGNED_SHORT, 0, QUILLS);

      common(horn, b);
      gl.uniform4f(horn.at("uLook"), b.blink, b.white, b.gape, 0);
      gl.uniform1f(horn.at("uCaps"), 0);
      gl.bindVertexArray(hard.vao);
      gl.uniformMatrix4fv(horn.at("uPart"), false, b.rig.head);
      gl.drawElements(gl.TRIANGLES, hornData.jawFrom, gl.UNSIGNED_SHORT, 0);
      gl.uniformMatrix4fv(horn.at("uPart"), false, b.rig.jaw);
      gl.drawElements(gl.TRIANGLES, hornData.index.length - hornData.jawFrom, gl.UNSIGNED_SHORT, hornData.jawFrom * 2);
      if (!b.flock) {
        gl.uniform1f(horn.at("uCaps"), 1);
        gl.uniformMatrix4fv(horn.at("uPart"), false, FLAT);
        upload(boneBuffer, b.rig.bones);
        gl.bindVertexArray(caps.vao);
        gl.drawElementsInstanced(gl.TRIANGLES, caps.count, gl.UNSIGNED_SHORT, 0, BONES);
      }
      gl.bindVertexArray(null);
    },
    points: (data, count, flat) => {
      if (!count || !now) return;
      point.use();
      gl.uniformMatrix4fv(point.at("uView"), false, viewMatrix);
      gl.uniform1f(point.at("uScale"), canvas.width / now.rect.width);
      gl.uniform1f(point.at("uFar"), now.far);
      if (flat) gl.disable(gl.DEPTH_TEST);
      gl.depthMask(false);
      gl.bindVertexArray(pointVao);
      upload(pointBuffer, data.subarray(0, count * POINT_FLOATS));
      gl.drawArrays(gl.POINTS, 0, count);
      gl.depthMask(true);
      gl.enable(gl.DEPTH_TEST);
      gl.bindVertexArray(null);
    },
    dispose: () => {
      window.clearTimeout(poll);
      canvas.removeEventListener("webglcontextlost", onLost);
      if (lost) return;
      for (const p of programs) gl.deleteProgram(p);
      for (const b of buffers) gl.deleteBuffer(b);
      for (const v of vaos) gl.deleteVertexArray(v);
      gl.deleteTexture(maskTexture);
    },
  };
}
