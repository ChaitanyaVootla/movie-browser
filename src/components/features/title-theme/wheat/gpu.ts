/** Small WebGL2 programs on one canvas. They link off the main thread; nothing here waits for them. */
export type Uniform = number | readonly number[] | Float32Array;

export interface Program {
  readonly ready: boolean;
  /** `fixed` is only sent when it is another object than last time. */
  use: (uniforms: Record<string, Uniform>, fixed?: Record<string, Uniform>) => void;
}

export interface Target {
  texture: WebGLTexture;
  frame: WebGLFramebuffer;
  w: number;
  h: number;
}

export interface Gpu {
  gl: WebGL2RenderingContext;
  program: (fragment: string, vertex?: string, attributes?: readonly string[]) => Program;
  /** An empty texture with its filters set, bound to `unit`. */
  texture: (unit: number, kind?: number, mips?: boolean, wrap?: number) => WebGLTexture;
  target: (unit: number, w: number, h: number) => Target;
  into: (t: Target | null) => void;
  triangle: () => void;
  readonly ready: boolean;
  readonly lost: boolean;
  dispose: () => void;
}

export const FULL_VERT = `#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}`;

/** `keep`: a frame may redraw a part of the canvas only, the rest stays. */
export function createGpu(canvas: HTMLCanvasElement, keep = false): Gpu | null {
  const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: keep, powerPreference: "low-power" });
  if (!gl) return null;
  // Asked before compiling: a question to the GPU process waits for the work already sent.
  const parallel = gl.getExtension("KHR_parallel_shader_compile");
  const programs: Program[] = [];
  const trash: (() => void)[] = [];
  let lost = false;
  let linked = false;
  const onLost = (e: Event) => {
    e.preventDefault();
    lost = true;
  };
  canvas.addEventListener("webglcontextlost", onLost);
  const blank = gl.createVertexArray();

  const program = (fragment: string, vertex = FULL_VERT, attributes: readonly string[] = []): Program => {
    const handle = gl.createProgram();
    const shaders = ([[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const).map(([type, src]) => {
      const s = gl.createShader(type);
      if (s) {
        gl.shaderSource(s, src);
        gl.compileShader(s);
        gl.attachShader(handle, s);
      }
      return s;
    });
    attributes.forEach((name, i) => gl.bindAttribLocation(handle, i, name));
    gl.linkProgram(handle);
    trash.push(() => {
      gl.deleteProgram(handle);
      shaders.forEach((s) => gl.deleteShader(s));
    });
    let ready = false;
    const where = new Map<string, { at: WebGLUniformLocation; type: number }>();
    let sent: Record<string, Uniform> | undefined;
    const send = (uniforms: Record<string, Uniform>) => {
      for (const name in uniforms) {
        const u = where.get(name);
        if (!u) continue;
        const v = uniforms[name];
        if (typeof v === "number") {
          if (u.type === gl.FLOAT) gl.uniform1f(u.at, v);
          else gl.uniform1i(u.at, v);
        } else if (u.type === gl.FLOAT_VEC2) gl.uniform2fv(u.at, v);
        else if (u.type === gl.FLOAT_VEC3) gl.uniform3fv(u.at, v);
        else gl.uniform4fv(u.at, v);
      }
    };
    const made: Program = {
      get ready() {
        if (ready || lost) return ready;
        if (parallel && !gl.getProgramParameter(handle, parallel.COMPLETION_STATUS_KHR)) return false;
        if (!gl.getProgramParameter(handle, gl.LINK_STATUS)) {
          if (process.env.NODE_ENV !== "production" && !gl.isContextLost()) console.error(`wheat shader: ${gl.getProgramInfoLog(handle)} ${shaders.map((s) => s && gl.getShaderInfoLog(s)).join(" ")}`);
          lost = true;
          return false;
        }
        const n = gl.getProgramParameter(handle, gl.ACTIVE_UNIFORMS) as number;
        for (let i = 0; i < n; i++) {
          const info = gl.getActiveUniform(handle, i);
          const at = info && gl.getUniformLocation(handle, info.name);
          if (info && at) where.set(info.name.replace("[0]", ""), { at, type: info.type });
        }
        return (ready = true);
      },
      use(uniforms, fixed) {
        gl.useProgram(handle);
        if (fixed && fixed !== sent) send(fixed);
        sent = fixed ?? sent;
        send(uniforms);
      },
    };
    programs.push(made);
    return made;
  };

  const texture = (unit: number, kind: number = gl.TEXTURE_2D, mips = true, wrap: number = gl.CLAMP_TO_EDGE): WebGLTexture => {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(kind, t);
    gl.texParameteri(kind, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(kind, gl.TEXTURE_WRAP_T, wrap);
    gl.texParameteri(kind, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.texParameteri(kind, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    trash.push(() => gl.deleteTexture(t));
    return t;
  };

  return {
    gl,
    program,
    texture,
    target(unit, w, h) {
      const t = texture(unit);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      const frame = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      trash.push(() => gl.deleteFramebuffer(frame));
      return { texture: t, frame, w, h };
    },
    into(t) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, t ? t.frame : null);
      gl.viewport(0, 0, t ? t.w : canvas.width, t ? t.h : canvas.height);
    },
    triangle() {
      gl.bindVertexArray(blank);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    // Every program is asked until all are there: that is what moves their links along.
    get ready() {
      return !lost && (linked ||= programs.map((p) => p.ready).every(Boolean));
    },
    get lost() {
      return lost;
    },
    dispose() {
      lost = true;
      canvas.removeEventListener("webglcontextlost", onLost);
      trash.forEach((f) => f());
      // The canvas goes with the prop: free the context now.
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
