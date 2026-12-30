/** Draws the chain and what it does to the title: a shadow pass, the letters, the iron, then dust and sparks. One instanced batch per kind of iron. */
import type { Rect } from "../kit";
import { createGpu, pictureTexture } from "./gpu";
import type { LogoLetters } from "./letters";
import { linkMesh, shackleMesh, stakeMesh, VERTEX_FLOATS, type Mesh } from "./meshes";
import { DARK_FRAG, IRON_FRAG, IRON_VERT } from "./iron-shader";
import { BIT_FRAG, BIT_VERT, LETTER_FRAG, LETTER_VERT } from "./shaders";
import type { View } from "./view";

/** Per piece of iron: place 3, along 3, face 3, state 4 (seed, open, snow, heat), kind 3 (size px, grass, opacity). */
export const IRON_FLOATS = 16;
/** Per letter: corner 3, across 3, down 3, part of the logo 4, who + thickness 2. */
export const LETTER_FLOATS = 15;
/** Per bit: place + size 4, colour 4 (premultiplied, alpha 0 = light), trail 2, hardness. */
export const BIT_FLOATS = 11;
export const KINDS = ["link", "shackle", "stake"] as const;
export type Kind = (typeof KINDS)[number];

/** Towards the lamp the title is lit by: high, left, in front. y runs down. */
const KEY = (() => {
  const v = [-0.36, -0.62, 0.7];
  const l = Math.hypot(...v);
  return v.map((x) => x / l) as [number, number, number];
})();
/** The lamp's depth map: finer than the chain's own shadow is soft. */
const SHADE_W = 1024;
const SHADE_H = 512;

export interface Batch {
  data: Float32Array;
  count: number;
}
export interface Frame {
  view: View;
  iron: Record<Kind, Batch>;
  letters: Batch;
  /** The iron or the letters changed since the last draw; else only bits, light and wind did: shadows and shapes are kept. */
  fresh: boolean;
  /** The letters move: draw them (the page's logo is hidden). Else only the shadows on it. */
  loose: boolean;
  bits: Batch;
  /** What the lamp must reach, layer px. */
  cast: Rect;
  flash: readonly [number, number, number, number];
  gust: readonly [number, number, number, number];
  time: number;
  /** Height of a tuft of grass, px. */
  tuft: number;
}
export interface Renderer {
  readonly ready: boolean;
  /** Begins to compile; call it when the canvas has its size. */
  start: () => void;
  readonly lost: boolean;
  /** Device px per layer px of the canvas. */
  px: number;
  setLogo: (letters: LogoLetters) => void;
  setPhoto: (image: TexImageSource) => void;
  draw: (f: Frame) => void;
  dispose: () => void;
}

