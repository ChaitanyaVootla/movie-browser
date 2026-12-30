/** The lacquer on the graphics card: its fields, its light, its drops. Knows nothing of time or of what comes next. */
import { whenLinked } from "../kit";
import { looksOf, type Drop } from "./drops";
import type { Drip, Keep, LacquerScene } from "./layout";
import { DROP_FRAG, DROP_VERT, FLOW_FRAG, FULL_VERT, LIGHT_FRAG, MAX_DRIPS, MAX_POINTS, REST_FRAG, SLASH_FRAG } from "./shaders";

type Value = number | readonly number[];

export interface Area {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export const EVERYWHERE: Area = { x0: -1e5, y0: -1e5, x1: 1e5, y1: 1e5 };

export const around = (a: Area | null, x: number, y: number, by: number): Area =>
  a
    ? { x0: Math.min(a.x0, x - by), y0: Math.min(a.y0, y - by), x1: Math.max(a.x1, x + by), y1: Math.max(a.y1, y + by) }
    : { x0: x - by, y0: y - by, x1: x + by, y1: y + by };

export const both = (a: Area | null, b: Area | null): Area | null =>
  a && b ? { x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1) } : (a ?? b);

/** What the third go does with the whole of it: 0 nothing, 1 the sheet slides (px), 2 the curtain comes down (its front). */
export interface Fall {
  kind: 0 | 1 | 2;
  at: number;
  /** The sheet reaches this far to the right. */
  right?: number;
  /** Where the rim of the pool is meanwhile (a phone: it comes up from below). */
  strip?: number;
}

export interface Tool {
  kind: 0 | 1 | 2 | 3;
  /** x, y, way, half width, again and again. */
  points: readonly number[];
  side: number;
  /** On the same clock as `now` of `flow`: from then on it may close. */
  until: number;
  /** Only a lump (3): how hard it strikes. */
  kick?: number;
  seed: number;
  lip: number;
}

export interface Look {
  swing: readonly [number, number];
  hand: readonly [number, number, number, number];
  /** Is there anything but the resting shape. */
  live: boolean;
}

export interface Stage {
  fit: (scene: LacquerScene, keep: Keep, width: number, height: number, base: readonly number[]) => void;
  /** The resting shape, drawn anew. */
  rest: (drips: readonly Drip[], fall: Fall) => void;
  slash: (tool: Tool, letters: number, area: Area) => void;
  /** Moves it on by `dt` seconds; `now` is what the holds of the cuts count by. */
  flow: (dt: number, now: number, area: Area, letters: number, hurry: number, ease: number) => void;
  /** The sheet takes its cuts along. */
  slide: (by: number, now: number) => void;
  /** Nothing but the resting shape again. */
  level: () => void;
  draw: (drops: readonly Drop[], look: Look, area: Area) => void;
}

const UNIT = { uRest: 0, uState: 1, uKeep: 2, uPhoto: 3 } as const;
const MAX_DROPS = 260;
/** px²/s: how willingly it runs. */
const FLOWS = 95;

export function createStage(canvas: HTMLCanvasElement, photo: HTMLImageElement, ready: (stage: Stage) => void): () => void {
  return whenLinked(
    canvas,
    { alpha: false, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: true, powerPreference: "low-power" },
    [[FULL_VERT, REST_FRAG], [FULL_VERT, SLASH_FRAG], [FULL_VERT, FLOW_FRAG], [FULL_VERT, LIGHT_FRAG], [DROP_VERT, DROP_FRAG]],
    "black-lacquer",
    (gl, rest, slash, flow, light, drop) => {
      if (!(gl.getExtension("EXT_color_buffer_half_float") || gl.getExtension("EXT_color_buffer_float"))) return () => undefined;
      return build(gl, canvas, photo, { rest, slash, flow, light, drop }, ready);
    }
  );
}

type Programs = Record<"rest" | "slash" | "flow" | "light" | "drop", WebGLProgram>;

