/** WebGL2 host: the note (one or two sheets) and the pen, as small lit meshes. Draw only when something moved. */
import { penMesh, sheetMesh } from "./meshes";
import { PEN_FRAG, PEN_VERT, SHADE_FRAG, SHADE_VERT, SHEET_FRAG, SHEET_VERT } from "./shaders";

export interface Sheet {
  /** Which painted note (0 or 1). */
  slot: 0 | 1;
  turn: number;
  /** Lift of the free edge, ripple size, ripple phase, height over the wall. */
  bend: readonly [number, number, number, number];
  curl: readonly [number, number];
  /** How much of it is written, 0..1. */
  written: number;
  /** 1 = lit; less for the one underneath. */
  dim: number;
}
export interface Pose {
  view: readonly [number, number, number, number];
  sheets: readonly Sheet[];
  tip: readonly [number, number, number];
  tail: readonly [number, number, number];
  /** Opacity of the pen. */
  pen: number;
}
export interface NoteGl {
  draw: (pose: Pose) => void;
  setNote: (slot: 0 | 1, paper: HTMLCanvasElement, ink: HTMLCanvasElement, clock: HTMLCanvasElement) => void;
  dispose: () => void;
}
type V3 = [number, number, number];
const unit = (a: V3): V3 => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** The lamp on the wall of the still: above, a little to the right, in front. */
const KEY = unit([0.2, 0.62, 0.76]);

export function createNoteGl(canvas: HTMLCanvasElement): NoteGl | null {
  const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: true, depth: true, preserveDrawingBuffer: true, powerPreference: "low-power" });
  if (!gl) return null;
  const parallel = gl.getExtension("KHR_parallel_shader_compile");
  const build = (vert: string, frag: string) => {
    const program = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]] as const) {
      const s = gl.createShader(type);
      if (!s) continue;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      gl.attachShader(program, s);
      gl.deleteShader(s);
    }
    gl.linkProgram(program);
    const where = new Map<string, WebGLUniformLocation | null>();
    const at = (name: string) => {
      if (!where.has(name)) where.set(name, gl.getUniformLocation(program, name));
      return where.get(name) ?? null;
    };
    return { program, at };
  };
  const programs = { shade: build(SHADE_VERT, SHADE_FRAG), sheet: build(SHEET_VERT, SHEET_FRAG), pen: build(PEN_VERT, PEN_FRAG) };
  const mesh = (data: Float32Array, index: Uint16Array, sizes: readonly number[]) => {
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW);
    const stride = sizes.reduce((a, b) => a + b, 0) * 4;
    let offset = 0;
    sizes.forEach((n, i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride, offset);
      offset += n * 4;
    });
    gl.bindVertexArray(null);
    return { vao, count: index.length };
  };
  const sheet = sheetMesh(44);
  const paperMesh = mesh(sheet.data, sheet.index, [2]);
  const pen = penMesh(30);
  const penBody = mesh(pen.data, pen.index, [3, 4]);
  const textures = [0, 1].map(() => [0, 1, 2].map(() => gl.createTexture()));

  let ready = false;
  let lost = false;
  let timer = 0;
  let queued: Pose | null = null;
  const poll = () => {
    const all = Object.values(programs);
    if (lost || gl.isContextLost()) return;
    if (parallel && !all.every((p) => gl.getProgramParameter(p.program, parallel.COMPLETION_STATUS_KHR))) {
      timer = window.setTimeout(poll, 40);
      return;
    }
    const bad = all.find((p) => !gl.getProgramParameter(p.program, gl.LINK_STATUS));
    if (bad) {
      if (process.env.NODE_ENV !== "production") console.error(`post-it shader: ${(gl.getAttachedShaders(bad.program) ?? []).map((s) => gl.getShaderInfoLog(s)).join(" ")} ${gl.getProgramInfoLog(bad.program)}`);
      return;
    }
    ready = true;
    if (!queued) return;
    paint(queued);
    canvas.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 420, easing: "ease-out" });
  };
  timer = window.setTimeout(poll, 0);
  const onLost = (e: Event) => {
    e.preventDefault();
    lost = true;
  };
  canvas.addEventListener("webglcontextlost", onLost);

  function paint({ view, sheets, tip, tail, pen: shown }: Pose): void {
    if (!gl || canvas.width < 1 || canvas.height < 1) return;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const camera = (p: { at: (n: string) => WebGLUniformLocation | null }, turn: number) => {
      gl.uniform4fv(p.at("uView"), view);
      gl.uniform1f(p.at("uTurn"), turn);
      gl.uniform1f(p.at("uEye"), 6.5);
      gl.uniform3fv(p.at("uKeyDir"), KEY);
    };
    for (const s of sheets) {
      const { shade, sheet: paper } = programs;
      gl.disable(gl.DEPTH_TEST);
      gl.useProgram(shade.program);
      camera(shade, s.turn);
      gl.uniform4fv(shade.at("uBend"), s.bend);
      gl.bindVertexArray(paperMesh.vao);
      gl.drawElements(gl.TRIANGLES, paperMesh.count, gl.UNSIGNED_SHORT, 0);
      gl.enable(gl.DEPTH_TEST);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.useProgram(paper.program);
      camera(paper, s.turn);
      gl.uniform4fv(paper.at("uBend"), s.bend);
      gl.uniform2fv(paper.at("uCurl"), s.curl);
      gl.uniform1f(paper.at("uWritten"), s.written);
      gl.uniform1f(paper.at("uDim"), s.dim);
      gl.uniform1f(paper.at("uPen"), shown);
      gl.uniform3fv(paper.at("uTip"), tip);
      gl.uniform3fv(paper.at("uTail"), tail);
      ["uPaper", "uInk", "uClock"].forEach((name, i) => {
        gl.activeTexture(gl.TEXTURE0 + i);
        gl.bindTexture(gl.TEXTURE_2D, textures[s.slot][i]);
        gl.uniform1i(paper.at(name), i);
      });
      gl.drawElements(gl.TRIANGLES, paperMesh.count, gl.UNSIGNED_SHORT, 0);
    }
    if (shown > 0.01) {
      const p = programs.pen;
      const axis = unit([tail[0] - tip[0], tail[1] - tip[1], tail[2] - tip[2]]);
      const side = unit(cross(axis, [0.25, 0.2, 1]));
      const out = cross(side, axis);
      gl.useProgram(p.program);
      camera(p, sheets[sheets.length - 1]?.turn ?? 0);
      gl.uniform1f(p.at("uPen"), shown);
      gl.uniform3fv(p.at("uTip"), tip);
      gl.uniformMatrix3fv(p.at("uFrame"), false, [...side, ...axis, ...out]);
      gl.bindVertexArray(penBody.vao);
      gl.drawElements(gl.TRIANGLES, penBody.count, gl.UNSIGNED_SHORT, 0);
    }
    gl.bindVertexArray(null);
  }

  return {
    draw(pose) {
      queued = pose;
      if (ready && !lost) paint(pose);
    },
    setNote(slot, paper, ink, clock) {
      [paper, ink, clock].forEach((source, i) => {
        gl.bindTexture(gl.TEXTURE_2D, textures[slot][i]);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
        const exact = i === 2;
        if (!exact) gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, exact ? gl.NEAREST : gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, exact ? gl.NEAREST : gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      });
    },
    dispose() {
      window.clearTimeout(timer);
      lost = true;
      canvas.removeEventListener("webglcontextlost", onLost);
      for (const p of Object.values(programs)) gl.deleteProgram(p.program);
      for (const t of textures.flat()) gl.deleteTexture(t);
    },
  };
}
