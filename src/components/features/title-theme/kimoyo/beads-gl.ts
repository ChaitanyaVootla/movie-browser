/** WebGL2 host for the bracelet: all beads and glows in one instanced draw, the sand in another. */
import { GRAIN_FLOATS, JOINTS, type Joint } from "./cat";
import { BEAD_FRAG, BEAD_VERT, SAND_FRAG, SAND_VERT } from "./shaders";

export const ITEM_FLOATS = 12;
export interface Lights {
  key: readonly number[];
  keyDir: readonly number[];
  fill: readonly number[];
  rim: readonly number[];
  glow: readonly number[];
}
export interface Sand {
  t: number;
  end: number;
  from: readonly [number, number];
  /** Where the hips are, the scale of the cat, and px per CSS px. */
  at: readonly [number, number, number, number];
  pose: readonly Joint[];
}
export interface BeadsGl {
  readonly ready: boolean;
  /** `items` holds `n` things of ITEM_FLOATS each, far ones first, in canvas px. */
  draw: (items: Float32Array, n: number, lamp: readonly number[], sand: Sand | null) => void;
  dispose: () => void;
}

export function createBeadsGl(canvas: HTMLCanvasElement, marks: HTMLCanvasElement, grains: Float32Array, lights: Lights, onReady: () => void): BeadsGl | null {
  const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: true, powerPreference: "low-power" });
  if (!gl) return null;
  const parallel = gl.getExtension("KHR_parallel_shader_compile");
  const build = (vert: string, frag: string) => {
    const program = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]] as const) {
      const s = gl.createShader(type);
      if (!s) continue;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      gl.attachShader(program, s);
      gl.deleteShader(s);
    }
    gl.linkProgram(program);
    const where = new Map<string, WebGLUniformLocation | null>();
    return {
      program,
      at: (name: string) => {
        if (!where.has(name)) where.set(name, gl.getUniformLocation(program, name));
        return where.get(name) ?? null;
      },
    };
  };
  const beads = build(BEAD_VERT, BEAD_FRAG);
  const sand = build(SAND_VERT, SAND_FRAG);
  const buffer = (data: Float32Array | null, sizes: readonly number[], divisor: number) => {
    const vao = gl.createVertexArray();
    const b = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    if (data) gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    const stride = sizes.reduce((s, n) => s + n, 0) * 4;
    let offset = 0;
    sizes.forEach((n, i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride, offset);
      gl.vertexAttribDivisor(i, divisor);
      offset += n * 4;
    });
    return { vao, b };
  };
  const items = buffer(null, [4, 4, 4], 1);
  const dust = buffer(grains, [4, 2], 0);
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, marks);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);

  let ready = false;
  let lost = false;
  let timer = 0;
  const poll = () => {
    if (lost || gl.isContextLost()) return;
    if (parallel && ![beads, sand].every((p) => gl.getProgramParameter(p.program, parallel.COMPLETION_STATUS_KHR))) {
      timer = window.setTimeout(poll, 40);
      return;
    }
    const bad = [beads, sand].find((p) => !gl.getProgramParameter(p.program, gl.LINK_STATUS));
    if (bad) {
      if (process.env.NODE_ENV !== "production") console.error(`kimoyo shader: ${(gl.getAttachedShaders(bad.program) ?? []).map((s) => gl.getShaderInfoLog(s)).join(" ")} ${gl.getProgramInfoLog(bad.program)}`);
      return;
    }
    gl.useProgram(beads.program);
    gl.uniform3fv(beads.at("uKeyDir"), lights.keyDir);
    gl.uniform3fv(beads.at("uKey"), lights.key);
    gl.uniform3fv(beads.at("uFill"), lights.fill);
    gl.uniform3fv(beads.at("uRim"), lights.rim);
    gl.uniform3fv(beads.at("uGlow"), lights.glow);
    gl.useProgram(sand.program);
    gl.uniform3fv(sand.at("uGlow"), lights.glow);
    ready = true;
    onReady();
  };
  timer = window.setTimeout(poll, 0);
  const onLost = (e: Event) => {
    e.preventDefault();
    lost = true;
  };
  canvas.addEventListener("webglcontextlost", onLost);
  const joints = new Float32Array(JOINTS * 3);
  const count = grains.length / GRAIN_FLOATS;

  return {
    get ready() {
      return ready && !lost;
    },
    draw(data, n, lamp, s) {
      const [w, h] = [canvas.width, canvas.height];
      if (!ready || lost || w < 1 || h < 1) return;
      gl.viewport(0, 0, w, h);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(beads.program);
      gl.uniform2f(beads.at("uRes"), w, h);
      gl.uniform4fv(beads.at("uLamp"), lamp);
      gl.bindVertexArray(items.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, items.b);
      gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, n * ITEM_FLOATS), gl.DYNAMIC_DRAW);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
      if (s) {
        s.pose.forEach((j, i) => joints.set(j, i * 3));
        gl.useProgram(sand.program);
        gl.uniform2f(sand.at("uRes"), w, h);
        gl.uniform2fv(sand.at("uFrom"), s.from);
        gl.uniform4fv(sand.at("uFig"), s.at);
        gl.uniform1f(sand.at("uT"), s.t);
        gl.uniform1f(sand.at("uEnd"), s.end);
        gl.uniform3fv(sand.at("uJoint"), joints);
        gl.bindVertexArray(dust.vao);
        gl.drawArrays(gl.POINTS, 0, count);
      }
      gl.bindVertexArray(null);
    },
    dispose() {
      window.clearTimeout(timer);
      canvas.removeEventListener("webglcontextlost", onLost);
      gl.deleteProgram(beads.program);
      gl.deleteProgram(sand.program);
      gl.deleteBuffer(items.b);
      gl.deleteBuffer(dust.b);
      gl.deleteTexture(texture);
    },
  };
}
