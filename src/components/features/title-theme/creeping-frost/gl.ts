/** Everything the graphics card does for the ice, in one canvas over the title. Baked parts stay in textures; a frame redraws only the box that changed. */
import { whenLinked } from "../kit";
import { CELL, type Box } from "./cold";
import { FROND } from "./crystals";
import { GRAIN, type Crust } from "./crust";
import { BIT, PLATE } from "./debris";
import { TILE } from "./blades";
import { BIT_FS, BIT_VS, COPY_FS, FROND_FS, FROND_VS, FULL_VS, LAY_FS, PLATE_FS, PLATE_VS, RIDGE_FS, RIDGE_VS } from "./ice.glsl";
import { RIDGE, type Ridges } from "./segments";

export interface Lay {
  inkLeft: number;
  inkTop: number;
  inkWidth: number;
  inkHeight: number;
  k: number;
  ring: readonly [number, number, number, number];
  hand: readonly [number, number, number, number];
}
export interface Loose {
  plates: Float32Array;
  corners: number;
  bits: Float32Array;
  bitCount: number;
  /** Crystals broken off, written like those on the letters. */
  fronds: Float32Array;
  frondCount: number;
  time: number;
}
export interface FrostGl {
  readonly ready: boolean;
  /** Stage in px and the canvas's pixels per px. Empties everything that is drawn at that size. */
  resize: (w: number, h: number, px: number) => void;
  letters: (logo: TexImageSource, distance: Float32Array, w: number, h: number, box: readonly [number, number, number, number]) => void;
  /** The clear ice's height, and the old breaks in it. */
  crust: (c: Crust) => void;
  ferns: (ridges: Ridges, span: number) => void;
  /** Only the rows and columns of `box` (px) are sent. */
  cold: (data: Float32Array, w: number, h: number, box: Box) => void;
  crystals: (data: Float32Array, count: number, box: Box) => void;
  cracks: (ridges: Ridges, strength: number) => void;
  /** Marks polygons (plates' corners as triangles) as gone. */
  cut: (corners: Float32Array, count: number) => void;
  /** Lets cracks and cuts heal by these shares (0 to 1). */
  heal: (crack: number, cut: number) => void;
  /** The lying ice anew within a box. */
  lay: (l: Lay, box: Box) => void;
  /** Keeps the ice of a box without the metal under it, for the plates cut from it. */
  snap: (l: Lay, box: Box) => void;
  show: (l: Loose) => void;
  /** Draws nothing with everything a blow needs, so that the first blow does not wait for the graphics card. */
  warm: () => void;
  dispose: () => void;
}

type Set = (name: string, ...v: number[]) => void;
interface Program {
  use: () => Set;
}

