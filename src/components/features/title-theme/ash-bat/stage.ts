/** The canvas over the hero: the bat's mesh and its painted skin, the boards, and one `draw`. */
import { rasterMask, whenLinked } from "../kit";
import { batMesh, FLOATS } from "./bat-mesh";
import { BAT_FRAG, BAT_VERT, BOARD_FRAG, BOARD_VERT, SKIN_FRAG, SKIN_VERT } from "./bat.glsl";
import { boardIndices, STRIDE, type Boards, type Sheet } from "./boards";
import { along, type Camera, type Pose } from "./layout";
import { MEN, SIZE } from "./men";
import { noiseTile } from "./sprites";

export interface BatShot {
  pose: Pose;
  /** Turn about its own length. */
  roll: number;
  alpha: number;
}
export interface Shot {
  hero: readonly [number, number];
  camera: Camera;
  /** The picture's place on the layer: left, top, width, height. */
  view: readonly [number, number, number, number];
  boards: Boards;
  /** Runs before this one lie behind the bat. */
  before: number;
  length: number;
  bats: readonly BatShot[];
  /** How bright it is at the left edge, and the x where the light is full. */
  dusk: readonly [number, number];
  /** 1 = lying on the letters; the y it lies on. */
  contact: number;
  floor: number;
}
export interface Stage {
  readonly ready: boolean;
  sheet: (which: Sheet, canvas: HTMLCanvasElement) => void;
  draw: (shot: Shot) => void;
  dispose: () => void;
}

const SKIN = [1024, 2048] as const;

/** Its three axes, turned `roll` about its length: across, along, across (columns). */
export function axes(pose: Pose, roll: number): number[] {
  const d = along(pose.yaw, pose.pitch);
  const l = Math.hypot(d[0], d[2]) || 1e-6;
  const u = [d[2] / l, 0, -d[0] / l];
  const w = [u[1] * d[2] - u[2] * d[1], u[2] * d[0] - u[0] * d[2], u[0] * d[1] - u[1] * d[0]];
  const [c, s] = [Math.cos(roll), Math.sin(roll)];
  return [u[0] * c + w[0] * s, u[1] * c + w[1] * s, u[2] * c + w[2] * s, d[0], d[1], d[2], w[0] * c - u[0] * s, w[1] * c - u[1] * s, w[2] * c - u[2] * s];
}

