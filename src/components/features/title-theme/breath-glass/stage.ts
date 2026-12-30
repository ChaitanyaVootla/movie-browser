/** The pane on the graphics card: the mist field, the glass over the picture, the drops. Knows nothing of time or of what comes next. */
import { readPixels, whenLinked } from "../kit";
import { AT_ONCE, DRYING, frontOf, type Breath } from "./breath";
import type { GlassScene, Keep } from "./layout";
import { DROP_FRAG, DROP_VERT, FULL_VERT, GLASS_FRAG, MIST_FRAG, TILE_FRAG, WIPE_FRAG, WIPE_VERT } from "./shaders";
import type { RainNow } from "./story";
import type { Drop } from "./water";

type Value = number | readonly number[];

/** A wiped way for the field: radius, how soft its edge ramps (px), how much of a trace it leaves. */
export interface Wipe {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  r: number;
  ramp: number;
  trace: number;
  /** 0..1: how much mist there was to wipe. */
  open: number;
}

export interface Area {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface Stage {
  /** New layout: sizes, and what the glass keeps clear. Empties the pane when its size changed. */
  fit: (scene: GlassScene, keep: Keep, width: number, height: number, base: readonly number[]) => void;
  /** Moves the mist on by `dt` seconds. */
  mist: (dt: number, breaths: readonly Breath[], rain: RainNow, clock: number, fade: number) => void;
  wipe: (ways: readonly Wipe[]) => void;
  /** Draws the pane, or only a part of it. */
  draw: (drops: readonly Drop[], rain: RainNow, clock: number, area: Area | null) => void;
  /** Dry glass with its resting mist, no traces. */
  reset: () => void;
}

const UNIT = { uState: 0, uKeep: 1, uPhoto: 2, uSoft: 3, uTile: 4, uFine: 5 } as const;
const MAX_WAYS = 128;
const MAX_DROPS = 480;
const NOBODY = [0, 0, 1, 0] as const;

/** Makes the pane on `canvas` once its programs are linked; `ready` gets it then. Returns how to take it down. */
export function createStage(canvas: HTMLCanvasElement, photo: HTMLImageElement, ready: (stage: Stage) => void): () => void {
  return whenLinked(
    canvas,
    { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: true, powerPreference: "low-power" },
    [[FULL_VERT, TILE_FRAG], [FULL_VERT, MIST_FRAG], [WIPE_VERT, WIPE_FRAG], [FULL_VERT, GLASS_FRAG], [DROP_VERT, DROP_FRAG]],
    "breath-glass",
    (gl, tile, mist, wipe, glass, drop) => {
      if (!(gl.getExtension("EXT_color_buffer_half_float") || gl.getExtension("EXT_color_buffer_float"))) return () => undefined;
      const stop = build(gl, canvas, photo, { tile, mist, wipe, glass, drop }, ready);
      return stop;
    }
  );
}

function build(gl: WebGL2RenderingContext, canvas: HTMLCanvasElement, photo: HTMLImageElement, programs: Record<"tile" | "mist" | "wipe" | "glass" | "drop", WebGLProgram>, ready: (stage: Stage) => void): () => void {
  const places = new Map<WebGLProgram, Map<string, WebGLUniformLocation | null>>();
  const set = (p: WebGLProgram, values: Record<string, Value>) => {
    gl.useProgram(p);
    let where = places.get(p);
    if (!where) places.set(p, (where = new Map()));
    for (const name in values) {
      let at = where.get(name);
      if (at === undefined) where.set(name, (at = gl.getUniformLocation(p, name)));
      if (!at) continue;
      const v = values[name];
      if (typeof v === "number") {
        if (name in UNIT) gl.uniform1i(at, v);
        else gl.uniform1f(at, v);
      } else if (v.length === 2) gl.uniform2f(at, v[0], v[1]);
      else if (v.length === 3) gl.uniform3f(at, v[0], v[1], v[2]);
      else gl.uniform4f(at, v[0], v[1], v[2], v[3]);
    }
  };
  const texture = (unit: number, wrap: number, min: number = gl.LINEAR) => {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, min);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    return t;
  };
  const target = (unit: number, w: number, h: number, format: number, type: number, wrap: number) => {
    const t = texture(unit, wrap);
    gl.texImage2D(gl.TEXTURE_2D, 0, format, w, h, 0, gl.RGBA, type, null);
    const frame = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    return { t, frame };
  };
  const bare = gl.createVertexArray();
  const triangle = () => {
    gl.bindVertexArray(bare);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const instances = (count: number) => {
    const vao = gl.createVertexArray();
    const vbo = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, count * 32, gl.DYNAMIC_DRAW);
    for (let i = 0; i < 2; i++) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16);
      gl.vertexAttribDivisor(i, 1);
    }
    gl.bindVertexArray(null);
    return { vao, vbo, data: new Float32Array(count * 8) };
  };
  const ways = instances(MAX_WAYS);
  const beads = instances(MAX_DROPS);
  const send = (set: typeof ways, count: number) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, set.vbo);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, set.data, 0, count * 8);
    gl.bindVertexArray(set.vao);
  };

  // The picture outside, sharp (with small copies for the lenses) and as the mist hands it on.
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  const sharp = texture(UNIT.uPhoto, gl.CLAMP_TO_EDGE, gl.LINEAR_MIPMAP_LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, photo);
  gl.generateMipmap(gl.TEXTURE_2D);
  const soft = texture(UNIT.uSoft, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, SOFT[0], SOFT[1], 0, gl.RGBA, gl.UNSIGNED_BYTE, softCopy(photo));
  const keepTexture = texture(UNIT.uKeep, gl.CLAMP_TO_EDGE);

  let field: { t: WebGLTexture | null; frame: WebGLFramebuffer | null }[] = [];
  let scatter: ReturnType<typeof target>[] = [];
  let scatterFor = 0;
  let size: readonly [number, number] = [0, 0];
  let cells: readonly [number, number] = [1, 1];
  let ratio = 1;
  let warm = false;

  const drawTiles = (phone: boolean) => {
    if (scatterFor === ratio) return;
    scatterFor = ratio;
    for (const t of scatter) {
      gl.deleteTexture(t.t);
      gl.deleteFramebuffer(t.frame);
    }
    scatter = [UNIT.uFine, UNIT.uTile].map((unit, i) => {
      const made = target(unit, 1024, 1024, gl.RGBA8, gl.UNSIGNED_BYTE, gl.REPEAT);
      gl.viewport(0, 0, 1024, 1024);
      set(programs.tile, { uRatio: ratio, uFat: i * (phone ? 1.4 : 1) });
      triangle();
      return made;
    });
  };

  const stage: Stage = {
    fit(s, keep, width, height, base) {
      ratio = width / s.w;
      gl.disable(gl.BLEND);
      drawTiles(s.phone);
      gl.activeTexture(gl.TEXTURE0 + UNIT.uKeep);
      gl.bindTexture(gl.TEXTURE_2D, keepTexture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, keep.w, keep.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, keep.data);
      if (size[0] !== s.w || size[1] !== s.h) {
        size = [s.w, s.h];
        const cell = Math.max(s.phone ? 1.9 : 2.3, s.w / 620);
        cells = [Math.ceil(s.w / cell), Math.ceil(s.h / cell)];
        for (const f of field) {
          gl.deleteTexture(f.t);
          gl.deleteFramebuffer(f.frame);
        }
        field = [0, 1].map(() => target(UNIT.uState, cells[0], cells[1], gl.RGBA16F, gl.HALF_FLOAT, gl.CLAMP_TO_EDGE));
      }
      const shared = {
        ...UNIT, uSize: size, uRatio: ratio, uBase: base, uView: [s.view.x, s.view.y, s.view.w, s.view.h], uEdge: [...s.dawn, ...s.dusk],
        uTop: s.phone ? [30, 1] : [64, 0.22], uEnd: s.end, uRes: [width, height],
      };
      set(programs.glass, shared);
      set(programs.drop, shared);
      set(programs.mist, { ...UNIT, uSize: size, uDry: DRYING });
      set(programs.wipe, { uSize: size });
      warm = false;
    },
    mist(dt, breaths, rain, clock, fade) {
      if (!field.length) return;
      const [from, to] = field;
      const now = breaths.filter((b) => b.age > 0 && b.age < b.rise + 0.6).slice(-AT_ONCE);
      const a = (i: number) => (now[i] ? [now[i].x, now[i].y, now[i].r, frontOf(now[i])] : NOBODY);
      const b = (i: number) => (now[i] ? [now[i].force, now[i].seed, now[i].age < now[i].rise ? 1 : 0, 0] : NOBODY);
      gl.disable(gl.BLEND);
      gl.disable(gl.SCISSOR_TEST);
      gl.bindFramebuffer(gl.FRAMEBUFFER, to.frame);
      gl.viewport(0, 0, cells[0], cells[1]);
      gl.activeTexture(gl.TEXTURE0 + UNIT.uState);
      gl.bindTexture(gl.TEXTURE_2D, from.t);
      set(programs.mist, { uDt: dt, uAge: fade, uLive: rain.live, uA0: a(0), uA1: a(1), uA2: a(2), uB0: b(0), uB1: b(1), uB2: b(2), uSheet: [rain.front, rain.tongue, rain.film, clock] });
      triangle();
      field = [to, from];
    },
    wipe(list) {
      if (!field.length || list.length === 0) return;
      gl.bindFramebuffer(gl.FRAMEBUFFER, field[0].frame);
      gl.viewport(0, 0, cells[0], cells[1]);
      gl.disable(gl.SCISSOR_TEST);
      gl.enable(gl.BLEND);
      for (let k = 0; k < list.length; k += MAX_WAYS) {
        const part = list.slice(k, k + MAX_WAYS);
        part.forEach((w, i) => ways.data.set([w.x0, w.y0, w.x1, w.y1, w.r, w.ramp, w.trace, w.open], i * 8));
        send(ways, part.length);
        // Beads go where it passes.
        gl.colorMask(false, false, false, true);
        gl.blendEquation(gl.FUNC_ADD);
        gl.blendFunc(gl.ZERO, gl.ONE_MINUS_SRC_ALPHA);
        set(programs.wipe, { uWhat: 0 });
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, part.length);
        // The widest wipe counts, also where ways cross.
        gl.colorMask(false, true, true, false);
        gl.blendEquation(gl.MAX);
        set(programs.wipe, { uWhat: 1 });
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, part.length);
      }
      gl.colorMask(true, true, true, true);
      gl.blendEquation(gl.FUNC_ADD);
      gl.disable(gl.BLEND);
    },
    draw(drops, rain, clock, area) {
      if (!field.length || canvas.width < 2) return;
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, canvas.width, canvas.height);
      if (area && warm) {
        const [kx, ky] = [canvas.width / size[0], canvas.height / size[1]];
        const x = Math.max(0, Math.floor(area.x0 * kx));
        const y = Math.max(0, Math.floor((size[1] - area.y1) * ky));
        gl.enable(gl.SCISSOR_TEST);
        gl.scissor(x, y, Math.max(1, Math.ceil(area.x1 * kx) - x), Math.max(1, Math.ceil((size[1] - area.y0) * ky) - y));
      } else gl.disable(gl.SCISSOR_TEST);
      warm = true;
      gl.disable(gl.BLEND);
      gl.activeTexture(gl.TEXTURE0 + UNIT.uState);
      gl.bindTexture(gl.TEXTURE_2D, field[0].t);
      set(programs.glass, { uDeep: rain.deep, uSheet: [rain.front, rain.tongue, rain.film, clock] });
      triangle();
      const n = Math.min(drops.length, MAX_DROPS);
      if (n > 0) {
        for (let i = 0; i < n; i++) {
          const d = drops[i];
          const at = i * 8;
          beads.data[at] = d.x;
          beads.data[at + 1] = d.y;
          beads.data[at + 2] = d.r;
          beads.data[at + 3] = d.stretch;
          beads.data[at + 4] = d.seed;
          beads.data[at + 5] = d.vy > 6 ? Math.max(-1, Math.min(1, d.vx / Math.max(30, d.vy))) : 0;
        }
        send(beads, n);
        gl.enable(gl.BLEND);
        gl.blendEquation(gl.FUNC_ADD);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        set(programs.drop, { uDeep: rain.deep });
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
        gl.disable(gl.BLEND);
      }
      gl.disable(gl.SCISSOR_TEST);
    },
    reset() {
      gl.disable(gl.SCISSOR_TEST);
      gl.clearColor(0, 0, 0, 0);
      for (const f of field) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, f.frame);
        gl.clear(gl.COLOR_BUFFER_BIT);
      }
    },
  };
  ready(stage);
  return () => {
    for (const t of [sharp, soft, keepTexture, ...scatter.map((t) => t.t), ...field.map((f) => f.t)]) gl.deleteTexture(t);
    for (const f of [...scatter, ...field].map((x) => x.frame)) gl.deleteFramebuffer(f);
    for (const s of [ways, beads]) {
      gl.deleteBuffer(s.vbo);
      gl.deleteVertexArray(s.vao);
    }
    gl.deleteVertexArray(bare);
  };
}

