/** Small WebGL2 programs on one canvas. They link off the main thread; nothing here waits for them. */
/** A Float32Array fills an array of vec4. */
export type Uniform = number | readonly number[] | Float32Array;
export interface Buffer2 {
  texture: WebGLTexture;
  frame: WebGLFramebuffer;
  w: number;
  h: number;
}
export interface Program {
  readonly ready: boolean;
  use: (uniforms: Record<string, Uniform>) => void;
  /** Sets a 3 x 3 matrix, column by column (after `use`). */
  turn: (name: string, m: readonly number[]) => void;
}
export interface Gpu {
  gl: WebGL2RenderingContext;
  program: (fragment: string, vertex?: string, attributes?: readonly string[]) => Program;
  /** A picture of bytes or an image, first row on top. */
  picture: (source: { w: number; h: number; data: Uint8ClampedArray } | HTMLCanvasElement, unit: number, repeat?: boolean) => WebGLTexture;
  /** A half-float buffer to draw into. */
  buffer: (w: number, h: number, mips?: boolean) => Buffer2;
  bytes: (w: number, h: number) => Buffer2;
  free: (b: Buffer2) => void;
  bind: (unit: number, texture: WebGLTexture) => void;
  into: (b: Buffer2 | null, w?: number, h?: number) => void;
  triangle: () => void;
  readonly ready: boolean;
  readonly lost: boolean;
  dispose: () => void;
}

export const FULL_VERT = `#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}`;

export function createGpu(canvas: HTMLCanvasElement): Gpu | null {
  const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: true, powerPreference: "low-power" });
  // Fire needs more room than bytes give.
  if (!gl || !(gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float"))) return null;
  // Asked before compiling: a question to the GPU process waits for the work already sent.
  const parallel = gl.getExtension("KHR_parallel_shader_compile");
  const trash: (() => void)[] = [];
  const programs: Program[] = [];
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
    for (const [type, src] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
      const s = gl.createShader(type);
      if (!s) continue;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      gl.attachShader(handle, s);
      trash.push(() => gl.deleteShader(s));
    }
    attributes.forEach((name, i) => gl.bindAttribLocation(handle, i, name));
    gl.linkProgram(handle);
    trash.push(() => gl.deleteProgram(handle));
    let ready = false;
    const where = new Map<string, { at: WebGLUniformLocation; type: number }>();
    const made: Program = {
      get ready() {
        if (ready || lost) return ready;
        if (parallel && !gl.getProgramParameter(handle, parallel.COMPLETION_STATUS_KHR)) return false;
        if (!gl.getProgramParameter(handle, gl.LINK_STATUS)) {
          if (process.env.NODE_ENV !== "production" && !gl.isContextLost()) console.error(`doof-guitar shader: ${gl.getProgramInfoLog(handle)} ${(gl.getAttachedShaders(handle) ?? []).map((s) => gl.getShaderInfoLog(s)).join(" ")}`);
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
      turn(name, m) {
        const u = where.get(name);
        if (u) gl.uniformMatrix3fv(u.at, false, m);
      },
      use(uniforms) {
        gl.useProgram(handle);
        for (const name in uniforms) {
          const u = where.get(name);
          if (!u) continue;
          const v = uniforms[name];
          if (typeof v === "number") {
            if (u.type === gl.FLOAT) gl.uniform1f(u.at, v);
            else gl.uniform1i(u.at, v);
          } else if (v instanceof Float32Array) gl.uniform4fv(u.at, v);
          else if (v.length === 2) gl.uniform2f(u.at, v[0], v[1]);
          else if (v.length === 3) gl.uniform3f(u.at, v[0], v[1], v[2]);
          else gl.uniform4f(u.at, v[0], v[1], v[2], v[3]);
        }
      },
    };
    programs.push(made);
    return made;
  };
  const texture = (min: number, wrap: number) => {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, min);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    return t;
  };
  const target = (w: number, h: number, format: number, type: number, mips: boolean, wrap: number): Buffer2 => {
    gl.activeTexture(gl.TEXTURE15);
    const t = texture(mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR, wrap);
    gl.texImage2D(gl.TEXTURE_2D, 0, format, w, h, 0, gl.RGBA, type, null);
    if (mips) gl.generateMipmap(gl.TEXTURE_2D);
    const frame = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    return { texture: t, frame, w, h };
  };

  return {
    gl,
    program,
    picture(source, unit, repeat) {
      gl.activeTexture(gl.TEXTURE0 + unit);
      const t = texture(gl.LINEAR_MIPMAP_LINEAR, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      if (source instanceof HTMLCanvasElement) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, source);
      else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, source.w, source.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, source.data);
      gl.generateMipmap(gl.TEXTURE_2D);
      return t;
    },
    buffer: (w, h, mips = false) => target(w, h, gl.RGBA16F, gl.HALF_FLOAT, mips, gl.CLAMP_TO_EDGE),
    bytes: (w, h) => target(w, h, gl.RGBA8, gl.UNSIGNED_BYTE, false, gl.REPEAT),
    free(b) {
      gl.deleteTexture(b.texture);
      gl.deleteFramebuffer(b.frame);
    },
    bind(unit, t) {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, t);
    },
    into(b, w = canvas.width, h = canvas.height) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, b ? b.frame : null);
      gl.viewport(0, 0, b ? b.w : w, b ? b.h : h);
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
