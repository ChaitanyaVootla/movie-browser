/** WebGL2 with a few programs on one canvas. Links run off the main thread and nothing asks before they are done. */
export type Uniform = number | readonly number[] | Float32Array;
export type Uniforms = Record<string, Uniform>;

export interface Pass {
  /** Makes it current and sets uniforms: lengths 2, 3, 4; longer = a vec4 array. A name starting with "s" is a texture unit. */
  use: (uniforms: Uniforms) => void;
  /** Which of its pictures a baking pass draws. */
  part: (part: number) => void;
}

export interface Stage {
  gl: WebGL2RenderingContext;
  pass: (vert: string, frag: string) => Pass;
  /** Straight-alpha RGBA bytes (first row on top) as a texture. */
  bytes: (data: Uint8ClampedArray, width: number, height: number, repeat?: boolean) => WebGLTexture | null;
  picture: (source: TexImageSource) => WebGLTexture | null;
  /** Two numbers per pixel of a line, read with texelFetch; `fill` writes them again. */
  line: (size: number) => { texture: WebGLTexture | null; fill: (data: Float32Array) => void };
  /** Four soft numbers per cell of a coarse grid, read between its cells. */
  sheet: (width: number, height: number) => { texture: WebGLTexture | null; fill: (data: Float32Array) => void };
  /** Runs `draw` once for each of two textures (0 colour, 1 relief) and gives them back with mipmaps. */
  bake: (width: number, height: number, draw: (part: number) => void) => [WebGLTexture | null, WebGLTexture | null];
  bind: (unit: number, texture: WebGLTexture | null) => void;
  /** Instances that seldom change: attribute sizes in order, all in one row of numbers. */
  crowd: (sizes: readonly number[]) => { fill: (data: Float32Array) => void; draw: (vertices: number) => void };
  whenReady: (then: () => void) => void;
  readonly lost: boolean;
  dispose: () => void;
}

/** One triangle over the whole canvas. */
export const FILL_VERT = `#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}`;

export function createStage(canvas: HTMLCanvasElement): Stage | null {
  const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: false, powerPreference: "low-power" });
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
          else if (v.length === 3) gl.uniform3fv(l, v);
          else gl.uniform4fv(l, v);
        }
      },
      part: (part) => gl.uniform1i(gl.getUniformLocation(program, "uPart"), part),
    };
  };
  const texture = (wrap: number, min: number, mag: number): WebGLTexture | null => {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, min);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, mag);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    garbage.push(() => gl.deleteTexture(t));
    return t;
  };

  return {
    gl,
    pass,
    bytes: (data, w, h, repeat) => {
      const t = texture(repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE, gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
      gl.generateMipmap(gl.TEXTURE_2D);
      return t;
    },
    picture: (source) => {
      const t = texture(gl.CLAMP_TO_EDGE, gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
      gl.generateMipmap(gl.TEXTURE_2D);
      return t;
    },
    line: (size) => {
      const t = texture(gl.CLAMP_TO_EDGE, gl.NEAREST, gl.NEAREST);
      return {
        texture: t,
        fill: (data) => {
          gl.bindTexture(gl.TEXTURE_2D, t);
          gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG32F, size, 1, 0, gl.RG, gl.FLOAT, data);
        },
      };
    },
    sheet: (w, h) => {
      const t = texture(gl.CLAMP_TO_EDGE, gl.LINEAR, gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.FLOAT, null);
      return {
        texture: t,
        fill: (data) => {
          gl.bindTexture(gl.TEXTURE_2D, t);
          gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
          gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, gl.RGBA, gl.FLOAT, data);
        },
      };
    },
    bake: (w, h, draw) => {
      const pair = [0, 1].map(() => {
        const t = texture(gl.CLAMP_TO_EDGE, gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        return t;
      });
      const fb = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.viewport(0, 0, w, h);
      gl.disable(gl.BLEND);
      pair.forEach((t, i) => {
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
        draw(i);
      });
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.deleteFramebuffer(fb);
      pair.forEach((t) => {
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.generateMipmap(gl.TEXTURE_2D);
      });
      return [pair[0], pair[1]];
    },
    bind: (unit, t) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, t);
    },
    crowd: (sizes) => {
      const vao = gl.createVertexArray();
      const buffer = gl.createBuffer();
      const row = sizes.reduce((a, b) => a + b, 0);
      let count = 0;
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      sizes.reduce((at, size, i) => {
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, size, gl.FLOAT, false, row * 4, at);
        gl.vertexAttribDivisor(i, 1);
        return at + size * 4;
      }, 0);
      gl.bindVertexArray(null);
      garbage.push(() => {
        gl.deleteBuffer(buffer);
        gl.deleteVertexArray(vao);
      });
      return {
        fill: (data) => {
          count = data.length / row;
          gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
          gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
        },
        draw: (vertices) => {
          if (!count) return;
          gl.bindVertexArray(vao);
          gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, vertices, count);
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
              console.error(`round-door shader: ${logs || gl.getProgramInfoLog(p.program)}`);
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
