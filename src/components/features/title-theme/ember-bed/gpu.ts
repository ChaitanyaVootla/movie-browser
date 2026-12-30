/** The little of WebGL2 that the stages here share: uniforms by name, textures, targets, buffers, and one teardown. */

export interface Gpu {
  readonly gl: WebGL2RenderingContext;
  use: (program: number) => void;
  /** 1, 2, 3 or 4 floats for the program in use; a name it does not have is skipped. */
  set: (name: string, a: number, b?: number, c?: number, d?: number) => void;
  list: (name: string, values: Float32Array) => void;
  sampler: (name: string, unit: number) => void;
  texture: (o: { wrap: number; min: number; mag?: number }) => WebGLTexture;
  bind: (unit: number, texture: WebGLTexture) => void;
  target: (texture: WebGLTexture) => WebGLFramebuffer;
  /** An instanced quad: a vertex array whose attributes (4 floats each, from location 0) advance per instance. */
  instances: (attributes: number, most: number) => { vao: WebGLVertexArrayObject; write: (data: Float32Array, count: number) => void };
  dispose: () => void;
}

interface Known {
  at: WebGLUniformLocation | null;
  a: number;
  b: number;
  c: number;
  d: number;
}

export function createGpu(gl: WebGL2RenderingContext, programs: readonly WebGLProgram[]): Gpu {
  const names = programs.map(() => new Map<string, Known>());
  const textures: WebGLTexture[] = [];
  const targets: WebGLFramebuffer[] = [];
  const buffers: WebGLBuffer[] = [];
  const arrays: WebGLVertexArrayObject[] = [];
  let now = -1;
  let active = -1;
  const known = (name: string): Known => {
    let k = names[now].get(name);
    if (!k) names[now].set(name, (k = { at: gl.getUniformLocation(programs[now], name), a: NaN, b: NaN, c: NaN, d: NaN }));
    return k;
  };
  const unit = (n: number) => {
    if (active !== n) gl.activeTexture(gl.TEXTURE0 + n);
    active = n;
  };
  return {
    gl,
    bind(n, texture) {
      unit(n);
      gl.bindTexture(gl.TEXTURE_2D, texture);
    },
    use(i) {
      if (now === i) return;
      now = i;
      gl.useProgram(programs[i]);
    },
    // Every call to the GPU's process costs more than this comparison.
    set(name, a, b = NaN, c = NaN, d = NaN) {
      const k = known(name);
      if (!k.at || (Object.is(k.a, a) && Object.is(k.b, b) && Object.is(k.c, c) && Object.is(k.d, d))) return;
      k.a = a;
      k.b = b;
      k.c = c;
      k.d = d;
      if (Number.isNaN(b)) gl.uniform1f(k.at, a);
      else if (Number.isNaN(c)) gl.uniform2f(k.at, a, b);
      else if (Number.isNaN(d)) gl.uniform3f(k.at, a, b, c);
      else gl.uniform4f(k.at, a, b, c, d);
    },
    list(name, values) {
      const l = known(name).at;
      if (l) gl.uniform4fv(l, values);
    },
    sampler(name, n) {
      const l = known(name).at;
      if (l) gl.uniform1i(l, n);
    },
    texture({ wrap, min, mag = gl.LINEAR }) {
      const t = gl.createTexture();
      textures.push(t);
      unit(15);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, min);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, mag);
      return t;
    },
    target(texture) {
      const f = gl.createFramebuffer();
      targets.push(f);
      gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      return f;
    },
    instances(attributes, most) {
      const vao = gl.createVertexArray();
      const buffer = gl.createBuffer();
      arrays.push(vao);
      buffers.push(buffer);
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, most * attributes * 16, gl.DYNAMIC_DRAW);
      for (let i = 0; i < attributes; i++) {
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, 4, gl.FLOAT, false, attributes * 16, i * 16);
        gl.vertexAttribDivisor(i, 1);
      }
      gl.bindVertexArray(null);
      return {
        vao,
        write(data, count) {
          gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
          gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, count * attributes * 4);
        },
      };
    },
    dispose() {
      textures.forEach((t) => gl.deleteTexture(t));
      targets.forEach((f) => gl.deleteFramebuffer(f));
      buffers.forEach((b) => gl.deleteBuffer(b));
      arrays.forEach((a) => gl.deleteVertexArray(a));
    },
  };
}
