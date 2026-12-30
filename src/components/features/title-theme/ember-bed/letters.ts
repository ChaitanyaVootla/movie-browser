/** The title's own small canvas over the logo: its light, the snow on it, and what slides off. */
import { SPOT_PROGRAM } from "./air.glsl";
import { writeCaps } from "./caps";
import { createGpu } from "./gpu";
import type { EmberScene } from "./layout";
import { LETTERS_PROGRAM } from "./letters.glsl";
import type { Play } from "./play";
import { NOISE } from "./relief";

export const TITLE_PROGRAMS = [LETTERS_PROGRAM, SPOT_PROGRAM] as const;
/** Room round the letters: snow on top, drift at the feet, falling crumbs. */
export const MARGIN = { x: 18, top: 14, bottom: 14 };
const MOST_FALLS = 60;

export interface Letters {
  logo: (image: HTMLImageElement) => void;
  noise: (values: Float32Array) => void;
  draw: (p: Play, dpr: number) => void;
  stale: () => void;
  dispose: () => void;
}

export const titleBox = (l: EmberScene) => l.ink && { left: l.ink.left - MARGIN.x, top: l.ink.top - MARGIN.top, width: l.ink.width + MARGIN.x * 2, height: l.ink.height + MARGIN.top + MARGIN.bottom };

export function createLetters(gl: WebGL2RenderingContext, programs: readonly WebGLProgram[]): Letters {
  const g = createGpu(gl, programs);
  const bare = gl.createVertexArray();
  const logo = g.texture({ wrap: gl.CLAMP_TO_EDGE, min: gl.LINEAR_MIPMAP_LINEAR });
  const caps = g.texture({ wrap: gl.CLAMP_TO_EDGE, min: gl.NEAREST, mag: gl.NEAREST });
  const noise = g.texture({ wrap: gl.REPEAT, min: gl.LINEAR });
  g.bind(0, noise);
  g.bind(1, logo);
  g.bind(2, caps);
  programs.forEach((_, i) => {
    g.use(i);
    g.sampler("uNoise", 0);
    g.sampler("uLogo", 1);
    g.sampler("uCaps", 2);
  });
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const crumbs = g.instances(2, MOST_FALLS);
  const data = new Float32Array(MOST_FALLS * 8);
  let row = new Uint8Array(0);
  let has = 0;
  let seen = -1;
  let light = -1;
  let snowed = 0;
  let fresh = true;
  return {
    logo(image) {
      g.bind(1, logo);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      has |= 1;
      seen = -1;
    },
    noise(values) {
      g.bind(0, noise);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, NOISE, NOISE, 0, gl.RGBA, gl.FLOAT, values);
      has |= 2;
      seen = -1;
    },
    draw(p, dpr) {
      const l = p.scene;
      const box = titleBox(l);
      if (has !== 3 || !l.ink || !box) return;
      const shine = p.light.left * 0.75 + p.light.right * 0.25;
      const sliding = p.falls.length > 0 || p.heaps.some((h) => h.slide >= 0);
      const changed = Math.abs(shine - light);
      // Soft light needs few pictures; falling snow needs all of them.
      if (seen >= 0 && !sliding && (p.time - seen < 0.1 || changed < 0.035)) return;
      seen = p.time;
      light = shine;
      gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      if (sliding || fresh || p.time - snowed > 1.5) {
        [snowed, fresh] = [p.time, false];
        const w = Math.max(8, Math.round(l.ink.width));
        if (row.length !== w * 4) row = new Uint8Array(w * 4);
        writeCaps(p.heaps, w, row);
        g.bind(2, caps);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, row);
      }
      g.use(0);
      const k = l.ink.height / 53;
      g.set("uBox", box.width, box.height, dpr, Math.max(0.5, k));
      g.set("uInk", MARGIN.x, MARGIN.top, l.ink.width, l.ink.height);
      g.set("uFire", l.fire.x - box.left, l.fire.y - 38 * l.s - box.top, shine * (l.beside ? 1 : 0.8), 250 * l.s);
      g.set("uCoals", p.coals * 0.9, l.beside ? 11 * k : 6.5 * k);
      gl.bindVertexArray(bare);
      gl.disable(gl.BLEND);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      const n = Math.min(MOST_FALLS, p.falls.length);
      if (!n) return;
      for (let i = 0; i < n; i++) {
        const c = p.falls[i];
        const d = Math.hypot(c.x - l.fire.x, c.y - l.fire.y) / (150 * l.s);
        data.set([c.x - box.left, c.y - box.top, c.r, 1, 1, c.r, Math.min(0.9, (shine * 0.8) / (1 + d * d * 3)), 0], i * 8);
      }
      crumbs.write(data, n);
      g.use(1);
      g.set("uView", box.width, box.height, dpr, l.s);
      gl.enable(gl.BLEND);
      gl.bindVertexArray(crumbs.vao);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
    },
    stale() {
      fresh = true;
      seen = -1;
    },
    dispose() {
      g.dispose();
      gl.deleteVertexArray(bare);
    },
  };
}

