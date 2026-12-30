/** Draws the bench, the box, its lid and what is in it. Knows nothing of time or of the hand. */
import { ballMesh, benchMesh, boxMesh, lidMesh } from "./box-mesh";
import { matrix, type View } from "./camera";
import { COAT_FRAGMENT, INSIDE_FRAGMENT } from "./choc.glsl";
import { DEPTH_FRAGMENT, LAMP, SOLID_VERTEX } from "./glsl";
import { createGpu } from "./gpu";
import { chocolates, cups, FLOATS, type Mesh } from "./mesh";
import { CRUMB_FRAGMENT, CRUMB_VERTEX, PAPER_FRAGMENT, THREAD_FRAGMENT, THREAD_SEGMENTS, THREAD_SIDES, THREAD_VERTEX, WOOD_FRAGMENT } from "./paper.glsl";
import { piecemeal } from "./piecemeal";
import { onBody, type Pose, type V3 } from "./solid";
import { BOX, MANY, SORTS } from "./sorts";

const P = { depth: 0, coat: 1, inside: 2, paper: 3, wood: 4, thread: 5, crumb: 6 } as const;
export const PAIRS = [
  [SOLID_VERTEX, DEPTH_FRAGMENT], [SOLID_VERTEX, COAT_FRAGMENT], [SOLID_VERTEX, INSIDE_FRAGMENT], [SOLID_VERTEX, PAPER_FRAGMENT], [SOLID_VERTEX, WOOD_FRAGMENT],
  [THREAD_VERTEX, THREAD_FRAGMENT], [CRUMB_VERTEX, CRUMB_FRAGMENT],
] as const;

export const MOST_THREADS = 72;
export const MOST_CRUMBS = 120;
/** What one thread and one crumb are made of (floats). */
export const THREAD = 16;
export const CRUMB = 12;
/** The light sees so much round the box. */
const SEEN = 4.3;

export interface Stand {
  view: View;
  /** The box's own turn, radians. */
  yaw: number;
  bench: Pose;
  /** px between which the bench comes out of the dark. */
  dark: readonly [number, number];
}

export interface Look {
  box: Pose;
  lid: Pose;
  /** Two halves for every chocolate. */
  halves: readonly Pose[];
  /** For every paper: which way it is pushed (2), how far it flares, its own phase. */
  papers: Float32Array;
  /** For every chocolate: what is inside, 0, 0, its own number. */
  fill: Float32Array;
  ball: Pose | null;
  threads: Float32Array;
  threadCount: number;
  crumbs: Float32Array;
  crumbCount: number;
}

const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** From the light, square on: what it sees goes into the shadow's picture. */
function lampView(): Float32Array {
  const across = cross([0, 1, 0], LAMP);
  const l = Math.hypot(...across);
  const x: V3 = [across[0] / l, across[1] / l, across[2] / l];
  const y = cross(LAMP, x);
  const middle: V3 = [0.2, 0.9, -1];
  const row = (a: V3, k: number) => [a[0] / k, a[1] / k, a[2] / k, -(a[0] * middle[0] + a[1] * middle[1] + a[2] * middle[2]) / k];
  const [r0, r1, r2] = [row(x, SEEN), row(y, SEEN), row([-LAMP[0], -LAMP[1], -LAMP[2]], 8)];
  return Float32Array.of(r0[0], r1[0], r2[0], 0, r0[1], r1[1], r2[1], 0, r0[2], r1[2], r2[2], 0, r0[3], r1[3], r2[3], 1);
}

interface Drawn {
  vao: WebGLVertexArrayObject;
  count: number;
}

export interface Renderer {
  /** False until every mesh is there. */
  readonly ready: boolean;
  resize: (stand: Stand) => void;
  draw: (look: Look) => void;
  dispose: () => void;
}

