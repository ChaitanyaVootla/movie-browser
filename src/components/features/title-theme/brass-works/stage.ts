/** The picture: one static mesh, one call for the shadow map, one for the works. Nothing here runs unless something moved. */
import { createRng } from "../kit";
import type { Mesh } from "./mesh";
import { lightMatrix, type Vec3, type View } from "./view";

const SUN = 1024;
const SPECKS = 46;
/** Direction of the lamp (makes the shadows) and of the great bright face (seen in the metal), in the room. */
const LAMP: Vec3 = [0.6, 0.46, 0.655];
const KEY: Vec3 = [0.955, 0.14, 0.262];

export interface Shot {
  view: View;
  /** x, y, z, angle of each part. */
  parts: Float32Array;
  glow: Float32Array;
  coil: { turns: number; middle: number };
  /** Swing of the balance: the hairspring breathes with it. */
  hair: number;
  /** 0..1: taken apart, and lit so that every part can be seen. */
  show: number;
  /** The lamp's place on its way round, and the dust's (both hang on the train). */
  light: number;
  dust: number;
  /** Ball that holds the works for the shadow map: middle, radius. */
  ball: { mid: Vec3; r: number };
  /** Parts that turn too fast for the eye to hold their teeth: shown at two angles at once, this far to either side. */
  smear: readonly { part: number; by: number }[];
  /** Only this part of the canvas changes (hero px), the shadows stay. */
  only?: { left: number; top: number; width: number; height: number };
}

export interface Backdrop {
  width: number;
  height: number;
  dpr: number;
  ink: { left: number; top: number; width: number; height: number } | null;
  words: { left: number; top: number; width: number; height: number };
  /** From where to where (x) the light grows, and how little of it is left on the dark side. */
  dark: { from: number; to: number; left: number };
}

export interface Stage {
  setLetters: (rg: Uint8Array, w: number, h: number) => void;
  setBackdrop: (b: Backdrop) => void;
  draw: (s: Shot) => void;
  dispose: () => void;
}

