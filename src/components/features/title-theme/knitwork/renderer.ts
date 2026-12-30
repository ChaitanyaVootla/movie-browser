/** Draws the wool. Paints the loops once into an atlas and the sky once per layout; then every loop is one instance. Knows the play, changes nothing in it. */
import { createRng } from "../kit/rng";
import type { Fibre, Play } from "./play";
import { FOOT, type Stage } from "./stage";
import { HIGH, WIDE, type Piece } from "./stitches";
import { NODES, pageY, type Thread } from "./thread";
import { BLOB, CELL, COLUMNS, FUZZ, LINES, LOOP_FLOATS, OPEN, PARTS, STITCH } from "./wool.glsl";

/** Thickness of the loose yarn (radius, units). */
const YARN = 1.5;
const ROPES = 4;
const EXTRA = 24;

export interface Renderer {
  /** Paints the evening of this page and hands it over as a picture (valid until the next draw). */
  sky: (s: Stage, dpr: number, base: readonly [number, number, number]) => HTMLCanvasElement;
  setView: (s: Stage, scale: number) => void;
  draw: (play: Play) => void;
  dispose: () => void;
}

/** What never changes about the loops of a letter: how each differs a little, and its borders. */
interface Fixed {
  first: number;
  /** x, y, width, shade, cell of every stitch's own small difference. */
  jit: Float32Array;
  up: { of: number; x: number; y: number; ux: number; uy: number; top: boolean }[];
  fuzz: { x: number; y: number; nx: number; ny: number; of: number; cell: number; long: number }[];
}

export function countOf(p: Piece): number {
  return p.count + p.rim.length * 2 + borderOf(p);
}
const borderOf = (p: Piece): number => p.border.reduce((a, b) => a + (b & 1) + (b >> 1), 0);