export function createRenderer(gl: WebGL2RenderingContext, programs: readonly WebGLProgram[], small: boolean, whenReady: () => void): Renderer {
  const gpu = createGpu(gl, programs);
  const shadeSize = small ? 768 : 1280;
  const shade = gpu.texture({ wrap: gl.CLAMP_TO_EDGE, min: gl.LINEAR });
  const buffers: WebGLBuffer[] = [];
  const arrays: WebGLVertexArrayObject[] = [];
  const sun = lampView();
  let shadeTarget: WebGLFramebuffer | null = null;
  let solids: Record<"box" | "lid" | "ball" | "bench" | "coats" | "rest" | "cups", Drawn> | null = null;
  let stand: Stand | null = null;
  let viewMatrix = new Float32Array(16);
  let ready = false;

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

  const threads = gpu.instances(THREAD / 4, MOST_THREADS);
  const crumbs = gpu.instances(CRUMB / 4, MOST_CRUMBS);
  const poses = new Float32Array(MANY * 16);
  const alone = new Float32Array(MANY * 16);
  const discs = new Float32Array(MANY * 4);

  function solid(d: Drawn, pose: Pose | null): void {
    if (pose) alone.set([pose.x, pose.y, pose.z, 0, pose.qx, pose.qy, pose.qz, pose.qw]);
    gpu.list("uPose", pose ? alone : poses);
    gl.bindVertexArray(d.vao);
    gl.drawElements(gl.TRIANGLES, d.count, gl.UNSIGNED_INT, 0);
  }

  function* build(): Generator<void, void, void> {
    const box = upload(yield* boxMesh());
    yield;
    const lid = upload(yield* lidMesh());
    yield;
    const ball = upload(yield* ballMesh());
    const bench = upload(yield* benchMesh());
    yield;
    const paper = upload(yield* cups());
    yield;
    const food = yield* chocolates();
    const coats = upload(food.coats);
    yield;
    const rest = upload(food.rest);
    yield;
    solids = { box, lid, ball, bench, coats, rest, cups: paper };
    gpu.bind(0, shade);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, shadeSize, shadeSize);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
    shadeTarget = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, shadeTarget);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shade, 0);
    gl.drawBuffers([gl.NONE]);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  const stop = piecemeal(build(), () => {
    ready = true;
    whenReady();
  }, 4);

  function shared(yaw: number): void {
    gpu.list("uView", viewMatrix);
    gpu.list("uSun", sun);
    gpu.list("uDisc", discs);
    gpu.set("uYaw", Math.cos(yaw), Math.sin(yaw), BOX.x + BOX.card, BOX.z + BOX.card);
    gpu.set("uTexel", 1 / shadeSize);
    gpu.bind(1, shade);
    gpu.sampler("uShade", 1);
  }

  return {
    get ready() {
      return ready;
    },
    resize(next) {
      stand = next;
      viewMatrix = matrix(next.view) as Float32Array<ArrayBuffer>;
    },
    draw(l) {
      if (!ready || !stand || !solids) return;
      const { view, yaw } = stand;
      l.halves.forEach((p, i) => poses.set([p.x, p.y, p.z, 0, p.qx, p.qy, p.qz, p.qw], i * 8));
      SORTS.forEach((s, i) => {
        const a = onBody(l.halves[i * 2], [0, s.h * 0.5, 0]);
        const b = onBody(l.halves[i * 2 + 1], [0, s.h * 0.5, 0]);
        discs.set([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, (s.rx + s.rz) / 2], i * 4);
      });
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
      gl.disable(gl.BLEND);

      gl.bindFramebuffer(gl.FRAMEBUFFER, shadeTarget);
      gl.viewport(0, 0, shadeSize, shadeSize);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gpu.use(P.depth);
      gpu.list("uView", sun);
      gpu.list("uCup", l.papers);
      gpu.set("uWhat", 0);
      solid(solids.box, l.box);
      solid(solids.lid, l.lid);
      if (l.ball) solid(solids.ball, l.ball);
      gpu.set("uWhat", 1);
      solid(solids.coats, null);
      solid(solids.rest, null);
      gpu.set("uWhat", 2);
      solid(solids.cups, l.box);

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      gpu.use(P.coat);
      shared(yaw);
      gpu.set("uWhat", 1);
      solid(solids.coats, null);
      gpu.use(P.inside);
      shared(yaw);
      gpu.set("uWhat", 1);
      gpu.list("uFill", l.fill);
      solid(solids.rest, null);

      gpu.use(P.paper);
      shared(yaw);
      gpu.list("uCup", l.papers);
      gpu.set("uWhat", 2);
      solid(solids.cups, l.box);
      gpu.set("uWhat", 0);
      solid(solids.box, l.box);
      solid(solids.lid, l.lid);
      if (l.ball) solid(solids.ball, l.ball);

      if (l.threadCount) {
        gpu.use(P.thread);
        gpu.list("uView", viewMatrix);
        threads.write(l.threads, l.threadCount);
        gl.bindVertexArray(threads.vao);
        gl.drawArraysInstanced(gl.TRIANGLES, 0, THREAD_SEGMENTS * THREAD_SIDES * 6, l.threadCount);
      }
      if (l.crumbCount) {
        gpu.use(P.crumb);
        gpu.list("uView", viewMatrix);
        crumbs.write(l.crumbs, l.crumbCount);
        gl.bindVertexArray(crumbs.vao);
        gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, l.crumbCount);
      }
      gpu.use(P.wood);
      shared(yaw);
      gpu.set("uWhat", 0);
      gpu.set("uFade", stand.dark[0], stand.dark[1], 0, view.height);
      gpu.set("uPx", gl.drawingBufferWidth / view.width);
      solid(solids.bench, stand.bench);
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
