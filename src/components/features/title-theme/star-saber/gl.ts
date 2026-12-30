/** Small helpers over WebGL2 for the two pictures (the rock under the words, the saber over them). */
import type { Cut } from "./cuts";

/** Sets a vec4 of the program in use and leaves out what it already holds. */
export type Tell = (name: string, a: number, b?: number, c?: number, d?: number) => void;
export function tellTo(gl: WebGL2RenderingContext, program: WebGLProgram): Tell {
  const known = new Map<string, { at: WebGLUniformLocation | null; held: Float64Array }>();
  return (name, a, b = 0, c = 0, d = 0) => {
    let u = known.get(name);
    if (!u) {
      u = { at: gl.getUniformLocation(program, name), held: new Float64Array(4).fill(NaN) };
      known.set(name, u);
    }
    const { held } = u;
    if (held[0] === a && held[1] === b && held[2] === c && held[3] === d) return;
    held[0] = a;
    held[1] = b;
    held[2] = c;
    held[3] = d;
    gl.uniform4f(u.at, a, b, c, d);
  };
}

export interface Mesh {
  vao: WebGLVertexArrayObject | null;
  /** New corners; returns nothing, `count` holds how many. */
  fill: (data: Float32Array, floats: number) => void;
  count: number;
}
/** A list of corners made of vectors of these sizes. `each` = one entry per instance instead. */
export function meshOf(gl: WebGL2RenderingContext, sizes: readonly number[], each = false): Mesh {
  const vao = gl.createVertexArray();
  const buffer = gl.createBuffer();
  const all = sizes.reduce((s, n) => s + n, 0);
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  let from = 0;
  sizes.forEach((n, i) => {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, n, gl.FLOAT, false, all * 4, from * 4);
    if (each) gl.vertexAttribDivisor(i, 1);
    from += n;
  });
  gl.bindVertexArray(null);
  let room = 0;
  const mesh: Mesh = {
    vao,
    count: 0,
    fill: (data, floats) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      if (floats > room) {
        room = Math.ceil(floats * 1.5);
        gl.bufferData(gl.ARRAY_BUFFER, room * 4, gl.DYNAMIC_DRAW);
      }
      if (floats) gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, floats);
      mesh.count = floats / all;
    },
  };
  return mesh;
}

const CORNER = 8;
let [l0, r0, l1, r1] = Array.from({ length: 4 }, () => new Float32Array(CORNER));
/** Writes these lines as ribbons (`air` px wider than the melt on each side) into `out`; returns the floats used. */
export function ribbons(cuts: readonly Cut[], air: number, out: Float32Array): number {
  let o = 0;
  for (const { points } of cuts) {
    const n = points.length;
    if (n < 2) continue;
    let total = 0;
    for (let i = 1; i < n; i++) total += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
    let gone = 0;
    for (let i = 0; i < n; i++) {
      const p = points[i];
      const [a, b] = [points[Math.max(0, i - 1)], points[Math.min(n - 1, i + 1)]];
      const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const R = p.w + air;
      const [nx, ny] = [(-(b.y - a.y) / l) * R, ((b.x - a.x) / l) * R];
      if (i) gone += Math.hypot(p.x - points[i - 1].x, p.y - points[i - 1].y);
      l1.set([p.x - nx, p.y - ny, -1, p.born, p.w, 0, gone, total - gone]);
      r1.set([p.x + nx, p.y + ny, 1, p.born, p.w, 0, gone, total - gone]);
      if (i) {
        if (o + CORNER * 6 > out.length) return o;
        for (const v of [l0, r0, l1, l1, r0, r1]) {
          out.set(v, o);
          o += CORNER;
        }
      }
      [l0, l1] = [l1, l0];
      [r0, r1] = [r1, r0];
    }
  }
  return o;
}