const SOFT = [160, 90] as const;

/** The picture as light through mist: grey, and blurred by about 2% of its width. */
function softCopy(photo: HTMLImageElement): Uint8Array {
  const [w, h] = SOFT;
  const px = readPixels(photo, w, h);
  const out = new Uint8Array(w * h * 4).fill(140);
  if (!px) return out;
  let a = new Float32Array(w * h);
  for (let i = 0; i < a.length; i++) a[i] = 0.299 * px[i * 4] + 0.587 * px[i * 4 + 1] + 0.114 * px[i * 4 + 2];
  for (let pass = 0; pass < 2; pass++) for (const [dx, dy] of [[1, 0], [0, 1]]) a = boxBlur(a, w, h, dx, dy, 2);
  for (let i = 0; i < a.length; i++) out.fill(a[i], i * 4, i * 4 + 3);
  return out;
}

/** Mean of 2r+1 neighbours along one axis, edges held. */
export function boxBlur(a: Float32Array, w: number, h: number, dx: number, dy: number, r: number): Float32Array<ArrayBuffer> {
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let sum = 0;
      for (let k = -r; k <= r; k++) sum += a[Math.min(h - 1, Math.max(0, y + k * dy)) * w + Math.min(w - 1, Math.max(0, x + k * dx))];
      out[y * w + x] = sum / (2 * r + 1);
    }
  }
  return out;
}