export function createStage(canvas: HTMLCanvasElement, onReady: () => void): Stage {
  let draw: ((shot: Shot) => void) | null = null;
  let upload: ((which: Sheet, from: HTMLCanvasElement) => void) | null = null;
  const waiting = new Map<Sheet, HTMLCanvasElement>();
  const stop = whenLinked(
    canvas,
    { alpha: true, premultipliedAlpha: true, antialias: true, depth: false, stencil: false, powerPreference: "low-power" },
    [[SKIN_VERT, SKIN_FRAG], [BAT_VERT, BAT_FRAG], [BOARD_VERT, BOARD_FRAG]],
    "ash-bat",
    (gl, skinProgram, batProgram, boardProgram) => {
      const where = new Map<string, WebGLUniformLocation | null>();
      const at = (p: WebGLProgram, id: string, name: string) => {
        const key = id + name;
        if (!where.has(key)) where.set(key, gl.getUniformLocation(p, name));
        return where.get(key) ?? null;
      };
      const texture = (unit: number, filter: number, wrap: number): WebGLTexture => {
        const t = gl.createTexture();
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        return t;
      };
      const mesh = batMesh();
      const batArray = gl.createVertexArray();
      gl.bindVertexArray(batArray);
      const buffers = [gl.createBuffer(), gl.createBuffer(), gl.createBuffer(), gl.createBuffer()];
      gl.bindBuffer(gl.ARRAY_BUFFER, buffers[0]);
      gl.bufferData(gl.ARRAY_BUFFER, mesh.vertices, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffers[1]);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices.byteLength * 2, gl.STATIC_DRAW);
      gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER, 0, mesh.indices);
      gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices.byteLength, mesh.away);
      [[0, 3, 0], [1, 3, 3], [2, 2, 6], [3, 1, 8]].forEach(([i, n, from]) => {
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, n, gl.FLOAT, false, FLOATS * 4, from * 4);
      });
      const boardArray = gl.createVertexArray();
      gl.bindVertexArray(boardArray);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffers[2]);
      gl.bufferData(gl.ARRAY_BUFFER, 6000 * 4 * STRIDE * 4, gl.DYNAMIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffers[3]);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, boardIndices(), gl.STATIC_DRAW);
      [[0, 3, 0], [1, 2, 3], [2, 4, 5], [3, 1, 9]].forEach(([i, n, from]) => {
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, n, gl.FLOAT, false, STRIDE * 4, from * 4);
      });

      const skin = texture(0, gl.LINEAR_MIPMAP_LINEAR, gl.REPEAT);
      gl.texStorage2D(gl.TEXTURE_2D, 12, gl.RGBA8, SKIN[0], SKIN[1]);
      const aniso = gl.getExtension("EXT_texture_filter_anisotropic");
      if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
      const frame = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, skin, 0);
      gl.viewport(0, 0, SKIN[0], SKIN[1]);
      gl.disable(gl.BLEND);
      gl.useProgram(skinProgram);
      gl.uniform1f(at(skinProgram, "s", "uTime"), 0);
      gl.bindVertexArray(batArray);
      gl.drawElements(gl.TRIANGLES, mesh.indices.length, gl.UNSIGNED_SHORT, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.deleteFramebuffer(frame);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, skin);
      gl.generateMipmap(gl.TEXTURE_2D);

      const noise = texture(1, gl.LINEAR_MIPMAP_LINEAR, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 128, 128, 0, gl.RED, gl.UNSIGNED_BYTE, noiseTile(128, 41));
      gl.generateMipmap(gl.TEXTURE_2D);
      const men = texture(2, gl.LINEAR, gl.CLAMP_TO_EDGE);
      const shapes = rasterMask(640, 360, SIZE, [{ shapes: MEN }]);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 640, 360, 0, gl.RGBA, gl.UNSIGNED_BYTE, shapes ? new Uint8Array(shapes.buffer) : new Uint8Array(640 * 360 * 4));
      const pictures: Record<Sheet, WebGLTexture> = { sprites: texture(3, gl.LINEAR_MIPMAP_LINEAR, gl.CLAMP_TO_EDGE), logo: texture(4, gl.LINEAR_MIPMAP_LINEAR, gl.CLAMP_TO_EDGE) };
      const unit: Record<Sheet, number> = { sprites: 3, logo: 4 };
      const have = new Set<Sheet>();
      upload = (which, from) => {
        gl.activeTexture(gl.TEXTURE0 + unit[which]);
        gl.bindTexture(gl.TEXTURE_2D, pictures[which]);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, from);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        gl.generateMipmap(gl.TEXTURE_2D);
        have.add(which);
      };
      waiting.forEach((from, which) => upload?.(which, from));
      waiting.clear();

      const camera = (p: WebGLProgram, id: string, s: Shot) => {
        gl.uniform2f(at(p, id, "uHero"), s.hero[0], s.hero[1]);
        gl.uniform3f(at(p, id, "uCam"), s.camera.x, s.camera.y, s.camera.f);
      };
      const boards = (s: Shot, from: number, to: number) => {
        const list = s.boards.runs.slice(from, to).filter((r) => r.count > 0 && have.has(r.sheet));
        if (!list.length) return;
        gl.useProgram(boardProgram);
        gl.bindVertexArray(boardArray);
        gl.disable(gl.CULL_FACE);
        camera(boardProgram, "o", s);
        const k = canvas.width / s.hero[0];
        gl.uniform4f(at(boardProgram, "o", "uView"), s.view[0] * k, s.view[1] * k, s.view[2] * k, s.view[3] * k);
        gl.uniform2f(at(boardProgram, "o", "uSize"), canvas.width, canvas.height);
        gl.uniform1i(at(boardProgram, "o", "uMen"), 2);
        for (const r of list) {
          gl.uniform1i(at(boardProgram, "o", "uPicture"), unit[r.sheet]);
          gl.drawElements(gl.TRIANGLES, r.count * 6, gl.UNSIGNED_SHORT, r.first * 12);
        }
      };
      draw = (s) => {
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        if (s.boards.count) {
          gl.bindBuffer(gl.ARRAY_BUFFER, buffers[2]);
          gl.bufferSubData(gl.ARRAY_BUFFER, 0, s.boards.data, 0, s.boards.count * 4 * STRIDE);
        }
        boards(s, 0, s.before);
        gl.useProgram(batProgram);
        gl.bindVertexArray(batArray);
        // It is round and closed: without the far side nothing has to be sorted.
        gl.enable(gl.CULL_FACE);
        gl.cullFace(gl.FRONT);
        camera(batProgram, "b", s);
        gl.uniform1i(at(batProgram, "b", "uSkin"), 0);
        gl.uniform1i(at(batProgram, "b", "uNoise"), 1);
        gl.uniform2f(at(batProgram, "b", "uTexel"), 1.4 / SKIN[0], 1.1 / SKIN[1]);
        gl.uniform1f(at(batProgram, "b", "uLength"), s.length);
        gl.uniform2f(at(batProgram, "b", "uDusk"), s.dusk[0], s.dusk[1]);
        gl.uniform1f(at(batProgram, "b", "uContact"), s.contact);
        gl.uniform1f(at(batProgram, "b", "uFloor"), s.floor);
        gl.uniform1f(at(batProgram, "b", "uLit"), 1);
        for (const b of s.bats) {
          gl.uniform3f(at(batProgram, "b", "uAt"), b.pose.x, b.pose.y, b.pose.z);
          gl.uniformMatrix3fv(at(batProgram, "b", "uTurn"), false, axes(b.pose, b.roll));
          gl.uniform1f(at(batProgram, "b", "uAlpha"), b.alpha);
          // Painted from its far end to its near one.
          const d = along(b.pose.yaw, b.pose.pitch);
          const facing = d[0] * (s.camera.x - b.pose.x) + d[1] * (s.camera.y - b.pose.y) + d[2] * (s.camera.f - b.pose.z) > 0;
          gl.drawElements(gl.TRIANGLES, mesh.indices.length, gl.UNSIGNED_SHORT, facing ? 0 : mesh.indices.byteLength);
        }
        boards(s, s.before, s.boards.runs.length);
        gl.bindVertexArray(null);
      };
      onReady();
      return () => {
        draw = null;
        upload = null;
        buffers.forEach((b) => gl.deleteBuffer(b));
        [skin, noise, men, pictures.sprites, pictures.logo].forEach((t) => gl.deleteTexture(t));
        gl.deleteVertexArray(batArray);
        gl.deleteVertexArray(boardArray);
      };
    }
  );
  return {
    get ready() {
      return draw !== null;
    },
    sheet: (which, from) => {
      if (upload) upload(which, from);
      else waiting.set(which, from);
    },
    draw: (shot) => draw?.(shot),
    dispose: stop,
  };
}

