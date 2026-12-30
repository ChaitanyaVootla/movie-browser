/** WebGL2 host for the box: every plate is an instance of one chamfered block, the light is drawn over it. */
import { bevelBox, disc, DISCS, packPart, PART_FLOATS, seams, type Mesh, type Part } from "./parts";
import { BOX_FRAG, BOX_VERT, RAY_FRAG, RAY_VERT } from "./shaders";

export interface BoxPose {
  /** Column-major rotation. */
  rot: Float32Array;
  /** Turn of the upper layer (rad) and how far it is raised. */
  twist: number;
  rise: number;
  /** Centre in canvas px and px per unit. */
  eye: readonly [number, number, number];
  leak: number;
  /** Length of the rays, in units. */
  rays: number;
  time: number;
}
export interface BoxGl {
  readonly ready: boolean;
  /** `moves` = slide u, slide v, lift for every part, then every medallion. */
  draw: (pose: BoxPose, moves: Float32Array) => void;
  dispose: () => void;
}
const GOLD = [1.0, 0.5, 0.11];
const VIOLET = [0.5, 0.16, 1.0];

export function createBoxGl(canvas: HTMLCanvasElement, cuts: HTMLCanvasElement, parts: readonly Part[], onReady: () => void): BoxGl | null {
  const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: true, depth: true, preserveDrawingBuffer: true, powerPreference: "low-power" });
  if (!gl) return null;
  const parallel = gl.getExtension("KHR_parallel_shader_compile");
  const aniso = gl.getExtension("EXT_texture_filter_anisotropic");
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
  const box = build(BOX_VERT, BOX_FRAG);
  const ray = build(RAY_VERT, RAY_FRAG);
  const buffers: (WebGLBuffer | null)[] = [];
  const attributes = (data: Float32Array | null, first: number, sizes: readonly number[], divisor: number, offset = 0) => {
    const b = gl.createBuffer();
    buffers.push(b);
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    if (data) gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    const stride = sizes.reduce((s, n) => s + n, 0) * 4;
    let o = offset;
    sizes.forEach((n, i) => {
      gl.enableVertexAttribArray(first + i);
      gl.vertexAttribPointer(first + i, n, gl.FLOAT, false, stride, o);
      gl.vertexAttribDivisor(first + i, divisor);
      o += n * 4;
    });
    return b;
  };
  const solid = (mesh: Mesh, list: readonly Part[]) => {
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    attributes(mesh.verts, 0, [3, 3, 3], 0);
    attributes(new Float32Array(list.flatMap(packPart)), 3, [3, 3, PART_FLOATS - 6], 1);
    const moves = attributes(null, 6, [3], 1);
    const index = gl.createBuffer();
    buffers.push(index);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, index);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.index, gl.STATIC_DRAW);
    return { vao, moves, count: mesh.index.length, n: list.length };
  };
  const blocks = solid(bevelBox(), parts);
  const discs = solid(disc(), DISCS);
  const lines = seams();
  const light = gl.createVertexArray();
  gl.bindVertexArray(light);
  attributes(new Float32Array(lines.flat()), 0, [4, 2], 1);
  gl.bindVertexArray(null);
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cuts);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);

  let ready = false;
  let lost = false;
  let timer = 0;
  const poll = () => {
    if (lost || gl.isContextLost()) return;
    if (parallel && ![box, ray].every((p) => gl.getProgramParameter(p.program, parallel.COMPLETION_STATUS_KHR))) {
      timer = window.setTimeout(poll, 40);
      return;
    }
    const bad = [box, ray].find((p) => !gl.getProgramParameter(p.program, gl.LINK_STATUS));
    if (bad) {
      if (process.env.NODE_ENV !== "production") console.error(`runic-box shader: ${gl.getProgramInfoLog(bad.program)}`);
      return;
    }
    for (const p of [box, ray]) {
      gl.useProgram(p.program);
      gl.uniform3fv(p.at("uGold"), GOLD);
      gl.uniform3fv(p.at("uViolet"), VIOLET);
    }
    ready = true;
    onReady();
  };
  timer = window.setTimeout(poll, 0);
  const onLost = (e: Event) => {
    e.preventDefault();
    lost = true;
  };
  canvas.addEventListener("webglcontextlost", onLost);

  return {
    get ready() {
      return ready && !lost;
    },
    draw(pose, moves) {
      const [w, h] = [canvas.width, canvas.height];
      if (!ready || lost || w < 1 || h < 1) return;
      gl.viewport(0, 0, w, h);
      gl.depthMask(true);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
      const shared = (p: typeof box) => {
        gl.useProgram(p.program);
        gl.uniformMatrix3fv(p.at("uRot"), false, pose.rot);
        gl.uniform4f(p.at("uTwist"), Math.cos(pose.twist), Math.sin(pose.twist), pose.rise, 0);
        gl.uniform3fv(p.at("uEye"), pose.eye);
        gl.uniform2f(p.at("uRes"), w, h);
        gl.uniform1f(p.at("uLeak"), pose.leak);
        gl.uniform1f(p.at("uTime"), pose.time);
      };
      shared(box);
      let from = 0;
      for (const m of [blocks, discs]) {
        gl.bindVertexArray(m.vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, m.moves);
        gl.bufferData(gl.ARRAY_BUFFER, moves.subarray(from, from + m.n * 3), gl.DYNAMIC_DRAW);
        gl.drawElementsInstanced(gl.TRIANGLES, m.count, gl.UNSIGNED_SHORT, 0, m.n);
        from += m.n * 3;
      }
      if (pose.leak > 0.02) {
        shared(ray);
        gl.uniform1f(ray.at("uLen"), pose.rays);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE);
        gl.depthMask(false);
        gl.bindVertexArray(light);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, lines.length);
      }
      gl.bindVertexArray(null);
    },
    dispose() {
      window.clearTimeout(timer);
      canvas.removeEventListener("webglcontextlost", onLost);
      gl.deleteProgram(box.program);
      gl.deleteProgram(ray.program);
      buffers.forEach((b) => gl.deleteBuffer(b));
      gl.deleteTexture(texture);
    },
  };
}
