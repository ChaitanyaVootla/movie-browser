/** The wall on the graphics card: one triangle, four small textures. */
import { SHEET } from "./alphabet";
import { inFront, lightAt, outlineOf, type Stage } from "./layout";
import type { Drum } from "./drums";

export interface Renderer {
  setStage: (s: Stage, px: number) => void;
  draw: (drums: readonly Drum[], lamp: number) => void;
  dispose: () => void;
}

/** One texel of the light for so many css px. */
const COARSE = 8;

export function createRenderer(gl: WebGL2RenderingContext, program: WebGLProgram, sheet: Uint8Array): Renderer {
  const vao = gl.createVertexArray();
  const units = ["uLetters", "uDrums", "uMask", "uLight"].map((name, unit) => {
    const texture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    const filter = name === "uDrums" ? gl.NEAREST : gl.LINEAR;
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return { name, texture };
  });
  const at = (name: string) => gl.getUniformLocation(program, name);
  const [view, px, cell, eye, grid, lampAt] = ["uView", "uPx", "uCell", "uEye", "uGrid", "uLamp"].map(at);
  gl.useProgram(program);
  units.forEach((u, i) => gl.uniform1i(at(u.name), i));
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.activeTexture(gl.TEXTURE0);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, SHEET.width, SHEET.height, 0, gl.RED, gl.UNSIGNED_BYTE, sheet);
  gl.disable(gl.BLEND);
  let data = new Float32Array(0);
  let size = { cols: 0, rows: 0 };
  let stage: Stage | null = null;
  /** The half that says what a drum is has not been sent yet; it does not change while the page keeps its size. */
  let fresh = true;

  return {
    setStage(s, ratio) {
      stage = s;
      fresh = true;
      const outline = outlineOf(s);
      gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
      gl.uniform2f(view, s.width, s.height);
      gl.uniform1f(px, ratio);
      gl.uniform4f(cell, s.x, s.y, s.cw, s.rh);
      gl.uniform3f(eye, s.x + (s.above ? 4.5 : 7) * s.cw, s.y + 1.4 * s.rh, 17 * s.cw);
      gl.uniform4i(grid, s.grid.c, s.grid.r, s.grid.cols, s.grid.rows);
      // The two in front, as sharp as the sheet.
      const fine = Math.min(ratio, 2);
      const mask = document.createElement("canvas");
      [mask.width, mask.height] = [Math.round(s.width * fine), Math.round(s.height * fine)];
      const ctx = mask.getContext("2d", { willReadFrequently: true });
      if (ctx) {
        ctx.fillStyle = "#000";
        ctx.fillRect(0, 0, mask.width, mask.height);
        ctx.scale(fine, fine);
        ctx.fillStyle = "#fff";
        ctx.beginPath();
        outline.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.fill();
        gl.activeTexture(gl.TEXTURE2);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, mask);
      }
      const [w, h] = [Math.ceil(s.width / COARSE), Math.ceil(s.height / COARSE)];
      const light = new Uint8Array(w * h);
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) light[j * w + i] = Math.round(255 * lightAt(s, outline, ((i + 0.5) / w) * s.width, ((j + 0.5) / h) * s.height));
      gl.activeTexture(gl.TEXTURE3);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, w, h, 0, gl.RED, gl.UNSIGNED_BYTE, light);
      size = { cols: s.grid.cols, rows: s.grid.rows };
      data = new Float32Array(size.cols * size.rows * 8);
      gl.activeTexture(gl.TEXTURE1);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, size.cols, size.rows * 2, 0, gl.RGBA, gl.FLOAT, null);
    },
    draw(drums, lamp) {
      const half = size.cols * size.rows * 4;
      if (!stage || drums.length * 4 !== half) return;
      for (let i = 0, k = 0; i < drums.length; i++, k += 4) {
        const d = drums[i];
        data[k] = d.shown;
        data[k + 1] = d.blur;
        data[k + 2] = d.lamp;
        data[k + 3] = d.warm;
        if (!fresh) continue;
        data[half + k] = d.base;
        data[half + k + 1] = d.seed;
        data[half + k + 2] = d.colour;
        data[half + k + 3] = inFront(stage, d.c, d.r) ? 1 : 0;
      }
      gl.uniform1f(lampAt, lamp);
      gl.activeTexture(gl.TEXTURE1);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, size.cols, size.rows * (fresh ? 2 : 1), gl.RGBA, gl.FLOAT, data);
      fresh = false;
      gl.bindVertexArray(vao);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    dispose() {
      units.forEach((u) => gl.deleteTexture(u.texture));
      gl.deleteVertexArray(vao);
    },
  };
}
