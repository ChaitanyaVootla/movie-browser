/** WebGL2 for this prop: programs that link off the main thread, small buffers, instanced quads. */
export type Value = number | readonly number[] | Float32Array;
export interface Program {
  readonly ready: boolean;
  use: (values: Record<string, Value>) => void;
}
export interface Surface {
  texture: WebGLTexture | null;
  frame: WebGLFramebuffer | null;
  w: number;
  h: number;
}
export interface Quads {
  /** Uploads `count` instances and draws `n` of them from `first`. */
  load: (data: Float32Array, count: number) => void;
  draw: (first: number, n: number) => void;
}
export interface Gpu {
  gl: WebGL2RenderingContext;
  program: (vertex: string, fragment: string, attributes?: readonly string[]) => Program;
  /** Bytes or a picture, first row on top; `mips` for blurred lookups. */
  picture: (source: { data: Uint8ClampedArray; w: number; h: number } | HTMLCanvasElement, mips?: boolean) => WebGLTexture | null;
  surface: (w: number, h: number, half: boolean) => Surface;
  free: (s: Surface | null) => void;
  bind: (unit: number, texture: WebGLTexture | null) => void;
  into: (s: Surface | null) => void;
  /** Four floats per attribute, one set per quad. */
  quads: (attributes: number) => Quads;
  /** `n` quads without attributes. */
  plain: (n: number) => void;
  readonly ready: boolean;
  readonly lost: boolean;
  dispose: () => void;
}

export function createGpu(canvas: HTMLCanvasElement): Gpu | null {
  const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: "low-power" });
  if (!gl || !(gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float"))) return null;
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
  const sampler = (min: number) => {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE15);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, min);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    return t;
  };

  return {
    gl,
    program(vertex, fragment, attributes = []) {
      const handle = gl.createProgram();
      for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
        const s = gl.createShader(type);
        if (!s) continue;
        gl.shaderSource(s, source);
        gl.compileShader(s);
        gl.attachShader(handle, s);
        trash.push(() => gl.deleteShader(s));
      }
      attributes.forEach((name, i) => gl.bindAttribLocation(handle, i, name));
      gl.linkProgram(handle);
      trash.push(() => gl.deleteProgram(handle));
      const where = new Map<string, { at: WebGLUniformLocation; type: number }>();
      let ready = false;
      const made: Program = {
        get ready() {
          if (ready || lost) return ready;
          if (parallel && !gl.getProgramParameter(handle, parallel.COMPLETION_STATUS_KHR)) return false;
          if (!gl.getProgramParameter(handle, gl.LINK_STATUS)) {
            if (process.env.NODE_ENV !== "production" && !gl.isContextLost()) {
              console.error(`force-lift shader: ${gl.getProgramInfoLog(handle)} ${(gl.getAttachedShaders(handle) ?? []).map((s) => gl.getShaderInfoLog(s)).join(" ")}`);
            }
            lost = true;
            return false;
          }
          const n = Number(gl.getProgramParameter(handle, gl.ACTIVE_UNIFORMS));
          for (let i = 0; i < n; i++) {
            const info = gl.getActiveUniform(handle, i);
            const at = info && gl.getUniformLocation(handle, info.name);
            if (info && at) where.set(info.name.replace("[0]", ""), { at, type: info.type });
          }
          return (ready = true);
        },
        use(values) {
          gl.useProgram(handle);
          for (const name in values) {
            const u = where.get(name);
            if (!u) continue;
            const v = values[name];
            if (typeof v === "number") {
              if (u.type === gl.FLOAT) gl.uniform1f(u.at, v);
              else gl.uniform1i(u.at, v);
            } else if (v instanceof Float32Array) gl.uniform4fv(u.at, v);
            else if (v.length === 2) gl.uniform2f(u.at, v[0], v[1]);
            else gl.uniform4f(u.at, v[0], v[1], v[2], v[3]);
          }
        },
      };
      programs.push(made);
      return made;
    },
    picture(source, mips = true) {
      const t = sampler(mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      if (source instanceof HTMLCanvasElement) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, source);
      else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, source.w, source.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(source.data.buffer, source.data.byteOffset, source.data.length));
      if (mips) gl.generateMipmap(gl.TEXTURE_2D);
      return t;
    },
    surface(w, h, half) {
      const t = sampler(gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, half ? gl.RGBA16F : gl.RGBA8, w, h, 0, gl.RGBA, half ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, null);
      const frame = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      return { texture: t, frame, w, h };
    },
    free(s) {
      if (!s) return;
      gl.deleteTexture(s.texture);
      gl.deleteFramebuffer(s.frame);
    },
    bind(unit, t) {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, t);
    },
    into(s) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, s?.frame ?? null);
      gl.viewport(0, 0, s ? s.w : canvas.width, s ? s.h : canvas.height);
    },
    quads(attributes) {
      const buffer = gl.createBuffer();
      const vao = gl.createVertexArray();
      const stride = attributes * 16;
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      for (let i = 0; i < attributes; i++) {
        gl.enableVertexAttribArray(i);
        gl.vertexAttribDivisor(i, 1);
      }
      trash.push(() => gl.deleteBuffer(buffer), () => gl.deleteVertexArray(vao));
      return {
        load(data, count) {
          gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
          gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, count * attributes * 4), gl.DYNAMIC_DRAW);
        },
        draw(first, n) {
          if (n <= 0) return;
          gl.bindVertexArray(vao);
          gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
          for (let i = 0; i < attributes; i++) gl.vertexAttribPointer(i, 4, gl.FLOAT, false, stride, first * stride + i * 16);
          gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, n);
        },
      };
    },
    plain(n) {
      gl.bindVertexArray(blank);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, n);
    },
    // Every program is asked until all are there: asking is what moves their links along.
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
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
