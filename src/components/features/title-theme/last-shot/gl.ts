/** A few small WebGL2 programs on one canvas. Links run off the main thread; nothing here waits for them. */

export type Uniform = number | readonly number[] | Float32Array;

export interface Program {
  readonly ready: boolean;
  use: (uniforms: Record<string, Uniform>) => void;
  /** The attribute's slot, fixed before linking by the order given. */
  handle: WebGLProgram;
}

export interface Gpu {
  gl: WebGL2RenderingContext;
  program: (vertex: string, fragment: string, attributes?: readonly string[]) => Program;
  /** Uploads a picture (RGBA bytes, first row on top). */
  picture: (w: number, h: number, data: Uint8ClampedArray | null, use?: "repeat" | "mips") => WebGLTexture;
  /** A repeating cube of `n` slices with mips, and a way to draw into slice `z`. */
  volume: (n: number) => { texture: WebGLTexture; slice: (z: number) => void };
  target: (w: number, h: number, texture: WebGLTexture) => WebGLFramebuffer;
  bind: (unit: number, texture: WebGLTexture, cube?: boolean) => void;
  readonly lost: boolean;
  dispose: () => void;
}

export const FULL_VERT = `#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}`;

export function createGpu(canvas: HTMLCanvasElement): Gpu | null {
  const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: true, powerPreference: "low-power" });
  if (!gl) return null;
  const parallel = gl.getExtension("KHR_parallel_shader_compile");
  let lost = false;
  const trash: (() => void)[] = [];
  const onLost = (e: Event) => {
    e.preventDefault();
    lost = true;
  };
  canvas.addEventListener("webglcontextlost", onLost);

  const program = (vertex: string, fragment: string, attributes: readonly string[] = []): Program => {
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
    const list = () => {
      const n = gl.getProgramParameter(handle, gl.ACTIVE_UNIFORMS) as number;
      for (let i = 0; i < n; i++) {
        const info = gl.getActiveUniform(handle, i);
        const at = info && gl.getUniformLocation(handle, info.name);
        if (info && at) where.set(info.name.replace("[0]", ""), { at, type: info.type });
      }
    };
    return {
      handle,
      get ready() {
        if (ready || lost) return ready;
        // Asking for the link status early would wait for the compiler on the page's main thread.
        if (parallel && !gl.getProgramParameter(handle, parallel.COMPLETION_STATUS_KHR)) return false;
        if (!gl.getProgramParameter(handle, gl.LINK_STATUS)) {
          if (process.env.NODE_ENV !== "production" && !gl.isContextLost()) console.error(`last-shot shader: ${gl.getProgramInfoLog(handle)}`);
          lost = true;
          return false;
        }
        list();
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
  };

  return {
    gl,
    program,
    picture(w, h, data, use) {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
      const wrap = use === "repeat" ? gl.REPEAT : gl.CLAMP_TO_EDGE;
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, use === "mips" ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
      if (use === "mips") gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      trash.push(() => gl.deleteTexture(t));
      return t;
    },
    volume(n) {
      const texture = gl.createTexture();
      const f = gl.createFramebuffer();
      gl.bindTexture(gl.TEXTURE_3D, texture);
      gl.texStorage3D(gl.TEXTURE_3D, Math.log2(n) + 1, gl.RGBA8, n, n, n);
      for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_3D, side, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      trash.push(() => gl.deleteTexture(texture), () => gl.deleteFramebuffer(f));
      return {
        texture,
        slice(z) {
          gl.bindFramebuffer(gl.FRAMEBUFFER, f);
          gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, texture, 0, z);
        },
      };
    },
    target(w, h, texture) {
      const f = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      trash.push(() => gl.deleteFramebuffer(f));
      return f;
    },
    bind(unit, texture, cube) {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(cube ? gl.TEXTURE_3D : gl.TEXTURE_2D, texture);
    },
    get lost() {
      return lost;
    },
    dispose() {
      lost = true;
      canvas.removeEventListener("webglcontextlost", onLost);
      trash.forEach((f) => f());
      // The canvas is ours alone and goes with the prop: free the context now.
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
