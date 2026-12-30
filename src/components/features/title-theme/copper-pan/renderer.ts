/** Draws the worktop, the ring, the pan and what is in it. Knows nothing of time or of the hand. */
import { createRng } from "../kit";
import { createGpu } from "../ember-bed/gpu";
import { piecemeal } from "../ember-bed/piecemeal";
import { PUFF_FRAGMENT, PUFF_VERTEX, TONGUE_FRAGMENT, TONGUE_VERTEX } from "./air.glsl";
import { matrix, type View } from "./camera";
import { FACES_FRAGMENT, FOOD_FRAGMENT } from "./food.glsl";
import { DEPTH_FRAGMENT, LAMP, MANY, SHEET_VERTEX, SOLID_VERTEX } from "./glsl";
import { FLOATS, panMesh, ringMesh, sliceMesh, type Mesh } from "./mesh";
import { METAL_FRAGMENT } from "./metal.glsl";
import type { Slice } from "./pile";
import { KINDS, SLICES, STAND } from "./shape";
import type { Pose } from "./solid";
import { TOP_FRAGMENT, WOOD_FRAGMENT } from "./wood.glsl";

const P = { faces: 0, depth: 1, metal: 2, food: 3, wood: 4, top: 5, tongue: 6, puff: 7 } as const;
export const PAIRS = [
  [SHEET_VERTEX, FACES_FRAGMENT], [SOLID_VERTEX, DEPTH_FRAGMENT], [SOLID_VERTEX, METAL_FRAGMENT], [SOLID_VERTEX, FOOD_FRAGMENT],
  [SHEET_VERTEX, WOOD_FRAGMENT], [SHEET_VERTEX, TOP_FRAGMENT], [TONGUE_VERTEX, TONGUE_FRAGMENT], [PUFF_VERTEX, PUFF_FRAGMENT],
] as const;

export const MOST_TONGUES = 64;
export const MOST_PUFFS = 14;
export const MOST_DROPS = 40;
/** What one tongue, puff or drop is made of (floats). */
export const EACH = 12;

const FACES = 1024;
/** The lamp sees so much round the pan. */
const SEEN = 3.1;

export interface Table {
  view: View;
  /** z of the worktop's far edge and x of its right end, in pan radii. */
  far: number;
  end: number;
  /** px between which it grows dark for the words, and how high its foot fades. */
  dark: readonly [number, number];
  foot: number;
  /** The lettering on the canvas, px. */
  ink: { left: number; top: number; width: number; height: number };
}

export interface Look {
  pan: Pose;
  slices: readonly Slice[];
  time: number;
  heat: number;
  gas: number;
  blaze: { x: number; y: number; z: number; w: number };
  tongues: Float32Array;
  tongueCount: number;
  puffs: Float32Array;
  puffCount: number;
  drops: Float32Array;
  dropCount: number;
}

type V3 = readonly [number, number, number];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** From the lamp, square on: what it sees goes into the shadow's picture. */
function lampView(): Float32Array {
  const across = cross([0, 1, 0], LAMP);
  const l = Math.hypot(...across);
  const x: V3 = [across[0] / l, across[1] / l, across[2] / l];
  const y = cross(LAMP, x);
  const deep = 6;
  const middle: V3 = [0.25, 0.95, 0.15];
  const row = (a: V3, k: number) => [a[0] / k, a[1] / k, a[2] / k, -(a[0] * middle[0] + a[1] * middle[1] + a[2] * middle[2]) / k];
  const [r0, r1, r2] = [row(x, SEEN), row(y, SEEN), row([-LAMP[0], -LAMP[1], -LAMP[2]], deep)];
  return Float32Array.of(r0[0], r1[0], r2[0], 0, r0[1], r1[1], r2[1], 0, r0[2], r1[2], r2[2], 0, r0[3], r1[3], r2[3], 1);
}

export interface Renderer {
  /** False until every mesh and picture is there. */
  readonly ready: boolean;
  resize: (table: Table, width: number, height: number, title: TexImageSource | null) => void;
  draw: (look: Look) => void;
  dispose: () => void;
}

