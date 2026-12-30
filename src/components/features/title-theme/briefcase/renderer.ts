/** Draws the room's light, the table, the case and the dust. Knows nothing of time or of the hand. */
import { rasterMask } from "../kit";
import { createGpu } from "../ember-bed/gpu";
import { piecemeal } from "../ember-bed/piecemeal";
import { BAKE_FRAGMENT, GRAIN } from "./bake.glsl";
import { CASE_FRAGMENT, CASE_VERTEX } from "./case.glsl";
import { SHEET_VERTEX } from "./glsl";
import { HAZE_FRAGMENT } from "./haze.glsl";
import { PEOPLE, PICTURE_SIZE, type Room } from "./layout";
import { caseMesh, FLOATS, type Mesh } from "./mesh";
import { MOTE_FRAGMENT, MOTE_VERTEX, MOTES } from "./motes.glsl";
import { ROOM_FRAGMENT } from "./room.glsl";
import { apply, DEEP, gapCorners, placeParts, RIM, sweep, TURN, type M34, type Pose } from "./shape";
import { TABLE_FRAGMENT } from "./table.glsl";
import { EYE, matrix } from "./view";

const P = { bake: 0, room: 1, table: 2, solid: 3, motes: 4, haze: 5 } as const;
export const PAIRS = [
  [SHEET_VERTEX, BAKE_FRAGMENT], [SHEET_VERTEX, ROOM_FRAGMENT], [SHEET_VERTEX, TABLE_FRAGMENT], [CASE_VERTEX, CASE_FRAGMENT], [MOTE_VERTEX, MOTE_FRAGMENT], [SHEET_VERTEX, HAZE_FRAGMENT],
] as const;

export interface Look {
  pose: Pose;
  time: number;
  /** The glow inside, the bright beam, and the day in the room: 1 = as at rest. */
  glow: number;
  beam: number;
  day: number;
  /** Third go: light through every needle hole, and the spots it throws. */
  seams: number;
  ball: number;
  gust: number;
}

export interface Renderer {
  readonly ready: boolean;
  resize: (room: Room, width: number, height: number, title: TexImageSource | null, photo: TexImageSource | null) => void;
  draw: (look: Look) => void;
  dispose: () => void;
}

/** From the room into the case's own space (turns are undone by reading rows as columns). */
function back(m: M34, p: readonly number[]): [number, number, number] {
  const d = [p[0] - m[3], p[1] - m[7], p[2] - m[11]];
  return [m[0] * d[0] + m[4] * d[1] + m[8] * d[2], m[1] * d[0] + m[5] * d[1] + m[9] * d[2], m[2] * d[0] + m[6] * d[1] + m[10] * d[2]];
}

