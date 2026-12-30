/** The few WebGL2 calls a prop with its own meshes needs, with their clean-up. Shared by corn-rows, wet-moss and hatch-light. */

export interface GlTools {
  /** The place of a uniform, asked once. */
  at(program: WebGLProgram, name: string): WebGLUniformLocation | null;
  buffer(kind: number, data: AllowSharedBufferSource | number, dynamic?: boolean): WebGLBuffer | null;
  array(): WebGLVertexArrayObject | null;
  /** `count` floats at `offset` bytes; `each` 1 = one per instance. */
  attribute(index: number, count: number, stride: number, offset: number, each?: number): void;
  texture(unit: number, options?: { mips?: boolean; repeat?: boolean }): WebGLTexture | null;
  /** A still or a logo: sRGB, with smaller copies. */
  picture(unit: number, image: ImageBitmap): void;
  /** Sets the sampler `name` of every program to `unit`. */
  samplers(programs: readonly WebGLProgram[], units: Readonly<Record<string, number>>): void;
  dispose(): void;
}

export function glTools(gl: WebGL2RenderingContext): GlTools {
  const known = new Map<WebGLProgram, Map<string, WebGLUniformLocation | null>>();
  const buffers: (WebGLBuffer | null)[] = [];
  const arrays: (WebGLVertexArrayObject | null)[] = [];
  const textures = new Map<number, WebGLTexture | null>();
  const texture: GlTools["texture"] = (unit, { mips = false, repeat = false } = {}) => {
    if (!textures.has(unit)) textures.set(unit, gl.createTexture());
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, textures.get(unit) ?? null);
    const wrap = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    return textures.get(unit) ?? null;
  };
  return {
    at(program, name) {
      const m = known.get(program) ?? new Map<string, WebGLUniformLocation | null>();
      known.set(program, m);
      if (!m.has(name)) m.set(name, gl.getUniformLocation(program, name));
      return m.get(name) ?? null;
    },
    buffer(kind, data, dynamic = false) {
      const b = gl.createBuffer();
      buffers.push(b);
      gl.bindBuffer(kind, b);
      const use = dynamic ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW;
      if (typeof data === "number") gl.bufferData(kind, data, use);
      else gl.bufferData(kind, data, use);
      return b;
    },
    array() {
      const a = gl.createVertexArray();
      arrays.push(a);
      gl.bindVertexArray(a);
      return a;
    },
    attribute(index, count, stride, offset, each = 0) {
      gl.enableVertexAttribArray(index);
      gl.vertexAttribPointer(index, count, gl.FLOAT, false, stride, offset);
      gl.vertexAttribDivisor(index, each);
    },
    texture,
    picture(unit, image) {
      texture(unit, { mips: true });
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, image);
      gl.generateMipmap(gl.TEXTURE_2D);
    },
    samplers(programs, units) {
      for (const p of programs) {
        gl.useProgram(p);
        for (const [name, unit] of Object.entries(units)) gl.uniform1i(this.at(p, name), unit);
      }
    },
    dispose() {
      buffers.forEach((b) => gl.deleteBuffer(b));
      arrays.forEach((a) => gl.deleteVertexArray(a));
      textures.forEach((t) => gl.deleteTexture(t));
    },
  };
}