export function createRenderer(gl: WebGL2RenderingContext, programs: readonly WebGLProgram[], still: HTMLImageElement, pieces: readonly Piece[]): Renderer {
  const [sky, bake, loop, yarn, ball] = programs;
  const canvas = gl.canvas as HTMLCanvasElement;
  const at = (p: WebGLProgram) => {
    const known = new Map<string, WebGLUniformLocation | null>();
    return (name: string) => {
      if (!known.has(name)) known.set(name, gl.getUniformLocation(p, name));
      return known.get(name) ?? null;
    };
  };
  const [ofSky, ofBake, ofLoop, ofYarn, ofBall] = [at(sky), at(bake), at(loop), at(yarn), at(ball)];
  const textures: WebGLTexture[] = [];
  const texture = (unit: number, min: number, mag: number): WebGLTexture => {
    const t = gl.createTexture() as WebGLTexture;
    textures.push(t);
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, min);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, mag);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  };
  texture(0, gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, still);
  gl.generateMipmap(gl.TEXTURE_2D);

  const [aw, ah] = [CELL.px * COLUMNS, CELL.py * LINES];
  const atlas = texture(1, gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, aw, ah, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  const frame = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, atlas, 0);
  const empty = gl.createVertexArray();
  gl.bindVertexArray(empty);
  gl.disable(gl.BLEND);
  gl.viewport(0, 0, aw, ah);
  gl.useProgram(bake);
  gl.uniform2f(ofBake("uCell"), CELL.px, CELL.py);
  gl.uniform4f(ofBake("uSize"), CELL.wide, CELL.high, CELL.lift, 1);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.deleteFramebuffer(frame);
  gl.generateMipmap(gl.TEXTURE_2D);

  texture(2, gl.NEAREST, gl.NEAREST);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, NODES, ROPES, 0, gl.RGBA, gl.FLOAT, null);
  const nodes = new Float32Array(NODES * 4);

  // One list of loops: first the shade on the ground of every stitch, then letter after letter, then what flies.
  const stitches = pieces.reduce((a, p) => a + p.count, 0);
  const fixed: Fixed[] = [];
  let next = stitches;
  pieces.forEach((p, k) => {
    fixed.push(fixedOf(p, k, next));
    next += countOf(p);
  });
  const most = next + EXTRA;
  const data = new Float32Array(most * LOOP_FLOATS);
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  const list = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, list);
  gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
  for (const k of [0, 1, 2]) {
    gl.enableVertexAttribArray(k);
    gl.vertexAttribPointer(k, 4, gl.FLOAT, false, LOOP_FLOATS * 4, k * 16);
    gl.vertexAttribDivisor(k, 1);
  }
  gl.bindVertexArray(null);

  let view: readonly [number, number, number, number] = [1, 0, 0, HIGH];
  let fresh = true;

  const put = (i: number, fx: number, fy: number, x: number, y: number, wide: number, nx: number, ny: number, shade: number, tint: number, cell: number, alpha: number, open: number) => {
    const o = i * LOOP_FLOATS;
    data[o] = fx;
    data[o + 1] = fy;
    data[o + 2] = x;
    data[o + 3] = y;
    data[o + 4] = wide;
    data[o + 5] = nx;
    data[o + 6] = ny;
    data[o + 7] = shade;
    data[o + 8] = tint;
    data[o + 9] = cell;
    data[o + 10] = alpha;
    data[o + 11] = open;
  };

  /** Writes one letter as it is now. */
  const fill = (play: Play, k: number) => {
    const p = pieces[k];
    const { jit, up, fuzz, first } = fixed[k];
    const o = play.from[k];
    const { h, open, tint } = play;
    const pose = play.poses[k].s;
    const [cx, low] = [(p.letter.left + p.letter.right) / 2, p.letter.bottom];
    // Pressed together it grows wide; puffed up it grows tall and stands out.
    const [sx, sy] = [1 - pose * 0.42, 1 + pose];
    const px = (x: number) => cx + (x - cx) * sx;
    const py = (y: number) => low + (y - low) * sy;
    let n = first;
    // The edge: loops that lean over it, tucked in while the wool is whole, open when it is gone.
    p.rim.forEach((r, j) => {
      const gone = open[o + r.of];
      const inside = 1.5 - 0.7 * gone;
      const long = 2.05 + 1.0 * gone + 0.25 * Math.sin(j * 2.3);
      const [x, y] = [px(r.x - r.nx * inside), py(r.y - r.ny * inside)];
      put(n++, x, y, x + r.nx * long + 0.35 * Math.sin(j * 5.1), y + r.ny * long, 0.86 + 0.2 * gone, r.nx * 0.62, -r.ny * 0.62, 0.72 + 0.16 * gone, tint[o + r.of], OPEN.first + (j % 2), 0.95 - 0.2 * gone, 1);
    });
    // The stitches, from the foot up: each comes out of the one below it.
    for (let r = p.rows - 1; r >= 0; r--) {
      for (let i = p.starts[r]; i < p.starts[r + 1]; i++) {
        const g = open[o + i];
        const a = p.links[i * 4];
        const b = p.links[i * 4 + 1];
        const c = p.links[i * 4 + 2];
        const d = p.links[i * 4 + 3];
        const own = h[o + i];
        const gx = (b < 0 ? own * 0.5 : h[o + b]) - (a < 0 ? own * 0.5 : h[o + a]);
        const gy = (d < 0 ? own * 0.5 : h[o + d]) - (c < 0 ? own * 0.5 : h[o + c]);
        const bare = c >= 0 ? open[o + c] : 0;
        const j = i * 4;
        const sway = jit[j] - gx * 0.34;
        const rise = jit[j + 1] - gy * 0.34;
        // Coming undone it is pulled up and out of the loop below, and thins to the thread.
        const x0 = px(p.fx[i]) + sway * 0.6;
        const y0 = py(p.fy[i]) + rise - 1.6 * g;
        const x1 = px(p.x[i]) + sway + (g ? 1.3 * g * Math.sin(i * 1.7) : 0);
        const y1 = py(p.y[i]) + rise * 0.7 - 2.2 * g - 0.35 * bare;
        const deepIn = Math.min(0, own) * 0.045;
        put(
          n++, x0, y0, x1, y1,
          (p.wide[i] / WIDE) * sx * (1.03 + jit[j + 2]) * (1 + own * 0.012) * (1 - 0.35 * g),
          p.nx[i] - gx * 0.30, -p.ny[i] + gy * 0.30,
          (0.80 + 0.22 * p.crown[i] + jit[j + 3]) * (1 + deepIn), tint[o + i],
          g > 0.3 || bare > 0.6 ? OPEN.first + (i % OPEN.many) : STITCH.first + ((i * 7 + r * 3) % STITCH.many),
          1 - g * g, 0.66 + 0.34 * p.crown[i] + deepIn
        );
      }
    }
    // Cast off above, cast on below.
    for (const b of up) {
      const i = o + b.of;
      const g = open[i];
      const [x, y] = [px(b.x) + jit[b.of * 4], py(b.y)];
      const [tx, ty] = [-b.uy * p.wide[b.of] * 0.55, b.ux * p.wide[b.of] * 0.55];
      put(n++, x - tx, y - ty, x + tx, y + ty, 0.74, b.ux * 0.45, -b.uy * 0.45, b.top ? 1.02 : 0.86, tint[i], STITCH.first + (b.of % STITCH.many), 1 - g, 1);
    }
    const { wind } = play;
    for (const f of fuzz) {
      const off = (f.x - wind.x) ** 2 + (f.y - wind.y) ** 2;
      const near = off < 2500 ? Math.exp(-off / 420) * 1.3 : 0;
      const ux = f.nx + wind.vx * near;
      const uy = f.ny + wind.vy * near;
      const x = px(f.x);
      const y = py(f.y);
      put(n++, x, y, x + ux * f.long, y + uy * f.long, 0.8, f.nx * 0.7, -f.ny * 0.7, 1.35, tint[o + f.of], f.cell, 0.78 * (1 - 0.6 * open[o + f.of]), 1);
    }
    // Its shade on the ground and on the air behind: soft, down to the left.
    for (let i = 0; i < p.count; i++) {
      const y = py(p.y[i]);
      put(o + i, px(p.x[i]) - 4.2, y + 12.5, px(p.x[i]) - 4.2, y - 2.5, 3.1, 0, 0, 1, -1, BLOB, 0.17 * (1 - open[o + i]), 1);
    }
  };
  const extras = (play: Play): number => {
    let n = next;
    const b = play.ball;
    if (b) put(n++, b.x - 7, FOOT + 11, b.x - 7, FOOT + 11 - b.r * 0.42, 4.4, 0, 0, 1, -1, BLOB, 0.8 * b.alpha, 1);
    play.fibres.slice(0, EXTRA - 2).forEach((f: Fibre) => {
      const a = Math.min(1, f.t * 8) * Math.max(0, 1 - Math.max(0, f.t - 0.7) / 0.9);
      const [s, c] = [Math.sin(f.a) * f.size * HIGH, Math.cos(f.a) * f.size * HIGH];
      put(n++, f.x, f.y, f.x + s, f.y - c, 0.7 * f.size, 0.3, 0.4, 1.2, f.tint, FUZZ.first + (Math.floor(f.size * 97) % FUZZ.many), 0.75 * a, 1);
    });
    return n - next;
  };
  const bindLoops = () => {
    gl.useProgram(loop);
    gl.bindVertexArray(vao);
    gl.uniform1i(ofLoop("uAtlas"), 1);
    gl.uniform4f(ofLoop("uView"), ...view);
    gl.uniform2f(ofLoop("uCanvas"), canvas.width, canvas.height);
  };
  const drawLoops = (first: number, count: number) => {
    if (count <= 0) return;
    gl.bindBuffer(gl.ARRAY_BUFFER, list);
    for (const k of [0, 1, 2]) gl.vertexAttribPointer(k, 4, gl.FLOAT, false, LOOP_FLOATS * 4, first * LOOP_FLOATS * 4 + k * 16);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
  };
  const rope = (t: Thread, row: number, shadow: number) => {
    gl.uniform4f(ofYarn("uRope"), row, t.n, 3.2, YARN);
    gl.uniform1f(ofYarn("uShadow"), shadow);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, ((t.n - 1) * PARTS + 1) * 2);
  };

  return {
    sky: (s, dpr, base) => {
      canvas.width = Math.round(s.width * dpr);
      canvas.height = Math.round(s.height * dpr);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.disable(gl.BLEND);
      gl.useProgram(sky);
      gl.bindVertexArray(empty);
      gl.uniform1i(ofSky("uStill"), 0);
      gl.uniform2f(ofSky("uSize"), s.width, s.height);
      gl.uniform1f(ofSky("uDpr"), dpr);
      gl.uniform3f(ofSky("uPhoto"), s.photo.left, s.photo.top, s.photo.scale);
      gl.uniform4f(ofSky("uDusk"), s.dusk.from, s.dusk.to, s.dusk.low, s.dusk.high);
      gl.uniform4f(ofSky("uQuiet"), s.quiet.left, s.quiet.top, s.quiet.right, s.foot);
      gl.uniform3f(ofSky("uBase"), ...base);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      return canvas;
    },
    setView: (s, scale) => {
      view = [s.u * scale, s.left * scale, s.top * scale, HIGH];
      fresh = true;
    },
    draw: (play) => {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.bindBuffer(gl.ARRAY_BUFFER, list);
      const send = (first: number, count: number) => gl.bufferSubData(gl.ARRAY_BUFFER, first * LOOP_FLOATS * 4, data, first * LOOP_FLOATS, count * LOOP_FLOATS);
      const warm = fresh;
      pieces.forEach((p, k) => {
        if (!play.dirty[k] && !fresh) return;
        fill(play, k);
        play.dirty[k] = false;
        send(play.from[k], p.count);
        send(fixed[k].first, countOf(p));
      });
      fresh = false;
      const more = extras(play);
      if (more) send(next, more);

      const ropes = play.runs.map((r) => r.thread).filter((t) => t.n > 1).slice(0, ROPES);
      gl.activeTexture(gl.TEXTURE2);
      ropes.forEach((t, row) => {
        for (let i = 0; i < t.n; i++) {
          // Drawn a little rounder than it is reckoned: thick wool does not kink.
          const [a, b, c, d] = i > 1 && i < t.n - 2 ? [i - 2, i - 1, i + 1, i + 2] : [i, i, i, i];
          const soft = (v: Float32Array) => (v[a] + v[d]) * 0.09 + (v[b] + v[c]) * 0.25 + v[i] * 0.32;
          const h = soft(t.h);
          nodes[i * 4] = soft(t.x);
          nodes[i * 4 + 1] = pageY(h, soft(t.d));
          nodes[i * 4 + 2] = h;
          nodes[i * 4 + 3] = t.tint[i];
        }
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, row, t.n, 1, gl.RGBA, gl.FLOAT, nodes);
      });
      const bindYarn = () => {
        gl.useProgram(yarn);
        gl.bindVertexArray(empty);
        gl.uniform1i(ofYarn("uNodes"), 2);
        gl.uniform4f(ofYarn("uView"), ...view);
        gl.uniform2f(ofYarn("uCanvas"), canvas.width, canvas.height);
      };
      if (ropes.length) {
        bindYarn();
        ropes.forEach((t, row) => rope(t, row, 1));
      }
      bindLoops();
      drawLoops(0, next);
      drawLoops(next, more);
      if (ropes.length) {
        bindYarn();
        ropes.forEach((t, row) => rope(t, row, 0));
      }
      // The ball's shader is used once at the start, unseen, so that the third go does not wait for it.
      const b = play.ball ?? (warm ? { x: 0, r: 1, turn: 0, flat: 0, alpha: 0, bumped: 0, t: 0 } : null);
      if (!b) return;
      const [s, c] = [Math.sin(b.turn), Math.cos(b.turn)];
      gl.useProgram(ball);
      gl.bindVertexArray(empty);
      gl.uniform4f(ofBall("uView"), ...view);
      gl.uniform2f(ofBall("uCanvas"), canvas.width, canvas.height);
      gl.uniform4f(ofBall("uBall"), b.x, FOOT + 4 - b.r, b.r, b.flat);
      gl.uniformMatrix3fv(ofBall("uTurn"), false, [c, -s, 0, s, c, 0, 0, 0, 1]);
      gl.uniform1f(ofBall("uYarn"), YARN);
      gl.uniform1f(ofBall("uAlpha"), b.alpha);
      // Under the green lies what the title is knitted from next: it comes out as the ball unrolls.
      gl.uniform1f(ofBall("uNew"), b.bumped ? Math.min(1, (b.t - b.bumped) / 0.5) : 0);
      gl.uniform1f(ofBall("uTime"), 1);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
    dispose: () => {
      textures.forEach((t) => gl.deleteTexture(t));
      gl.deleteBuffer(list);
      gl.deleteVertexArray(vao);
      gl.deleteVertexArray(empty);
    },
  };
}