export function createStage(gl: WebGL2RenderingContext, main: WebGLProgram, shadow: WebGLProgram, mesh: ReturnType<Mesh["pack"]>, spread: { x: number; width: number }): Stage {
  const owned: { buffers: WebGLBuffer[]; textures: WebGLTexture[] } = { buffers: [], textures: [] };
  const texture = (unit: number, target: number = gl.TEXTURE_2D): void => {
    const t = gl.createTexture();
    owned.textures.push(t);
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(target, t);
  };
  const smooth = (wrap: number) => {
    for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, p, gl.LINEAR);
    for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, p, wrap);
  };
  const rnd = createRng(84958);
  texture(0);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 128, 128, 0, gl.RED, gl.UNSIGNED_BYTE, Uint8Array.from({ length: 128 * 128 }, () => rnd() * 255.99));
  smooth(gl.REPEAT);
  texture(1);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, 1, 1, 0, gl.RG, gl.UNSIGNED_BYTE, new Uint8Array([0, 0]));
  smooth(gl.CLAMP_TO_EDGE);
  texture(2);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SUN, SUN);
  smooth(gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
  const sunFrame = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, sunFrame);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, owned.textures[2], 0);
  gl.drawBuffers([gl.NONE]);
  gl.readBuffer(gl.NONE);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);

  const vaoOf = (floats: Float32Array, bytes: Uint8Array, index: Uint32Array): WebGLVertexArrayObject => {
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const fill = (target: number, data: Float32Array | Uint8Array | Uint32Array) => {
      const b = gl.createBuffer();
      owned.buffers.push(b);
      gl.bindBuffer(target, b);
      gl.bufferData(target, data, gl.STATIC_DRAW);
    };
    fill(gl.ARRAY_BUFFER, floats);
    [3, 3, 2].forEach((n, i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, n, gl.FLOAT, false, 32, [0, 12, 24][i]);
    });
    fill(gl.ARRAY_BUFFER, bytes);
    gl.enableVertexAttribArray(3);
    gl.vertexAttribPointer(3, 4, gl.UNSIGNED_BYTE, false, 4, 0);
    fill(gl.ELEMENT_ARRAY_BUFFER, index);
    gl.bindVertexArray(null);
    return vao;
  };
  const works = vaoOf(mesh.floats, mesh.bytes, mesh.index);
  const specks = ((): WebGLVertexArrayObject => {
    const v: number[] = [];
    const b: number[] = [];
    const ix: number[] = [];
    for (let i = 0; i < SPECKS; i++) {
      const at = [spread.x + rnd() * spread.width, (rnd() - 0.42) * 420, 60 + rnd() * 190, rnd(), rnd(), rnd() ** 3];
      // The big ones are out of focus: wide and faint.
      const lit = (150 - 105 * at[5]) * (0.35 + 0.65 * rnd());
      for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        v.push(...at, x, y);
        b.push(0, 20, lit, 0);
      }
      ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
    }
    return vaoOf(Float32Array.from(v), Uint8Array.from(b), Uint32Array.from(ix));
  })();

  const finder = (p: WebGLProgram) => {
    const known = new Map<string, WebGLUniformLocation | null>();
    return (name: string) => {
      if (!known.has(name)) known.set(name, gl.getUniformLocation(p, name));
      return known.get(name) ?? null;
    };
  };
  const at = finder(main);
  const sunAt = finder(shadow);
  gl.useProgram(main);
  gl.uniform1i(at("sNoise"), 0);
  gl.uniform1i(at("sLetters"), 1);
  gl.uniform1i(at("sSun"), 2);
  let size: Backdrop | null = null;
  gl.clearColor(0, 0, 0, 0);
  gl.depthFunc(gl.LEQUAL);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  let ready = false;

  const scissor = (box: { left: number; top: number; width: number; height: number }) => {
    if (!size) return;
    const d = size.dpr;
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(Math.floor(box.left * d), Math.floor((size.height - box.top - box.height) * d), Math.ceil(box.width * d), Math.ceil(box.height * d));
  };
  /** Last, over the works; leaves the state as the works need it. */
  const drawDust = () => {
    gl.enable(gl.BLEND);
    gl.depthMask(false);
    gl.bindVertexArray(specks);
    gl.drawElements(gl.TRIANGLES, SPECKS * 6, gl.UNSIGNED_INT, 0);
    gl.disable(gl.BLEND);
    gl.depthMask(true);
    gl.bindVertexArray(works);
  };

  return {
    setLetters(rg, w, h) {
      gl.activeTexture(gl.TEXTURE1);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, w, h, 0, gl.RG, gl.UNSIGNED_BYTE, rg);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    },
    setBackdrop(b) {
      size = b;
      gl.useProgram(main);
      gl.uniform4f(at("uScreen"), b.width, b.height, 0, 0);
      gl.uniform1f(at("uDpr"), b.dpr);
      // The letters' picture has a margin of a quarter on every side for the blur.
      const i = b.ink;
      gl.uniform4f(at("uInk"), i ? i.left - i.width * 0.1 : 0, i ? i.top - i.height * 0.3 : 0, i ? i.width * 1.2 : 0, i ? i.height * 1.6 : 0);
      gl.uniform4f(at("uWords"), b.words.left, b.words.top, b.words.left + b.words.width, b.words.top + b.words.height);
    },
    draw(s) {
      if (!size || gl.isContextLost()) return;
      if (s.only && ready) {
        // Only the balance has swung: everything but its angle is still set from the last whole picture.
        scissor(s.only);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.uniform4fv(at("uPart"), s.parts);
        gl.uniform2f(at("uHair"), s.hair, HAIR_TURNS);
        gl.drawElements(gl.TRIANGLES, mesh.index.length, gl.UNSIGNED_INT, 0);
        drawDust();
        return;
      }
      ready = false;
      const { view } = s;
      const swing = s.light;
      const lean = (v: Vec3): Vec3 => {
        const [c, d] = [Math.cos(swing), Math.sin(swing)];
        return [v[0] * c - v[1] * d, v[0] * d + v[1] * c, v[2]];
      };
      const lamp = lean(LAMP);
      const sun = lightMatrix(view.rot, lamp, s.ball.mid, s.ball.r, s.ball.r * 1.1);
      const coil = [s.coil.turns * Math.PI * 2, s.coil.middle, 0, 0];
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
      gl.disable(gl.SCISSOR_TEST);
      gl.bindFramebuffer(gl.FRAMEBUFFER, sunFrame);
      gl.viewport(0, 0, SUN, SUN);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.useProgram(shadow);
      gl.uniform4fv(sunAt("uPart"), s.parts);
      gl.uniform4fv(sunAt("uCoil"), coil);
      gl.uniform2f(sunAt("uHair"), s.hair, HAIR_TURNS);
      gl.uniformMatrix4fv(sunAt("uSun"), false, sun);
      gl.enable(gl.POLYGON_OFFSET_FILL);
      gl.polygonOffset(1.5, 2);
      gl.bindVertexArray(works);
      gl.drawElements(gl.TRIANGLES, mesh.index.length, gl.UNSIGNED_INT, 0);
      gl.disable(gl.POLYGON_OFFSET_FILL);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.useProgram(main);
      gl.uniform4fv(at("uPart"), s.parts);
      gl.uniform1fv(at("uGlow"), s.glow);
      gl.uniform4fv(at("uCoil"), coil);
      gl.uniform2f(at("uHair"), s.hair, HAIR_TURNS);
      gl.uniformMatrix4fv(at("uSun"), false, sun);
      gl.uniformMatrix3fv(at("uRot"), false, view.rot);
      gl.uniform3f(at("uPivot"), ...view.pivot);
      gl.uniform1f(at("uShow"), s.show);
      gl.uniform4f(at("uView"), view.scale, view.cx, view.cy, 0);
      gl.uniform3f(at("uLamp"), ...lamp);
      gl.uniform3f(at("uKey"), ...lean(KEY));
      gl.uniform4f(at("uTone"), size.dark.from, size.dark.to, size.dark.left, 1.7 / s.ball.r);
      gl.uniform4f(at("uDust"), s.dust, spread.x, spread.width, 1 / Math.max(0.5, view.scale));
      gl.disable(gl.BLEND);
      gl.bindVertexArray(works);
      let from = 0;
      const stretch = (a: number, b: number) => b > a && gl.drawElements(gl.TRIANGLES, b - a, gl.UNSIGNED_INT, a * 4);
      const fast = s.smear.flatMap((f) => {
        const span = mesh.spans.get(f.part);
        return span ? [{ ...f, span }] : [];
      });
      for (const f of fast.sort((a, b) => a.span[0] - b.span[0])) {
        stretch(from, f.span[0]);
        from = f.span[1];
      }
      stretch(from, mesh.index.length);
      if (fast.length) {
        // Half of each pixel's samples see the one angle, the other half the other.
        gl.enable(gl.SAMPLE_COVERAGE);
        for (const side of [1, -1]) {
          gl.sampleCoverage(0.5, side < 0);
          const parts = s.parts.slice();
          for (const f of fast) parts[f.part * 4 + 3] += f.by * side;
          gl.uniform4fv(at("uPart"), parts);
          for (const f of fast) stretch(...f.span);
        }
        gl.disable(gl.SAMPLE_COVERAGE);
        gl.uniform4fv(at("uPart"), s.parts);
      }
      drawDust();
      ready = true;
    },
    dispose() {
      owned.buffers.forEach((b) => gl.deleteBuffer(b));
      owned.textures.forEach((t) => gl.deleteTexture(t));
      gl.deleteFramebuffer(sunFrame);
      gl.deleteVertexArray(works);
      gl.deleteVertexArray(specks);
    },
  };
}

const HAIR_TURNS = 9 * Math.PI * 2;
