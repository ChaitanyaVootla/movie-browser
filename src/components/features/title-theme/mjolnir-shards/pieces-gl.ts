/**
 * A WebGL2 host for objects drawn as several parts on one canvas: a lit shader (kit/glsl.ts) per
 * kind of part, one scissored draw per part, far ones first. The shaders compile in the
 * background (`KHR_parallel_shader_compile`), so the page never waits for them; `onReady` fires
 * when the first picture can be drawn.
 */
import { DEFAULT_LIGHT, type UniformValue } from "../kit";

export interface PieceDraw {
  /** Which shader. */
  kind: string;
  /** Box in canvas px from the top left: x, y, width, height. */
  box: readonly [number, number, number, number];
  uniforms: Record<string, UniformValue>;
}
export interface PiecesGl {
  readonly ready: boolean;
  /** `shared` = uniforms all parts take. */
  draw: (shared: Record<string, UniformValue>, pieces: readonly PieceDraw[]) => void;
  dispose: () => void;
}
interface Program {
  program: WebGLProgram;
  shaders: WebGLShader[];
  where: Map<string, WebGLUniformLocation | null>;
  /** The fixed uniforms are in (they stay with the program). */
  set: boolean;
}

const VERT = `#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}`;

/** These parts hang in the air: without the ground shadow the shader has one copy of `map` less to compile. */
const hanging = (fragment: string) => fragment.replace("if(uShadow>0.&&", "if(false&&");

export function createPiecesGl(canvas: HTMLCanvasElement, fragments: Record<string, string>, light: Record<string, UniformValue>, onReady: () => void): PiecesGl | null {
  const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: true, powerPreference: "low-power" });
  if (!gl) return null;
  const parallel = gl.getExtension("KHR_parallel_shader_compile");
  const programs = new Map<string, Program>();
  for (const [kind, fragment] of Object.entries(fragments)) {
    const program = gl.createProgram();
    if (!program) return null;
    const shaders = ([[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, hanging(fragment)]] as const).flatMap(([type, src]) => {
      const s = gl.createShader(type);
      if (!s) return [];
      gl.shaderSource(s, src);
      gl.compileShader(s);
      gl.attachShader(program, s);
      return [s];
    });
    gl.linkProgram(program);
    programs.set(kind, { program, shaders, where: new Map(), set: false });
  }
  let ready = false;
  let lost = false;
  let timer = 0;
  const poll = () => {
    const all = [...programs.values()];
    if (lost || gl.isContextLost()) return;
    if (parallel && !all.every((p) => gl.getProgramParameter(p.program, parallel.COMPLETION_STATUS_KHR))) {
      timer = window.setTimeout(poll, 60);
      return;
    }
    const bad = all.find((p) => !gl.getProgramParameter(p.program, gl.LINK_STATUS));
    if (bad) {
      if (process.env.NODE_ENV !== "production") console.error(`prop shader: ${bad.shaders.map((s) => gl.getShaderInfoLog(s) ?? "").join("\n")}`);
      return;
    }
    ready = true;
    onReady();
  };
  timer = window.setTimeout(poll, 0);
  const onLost = (e: Event) => {
    e.preventDefault();
    lost = true;
  };
  canvas.addEventListener("webglcontextlost", onLost);

  const set = (p: Program, name: string, v: UniformValue) => {
    let l = p.where.get(name);
    if (l === undefined) p.where.set(name, (l = gl.getUniformLocation(p.program, name)));
    if (!l) return;
    if (typeof v === "number") gl.uniform1f(l, v);
    else if (v.length === 2) gl.uniform2fv(l, v);
    else if (v.length === 3) gl.uniform3fv(l, v);
    else if (v.length === 4) gl.uniform4fv(l, v);
    else if (v.length === 9) gl.uniformMatrix3fv(l, false, v);
  };
  const base = { ...DEFAULT_LIGHT, ...light };
  return {
    get ready() {
      return ready && !lost;
    },
    draw(shared, pieces) {
      const [w, h] = [canvas.width, canvas.height];
      if (!ready || lost || w < 1 || h < 1) return;
      gl.viewport(0, 0, w, h);
      gl.disable(gl.SCISSOR_TEST);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.SCISSOR_TEST);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      const seen = new Set<string>();
      let current = "";
      for (const piece of pieces) {
        const p = programs.get(piece.kind);
        if (!p) continue;
        if (current !== piece.kind) gl.useProgram(p.program);
        current = piece.kind;
        if (!seen.has(piece.kind)) {
          seen.add(piece.kind);
          set(p, "uRes", [w, h]);
          if (!p.set) for (const name in base) set(p, name, base[name]);
          p.set = true;
          for (const name in shared) set(p, name, shared[name]);
        }
        const [x, y, bw, bh] = piece.box;
        gl.scissor(Math.floor(x), Math.floor(h - y - bh), Math.ceil(bw) + 1, Math.ceil(bh) + 1);
        for (const name in piece.uniforms) set(p, name, piece.uniforms[name]);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
    },
    dispose() {
      window.clearTimeout(timer);
      canvas.removeEventListener("webglcontextlost", onLost);
      for (const p of programs.values()) {
        gl.deleteProgram(p.program);
        p.shaders.forEach((s) => gl.deleteShader(s));
      }
    },
  };
}