export function createRenderer(gl: WebGL2RenderingContext, programs: readonly WebGLProgram[], tapAt: number, small: boolean, whenReady: () => void): Renderer {
  const gpu = createGpu(gl, programs);
  const fine = gl.getExtension("EXT_color_buffer_float") ?? gl.getExtension("EXT_color_buffer_half_float");
  const shadeSize = small ? 640 : 1024;
  const faces = gpu.texture({ wrap: gl.CLAMP_TO_EDGE, min: gl.LINEAR_MIPMAP_LINEAR });
  const shade = gpu.texture({ wrap: gl.CLAMP_TO_EDGE, min: gl.LINEAR });
  const wood = gpu.texture({ wrap: gl.CLAMP_TO_EDGE, min: gl.LINEAR });
  const title = gpu.texture({ wrap: gl.CLAMP_TO_EDGE, min: gl.LINEAR_MIPMAP_LINEAR });
  const buffers: WebGLBuffer[] = [];
  const arrays: WebGLVertexArrayObject[] = [];
  const empty = gl.createVertexArray();
  arrays.push(empty);
  const sun = lampView();
  let shadeTarget: WebGLFramebuffer | null = null;
  let solids: { pan: Drawn; ring: Drawn; food: Drawn } | null = null;
  let table: Table | null = null;
  let viewMatrix = new Float32Array(16);
  let ready = false;

  interface Drawn {
    vao: WebGLVertexArrayObject;
    count: number;
  }
  function upload(mesh: Mesh): Drawn {
    const vao = gl.createVertexArray();
    const [data, index] = [gl.createBuffer(), gl.createBuffer()];
    arrays.push(vao);
    buffers.push(data, index);
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, data);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(mesh.data), gl.STATIC_DRAW);
    [3, 3, 2, 1].forEach((n, i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, n, gl.FLOAT, false, FLOATS * 4, [0, 3, 6, 8][i] * 4);
    });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, index);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(mesh.index), gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    return { vao, count: mesh.index.length };
  }

  const tongues = gpu.instances(3, MOST_TONGUES);
  const puffs = gpu.instances(3, MOST_PUFFS);
  const drops = gpu.instances(3, MOST_DROPS);
  const poses = new Float32Array(MANY * 8);
  const alone = new Float32Array(MANY * 8);
  const discs = new Float32Array(MANY * 4);
  const ways = new Float32Array(MANY * 4);
  const tiles = new Float32Array(SLICES.flatMap((s) => {
    const row = KINDS.indexOf(s.kind);
    return row < 0 ? [0, 4, 0, 4] : [s.faces[0], row, s.faces[1], row];
  }));

  function sheet(): void {
    gl.bindVertexArray(empty);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  function solid(d: Drawn): void {
    gl.bindVertexArray(d.vao);
    gl.drawElements(gl.TRIANGLES, d.count, gl.UNSIGNED_INT, 0);
  }
  const put = (p: Pose) => alone.set([p.x, p.y, p.z, 0, p.qx, p.qy, p.qz, p.qw]);
  const REST: Pose = { x: 0, y: 0, z: 0, qx: 0, qy: 0, qz: 0, qw: 1 };

  function* build(): Generator<void, void, void> {
    const pan = upload(yield* panMesh());
    yield;
    const ring = upload(yield* ringMesh(STAND - 0.013, tapAt));
    yield;
    const food = upload(yield* sliceMesh(createRng(11)));
    yield;
    solids = { pan, ring, food };
    // The shadow's picture.
    gl.activeTexture(gl.TEXTURE0);
    gpu.bind(0, shade);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, shadeSize, shadeSize);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
    shadeTarget = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, shadeTarget);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shade, 0);
    gl.drawBuffers([gl.NONE]);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    yield;
    // The cut faces, a row at a time.
    gpu.bind(0, faces);
    gl.texStorage2D(gl.TEXTURE_2D, 9, fine ? gl.RGBA16F : gl.RGBA8, FACES, FACES);
    const target = gpu.target(faces);
    for (let row = 0; row < 4; row++) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, target);
      gl.viewport(0, 0, FACES, FACES);
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(0, (row * FACES) / 4, FACES, FACES / 4);
      gpu.use(P.faces);
      gl.disable(gl.BLEND);
      gl.disable(gl.DEPTH_TEST);
      sheet();
      gl.disable(gl.SCISSOR_TEST);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      yield;
    }
    gpu.bind(0, faces);
    gl.generateMipmap(gl.TEXTURE_2D);
  }
  const stop = piecemeal(build(), () => {
    ready = true;
    whenReady();
  }, 4);

  function shared(): void {
    gpu.list("uSun", sun);
    gpu.list("uDisc", discs);
    gpu.list("uAxis", ways);
    gpu.set("uTexel", 1 / shadeSize);
    gpu.bind(1, shade);
    gpu.sampler("uShade", 1);
  }

  return {
    get ready() {
      return ready;
    },
    resize(next, width, height, image) {
      table = next;
      viewMatrix = matrix(next.view) as Float32Array<ArrayBuffer>;
      gpu.bind(0, title);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      if (image) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
      else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
      gl.generateMipmap(gl.TEXTURE_2D);
      gpu.bind(0, wood);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      const target = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, target);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, wood, 0);
      gl.viewport(0, 0, width, height);
      gl.disable(gl.BLEND);
      gl.disable(gl.DEPTH_TEST);
      gpu.use(P.wood);
      const { view, ink } = next;
      gpu.set("uCam", view.cx, view.cy, view.scale, 0);
      gpu.set("uSize", view.width, view.height);
      gpu.set("uEdge", next.far, next.end, next.dark[0], next.dark[1]);
      gpu.set("uInk", ink.left, ink.top, ink.width, ink.height);
      gpu.set("uDark", 0.02, 0.012, 0.035);
      gpu.set("uFoot", next.foot);
      gpu.bind(2, title);
      gpu.sampler("uTitle", 2);
      sheet();
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.deleteFramebuffer(target);
    },
    draw(l) {
      if (!ready || !table || !solids) return;
      const { view } = table;
      l.slices.forEach((s, i) => {
        poses.set([s.x, s.y, s.z, 0, s.qx, s.qy, s.qz, s.qw], i * 8);
        discs.set([s.x, s.y, s.z, s.def.kind === "thyme" ? 0.09 : s.def.r], i * 4);
        ways.set([s.m[6], s.m[7], s.m[8], s.def.h], i * 4);
      });
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
      gl.disable(gl.BLEND);

      gl.bindFramebuffer(gl.FRAMEBUFFER, shadeTarget);
      gl.viewport(0, 0, shadeSize, shadeSize);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gpu.use(P.depth);
      gpu.list("uView", sun);
      gpu.set("uFood", 0);
      put(l.pan);
      gpu.list("uPose", alone);
      solid(solids.pan);
      put(REST);
      gpu.list("uPose", alone);
      solid(solids.ring);
      gpu.set("uFood", 1);
      gpu.list("uPose", poses);
      solid(solids.food);

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const { blaze } = l;

      gl.disable(gl.DEPTH_TEST);
      gpu.use(P.top);
      gpu.set("uCam", view.cx, view.cy, view.scale, 0);
      gpu.set("uSize", view.width, view.height);
      gpu.set("uGas", l.gas);
      gpu.set("uBlaze", blaze.x, blaze.y, blaze.z, blaze.w);
      gpu.set("uPan", l.pan.x, l.pan.y, l.pan.z);
      shared();
      gpu.bind(0, wood);
      gpu.sampler("uWood", 0);
      sheet();

      gl.enable(gl.DEPTH_TEST);
      gpu.use(P.metal);
      gpu.list("uView", viewMatrix);
      gpu.set("uTime", l.time);
      gpu.set("uHeat", l.heat);
      gpu.set("uGas", l.gas);
      gpu.set("uBlaze", blaze.x, blaze.y, blaze.z, blaze.w);
      shared();
      put(REST);
      gpu.list("uPose", alone);
      solid(solids.ring);
      put(l.pan);
      gpu.list("uPose", alone);
      solid(solids.pan);

      gpu.use(P.food);
      gpu.list("uView", viewMatrix);
      gpu.set("uFood", 1);
      gpu.list("uPose", poses);
      gpu.list("uFace", tiles);
      gpu.set("uBlaze", blaze.x, blaze.y, blaze.z, blaze.w);
      shared();
      gpu.bind(0, faces);
      gpu.sampler("uFaces", 0);
      solid(solids.food);

      gl.enable(gl.BLEND);
      gl.depthMask(false);
      if (l.tongueCount) {
        gl.blendFunc(gl.ONE, gl.ONE);
        gpu.use(P.tongue);
        gpu.list("uView", viewMatrix);
        gpu.set("uSize", view.width, view.height);
        gpu.set("uTime", l.time);
        tongues.write(l.tongues, l.tongueCount);
        gl.bindVertexArray(tongues.vao);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, l.tongueCount);
      }
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      if (l.dropCount || l.puffCount) {
        gpu.use(P.puff);
        gpu.list("uView", viewMatrix);
        gpu.set("uSize", view.width, view.height);
        gpu.set("uBlaze", blaze.x, blaze.y, blaze.z, blaze.w);
        if (l.dropCount) {
          drops.write(l.drops, l.dropCount);
          gl.bindVertexArray(drops.vao);
          gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, l.dropCount);
        }
        if (l.puffCount) {
          gl.disable(gl.DEPTH_TEST);
          puffs.write(l.puffs, l.puffCount);
          gl.bindVertexArray(puffs.vao);
          gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, l.puffCount);
        }
      }
      gl.depthMask(true);
      gl.bindVertexArray(null);
    },
    dispose() {
      stop();
      if (shadeTarget) gl.deleteFramebuffer(shadeTarget);
      buffers.forEach((b) => gl.deleteBuffer(b));
      arrays.forEach((a) => gl.deleteVertexArray(a));
      gpu.dispose();
    },
  };
}