export function createRenderer(gl: WebGL2RenderingContext, programs: readonly WebGLProgram[], whenReady: () => void): Renderer {
  const gpu = createGpu(gl, programs);
  const smooth = gl.LINEAR_MIPMAP_LINEAR;
  const hide = gpu.texture({ wrap: gl.REPEAT, min: smooth });
  const marks = gpu.texture({ wrap: gl.REPEAT, min: smooth });
  const photo = gpu.texture({ wrap: gl.CLAMP_TO_EDGE, min: smooth });
  const men = gpu.texture({ wrap: gl.CLAMP_TO_EDGE, min: smooth });
  const letters = gpu.texture({ wrap: gl.CLAMP_TO_EDGE, min: smooth });
  const fine = gl.getExtension("EXT_texture_filter_anisotropic");
  const empty = gl.createVertexArray();
  const caseArray = gl.createVertexArray();
  const buffers: WebGLBuffer[] = [];
  let mirror: { texture: WebGLTexture; target: WebGLFramebuffer; depth: WebGLRenderbuffer; width: number; height: number } | null = null;
  let count = 0;
  let room: Room | null = null;
  let size = { width: 1, height: 1 };
  let view: Float32Array = new Float32Array(16);
  let ready = false;
  const gap = new Float32Array(24);
  const partRows = new Float32Array(60);

  function upload(mesh: Mesh): void {
    const [data, index] = [gl.createBuffer(), gl.createBuffer()];
    buffers.push(data, index);
    gl.bindVertexArray(caseArray);
    gl.bindBuffer(gl.ARRAY_BUFFER, data);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(mesh.data), gl.STATIC_DRAW);
    [3, 3, 3, 2, 2].forEach((n, i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, n, gl.FLOAT, false, FLOATS * 4, [0, 3, 6, 9, 11][i] * 4);
    });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, index);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(mesh.index), gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    count = mesh.index.length;
  }
  function sheet(): void {
    gl.bindVertexArray(empty);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  function* build(): Generator<void, void, void> {
    upload(yield* caseMesh());
    yield;
    const mask = rasterMask(700, 394, PICTURE_SIZE, PEOPLE);
    if (mask) {
      gpu.bind(3, men);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 700, 394, 0, gl.RGBA, gl.UNSIGNED_BYTE, mask);
      gl.generateMipmap(gl.TEXTURE_2D);
    }
    yield;
    for (const [which, texture] of [hide, marks].entries()) {
      gpu.bind(0, texture);
      gl.texStorage2D(gl.TEXTURE_2D, 11, gl.RGBA8, GRAIN, GRAIN);
      const target = gpu.target(texture);
      const slices = 8;
      for (let i = 0; i < slices; i++) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, target);
        gl.viewport(0, 0, GRAIN, GRAIN);
        gl.enable(gl.SCISSOR_TEST);
        gl.scissor(0, (i * GRAIN) / slices, GRAIN, GRAIN / slices);
        gl.disable(gl.BLEND);
        gl.disable(gl.DEPTH_TEST);
        gpu.use(P.bake);
        gpu.set("uWhich", which);
        sheet();
        gl.disable(gl.SCISSOR_TEST);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        yield;
      }
      gpu.bind(0, texture);
      gl.generateMipmap(gl.TEXTURE_2D);
      if (fine) gl.texParameterf(gl.TEXTURE_2D, fine.TEXTURE_MAX_ANISOTROPY_EXT, 8);
      yield;
    }
  }
  const stop = piecemeal(build(), () => {
    ready = true;
    whenReady();
  }, 4);

  function picture(unit: number, texture: WebGLTexture, source: TexImageSource | null, premultiply: boolean): void {
    gpu.bind(unit, texture);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, premultiply);
    if (source) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, source);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.generateMipmap(gl.TEXTURE_2D);
  }

  function makeMirror(width: number, height: number): void {
    if (mirror?.width === width && mirror.height === height) return;
    if (mirror) {
      gl.deleteTexture(mirror.texture);
      gl.deleteFramebuffer(mirror.target);
      gl.deleteRenderbuffer(mirror.depth);
    }
    const [texture, target, depth] = [gl.createTexture(), gl.createFramebuffer(), gl.createRenderbuffer()];
    gpu.bind(5, texture);
    gl.texStorage2D(gl.TEXTURE_2D, 1 + Math.floor(Math.log2(Math.max(width, height))), gl.RGBA8, width, height);
    for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, smooth], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, width, height);
    gl.bindFramebuffer(gl.FRAMEBUFFER, target);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    mirror = { texture, target, depth, width, height };
  }

  return {
    get ready() {
      return ready;
    },
    resize(next, width, height, title, still) {
      room = next;
      size = { width, height };
      view = matrix(next.view);
      picture(2, photo, still, false);
      picture(4, letters, title, true);
      makeMirror(Math.max(2, Math.round(width / 2.5)), Math.max(2, Math.round(height / 2.5)));
    },
    draw(look) {
      if (!ready || !room || !mirror) return;
      const { pose } = look;
      const r = room;
      const parts = placeParts(pose);
      parts.forEach((m, i) => partRows.set(m, i * 12));
      gapCorners(parts).forEach((c, i) => gap.set(c, i * 4));
      const core = apply(parts[0], [0, RIM - DEEP, 0]);
      const [flat, steep] = sweep(pose.open);
      const lean = pose.pitch * 0.8;
      const at = Math.atan(steep) + lean;
      const eye = back(parts[0], EYE);

      const shared = (program: number) => {
        gpu.use(program);
        gpu.set("uCam", r.view.cx, r.view.cy, r.view.scale, size.width / r.width);
        gpu.set("uSize", r.width, r.height);
        gpu.set("uStill", r.still.left, r.still.top, r.still.width, r.still.height);
        gpu.list("uGap", gap);
        gpu.set("uCore", core[0], core[1], core[2], look.glow);
        gpu.set("uBeam", flat + Math.tan(Math.min(1.2, lean)), at > 1.5 ? 60 : Math.tan(at), 0.07, look.beam);
        gpu.set("uBall", look.ball, pose.yaw);
        gpu.set("uTime", look.time);
        gpu.set("uDim", look.day);
        gpu.sampler("uHide", 0);
        gpu.sampler("uMarks", 1);
        gpu.sampler("uPhoto", 2);
        gpu.sampler("uMen", 3);
        gpu.sampler("uTitle", 4);
        gpu.sampler("uMirror", 5);
      };
      gpu.bind(0, hide);
      gpu.bind(1, marks);
      gpu.bind(2, photo);
      gpu.bind(3, men);
      gpu.bind(4, letters);

      const solid = (flip: number) => {
        shared(P.solid);
        gpu.list("uView", view);
        gpu.list("uPart", partRows);
        gpu.set("uEye", eye[0], eye[1], eye[2], pose.open);
        gpu.set("uSeams", look.seams);
        gpu.set("uFlip", flip);
        gpu.set("uLinear", flip < 0 ? 1 : 0);
        gl.enable(gl.DEPTH_TEST);
        gl.disable(gl.BLEND);
        gl.bindVertexArray(caseArray);
        gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, 0);
        gl.disable(gl.DEPTH_TEST);
      };

      // The case as the lacquer sees it.
      gl.bindFramebuffer(gl.FRAMEBUFFER, mirror.target);
      gl.viewport(0, 0, mirror.width, mirror.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      solid(-1);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gpu.bind(5, mirror.texture);
      gl.generateMipmap(gl.TEXTURE_2D);

      gl.viewport(0, 0, size.width, size.height);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      const light = (only: boolean) => {
        shared(P.room);
        gpu.set("uInk", r.ink.left, r.ink.top, r.ink.width, r.ink.height);
        gpu.set("uCalm", r.calm.right, r.calm.top);
        gpu.set("uWide", r.wide ? 1 : 0);
        gpu.set("uFoot", r.foot);
        gpu.set("uOnly", only ? 1 : 0);
        sheet();
      };
      light(false);
      shared(P.table);
      gpu.set("uTop", r.far, r.from[0], r.from[1]);
      const turn = TURN + pose.yaw;
      gpu.set("uTurn", Math.cos(turn), Math.sin(turn), pose.lift);
      gpu.set("uFoot", r.foot);
      sheet();
      if (r.phone) {
        // There the title stands on the table: its letters once more, over the wood.
        const k = size.width / r.width;
        gl.enable(gl.SCISSOR_TEST);
        gl.scissor(Math.floor(r.ink.left * k), Math.floor(size.height - (r.ink.top + r.ink.height) * k), Math.ceil(r.ink.width * k), Math.ceil(r.ink.height * k));
        light(true);
        gl.disable(gl.SCISSOR_TEST);
      }
      solid(1);
      gl.enable(gl.BLEND);
      shared(P.haze);
      gpu.set("uOpen", pose.open);
      gpu.set("uCalm", r.calm.right, r.calm.top);
      gpu.set("uFoot", r.foot);
      sheet();
      if (look.beam > 0.01) {
        shared(P.motes);
        gpu.set("uGust", look.gust);
        gl.bindVertexArray(empty);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, MOTES);
      }
    },
    dispose() {
      stop();
      gpu.dispose();
      buffers.forEach((b) => gl.deleteBuffer(b));
      gl.deleteVertexArray(empty);
      gl.deleteVertexArray(caseArray);
      if (mirror) {
        gl.deleteTexture(mirror.texture);
        gl.deleteFramebuffer(mirror.target);
        gl.deleteRenderbuffer(mirror.depth);
      }
    },
  };
}
