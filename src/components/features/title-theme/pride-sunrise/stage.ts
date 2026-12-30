/** WebGL2 with a few programs on one canvas. Links run off the main thread and nothing asks before they are done. */
export type Uniform = number | readonly number[] | Float32Array;

export interface Pass {
  /** Makes it current and sets uniforms: lengths 2, 3, 4; longer = a vec3 array. A name starting with "s" is a texture unit. */
  use: (uniforms: Record<string, Uniform>) => void;
}

export interface Stage {
  gl: WebGL2RenderingContext;
  pass: (vert: string, frag: string) => Pass;
  /** Straight-alpha RGBA bytes (first row on top) as a texture. */
  bytes: (data: Uint8ClampedArray, width: number, height: number, how?: "mips" | "repeat") => WebGLTexture | null;
  picture: (source: TexImageSource) => WebGLTexture | null;
  bind: (unit: number, texture: WebGLTexture | null) => void;
  /** Room for instanced quads: attribute sizes in order, all in one row of numbers. */
  strip: (sizes: readonly number[], numbers: number) => { draw: (data: Float32Array, count: number) => void };
  whenReady: (then: () => void) => void;
  readonly lost: boolean;
  dispose: () => void;
}

/** One triangle over the whole canvas. */
export const FILL_VERT = `#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}`;

export function createStage(canvas: HTMLCanvasElement): Stage | null {
  const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: true, powerPreference: "low-power" });
  if (!gl) return null;
  const parallel = gl.getExtension("KHR_parallel_shader_compile");
  const programs: { program: WebGLProgram; ok: boolean }[] = [];
  const garbage: (() => void)[] = [];
  let lost = false;
  let poll = 0;
  const onLost = (e: Event) => {
    e.preventDefault();
    lost = true;
  };
  canvas.addEventListener("webglcontextlost", onLost);

  const pass = (vert: string, frag: string): Pass => {
    const program = gl.createProgram();
    for (const [type, src] of [
      [gl.VERTEX_SHADER, vert],
      [gl.FRAGMENT_SHADER, frag],
    ] as const) {
      const s = gl.createShader(type);
      if (!s) continue;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      gl.attachShader(program, s);
      garbage.push(() => gl.deleteShader(s));
    }
    gl.linkProgram(program);
    garbage.push(() => gl.deleteProgram(program));
    programs.push({ program, ok: false });
    const where = new Map<string, WebGLUniformLocation | null>();
    return {
      use: (uniforms) => {
        gl.useProgram(program);
        for (const name in uniforms) {
          if (!where.has(name)) where.set(name, gl.getUniformLocation(program, name));
          const l = where.get(name);
          if (!l) continue;
          const v = uniforms[name];
          if (typeof v === "number") {
            if (name.startsWith("s")) gl.uniform1i(l, v);
            else gl.uniform1f(l, v);
          } else if (v.length === 2) gl.uniform2fv(l, v);
          else if (v.length === 4) gl.uniform4fv(l, v);
          else gl.uniform3fv(l, v);
        }
      },
    };
  };
  const make = (wrap: number, mips: boolean, upload: () => void) => {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    upload();
    if (mips) gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    garbage.push(() => gl.deleteTexture(t));
    return t;
  };

  return {
    gl,
    pass,
    bytes: (data, w, h, how) =>
      make(how === "repeat" ? gl.REPEAT : gl.CLAMP_TO_EDGE, how !== undefined, () => {
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
      }),
    picture: (source) =>
      make(gl.CLAMP_TO_EDGE, true, () => {
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
      }),
    bind: (unit, t) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, t);
    },
    strip: (sizes, numbers) => {
      const vao = gl.createVertexArray();
      const buffer = gl.createBuffer();
      const stride = sizes.reduce((a, b) => a + b, 0) * 4;
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, numbers * 4, gl.DYNAMIC_DRAW);
      sizes.reduce((at, size, i) => {
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, size, gl.FLOAT, false, stride, at);
        gl.vertexAttribDivisor(i, 1);
        return at + size * 4;
      }, 0);
      gl.bindVertexArray(null);
      garbage.push(() => {
        gl.deleteBuffer(buffer);
        gl.deleteVertexArray(vao);
      });
      return {
        draw: (data, count) => {
          gl.bindVertexArray(vao);
          gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
          gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, (count * stride) / 4);
          gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
          gl.bindVertexArray(null);
        },
      };
    },
    whenReady: (then) => {
      const check = () => {
        if (lost) return;
        for (const p of programs) {
          if (p.ok) continue;
          if (parallel && !gl.getProgramParameter(p.program, parallel.COMPLETION_STATUS_KHR)) {
            poll = window.setTimeout(check, 60);
            return;
          }
          if (!gl.getProgramParameter(p.program, gl.LINK_STATUS)) {
            if (process.env.NODE_ENV !== "production" && !gl.isContextLost()) {
              const logs = (gl.getAttachedShaders(p.program) ?? []).map((s) => gl.getShaderInfoLog(s)).join("\n");
              console.error(`pride-sunrise shader: ${logs || gl.getProgramInfoLog(p.program)}`);
            }
            lost = true;
            return;
          }
          p.ok = true;
        }
        then();
      };
      poll = window.setTimeout(check, 40);
    },
    get lost() {
      return lost;
    },
    dispose: () => {
      window.clearTimeout(poll);
      lost = true;
      canvas.removeEventListener("webglcontextlost", onLost);
      garbage.forEach((f) => f());
    },
  };
}
