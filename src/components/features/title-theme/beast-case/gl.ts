/** The little WebGL2 plumbing the two canvases of this prop share: programs that link off the main thread, uniforms that are only sent when they change. */
import { createRng } from "../kit";

export type Uniform = number | readonly number[] | Float32Array;
export type Setter = (name: string, v: Uniform) => void;
export interface Program {
  raw: WebGLProgram;
  use: () => Setter;
}
export interface Gl {
  gl: WebGL2RenderingContext;
  program: (vs: string, fs: string) => Program;
  readonly ready: boolean;
  readonly lost: boolean;
  /** Call when everything is asked for: from then on it waits for the compiler. */
  go: () => void;
  dispose: () => void;
}

/** Ready-made noise: far quicker to compile than noise worked out in the shader. */
export const NOISE = `uniform sampler2D sNoise;
float noise(vec2 p){return textureLod(sNoise,(p+.5)/128.,0.).r;}
float hash(vec2 p){return textureLod(sNoise,(floor(p)+.5)/128.,0.).r;}
float fbm(vec2 p){return noise(p)*.55+noise(p*2.1+7.)*.3+noise(p*4.3+3.)*.15;}
`;
const NOISE_UNIT = 3;

const same = (a: Uniform | undefined, b: Uniform): boolean => {
  if (a === b) return typeof a === "number";
  if (typeof a !== "object" || typeof b !== "object" || a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
};

export function openGl(canvas: HTMLCanvasElement, name: string, antialias: boolean, onReady: () => void): Gl | null {
  const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias, depth: antialias, powerPreference: "low-power" });
  if (!gl) return null;
  const parallel = gl.getExtension("KHR_parallel_shader_compile");
  const programs: WebGLProgram[] = [];
  let lost = false;
  let ready = false;
  let poll = 0;

  function check(): void {
    if (lost) return;
    // Asking for the link status early would wait for the compiler on the page's own thread.
    if (parallel && programs.some((p) => !gl!.getProgramParameter(p, parallel.COMPLETION_STATUS_KHR))) {
      poll = window.setTimeout(check, 30);
      return;
    }
    for (const p of programs) {
      if (gl!.getProgramParameter(p, gl!.LINK_STATUS)) continue;
      if (process.env.NODE_ENV !== "production" && !gl!.isContextLost()) {
        const logs = (gl!.getAttachedShaders(p) ?? []).map((s) => gl!.getShaderInfoLog(s)).join("\n");
        console.error(`${name} shader: ${gl!.getProgramInfoLog(p) ?? ""}\n${logs}`);
      }
      lost = true;
      return;
    }
    ready = true;
    // Made ready now, so that the first escape does not stutter.
    for (const p of programs) gl!.useProgram(p);
    onReady();
  }
  const rnd = createRng(128);
  gl.activeTexture(gl.TEXTURE0 + NOISE_UNIT);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 128, 128, 0, gl.RED, gl.UNSIGNED_BYTE, Uint8Array.from({ length: 128 * 128 }, () => rnd() * 255.99));
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.activeTexture(gl.TEXTURE0);

  const onLost = (e: Event) => {
    e.preventDefault();
    lost = true;
    canvas.style.visibility = "hidden";
  };
  canvas.addEventListener("webglcontextlost", onLost);

  return {
    gl,
    get ready() {
      return ready;
    },
    get lost() {
      return lost;
    },
    program(vs, fs) {
      const p = gl.createProgram();
      for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
        const s = gl.createShader(type);
        if (!s) continue;
        gl.shaderSource(s, src);
        gl.compileShader(s);
        gl.attachShader(p, s);
        gl.deleteShader(s);
      }
      gl.linkProgram(p);
      programs.push(p);
      const where = new Map<string, WebGLUniformLocation | null>();
      const last = new Map<string, Uniform>();
      const set: Setter = (uniform, v) => {
        let l = where.get(uniform);
        if (l === undefined) where.set(uniform, (l = gl.getUniformLocation(p, uniform)));
        if (!l) return;
        // Whole blocks change every time: comparing and copying them costs more than sending them.
        if (typeof v !== "number" && v.length > 9) return gl.uniform4fv(l, v);
        if (same(last.get(uniform), v)) return;
        last.set(uniform, typeof v === "number" ? v : v.slice());
        if (typeof v === "number") gl.uniform1f(l, v);
        else if (v.length === 2) gl.uniform2fv(l, v);
        else if (v.length === 3) gl.uniform3fv(l, v);
        else if (v.length === 9) gl.uniformMatrix3fv(l, false, v);
        else gl.uniform4fv(l, v);
      };
      return {
        raw: p,
        use: () => {
          gl.useProgram(p);
          if (!last.has("sNoise")) {
            last.set("sNoise", NOISE_UNIT);
            gl.uniform1i(gl.getUniformLocation(p, "sNoise"), NOISE_UNIT);
          }
          return set;
        },
      };
    },
    go: () => {
      poll = window.setTimeout(check, 0);
    },
    dispose() {
      window.clearTimeout(poll);
      lost = true;
      canvas.removeEventListener("webglcontextlost", onLost);
      programs.forEach((p) => gl.deleteProgram(p));
      // Not loseContext(): React strict mode mounts twice on the same canvas.
    },
  };
}
