/** The ink's three small draws: strands and drops and letter ink into a half-float field, then one lit picture. */
import { whenLinked } from "../kit";
import { BEAD, MAX_BEADS, MAX_SEGS, SEG, type Pen } from "./pen";
import { BEAD_FRAG, BEAD_VERT, BODY_FRAG, FULL_VERT, LIGHT_FRAG, SEG_FRAG, SEG_VERT } from "./shaders";
import { BINS, GRID, type Bounds } from "./space";

export interface InkFrame {
  view: Bounds;
  time: number;
  flash: number;
  /** Ink swells towards the pointer: where (units) and how much. */
  pull: readonly [number, number, number];
  levels: Float32Array;
  pen: Pen;
}

export interface InkGl {
  readonly ready: boolean;
  /** The climb map and the letters; may come before or after the shaders. */
  picture: (field: Float32Array, logo: HTMLImageElement) => void;
  draw: (frame: InkFrame) => void;
  dispose: () => void;
}

type Uniforms = Record<string, WebGLUniformLocation>;

function uniformsOf(gl: WebGL2RenderingContext, p: WebGLProgram): Uniforms {
  const all: Uniforms = {};
  const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) as number;
  for (let i = 0; i < n; i++) {
    const info = gl.getActiveUniform(p, i);
    const at = info && gl.getUniformLocation(p, info.name);
    if (info && at) all[info.name] = at;
  }
  return all;
}

/** `changed` is called when it can draw (or draw better) than before. */
export function createInkGl(canvas: HTMLCanvasElement, changed: () => void): InkGl {
  let picture: { field: Float32Array; logo: HTMLImageElement } | null = null;
  let upload: (() => void) | null = null;
  let render: ((f: InkFrame) => void) | null = null;
  let filled = false;

  const stop = whenLinked(
    canvas,
    { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: true, powerPreference: "low-power" },
    [[SEG_VERT, SEG_FRAG], [BEAD_VERT, BEAD_FRAG], [FULL_VERT, BODY_FRAG], [FULL_VERT, LIGHT_FRAG]],
    "living-ink",
    (gl, segProgram, beadProgram, bodyProgram, lightProgram) => {
      // Drops need finer steps than bytes give, and adding up beyond 1.
      if (!gl.getExtension("EXT_color_buffer_float") && !gl.getExtension("EXT_color_buffer_half_float")) return () => undefined;
      const programs = [segProgram, beadProgram, bodyProgram, lightProgram].map((p) => ({ p, u: uniformsOf(gl, p) }));
      const [seg, bead, body, light] = programs;
      const texture = (unit: number, smooth = true) => {
        const t = gl.createTexture();
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, t);
        for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, smooth ? gl.LINEAR : gl.NEAREST], [gl.TEXTURE_MAG_FILTER, smooth ? gl.LINEAR : gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
        return t;
      };
      const [fieldTex, mapTex, levelTex, logoTex] = [0, 1, 2, 3].map((u) => texture(u));
      gl.activeTexture(gl.TEXTURE2);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, BINS, 1, 0, gl.RGBA, gl.FLOAT, null);
      const target = gl.createFramebuffer();
      const instances = (size: number, stride: number) => {
        const vao = gl.createVertexArray();
        const buffer = gl.createBuffer();
        gl.bindVertexArray(vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.bufferData(gl.ARRAY_BUFFER, size * 4, gl.DYNAMIC_DRAW);
        for (const i of [0, 1]) {
          gl.enableVertexAttribArray(i);
          gl.vertexAttribPointer(i, 3, gl.FLOAT, false, stride * 4, i * 12);
          gl.vertexAttribDivisor(i, 1);
        }
        return { vao, buffer };
      };
      const segs = instances(MAX_SEGS * SEG, SEG);
      const beads = instances(MAX_BEADS * BEAD, BEAD);
      const blank = gl.createVertexArray();
      for (const { p, u } of programs) {
        gl.useProgram(p);
        for (const [name, unit] of [["uField", 0], ["uMap", 1], ["uLevel", 2], ["uLogo", 3]] as const) if (u[name]) gl.uniform1i(u[name], unit);
      }
      let [w, h] = [0, 0];

      upload = () => {
        if (!picture) return;
        gl.activeTexture(gl.TEXTURE1);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG16F, GRID.w, GRID.h, 0, gl.RG, gl.FLOAT, picture.field);
        gl.activeTexture(gl.TEXTURE3);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture.logo);
        filled = true;
      };
      render = (f) => {
        if (!filled || canvas.width < 2 || gl.isContextLost()) return;
        if (canvas.width !== w || canvas.height !== h) {
          [w, h] = [canvas.width, canvas.height];
          gl.activeTexture(gl.TEXTURE0);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
          gl.bindFramebuffer(gl.FRAMEBUFFER, target);
          gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, fieldTex, 0);
          gl.viewport(0, 0, w, h);
        }
        const { view, pen } = f;
        const place = (u: Uniforms) => gl.uniform4f(u.uView, view.x0, view.y0, view.x1 - view.x0, view.y1 - view.y0);
        gl.activeTexture(gl.TEXTURE2);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, BINS, 1, gl.RGBA, gl.FLOAT, f.levels);

        gl.bindFramebuffer(gl.FRAMEBUFFER, target);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE);
        if (pen.segCount) {
          // The pieces of one strand overlap at their joints: the larger counts, or every joint would swell.
          gl.blendEquation(gl.MAX);
          gl.useProgram(seg.p);
          place(seg.u);
          gl.bindVertexArray(segs.vao);
          gl.bindBuffer(gl.ARRAY_BUFFER, segs.buffer);
          gl.bufferSubData(gl.ARRAY_BUFFER, 0, pen.segs, 0, pen.segCount * SEG);
          gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, pen.segCount);
        }
        gl.blendEquation(gl.FUNC_ADD);
        gl.bindVertexArray(blank);
        gl.useProgram(body.p);
        place(body.u);
        gl.uniform2f(body.u.uRes, w, h);
        gl.uniform3f(body.u.uPull, f.pull[0], f.pull[1], f.pull[2]);
        gl.uniform1f(body.u.uTime, f.time);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        if (pen.beadCount) {
          gl.useProgram(bead.p);
          place(bead.u);
          gl.bindVertexArray(beads.vao);
          gl.bindBuffer(gl.ARRAY_BUFFER, beads.buffer);
          gl.bufferSubData(gl.ARRAY_BUFFER, 0, pen.beads, 0, pen.beadCount * BEAD);
          gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, pen.beadCount);
        }
        gl.disable(gl.BLEND);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.bindVertexArray(blank);
        gl.useProgram(light.p);
        place(light.u);
        gl.uniform2f(light.u.uRes, w, h);
        gl.uniform1f(light.u.uTime, f.time);
        gl.uniform1f(light.u.uFlash, f.flash);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      };
      upload();
      changed();
      return () => {
        render = null;
        upload = null;
        [fieldTex, mapTex, levelTex, logoTex].forEach((t) => gl.deleteTexture(t));
        gl.deleteFramebuffer(target);
        for (const v of [segs, beads]) {
          gl.deleteVertexArray(v.vao);
          gl.deleteBuffer(v.buffer);
        }
        gl.deleteVertexArray(blank);
      };
    },
  );
  return {
    get ready() {
      return render !== null && filled;
    },
    picture: (field, logo) => {
      picture = { field, logo };
      upload?.();
      if (filled) changed();
    },
    draw: (f) => render?.(f),
    dispose: stop,
  };
}