export function createRenderer(canvas: HTMLCanvasElement): Renderer | null {
  const gpu = createGpu(canvas, { antialias: true, depth: true });
  if (!gpu) return null;
  const { gl } = gpu;
  const iron = gpu.program(IRON_VERT, IRON_FRAG);
  const dark = gpu.program(IRON_VERT, DARK_FRAG);
  const letter = gpu.program(LETTER_VERT, LETTER_FRAG);
  const bit = gpu.program(BIT_VERT, BIT_FRAG);

  const instanced = (floats: number, sizes: number[], first: number) => {
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    let at = 0;
    sizes.forEach((n, i) => {
      gl.enableVertexAttribArray(first + i);
      gl.vertexAttribPointer(first + i, n, gl.FLOAT, false, floats * 4, at * 4);
      gl.vertexAttribDivisor(first + i, 1);
      at += n;
    });
    return buffer;
  };
  const geometry = (mesh: Mesh) => {
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, mesh.vertices, gl.STATIC_DRAW);
    [0, 3, 6].forEach((at, i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, 3, gl.FLOAT, false, VERTEX_FLOATS * 4, at * 4);
    });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.STATIC_DRAW);
    const instances = instanced(IRON_FLOATS, [3, 3, 3, 4, 3], 3);
    gl.bindVertexArray(null);
    return { vao, instances, count: mesh.indices.length };
  };
  const plain = (floats: number, sizes: number[]) => {
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const instances = instanced(floats, sizes, 0);
    gl.bindVertexArray(null);
    return { vao, instances };
  };
  const meshes = { link: geometry(linkMesh()), shackle: geometry(shackleMesh()), stake: geometry(stakeMesh()) };
  const letterQuads = plain(LETTER_FLOATS, [3, 3, 3, 4, 2]);
  const bitQuads = plain(BIT_FLOATS, [4, 4, 3]);

  const shade = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, shade);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SHADE_W, SHADE_H);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const shadeTarget = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, shadeTarget);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shade, 0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);

  let logo: WebGLTexture | null = null;
  let who: WebGLTexture | null = null;
  let photo: WebGLTexture | null = null;
  const sun = new Float32Array(16);
  /** What the programs were last told about the scene: most of it changes only with the layout. */
  let told: { view: View; px: number; photo: WebGLTexture | null; tuft: number } | null = null;

  const fill = (buffer: WebGLBuffer, b: Batch, floats: number) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, b.data.subarray(0, b.count * floats), gl.DYNAMIC_DRAW);
  };
  const bind = (unit: number, texture: WebGLTexture | null) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, texture);
  };

  const self: Renderer = {
    px: 1,
    get ready() {
      return iron.ready && dark.ready && letter.ready && bit.ready;
    },
    start: () => [iron, dark, letter, bit].forEach((p) => p.start()),
    get lost() {
      return gpu.lost;
    },
    setLogo(letters) {
      if (gpu.lost) return;
      if (logo) gl.deleteTexture(logo);
      if (who) gl.deleteTexture(who);
      gl.activeTexture(gl.TEXTURE0);
      logo = pictureTexture(gl, letters.image, true);
      who = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, who);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, letters.w, letters.h, 0, gl.RED, gl.UNSIGNED_BYTE, letters.who);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    },
    setPhoto(image) {
      if (gpu.lost) return;
      if (photo) gl.deleteTexture(photo);
      gl.activeTexture(gl.TEXTURE0);
      photo = pictureTexture(gl, image, false);
    },
    draw(f) {
      if (!self.ready || gpu.lost) return;
      const { view } = f;
      if (told?.view !== view || told.px !== self.px || told.photo !== photo || told.tuft !== f.tuft) {
        told = { view, px: self.px, photo, tuft: f.tuft };
        sunMatrix(sun, f.cast);
        const common = { uView: [view.width, view.height], uEye: view.eye, uSun: sun };
        dark.use({ ...common, uDark: 1 });
        bit.use(common);
        letter.use({ ...common, uShade: 0, uKeyDir: KEY, uLogo: 1, uWho: 2, uSoft: 2.7 });
        iron.use({
          ...common,
          uDark: 0,
          uShade: 0,
          uKeyDir: KEY,
          uPhoto: 3,
          uHasPhoto: photo ? 1 : 0,
          uStill: view.still,
          uCrest: view.crest,
          uMen: view.men,
          uKey: [0.98, 0.86, 0.74],
          uSkyAt: view.sky,
          uSkyColor: [1.15, 0.028, 0.02],
          uTitle: view.title,
          uGround: [view.still[1] + view.crest * view.still[3], -0.28 * view.still[3], view.still[3], f.tuft],
          uPx: self.px,
        });
      }
      if (f.fresh) for (const kind of KINDS) if (f.iron[kind].count) fill(meshes[kind].instances, f.iron[kind], IRON_FLOATS);
      const drawIron = () => {
        for (const kind of KINDS) {
          const n = f.iron[kind].count;
          if (!n) continue;
          gl.bindVertexArray(meshes[kind].vao);
          gl.drawElementsInstanced(gl.TRIANGLES, meshes[kind].count, gl.UNSIGNED_SHORT, 0, n);
        }
      };
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
      gl.depthFunc(gl.LEQUAL);
      gl.disable(gl.BLEND);
      if (f.fresh) {
        bind(0, null);
        gl.bindFramebuffer(gl.FRAMEBUFFER, shadeTarget);
        gl.viewport(0, 0, SHADE_W, SHADE_H);
        gl.clear(gl.DEPTH_BUFFER_BIT);
        dark.use();
        drawIron();
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      bind(0, shade);
      bind(1, logo);
      bind(2, who);
      bind(3, photo);
      const hasLetters = logo !== null && f.letters.count > 0;
      if (hasLetters) {
        if (f.fresh) fill(letterQuads.instances, f.letters, LETTER_FLOATS);
        gl.bindVertexArray(letterQuads.vao);
        letter.use({ uFlash: f.flash, uPass: 0, uShell: 0 });
        gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
        if (f.loose) {
          letter.use({ uPass: 3 });
          for (let k = 5; k >= 1; k--) {
            letter.use({ uShell: k });
            gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, f.letters.count);
          }
          letter.use({ uPass: 0, uShell: 0 });
        }
        gl.colorMask(false, false, false, false);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, f.letters.count);
        gl.colorMask(true, true, true, true);
        gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
      }
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      if (hasLetters) {
        gl.depthMask(false);
        letter.use({ uPass: f.loose ? 2 : 1 });
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, f.letters.count);
        gl.depthMask(true);
      }
      iron.use({ uFlash: f.flash, uGust: f.gust, uTime: f.time });
      drawIron();
      if (f.bits.count) {
        fill(bitQuads.instances, f.bits, BIT_FLOATS);
        gl.bindVertexArray(bitQuads.vao);
        gl.depthMask(false);
        bit.use();
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, f.bits.count);
        gl.depthMask(true);
      }
      gl.bindVertexArray(null);
    },
    dispose: () => gpu.dispose(),
  };
  return self;
}

/** Layer px to the lamp's own flat view of `r` (and 70 px before and behind it). */
export function sunMatrix(out: Float32Array, r: Rect): void {
  const [lx, ly, lz] = KEY;
  // Across = horizontal in the picture, so shadow texels line up with the chain.
  const n = Math.hypot(lz, lx) || 1;
  const u = [lz / n, 0, -lx / n];
  const v = [ly * u[2] - lz * u[1], lz * u[0] - lx * u[2], lx * u[1] - ly * u[0]];
  const c = [r.left + r.width / 2, r.top + r.height / 2, 0];
  let [hu, hv, hl] = [1, 1, 1];
  for (let i = 0; i < 8; i++) {
    const d = [(i & 1 ? 0.5 : -0.5) * r.width, (i & 2 ? 0.5 : -0.5) * r.height, i & 4 ? 70 : -190];
    hu = Math.max(hu, Math.abs(d[0] * u[0] + d[1] * u[1] + d[2] * u[2]));
    hv = Math.max(hv, Math.abs(d[0] * v[0] + d[1] * v[1] + d[2] * v[2]));
    hl = Math.max(hl, Math.abs(d[0] * lx + d[1] * ly + d[2] * lz));
  }
  const row = (a: readonly number[], h: number, i: number, sign: number) => {
    out[i] = (sign * a[0]) / h;
    out[4 + i] = (sign * a[1]) / h;
    out[8 + i] = (sign * a[2]) / h;
    out[12 + i] = (-sign * (a[0] * c[0] + a[1] * c[1] + a[2] * c[2])) / h;
  };
  row(u, hu, 0, 1);
  row(v, hv, 1, 1);
  row([lx, ly, lz], hl, 2, -1);
  out[3] = out[7] = out[11] = 0;
  out[15] = 1;
}