function build(gl: WebGL2RenderingContext, canvas: HTMLCanvasElement, photo: HTMLImageElement, programs: Programs, ready: (stage: Stage) => void): () => void {
  const places = new Map<WebGLProgram, Map<string, WebGLUniformLocation | null>>();
  const placeOf = (p: WebGLProgram, name: string) => {
    let where = places.get(p);
    if (!where) places.set(p, (where = new Map()));
    let at = where.get(name);
    if (at === undefined) where.set(name, (at = gl.getUniformLocation(p, name)));
    return at;
  };
  const set = (p: WebGLProgram, values: Record<string, Value>) => {
    gl.useProgram(p);
    for (const name in values) {
      const at = placeOf(p, name);
      if (!at) continue;
      const v = values[name];
      if (typeof v === "number") {
        if (name in UNIT || name === "uCount" || name === "uDrips") gl.uniform1i(at, v);
        else gl.uniform1f(at, v);
      } else if (v.length === 2) gl.uniform2f(at, v[0], v[1]);
      else if (v.length === 3) gl.uniform3f(at, v[0], v[1], v[2]);
      else gl.uniform4f(at, v[0], v[1], v[2], v[3]);
    }
  };
  const texture = (unit: number) => {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, t);
    for (const wrap of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, wrap, gl.CLAMP_TO_EDGE);
    for (const filter of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, filter, gl.LINEAR);
    return t;
  };
  const target = (unit: number, w: number, h: number) => {
    const t = texture(unit);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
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
  const beads = { vao: gl.createVertexArray(), vbo: gl.createBuffer(), data: new Float32Array(MAX_DROPS * 8) };
  gl.bindVertexArray(beads.vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, beads.vbo);
  gl.bufferData(gl.ARRAY_BUFFER, beads.data.byteLength, gl.DYNAMIC_DRAW);
  for (let i = 0; i < 2; i++) {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16);
    gl.vertexAttribDivisor(i, 1);
  }
  gl.bindVertexArray(null);

  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  texture(UNIT.uPhoto);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, photo);
  const keepTexture = texture(UNIT.uKeep);

  type Target = ReturnType<typeof target>;
  let resting: Target | null = null;
  let state: Target[] = [];
  let size: readonly [number, number] = [0, 0];
  let cells: readonly [number, number] = [1, 1];
  let strips: readonly [number, number] = [0, 0];
  const drop = (t: Target | null) => {
    if (!t) return;
    gl.deleteTexture(t.t);
    gl.deleteFramebuffer(t.frame);
  };

  /** Only the cells of this area; false when it is empty. */
  const cut = (a: Area, room: number): boolean => {
    const x0 = Math.max(0, Math.floor((a.x0 / size[0]) * cells[0]) - room);
    const y0 = Math.max(0, Math.floor((a.y0 / size[1]) * cells[1]) - room);
    const x1 = Math.min(cells[0], Math.ceil((a.x1 / size[0]) * cells[0]) + room);
    const y1 = Math.min(cells[1], Math.ceil((a.y1 / size[1]) * cells[1]) + room);
    if (x1 <= x0 || y1 <= y0) return false;
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(x0, y0, x1 - x0, y1 - y0);
    return true;
  };
  /** Passes over the state, from one copy to the other and back; outside the area both stay the same. */
  const pass = (program: WebGLProgram, area: Area, room: number, times = 1) => {
    if (!cut(area, room)) return;
    gl.disable(gl.BLEND);
    gl.viewport(0, 0, cells[0], cells[1]);
    gl.activeTexture(gl.TEXTURE0 + UNIT.uState);
    gl.useProgram(program);
    gl.bindVertexArray(bare);
    for (let i = 0; i < times; i++) {
      const [from, to] = state;
      gl.bindTexture(gl.TEXTURE_2D, from.t);
      gl.bindFramebuffer(gl.FRAMEBUFFER, to.frame);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      state = [to, from];
    }
  };
  /** After an odd number of passes the other copy lags behind: brings it up to date where it was worked on. */
  const even = (area: Area, room: number) => {
    gl.disable(gl.SCISSOR_TEST);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, state[0].frame);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, state[1].frame);
    const [w, h] = cells;
    const x0 = Math.max(0, Math.floor((area.x0 / size[0]) * w) - room);
    const y0 = Math.max(0, Math.floor((area.y0 / size[1]) * h) - room);
    const x1 = Math.min(w, Math.ceil((area.x1 / size[0]) * w) + room);
    const y1 = Math.min(h, Math.ceil((area.y1 / size[1]) * h) + room);
    if (x1 > x0 && y1 > y0) gl.blitFramebuffer(x0, y0, x1, y1, x0, y0, x1, y1, gl.COLOR_BUFFER_BIT, gl.NEAREST);
  };

  const stage: Stage = {
    fit(s, keep, width, height, base) {
      gl.activeTexture(gl.TEXTURE0 + UNIT.uKeep);
      gl.bindTexture(gl.TEXTURE_2D, keepTexture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, keep.w, keep.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, keep.data);
      if (size[0] !== s.w || size[1] !== s.h) {
        size = [s.w, s.h];
        const cell = Math.max(s.phone ? 1.5 : 2, s.w / 820);
        cells = [Math.ceil(s.w / cell), Math.ceil(s.h / cell)];
        drop(resting);
        state.forEach(drop);
        resting = target(UNIT.uRest, cells[0], cells[1]);
        state = [0, 1].map(() => target(UNIT.uState, cells[0], cells[1]));
      }
      const e = s.edge;
      strips = [e.strip, e.floor];
      const field = { ...UNIT, uSize: size, uCells: cells, uUnit: e.unit };
      const q = s.quiet;
      set(programs.rest, { ...field, uEdge: [e.x1, e.y1, e.x2, e.y2], uPool: q ? (s.phone ? [-60, q.top - 9, s.w + 60, s.h + 40] : [q.left - 22, q.top - 16, q.left + q.width + 22, s.h + 40]) : [-90, -90, -80, -80] });
      set(programs.slash, field);
      set(programs.flow, field);
      const ink = s.ink;
      const lamp = s.phone ? [s.w * 0.12, s.edge.strip + s.h * 0.1, s.w * 0.11, s.h * 0.15] : [((ink ? ink.left + ink.width : s.w * 0.3) + e.x1) * 0.5, s.h * 0.48, Math.max(70, (e.x1 - (ink ? ink.left + ink.width : s.w * 0.3)) * 0.3), s.h * 0.44];
      const view = [s.view.x, s.view.y, s.view.w, s.view.h];
      set(programs.light, { ...field, uRes: [width, height], uView: view, uBase: base, uWindow: lamp, uGlass: s.phone ? 0.06 : 0.125, uClear: [0, s.phone ? 1 : 70] });
      set(programs.drop, { uSize: size, uPx: s.w / width, uBase: base });
    },
    rest(drips, fall) {
      if (!resting) return;
      gl.disable(gl.BLEND);
      gl.disable(gl.SCISSOR_TEST);
      gl.bindFramebuffer(gl.FRAMEBUFFER, resting.frame);
      gl.viewport(0, 0, cells[0], cells[1]);
      const n = Math.min(MAX_DRIPS, drips.length);
      set(programs.rest, { uDrips: n, uStrip: [fall.strip ?? strips[0], strips[1]], uFall: [fall.at, fall.right ?? 1e5, fall.kind] });
      gl.uniform4fv(placeOf(programs.rest, "uDrip"), drips.slice(0, n).flatMap((d) => [d.x, d.y0, d.tip, d.r]));
      gl.uniform4fv(placeOf(programs.rest, "uForm"), drips.slice(0, n).flatMap((d) => [d.neck, d.bulb, d.lift, d.lean]));
      triangle();
    },
    slash(tool, letters, area) {
      if (state.length < 2) return;
      const n = Math.min(MAX_POINTS, tool.points.length / 4);
      set(programs.slash, { uCount: n, uKind: tool.kind, uSide: tool.side, uHold: tool.until, uKick: tool.kick ?? 0, uSeed: tool.seed, uLip: tool.lip, uLetters: letters });
      gl.uniform4fv(placeOf(programs.slash, "uPts"), tool.points.slice(0, n * 4) as number[]);
      pass(programs.slash, area, 2);
      even(area, 2);
    },
    flow(dt, now, area, letters, hurry, ease) {
      if (state.length < 2) return;
      const cell = size[0] / cells[0];
      const most = Math.min((0.23 * cell * cell) / (FLOWS * hurry * 2.2), (0.5 * cell) / 173);
      let steps = Math.max(1, Math.ceil(dt / most));
      if (steps % 2) steps++;
      steps = Math.min(steps, 16);
      set(programs.flow, { uDt: Math.min(most, dt / steps), uNow: now, uFlow: FLOWS, uHurry: hurry, uLetters: letters, uSlide: 0, uEase: ease });
      pass(programs.flow, area, 3, steps);
    },
    slide(by, now) {
      if (state.length < 2) return;
      set(programs.flow, { uSlide: by, uNow: now });
      pass(programs.flow, EVERYWHERE, 0);
      even(EVERYWHERE, 0);
    },
    level() {
      gl.disable(gl.SCISSOR_TEST);
      gl.clearColor(0, 0, 0, 0);
      for (const t of state) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, t.frame);
        gl.clear(gl.COLOR_BUFFER_BIT);
      }
    },
    draw(drops, look, area) {
      if (!resting || canvas.width < 2) return;
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, canvas.width, canvas.height);
      const [kx, ky] = [canvas.width / size[0], canvas.height / size[1]];
      const x = Math.max(0, Math.floor(area.x0 * kx));
      const y = Math.max(0, Math.floor((size[1] - area.y1) * ky));
      const w = Math.min(canvas.width, Math.ceil(area.x1 * kx)) - x;
      const h = Math.min(canvas.height, Math.ceil((size[1] - area.y0) * ky)) - y;
      if (w <= 0 || h <= 0) return;
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(x, y, w, h);
      gl.disable(gl.BLEND);
      gl.activeTexture(gl.TEXTURE0 + UNIT.uState);
      gl.bindTexture(gl.TEXTURE_2D, state[0].t);
      set(programs.light, { uSwing: look.swing, uHand: look.hand, uLive: look.live ? 1 : 0 });
      triangle();
      let n = 0;
      const put = (...v: number[]) => {
        if (n < MAX_DROPS) beads.data.set(v, n++ * 8);
      };
      for (const d of drops) {
        const l = looksOf(d);
        if (l.up > 0) put(d.x + 2 + l.up * 0.5, d.y + 3 + l.up * 0.62, l.r * (1 + l.up * 0.01), l.long, l.angle, 1, 1, l.strong / (1 + l.up * 0.03));
      }
      for (const d of drops) {
        const l = looksOf(d);
        put(d.x, d.y - l.up * 0.12, l.r, l.long, l.angle, l.dome, d.lit ? -1 : 0, l.strong);
      }
      if (n === 0) return;
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      set(programs.drop, { uSwing: look.swing });
      gl.bindBuffer(gl.ARRAY_BUFFER, beads.vbo);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, beads.data, 0, n * 8);
      gl.bindVertexArray(beads.vao);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
      gl.disable(gl.BLEND);
    },
  };
  ready(stage);
  return () => {
    state.forEach(drop);
    drop(resting);
  };
}
