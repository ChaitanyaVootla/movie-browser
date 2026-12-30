/** Everything the graphics card does for the cables, in one canvas over the hero. */
import type { Rect } from "../kit";
import { BRAID_FS, QUAD_VS, SKIN_FS, TONE_FS } from "./bake.glsl";
import { BREAKS, buildBody, STRIDE, type Body } from "./body";
import { MAX_STROKES, type Strokes } from "./bolt";
import { CABLE_FS, CABLE_VS, LAMPS } from "./cable.glsl";
import { openGl, type Program } from "./gl";
import type { Veil } from "./layout";
import { CELLS, LETTERS_FS, LETTERS_VS, SPOTS, STROKE_BYTES, STROKE_FS, STROKE_VS, WASH_FS } from "./light.glsl";
import { piecemeal } from "./piecemeal";

export interface CableDraw {
  body: 0 | 1;
  d: number;
  deep: number;
  seg: number;
  roll: number;
  /** x, y up, towards the viewer, - for each node. */
  nodes: Float32Array;
  /** How far the strands trail (px, y up) and shiver. */
  lag: readonly [number, number, number, number];
  hot: number;
  surge: number;
  surgeAt: number;
}
export interface Frame {
  width: number;
  height: number;
  time: number;
  /** 0 = as it is, 1 = the lights are out. */
  gloom: number;
  /** x, y up, height over the picture, strength: for the picture, and for the things near by. */
  lamps: Float32Array;
  glare: Float32Array;
  spots: Float32Array;
  cells: Float32Array;
  bars: Float32Array;
  barHalf: readonly [number, number];
  shadow: number;
  ink: Rect | null;
  /** Left, right and top of the words, and 1 where the picture's foot is a floor. */
  words: readonly [number, number, number, number];
  cables: readonly CableDraw[];
  strokes: Strokes;
}
export interface Stage {
  readonly ready: boolean;
  readonly lost: boolean;
  readonly bodies: readonly (Body | null)[];
  picture: (img: ImageBitmap | null, box: Rect, veil: Veil) => void;
  title: (img: HTMLImageElement, halo: { data: Uint8Array; w: number; h: number } | null) => void;
  draw: (f: Frame) => void;
  dispose: () => void;
}
export { CELLS, LAMPS, SPOTS };

/** The maker's line on the sheath, white on black. */
function printedLine(): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 48;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  if (!ctx) return c;
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.fillStyle = "#fff";
  ctx.font = "700 40px Arial, Helvetica, sans-serif";
  ctx.textBaseline = "middle";
  ctx.fillText("ELECTRIC CABLE   11 000 V   3 x 95 mm\u00b2   1987", 20, 26, 860);
  return c;
}