/** Every loop is a little different, the same every time. */
function fixedOf(p: Piece, k: number, first: number): Fixed {
  const rng = createRng(77 + k * 131);
  const jit = new Float32Array(p.count * 4);
  for (let i = 0; i < p.count; i++) jit.set([(rng() - 0.5) * 0.42, (rng() - 0.5) * 0.4, (rng() - 0.5) * 0.13, (rng() - 0.5) * 0.17], i * 4);
  const up: Fixed["up"] = [];
  for (let i = 0; i < p.count; i++) {
    for (const top of [true, false]) {
      if (!(p.border[i] & (top ? 1 : 2))) continue;
      const side = p.nx[i];
      const [ux, uy] = [side * 0.7, top ? -1 : 1];
      const n = Math.hypot(ux, uy);
      up.push({ of: i, x: (top ? p.x[i] : p.fx[i]) - (ux / n) * 1.1, y: (top ? p.y[i] : p.fy[i]) - (uy / n) * 1.3, ux: ux / n, uy: uy / n, top });
    }
  }
  const fuzz = p.rim.map((r, j) => {
    return { x: r.x + r.nx * 0.5, y: r.y + r.ny * 0.5, nx: r.nx, ny: r.ny, of: r.of, cell: FUZZ.first + (j % FUZZ.many), long: 2.4 + rng() * 2.6 };
  });
  return { first, jit, up, fuzz };
}
