/** WebGL2 plumbing for the two canvases of this prop. Programs link off the main thread; nothing here waits for them. */
export type Uniform = number | readonly number[] | Float32Array;

export interface Program {
  readonly ready: boolean;
  /** Begins to compile. After the canvas has its size: a resize waits for all the work sent before it. */
  start: () => void;
  /** Makes it current and sets these uniforms (numbers, vectors, a mat4). Integers for samplers and ints. */
  use: (uniforms?: Record<string, Uniform>) => void;
}
export interface Gpu {
  gl: WebGL2RenderingContext;
  program: (vertex: string, fragment: string) => Program;
  readonly lost: boolean;
  /** Runs on dispose, before the context goes. */
  onDispose: (f: () => void) => void;
  dispose: () => void;
}

export function createGpu(canvas: HTMLCanvasElement, options: WebGLContextAttributes): Gpu | null {
  const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, stencil: false, powerPreference: "low-power", ...options });
  if (!gl) return null;
  // Asked before compiling: a question to the GPU process waits for the work already sent.
  const parallel = gl.getExtension("KHR_parallel_shader_compile");
  let lost = false;
  const trash: (() => void)[] = [];
  const onLost = (e: Event) => {
    e.preventDefault();
    lost = true;
  };
  canvas.addEventListener("webglcontextlost", onLost);
  return {
    gl,
    program(vertex, fragment) {
      const handle = gl.createProgram();
      let shaders: (WebGLShader | null)[] = [];
      trash.push(() => {
        gl.deleteProgram(handle);
        shaders.forEach((s) => gl.deleteShader(s));
      });
      let ready = false;
      const where = new Map<string, { at: WebGLUniformLocation; type: number; last?: number | number[] }>();
      return {
        start() {
          if (shaders.length || lost) return;
          shaders = [gl.VERTEX_SHADER, gl.FRAGMENT_SHADER].map((type, i) => {
            const s = gl.createShader(type);
            if (!s) return null;
            gl.shaderSource(s, i ? fragment : vertex);
            gl.compileShader(s);
            gl.attachShader(handle, s);
            return s;
          });
          gl.linkProgram(handle);
        },
        get ready() {
          if (ready || lost || !shaders.length) return ready && !lost;
          if (parallel && !gl.getProgramParameter(handle, parallel.COMPLETION_STATUS_KHR)) return false;
          if (!gl.getProgramParameter(handle, gl.LINK_STATUS)) {
            if (process.env.NODE_ENV !== "production" && !gl.isContextLost()) console.error(`iron-chain shader: ${shaders.map((s) => s && gl.getShaderInfoLog(s)).join(" ")} ${gl.getProgramInfoLog(handle)}`);
            lost = true;
            return false;
          }
          const n = gl.getProgramParameter(handle, gl.ACTIVE_UNIFORMS) as number;
          for (let i = 0; i < n; i++) {
            const info = gl.getActiveUniform(handle, i);
            const at = info && gl.getUniformLocation(handle, info.name);
            if (info && at) where.set(info.name, { at, type: info.type });
          }
          ready = true;
          return true;
        },
        use(uniforms) {
          gl.useProgram(handle);
          for (const name in uniforms) {
            const u = where.get(name);
            const v = uniforms[name];
            if (!u) continue;
            // What it already holds is not sent again.
            if (typeof v === "number") {
              if (u.last === v) continue;
              u.last = v;
              if (u.type === gl.FLOAT) gl.uniform1f(u.at, v);
              else gl.uniform1i(u.at, v);
              continue;
            }
            const had = u.last;
            if (v.length < 5) {
              if (typeof had === "object" && v.every((x, i) => x === had[i])) continue;
              u.last = [...v];
            }
            if (v.length === 2) gl.uniform2fv(u.at, v);
            else if (v.length === 3) gl.uniform3fv(u.at, v);
            else if (v.length === 4) gl.uniform4fv(u.at, v);
            else gl.uniformMatrix4fv(u.at, false, v);
          }
        },
      };
    },
    get lost() {
      return lost;
    },
    onDispose: (f) => trash.push(f),
    dispose() {
      canvas.removeEventListener("webglcontextlost", onLost);
      if (!lost) trash.forEach((f) => f());
      lost = true;
    },
  };
}

export function pictureTexture(gl: WebGL2RenderingContext, source: TexImageSource, mips: boolean): WebGLTexture {
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
  if (mips) gl.generateMipmap(gl.TEXTURE_2D);
  return t;
}
