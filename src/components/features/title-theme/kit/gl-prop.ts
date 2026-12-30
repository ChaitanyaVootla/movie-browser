/**
 * WebGL2 for one lit object on a small transparent canvas (see glsl.ts). Draw
 * when something changed, not every frame: the last picture stays on screen.
 */
import { whenPainted } from "./link";

export type UniformValue = number | readonly number[];

export interface GlProp {
  /** Draws one frame. Numbers set floats; arrays of 2, 3, 4 set vectors, of 9 a mat3 (column-major). */
  draw: (uniforms: Record<string, UniformValue>) => void;
  /** False until the page is painted and the shader compiled (off the main thread): `draw` keeps the last request and it fades in when done. */
  readonly ready: boolean;
  /** True without WebGL2, after a context loss or a failed compile: hide the canvas, the page is fine without it. */
  readonly lost: boolean;
  dispose: () => void;
}

const VERT = `#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}`;

/** A plain studio: warm key from the upper left, dim cool fill, a thin rim. Override per film to match the still's light. */
export const DEFAULT_LIGHT: Record<string, UniformValue> = {
  uTime: 0,
  uRot: [1, 0, 0, 0, 1, 0, 0, 0, 1],
  uCam: 5,
  uZoom: 0.8,
  uShift: [0, 0],
  uKeyDir: normalize3([-0.55, 0.7, 0.6]),
  uKey: [1.0, 0.94, 0.86],
  uFill: [0.1, 0.12, 0.16],
  uRim: [0.35, 0.42, 0.55],
  uGround: -1,
  uShadow: 0,
  uExposure: 1,
  /** 1 = supersampled edges (at rest), 0 = one sample (while it turns: a quarter of the GPU work). */
  uFine: 1,
};

export function normalize3(v: readonly [number, number, number]): [number, number, number] {
  const l = Math.hypot(...v) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}

/** Object rotation for `uRot` from yaw (about y), pitch (about x) and roll (about z), radians. Positive yaw turns its front to the right. */
export function rotation(yaw: number, pitch = 0, roll = 0): number[] {
  const [cy, sy, cp, sp, cr, sr] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch), Math.cos(roll), Math.sin(roll)];
  // R = Rz * Rx * Ry (object to world); the shader needs world to object = transpose(R), so R's rows are its columns.
  return [
    cr * cy - sr * sp * sy, -sr * cp, cr * sy + sr * sp * cy,
    sr * cy + cr * sp * sy, cr * cp, sr * sy - cr * sp * cy,
    -cp * sy, sp, cp * cy,
  ];
}

export function createGlProp(canvas: HTMLCanvasElement, fragment: string, defaults: Record<string, UniformValue> = {}): GlProp | null {
  if (typeof WebGL2RenderingContext === "undefined") return null;
  let gl: WebGL2RenderingContext | null = null;
  let program: WebGLProgram | null = null;
  let free = () => {};
  let lost = false;
  let ready = false;
  let queued: Record<string, UniformValue> | null = null;
  let poll = 0;
  // Asking for a context while the page's first picture is still being drawn holds the page up for half a second on Windows.
  const cancel = whenPainted(() => {
    const context = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: true, powerPreference: "low-power" });
    if (context) build(context);
    else lost = true;
  });
  function build(g: WebGL2RenderingContext): void {
    // Asked before compiling: a question to the GPU process waits for the work already sent.
    const parallel = g.getExtension("KHR_parallel_shader_compile");
    const compile = (type: number, src: string) => {
      const s = g.createShader(type);
      if (!s) return null;
      g.shaderSource(s, src);
      g.compileShader(s);
      return s;
    };
    const vs = compile(g.VERTEX_SHADER, VERT);
    const fs = compile(g.FRAGMENT_SHADER, fragment);
    const p = g.createProgram();
    if (!vs || !fs || !p) {
      lost = true;
      return;
    }
    g.attachShader(p, vs);
    g.attachShader(p, fs);
    g.linkProgram(p);
    gl = g;
    program = p;
    free = () => {
      g.deleteProgram(p);
      g.deleteShader(vs);
      g.deleteShader(fs);
      // Not loseContext(): React strict mode mounts twice on the same canvas.
    };
    // Never ask for the link status before it is done: that waits for the compiler (seconds on Windows) on the page's main thread.
    const check = () => {
      poll = 0;
      if (lost) return;
      if (parallel && !g.getProgramParameter(p, parallel.COMPLETION_STATUS_KHR)) {
        poll = window.setTimeout(check, 60);
        return;
      }
      if (!g.getProgramParameter(p, g.LINK_STATUS)) {
        if (process.env.NODE_ENV !== "production" && !g.isContextLost()) console.error(`prop shader: ${g.getShaderInfoLog(fs) || g.getProgramInfoLog(p)}`);
        lost = true;
        return;
      }
      ready = true;
      if (!queued) return;
      paint(queued);
      canvas.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 420, easing: "ease-out" });
      queued = null;
    };
    poll = window.setTimeout(check, 60);
  }
  const where = new Map<string, WebGLUniformLocation | null>();
  const loc = (name: string) => {
    if (!where.has(name)) where.set(name, gl && program ? gl.getUniformLocation(program, name) : null);
    return where.get(name) ?? null;
  };
  const onLost = (e: Event) => {
    e.preventDefault();
    lost = true;
  };
  canvas.addEventListener("webglcontextlost", onLost);
  const base = { ...DEFAULT_LIGHT, ...defaults };
  function paint(uniforms: Record<string, UniformValue>): void {
    if (!gl || canvas.width < 1 || canvas.height < 1) return;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.useProgram(program);
    gl.uniform2f(loc("uRes"), canvas.width, canvas.height);
    for (const [name, v] of Object.entries({ ...base, ...uniforms })) {
      const l = loc(name);
      if (!l) continue;
      if (typeof v === "number") gl.uniform1f(l, v);
      else if (v.length === 2) gl.uniform2fv(l, v);
      else if (v.length === 3) gl.uniform3fv(l, v);
      else if (v.length === 4) gl.uniform4fv(l, v);
      else if (v.length === 9) gl.uniformMatrix3fv(l, false, v);
    }
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  return {
    get ready() {
      return ready;
    },
    get lost() {
      return lost;
    },
    draw(uniforms) {
      if (lost) return;
      if (ready) paint(uniforms);
      else queued = uniforms;
    },
    dispose() {
      cancel();
      window.clearTimeout(poll);
      lost = true;
      canvas.removeEventListener("webglcontextlost", onLost);
      free();
    },
  };
}