export function createFrostGl(canvas: HTMLCanvasElement, atlas: () => Ridges, noise: Uint8Array, changed: () => void): FrostGl {
  let it: Omit<FrostGl, "ready" | "dispose"> | null = null;
  const stop = whenLinked(
    canvas,
    { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: true, powerPreference: "low-power" },
    [[RIDGE_VS, RIDGE_FS], [FROND_VS, FROND_FS], [FULL_VS, LAY_FS], [FULL_VS, COPY_FS], [PLATE_VS, PLATE_FS], [BIT_VS, BIT_FS]],
    "creeping-frost",
    (gl, ...linked) => {
      const [ridgeP, frondP, layP, copyP, plateP, bitP] = linked.map((p): Program => {
        const at = new Map<string, WebGLUniformLocation | null>();
        const set: Set = (name, ...v) => {
          if (!at.has(name)) at.set(name, gl.getUniformLocation(p, name));
          const l = at.get(name) ?? null;
          if (v.length === 1) gl.uniform1f(l, v[0]);
          else if (v.length === 2) gl.uniform2f(l, v[0], v[1]);
          else if (v.length === 3) gl.uniform3f(l, v[0], v[1], v[2]);
          else gl.uniform4f(l, v[0], v[1], v[2], v[3]);
        };
        return { use: () => (gl.useProgram(p), set) };
      });
      const [ATLAS, NOISE, LOGO, EDGE, COLD, SHEET, FROST, MASK, LIT, SNAP, CRUST, CRAZE] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
      linked.forEach((p) => {
        gl.useProgram(p);
        for (const [name, unit] of [["sAtlas", ATLAS], ["sNoise", NOISE], ["sLogo", LOGO], ["sEdge", EDGE], ["sCold", COLD], ["sSheet", SHEET], ["sFrost", FROST], ["sMask", MASK], ["sLit", LIT], ["sSnap", SNAP], ["sCrust", CRUST], ["sCraze", CRAZE]] as const) {
          const l = gl.getUniformLocation(p, name);
          if (l) gl.uniform1i(l, unit);
        }
      });
      const textures = new Map<number, WebGLTexture | null>();
      const texture = (unit: number, w: number, h: number, format: number, mips = false, wrap: number = gl.CLAMP_TO_EDGE) => {
        gl.deleteTexture(textures.get(unit) ?? null);
        const t = gl.createTexture();
        textures.set(unit, t);
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, t);
        if (w) gl.texStorage2D(gl.TEXTURE_2D, mips ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1, format, w, h);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
        return t;
      };
      const target = gl.createFramebuffer();
      const into = (unit: number | null, w: number, h: number) => {
        gl.bindFramebuffer(gl.FRAMEBUFFER, unit === null ? null : target);
        if (unit !== null) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, textures.get(unit) ?? null, 0);
        gl.viewport(0, 0, w, h);
      };
      const blank = gl.createVertexArray();
      const arrays = (parts: readonly number[], instanced: boolean) => {
        const [vao, buffer] = [gl.createVertexArray(), gl.createBuffer()];
        const stride = parts.reduce((a, b) => a + b, 0) * 4;
        gl.bindVertexArray(vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        let at = 0;
        parts.forEach((n, i) => {
          gl.enableVertexAttribArray(i);
          gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride, at);
          if (instanced) gl.vertexAttribDivisor(i, 1);
          at += n * 4;
        });
        return { vao, buffer, room: 0 };
      };
      const ridgeA = arrays([4, 4], true);
      const frondA = arrays([4, 4, 4], true);
      const looseA = arrays([4, 4, 4], true);
      const plateA = arrays([3, 2, 4], false);
      const bitA = arrays([4, 4], true);
      const fill = (a: typeof ridgeA, data: Float32Array, floats: number) => {
        gl.bindVertexArray(a.vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, a.buffer);
        if (floats > a.room) {
          a.room = Math.max(floats, data.length);
          gl.bufferData(gl.ARRAY_BUFFER, a.room * 4, gl.DYNAMIC_DRAW);
        }
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, floats);
      };
      let [w, h, px] = [1, 1, 1];
      const size = () => [Math.round(w * px), Math.round(h * px)] as const;
      const clip = (b: Box) => {
        const [W, H] = size();
        const [x0, x1] = [Math.max(0, Math.floor(b.x0 * px) - 1), Math.min(W, Math.ceil(b.x1 * px) + 1)];
        const [y0, y1] = [Math.max(0, Math.floor(b.y0 * px) - 1), Math.min(H, Math.ceil(b.y1 * px) + 1)];
        gl.enable(gl.SCISSOR_TEST);
        gl.scissor(x0, H - y1, Math.max(0, x1 - x0), Math.max(0, y1 - y0));
      };
      const blend = (on: boolean) => {
        if (on) {
          gl.enable(gl.BLEND);
          gl.blendEquation(gl.FUNC_ADD);
          gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        } else gl.disable(gl.BLEND);
      };

      /** Ridges as relief into a texture with a depth of its own: the higher ridge wins. */
      const relief = (unit: number, tw: number, th: number, sw: number, sh: number, list: Ridges, fat: number, deep: number) => {
        into(unit, tw, th);
        const depth = gl.createRenderbuffer();
        gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
        gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, tw, th);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
        blend(false);
        gl.clearColor(0.5, 0.5, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.enable(gl.DEPTH_TEST);
        gl.depthFunc(gl.LEQUAL);
        const set = ridgeP.use();
        set("uSize", sw, sh);
        set("uFat", fat);
        set("uDeep", deep);
        set("uKind", 0);
        fill(ridgeA, list.data, list.count * RIDGE);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, list.count);
        gl.disable(gl.DEPTH_TEST);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, null);
        gl.deleteRenderbuffer(depth);
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.generateMipmap(gl.TEXTURE_2D);
      };
      const [AW, AH] = [TILE.w * TILE.across, TILE.h * TILE.down];
      texture(ATLAS, AW, AH, gl.RGBA8, true);
      relief(ATLAS, AW, AH, AW, AH, atlas(), 0.8, 24);
      texture(NOISE, 128, 128, gl.RGBA8, true, gl.REPEAT);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 128, 128, gl.RGBA, gl.UNSIGNED_BYTE, noise);
      gl.generateMipmap(gl.TEXTURE_2D);
      texture(COLD, 1, 1, gl.RGBA16F);
      let [gw, gh] = [1, 1];
      let map: readonly [number, number, number, number] = [0, 0, 1, 1];
      let crusted: readonly [number, number, number, number] = [0, 0, 1, 1];
      let reach = 1;

      const lay = (l: Lay, box: Box, plain: number) => {
        const [W, H] = size();
        into(plain ? SNAP : LIT, W, H);
        clip(box);
        blend(false);
        const set = layP.use();
        set("uStage", w, h, px, l.k);
        set("uInk", l.inkLeft, l.inkTop, l.inkWidth, l.inkHeight);
        set("uMap", ...map);
        set("uCrust", ...crusted);
        set("uGrid", gw, gh);
        set("uCell", CELL);
        set("uSpan", reach);
        set("uPlain", plain);
        set("uRing", ...l.ring);
        set("uHand", ...l.hand);
        gl.bindVertexArray(blank);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.disable(gl.SCISSOR_TEST);
      };
      it = {
        resize(nw, nh, npx) {
          [w, h, px] = [nw, nh, npx];
          texture(SHEET, 1, 1, gl.RGBA8);
          const [W, H] = size();
          for (const unit of [FROST, MASK, LIT, SNAP]) {
            texture(unit, W, H, gl.RGBA8);
            into(unit, W, H);
            gl.clearColor(0, 0, 0, 0);
            gl.clear(gl.COLOR_BUFFER_BIT);
          }
        },
        letters(logo, distance, dw, dh, box) {
          texture(LOGO, 0, 0, gl.RGBA8, true);
          gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, logo);
          gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
          gl.generateMipmap(gl.TEXTURE_2D);
          texture(EDGE, dw, dh, gl.R16F);
          gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, dw, dh, gl.RED, gl.FLOAT, distance);
          map = box;
        },
        crust({ height, w: cw, h: ch, left, top, craze }) {
          texture(CRUST, cw, ch, gl.R16F);
          gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, cw, ch, gl.RED, gl.FLOAT, height);
          crusted = [left, top, cw / GRAIN, ch / GRAIN];
          const [W, H] = [Math.round(crusted[2] * px), Math.round(crusted[3] * px)];
          texture(CRAZE, W, H, gl.RGBA8);
          into(CRAZE, W, H);
          gl.clearColor(0, 0, 0, 0);
          gl.clear(gl.COLOR_BUFFER_BIT);
          gl.enable(gl.BLEND);
          gl.blendEquation(gl.MAX);
          const set = ridgeP.use();
          set("uSize", crusted[2], crusted[3]);
          set("uFat", 0);
          set("uKind", 2);
          set("uInk", 1, 1, 1, 1);
          fill(ridgeA, craze.data, craze.count * RIDGE);
          gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, craze.count);
          blend(false);
        },
        ferns(ridges, span) {
          const s = Math.min(1.6, Math.max(1.25, px));
          const [sw, sh] = [Math.round(w * s), Math.round(h * s)];
          texture(SHEET, sw, sh, gl.RGBA8, true);
          relief(SHEET, sw, sh, w, h, ridges, 0.42, 3);
          reach = span;
        },
        cold(data, cw, ch, box) {
          if (cw !== gw || ch !== gh) {
            [gw, gh] = [cw, ch];
            texture(COLD, gw, gh, gl.RGBA16F);
          }
          const [x0, y0] = [Math.max(0, Math.floor(box.x0 / CELL)), Math.max(0, Math.floor(box.y0 / CELL))];
          const [x1, y1] = [Math.min(gw, Math.ceil(box.x1 / CELL)), Math.min(gh, Math.ceil(box.y1 / CELL))];
          if (x1 <= x0 || y1 <= y0) return;
          gl.activeTexture(gl.TEXTURE0 + COLD);
          gl.pixelStorei(gl.UNPACK_ROW_LENGTH, gw);
          gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, x0);
          gl.pixelStorei(gl.UNPACK_SKIP_ROWS, y0);
          gl.texSubImage2D(gl.TEXTURE_2D, 0, x0, y0, x1 - x0, y1 - y0, gl.RGBA, gl.FLOAT, data);
          gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0);
          gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, 0);
          gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0);
        },
        crystals(data, count, box) {
          const [W, H] = size();
          into(FROST, W, H);
          clip(box);
          gl.clearColor(0, 0, 0, 0);
          gl.clear(gl.COLOR_BUFFER_BIT);
          blend(true);
          const set = frondP.use();
          set("uSize", w, h);
          set("uPx", px);
          fill(frondA, data, count * FROND);
          gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
          gl.disable(gl.SCISSOR_TEST);
        },
        cracks(ridges, strength) {
          const [W, H] = size();
          into(MASK, W, H);
          gl.enable(gl.BLEND);
          gl.blendEquation(gl.MAX);
          const set = ridgeP.use();
          set("uSize", w, h);
          set("uFat", 0.62 / px);
          set("uKind", 1);
          set("uInk", 0, strength, 0, 0);
          fill(ridgeA, ridges.data, ridges.count * RIDGE);
          gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, ridges.count);
          blend(false);
        },
        cut(corners, count) {
          const [W, H] = size();
          into(MASK, W, H);
          gl.enable(gl.BLEND);
          gl.blendEquation(gl.MAX);
          const set = plateP.use();
          set("uSize", w, h);
          set("uShift", 0, 0, 0);
          set("uKind", 2);
          fill(plateA, corners, count * PLATE);
          gl.drawArrays(gl.TRIANGLES, 0, count);
          blend(false);
        },
        heal(crack, cut) {
          const [W, H] = size();
          into(MASK, W, H);
          gl.enable(gl.BLEND);
          gl.blendEquation(gl.FUNC_REVERSE_SUBTRACT);
          gl.blendFunc(gl.ONE, gl.ONE);
          const set = ridgeP.use();
          set("uSize", 1, 1);
          set("uFat", 0);
          set("uKind", 1);
          set("uInk", cut, crack, 0, 1);
          // One ridge so wide that its flat middle covers the stage.
          fill(ridgeA, WIDE, RIDGE);
          gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 1);
          blend(false);
        },
        warm() {
          const [W, H] = size();
          const none = new Float32Array(3 * PLATE);
          for (const unit of [null, MASK]) {
            into(unit, W, H);
            blend(true);
            if (unit) gl.blendEquation(gl.MAX);
            plateP.use()("uSize", w, h);
            fill(plateA, none, none.length);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
          }
          into(null, W, H);
          blend(true);
          for (const [p, a, floats] of [[frondP, looseA, FROND], [bitP, bitA, BIT]] as const) {
            p.use()("uSize", w, h);
            fill(a, new Float32Array(floats), floats);
            gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 1);
          }
          blend(false);
        },
        lay: (l, box) => lay(l, box, 0),
        snap: (l, box) => lay(l, box, 1),
        show(l) {
          const [W, H] = size();
          into(null, W, H);
          blend(false);
          copyP.use();
          gl.bindVertexArray(blank);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
          blend(true);
          if (l.corners) {
            const set = plateP.use();
            set("uSize", w, h);
            fill(plateA, l.plates, l.corners * PLATE);
            set("uKind", 1);
            set("uShift", -0.16, 0.2, 16);
            gl.drawArrays(gl.TRIANGLES, 0, l.corners);
            set("uKind", 0);
            set("uShift", 0, 0, 0);
            gl.drawArrays(gl.TRIANGLES, 0, l.corners);
          }
          if (l.frondCount) {
            const set = frondP.use();
            set("uSize", w, h);
            set("uPx", px);
            fill(looseA, l.fronds, l.frondCount * FROND);
            gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, l.frondCount);
          }
          if (l.bitCount) {
            const set = bitP.use();
            set("uSize", w, h);
            set("uPx", px);
            set("uTime", l.time);
            fill(bitA, l.bits, l.bitCount * BIT);
            gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, l.bitCount);
          }
          blend(false);
        },
      };
      changed();
      return () => {
        it = null;
        textures.forEach((t) => gl.deleteTexture(t));
        gl.deleteFramebuffer(target);
        for (const a of [ridgeA, frondA, looseA, plateA, bitA]) {
          gl.deleteVertexArray(a.vao);
          gl.deleteBuffer(a.buffer);
        }
        gl.deleteVertexArray(blank);
      };
    },
  );
  const call =
    <K extends keyof Omit<FrostGl, "ready" | "dispose">>(name: K) =>
    (...args: Parameters<FrostGl[K]>): void => {
      const f = it?.[name] as ((...a: Parameters<FrostGl[K]>) => void) | undefined;
      f?.(...args);
    };
  return {
    get ready() {
      return it !== null;
    },
    resize: call("resize"),
    letters: call("letters"),
    crust: call("crust"),
    ferns: call("ferns"),
    cold: call("cold"),
    crystals: call("crystals"),
    cracks: call("cracks"),
    cut: call("cut"),
    heal: call("heal"),
    lay: call("lay"),
    snap: call("snap"),
    show: call("show"),
    warm: call("warm"),
    dispose: stop,
  };
}
/** Across the whole unit square, many times its size: only its flat middle shows. */
const WIDE = new Float32Array([-9, 0.5, 10, 0.5, 40, 40, 0, 0]);
