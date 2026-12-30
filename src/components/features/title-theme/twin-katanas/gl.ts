/** Small WebGL2 programs that share one canvas. Links run off the main thread and nothing here waits for them. */

export type Uniform = number | readonly number[] | Float32Array;

export interface Program {
  readonly ready: boolean;
  use: (uniforms: Record<string, Uniform>) => void;
}
export interface Attribute {
  name: string;
  size: number;
  /** 1 = one value for each instance. */
  each?: boolean;
}
/** A vertex buffer with its layout: floats, tightly packed. */
export interface Mesh {
  vao: WebGLVertexArrayObject;
  /** Uploads the first `floats` numbers of buffer `i`. */
  set: (i: number, data: Float32Array, floats?: number, at?: number) => void;
}
export interface Gpu {
  gl: WebGL2RenderingContext;
  program: (vertex: string, fragment: string, attributes: readonly string[]) => Program;
  mesh: (buffers: readonly { attributes: readonly Attribute[]; floats: number; data?: Float32Array }[]) => Mesh;
  texture: (source: TexImageSource | null, w: number, h: number, mips?: boolean) => WebGLTexture;
  replace: (t: WebGLTexture, source: TexImageSource) => void;
  bind: (unit: number, t: WebGLTexture) => void;
  readonly lost: boolean;
  dispose: () => void;
}

export function createGpu(canvas: HTMLCanvasElement, onRestore: () => void): Gpu | null {
  const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: "low-power" });
  if (!gl) return null;
  const parallel = gl.getExtension("KHR_parallel_shader_compile");
  let lost = false;
  const trash: (() => void)[] = [];
  const onLost = () => {
    lost = true;
    onRestore();
  };
  canvas.addEventListener("webglcontextlost", onLost);

  return {
    gl,
    program(vertex, fragment, attributes) {
      const handle = gl.createProgram();
      for (const [type, src] of [
        [gl.VERTEX_SHADER, vertex],
        [gl.FRAGMENT_SHADER, fragment],
      ] as const) {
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
      return {
        get ready() {
          if (ready || lost) return ready;
          if (parallel && !gl.getProgramParameter(handle, parallel.COMPLETION_STATUS_KHR)) return false;
          if (!gl.getProgramParameter(handle, gl.LINK_STATUS)) {
            if (process.env.NODE_ENV !== "production" && !gl.isContextLost()) {
              const logs = (gl.getAttachedShaders(handle) ?? []).map((s) => gl.getShaderInfoLog(s)).join("\n");
              console.error(`twin-katanas shader: ${gl.getProgramInfoLog(handle)} ${logs}`);
            }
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
        use(uniforms) {
          gl.useProgram(handle);
          for (const name in uniforms) {
            const u = where.get(name);
            if (!u) continue;
            const v = uniforms[name];
            if (typeof v === "number") {
              if (u.type === gl.FLOAT) gl.uniform1f(u.at, v);
              else gl.uniform1i(u.at, v);
            } else if (u.type === gl.FLOAT) gl.uniform1fv(u.at, v);
            else if (u.type === gl.FLOAT_VEC2) gl.uniform2fv(u.at, v);
            else if (u.type === gl.FLOAT_VEC3) gl.uniform3fv(u.at, v);
            else gl.uniform4fv(u.at, v);
          }
        },
      };
    },
    mesh(buffers) {
      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      let slot = 0;
      const made = buffers.map(({ attributes, floats, data }) => {
        const b = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, b);
        if (data) gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
        else gl.bufferData(gl.ARRAY_BUFFER, floats * 4, gl.DYNAMIC_DRAW);
        const stride = attributes.reduce((n, a) => n + a.size, 0) * 4;
        let offset = 0;
        for (const a of attributes) {
          gl.enableVertexAttribArray(slot);
          gl.vertexAttribPointer(slot, a.size, gl.FLOAT, false, stride, offset);
          if (a.each) gl.vertexAttribDivisor(slot, 1);
          offset += a.size * 4;
          slot++;
        }
        trash.push(() => gl.deleteBuffer(b));
        return b;
      });
      gl.bindVertexArray(null);
      trash.push(() => gl.deleteVertexArray(vao));
      return {
        vao,
        set(i, data, floats = data.length, at = 0) {
          gl.bindBuffer(gl.ARRAY_BUFFER, made[i]);
          gl.bufferSubData(gl.ARRAY_BUFFER, at * 4, data, at, floats);
        },
      };
    },
    texture(source, w, h, mips) {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      if (source) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, source);
      else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      if (mips) gl.generateMipmap(gl.TEXTURE_2D);
      trash.push(() => gl.deleteTexture(t));
      return t;
    },
    replace(t, source) {
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, source);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    },
    bind(unit, t) {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, t);
    },
    get lost() {
      return lost;
    },
    dispose() {
      lost = true;
      canvas.removeEventListener("webglcontextlost", onLost);
      trash.forEach((f) => f());
      // Both canvases are made by this prop and go with it: free the context now.
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
