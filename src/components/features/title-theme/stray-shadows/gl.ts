/** Small helpers for the two stages: uniforms by name, textures on fixed units, targets. */
export interface Tools {
  use: (i: number) => void;
  set: (name: string, ...v: number[]) => void;
  list: (name: string, v: Float32Array) => void;
  unit: (name: string, unit: number) => void;
  texture: (unit: number, min: number, mag: number) => WebGLTexture;
  bind: (unit: number, t: WebGLTexture) => void;
  target: (t: WebGLTexture) => WebGLFramebuffer;
  buffer: (data: AllowSharedBufferSource | number, usage: number) => WebGLBuffer;
  array: () => WebGLVertexArrayObject;
  attribute: (i: number, size: number, stride: number, offset: number, each: number) => void;
  dispose: () => void;
}

export function toolsFor(gl: WebGL2RenderingContext, programs: readonly WebGLProgram[]): Tools {
  const where = programs.map(() => new Map<string, WebGLUniformLocation | null>());
  let now = -1;
  const loc = (name: string) => {
    const known = where[now].get(name);
    if (known !== undefined) return known;
    const l = gl.getUniformLocation(programs[now], name);
    where[now].set(name, l);
    return l;
  };
  const free: (() => void)[] = [];
  const bind = (unit: number, t: WebGLTexture) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, t);
  };
  return {
    use(i) {
      if (now !== i) gl.useProgram(programs[i]);
      now = i;
    },
    set(name, ...v) {
      const l = loc(name);
      if (!l) return;
      if (v.length === 1) gl.uniform1f(l, v[0]);
      else if (v.length === 2) gl.uniform2f(l, v[0], v[1]);
      else if (v.length === 3) gl.uniform3f(l, v[0], v[1], v[2]);
      else gl.uniform4f(l, v[0], v[1], v[2], v[3]);
    },
    list: (name, v) => gl.uniform4fv(loc(`${name}[0]`), v),
    unit: (name, unit) => gl.uniform1i(loc(name), unit),
    texture(unit, min, mag) {
      const t = gl.createTexture();
      free.push(() => gl.deleteTexture(t));
      bind(unit, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, min);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, mag);
      return t;
    },
    bind,
    target(t) {
      const f = gl.createFramebuffer();
      free.push(() => gl.deleteFramebuffer(f));
      gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      return f;
    },
    buffer(data, usage) {
      const b = gl.createBuffer();
      free.push(() => gl.deleteBuffer(b));
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      if (typeof data === "number") gl.bufferData(gl.ARRAY_BUFFER, data, usage);
      else gl.bufferData(gl.ARRAY_BUFFER, data, usage);
      return b;
    },
    array() {
      const a = gl.createVertexArray();
      free.push(() => gl.deleteVertexArray(a));
      gl.bindVertexArray(a);
      return a;
    },
    attribute(i, size, stride, offset, each) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, size, gl.FLOAT, false, stride * 4, offset * 4);
      gl.vertexAttribDivisor(i, each);
    },
    dispose: () => free.forEach((f) => f()),
  };
}