export function createStage(canvas: HTMLCanvasElement, onReady: () => void): Stage | null {
  let waiting = BREAKS.length + 1;
  const part = () => {
    if (--waiting === 0) onReady();
  };
  const g = openGl(canvas, "live-cables", true, () => {
    bake();
    part();
  });
  if (!g) return null;
  const { gl } = g;
  const skinP = g.program(QUAD_VS, SKIN_FS);
  const toneP = g.program(QUAD_VS, TONE_FS);
  const braidP = g.program(QUAD_VS, BRAID_FS);
  const cableP = g.program(CABLE_VS, CABLE_FS);
  const washP = g.program(QUAD_VS, WASH_FS);
  const letterP = g.program(LETTERS_VS, LETTERS_FS);
  const strokeP = g.program(STROKE_VS, STROKE_FS);
  g.go();

  const quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const flat = gl.createVertexArray();

  const texture = (unit: number, w: number, h: number, mips: boolean, wrap: number = gl.REPEAT) => {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, t);
    if (w) gl.texStorage2D(gl.TEXTURE_2D, mips ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1, gl.RGBA8, w, h);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    return t;
  };
  /** Texture units: 0 picture, 1 title, 2 for loading, 3 noise (gl.ts), 4 skin, 5 tone, 6 braid, 7 the title's glow. */
  const [PIC, INK, SPARE, , SKIN, TONE, BRAID, GLOW] = [0, 1, 2, 3, 4, 5, 6, 7];

  function plain(p: Program, buffer: WebGLBuffer | null): void {
    gl.bindVertexArray(flat);
    const at = gl.getAttribLocation(p.raw, "aAt");
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
  }

  function bake(): void {
    const print = texture(SPARE, 0, 0, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, printedLine());
    const fb = gl.createFramebuffer();
    for (const [p, unit, w, h] of [[skinP, SKIN, 256, 1024], [toneP, TONE, 256, 1024], [braidP, BRAID, 128, 128]] as const) {
      const t = texture(unit, w, h, true);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      gl.viewport(0, 0, w, h);
      p.use()("uZero", 0);
      gl.uniform1i(gl.getUniformLocation(p.raw, "sPrint"), SPARE);
      plain(p, quad);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.generateMipmap(gl.TEXTURE_2D);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.deleteFramebuffer(fb);
    gl.deleteTexture(print);
    for (const [p, units] of [[cableP, { sSkin: SKIN, sTone: TONE, sBraid: BRAID }], [washP, { sPic: PIC }], [letterP, { sInk: INK, sGlow: GLOW }]] as const) {
      p.use();
      for (const [name, unit] of Object.entries(units)) gl.uniform1i(gl.getUniformLocation(p.raw, name), unit);
    }
  }

  const bodies: (Body | null)[] = BREAKS.map(() => null);
  const meshes: { vao: WebGLVertexArrayObject | null; count: number }[] = [];
  const stops = BREAKS.map((br, k) =>
    piecemeal(buildBody(br), (body) => {
      if (g.lost) return;
      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, body.corners, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, body.index, gl.STATIC_DRAW);
      for (const [i, size, type, norm, at] of [[0, 3, gl.FLOAT, false, 0], [1, 4, gl.BYTE, true, 12], [2, 2, gl.FLOAT, false, 16], [3, 4, gl.UNSIGNED_BYTE, true, 24]] as const) {
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, size, type, norm, STRIDE, at);
      }
      gl.bindVertexArray(null);
      meshes[k] = { vao, count: body.index.length };
      bodies[k] = body;
      part();
    }),
  );

  const strokeBuffer = gl.createBuffer();
  const strokeVao = gl.createVertexArray();
  gl.bindVertexArray(strokeVao);
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, strokeBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, MAX_STROKES * STROKE_BYTES, gl.DYNAMIC_DRAW);
  for (const i of [1, 2]) {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, 4, gl.FLOAT, false, STROKE_BYTES, (i - 1) * 16);
    gl.vertexAttribDivisor(i, 1);
  }
  gl.bindVertexArray(null);

  let pic: { box: Rect; veil: Veil } | null = null;
  let picTexture: WebGLTexture | null = null;
  let inkTexture: WebGLTexture | null = null;
  let glowTexture: WebGLTexture | null = null;
  const load = (unit: number, old: WebGLTexture | null, img: TexImageSource) => {
    gl.deleteTexture(old);
    const t = texture(unit, 0, 0, true, gl.CLAMP_TO_EDGE);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, unit === INK);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.generateMipmap(gl.TEXTURE_2D);
    return t;
  };
  const any = (a: Float32Array, step: number, at: number) => {
    for (let i = at; i < a.length; i += step) if (a[i] > 0.004) return true;
    return false;
  };

  return {
    get ready() {
      return g.ready && waiting === 0;
    },
    get lost() {
      return g.lost;
    },
    bodies,
    picture(img, box, veil) {
      if (g.lost) return;
      if (img) picTexture = load(PIC, picTexture, img);
      pic = { box, veil };
    },
    title(img, halo) {
      if (g.lost) return;
      inkTexture = load(INK, inkTexture, img);
      gl.deleteTexture(glowTexture);
      glowTexture = texture(GLOW, 0, 0, false, gl.CLAMP_TO_EDGE);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, halo?.w ?? 1, halo?.h ?? 1, 0, gl.RED, gl.UNSIGNED_BYTE, halo?.data ?? new Uint8Array(1));
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    },
    draw(f) {
      if (g.lost || !g.ready || waiting) return;
      const view = [f.width, f.height, f.time, f.gloom];
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.depthMask(true);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.disable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.blendEquation(gl.FUNC_ADD);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      const lit = any(f.lamps, 4, 3);
      if (f.gloom > 0.004 || lit) {
        const set = washP.use();
        const box = picTexture && pic ? pic.box : { left: -9, top: -9, width: 1, height: 1 };
        set("uView", view);
        set("uPic", [box.left, box.top, box.width, box.height]);
        set("uVeil", pic ? [Math.max(1, pic.veil.left), Math.max(1, pic.veil.bottom), pic.veil.lift, 1] : [1, 1, 0, 0]);
        set("uLamp", f.lamps);
        set("uWords", f.words);
        plain(washP, quad);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      if (f.ink && inkTexture && (f.shadow > 0 || any(f.glare, 4, 3) || any(f.spots, 4, 3) || any(f.cells, 4, 2))) {
        const set = letterP.use();
        set("uView", view);
        set("uInk", [f.ink.left, f.ink.top, f.ink.width, f.ink.height]);
        set("uLamp", f.glare);
        set("uSpot", f.spots);
        set("uCell", f.cells);
        set("uBar", f.bars);
        set("uBars", [f.barHalf[0], f.barHalf[1], f.shadow, 0]);
        plain(letterP, quad);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      gl.disable(gl.BLEND);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      const set = cableP.use();
      set("uView", view);
      set("uLamp", f.glare);
      for (let i = f.cables.length - 1; i >= 0; i--) {
        const c = f.cables[i];
        const mesh = meshes[c.body];
        if (!mesh) continue;
        set("uNode", c.nodes);
        set("uCable", [c.d, c.seg, c.roll, -260 * c.deep]);
        set("uLag", c.lag);
        set("uHeat", [c.hot, c.surgeAt, c.surge, f.gloom * 0.93]);
        set("uLook", [i * 0.37 + 0.1, c.deep * 0.34, 1 - 0.3 * c.deep, 0]);
        gl.bindVertexArray(mesh.vao);
        gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
      }
      gl.disable(gl.DEPTH_TEST);
      if (f.strokes.count > 0) {
        gl.enable(gl.BLEND);
        gl.blendEquation(gl.MAX);
        strokeP.use()("uView", view);
        gl.bindBuffer(gl.ARRAY_BUFFER, strokeBuffer);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, f.strokes.data, 0, f.strokes.count * (STROKE_BYTES / 4));
        gl.bindVertexArray(strokeVao);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, f.strokes.count);
        gl.blendEquation(gl.FUNC_ADD);
      }
      gl.bindVertexArray(null);
    },
    dispose() {
      stops.forEach((stop) => stop());
      g.dispose();
    },
  };
}
