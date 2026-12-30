/** Draws the curtain. The mesh, the grain and the night are made once per layout; a frame is one draw of the cloth and some small things. Knows the play, changes only its list of drawn strokes. */
import type { Rect } from "../kit";
import { ROWS, writeTable } from "./folds";
import { JOINTS, SPECKS } from "./extras.glsl";
import { numbersOf, STROKE } from "./hand";
import type { Play } from "./play";
import type { Sway } from "./sway";
import type { Stage } from "./stage";
import { UP } from "./rise";

const DOWN = 104;
const PER_FOLD = 24;
const MOST_STROKES = 220;
const PILE = 512;
const STARS = 150;
const ROOM = 16;

/** The letters' picture: a little larger than the logo (their shade needs room), on whole pixels of the screen. */
export function lettersBox(s: Stage, dpr: number): Rect {
  const left = Math.floor((s.logo.left - ROOM) * dpr) / dpr;
  const top = Math.floor((s.logo.top - ROOM) * dpr) / dpr;
  return { left, top, width: Math.ceil((s.logo.width + ROOM * 2) * dpr) / dpr, height: Math.ceil((s.logo.height + ROOM * 2) * dpr) / dpr };
}

export interface Renderer {
  /** Paints the night of this page and hands it over as a picture (valid until the next draw). */
  sky: (s: Stage, dpr: number, still: TexImageSource) => HTMLCanvasElement;
  setView: (s: Stage, folds: number, dpr: number, title: HTMLCanvasElement) => void;
  draw: (play: Play) => void;
  dispose: () => void;
}
const HITS = ["uHits[0]", "uHits[1]", "uHits[2]"];

export function createRenderer(gl: WebGL2RenderingContext, programs: readonly WebGLProgram[]): Renderer {
  const [sky, pile, velvet, brush, air, fringe, silk, dust, night] = programs;
  const canvas = gl.canvas as HTMLCanvasElement;
  const known = new Map<WebGLProgram, Map<string, WebGLUniformLocation | null>>();
  let now = sky;
  const take = (p: WebGLProgram) => {
    now = p;
    gl.useProgram(p);
  };
  const at = (name: string): WebGLUniformLocation | null => {
    const of = known.get(now) ?? new Map<string, WebGLUniformLocation | null>();
    known.set(now, of);
    if (!of.has(name)) of.set(name, gl.getUniformLocation(now, name));
    return of.get(name) ?? null;
  };
  /** What each uniform was last given: most of them stay as they are from frame to frame. */
  const given = new WeakMap<WebGLUniformLocation, number[]>();
  const same = (l: WebGLUniformLocation, v: number[]) => {
    const old = given.get(l);
    given.set(l, v);
    return old !== undefined && old.every((x, i) => x === v[i]);
  };
  const set = (name: string, ...v: number[]) => {
    const l = at(name);
    if (!l || same(l, v)) return;
    if (v.length === 1) gl.uniform1f(l, v[0]);
    else if (v.length === 2) gl.uniform2f(l, v[0], v[1]);
    else if (v.length === 3) gl.uniform3f(l, v[0], v[1], v[2]);
    else gl.uniform4f(l, v[0], v[1], v[2], v[3]);
  };
  const textures: WebGLTexture[] = [];
  const texture = (unit: number, min: number, mag: number, wrap: number = gl.CLAMP_TO_EDGE): WebGLTexture => {
    const t = gl.createTexture() as WebGLTexture;
    textures.push(t);
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, min);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, mag);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    return t;
  };
  const target = (t: WebGLTexture): WebGLFramebuffer => {
    const f = gl.createFramebuffer() as WebGLFramebuffer;
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    return f;
  };
  // 0 the still (only while the night is painted), 1 grain, 2 folds, 3 strokes, 4 letters.
  const fine = texture(1, gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR, gl.REPEAT);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, PILE, PILE, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  const empty = gl.createVertexArray();
  gl.bindVertexArray(empty);
  const once = target(fine);
  gl.viewport(0, 0, PILE, PILE);
  gl.disable(gl.BLEND);
  // Those that are first needed much later are handed over now, so that no click waits for them.
  for (const later of [air, night, dust]) take(later);
  take(pile);
  set("uSize", PILE);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.deleteFramebuffer(once);
  gl.generateMipmap(gl.TEXTURE_2D);

  texture(2, gl.NEAREST, gl.NEAREST);
  const letters = texture(4, gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR);
  const half = gl.getExtension("EXT_color_buffer_float") ?? gl.getExtension("EXT_color_buffer_half_float");
  const nap = texture(3, gl.LINEAR, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 4, 4, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  let drawn: WebGLFramebuffer | null = null;
  let napSize = { w: 4, h: 4, left: 0, top: 0 };

  const mesh = gl.createVertexArray();
  const corners = gl.createBuffer();
  const order = gl.createBuffer();
  let faces = 0;
  let meshFor = 0;
  const strokes = gl.createVertexArray();
  const list = gl.createBuffer();
  const data = new Float32Array(MOST_STROKES * STROKE);
  gl.bindVertexArray(strokes);
  gl.bindBuffer(gl.ARRAY_BUFFER, list);
  gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
  [4, 4, 4, 2].forEach((size, k) => {
    gl.enableVertexAttribArray(k);
    gl.vertexAttribPointer(k, size, gl.FLOAT, false, STROKE * 4, k * 16);
    gl.vertexAttribDivisor(k, 1);
  });
  gl.bindVertexArray(null);

  let stage: Stage | null = null;
  let scale = 1;
  let folds = 0;
  let table = new Float32Array(0);
  let empties = true;
  /** The cloth as it lies in the table: it is written again only when it has moved. */
  let hung: Sway | null = null;
  let moves = -1;

  const weave = (n: number) => {
    if (meshFor === n) return;
    meshFor = n;
    const wide = n * PER_FOLD + 1;
    const points = new Float32Array(wide * (DOWN + 1) * 2);
    for (let r = 0, o = 0; r <= DOWN; r++) for (let c = 0; c < wide; c++, o += 2) points.set([c / (wide - 1), r / DOWN], o);
    const quads = new Uint16Array((wide - 1) * DOWN * 6);
    let o = 0;
    for (let r = 0; r < DOWN; r++)
      for (let c = 0; c < wide - 1; c++) {
        const a = r * wide + c;
        quads.set([a, a + 1, a + wide, a + wide, a + 1, a + wide + 1], o);
        o += 6;
      }
    faces = o;
    gl.bindVertexArray(mesh);
    gl.bindBuffer(gl.ARRAY_BUFFER, corners);
    gl.bufferData(gl.ARRAY_BUFFER, points, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, order);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, quads, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
  };
  const sheetOf = (s: Stage) => set("uSheet", s.sheet.left, s.sheet.top, s.sheet.width, s.sheet.height);
  const napBox = () => set("uNapBox", napSize.left, napSize.top, 1 / napSize.w, 1 / napSize.h);
  const hang = (s: Stage, play: Play) => {
    sheetOf(s);
    gl.uniform1i(at("uFolds"), 2);
    gl.uniform1i(at("uN"), folds);
    set("uHang", s.top, s.hem, s.round, s.rail ? s.top - 60 : s.height * 0.42);
    set("uEye", (s.left + s.right) / 2, 0);
    set("uUp", play.rise.lift, s.open, s.rail ? (s.phone ? 7 : 12) : 34, folds / Math.max(2, Math.round(folds / 3.4)));
    for (let i = 0; i < 3; i++) {
      const h = play.hits[i];
      set(HITS[i], h?.x ?? 0, h?.y ?? 0, h ? play.t - h.at : 0, h?.force ?? 0);
    }
    set("uHand", play.hand.x, play.hand.y, play.hand.deep * 13, s.phone ? 30 : 40);
  };
  const light = (s: Stage, play: Play) => {
    set("uFoot", play.rise.foot);
    set("uGlow", play.lamp.x, play.lamp.y, play.lamp.level * (play.open ? 0.3 : 1), s.rail ? 60 : 170);
    set("uSide", s.rail ? s.top : s.right, s.hem, s.rail ? 1 : 0);
  };
  const words = (s: Stage) => {
    const right = Math.max(s.logo.left + s.logo.width, s.text.left + s.text.width);
    set("uText", Math.min(s.logo.left, s.text.left), s.logo.top + s.logo.height * 0.2, right, s.text.top + s.text.height);
  };

  const titleBox = (s: Stage) => {
    const b = lettersBox(s, scale);
    set("uTitleBox", b.left, b.top, b.width, b.height);
  };

  /** Lays the new strokes into the pile, or lets the air take them out. */
  const comb = (play: Play) => {
    if (!half || !drawn) {
      play.strokes.length = 0;
      return;
    }
    const wipe = play.clean && !empties;
    if (!play.strokes.length && play.raised < 0 && !wipe) return;
    gl.bindFramebuffer(gl.FRAMEBUFFER, drawn);
    gl.viewport(0, 0, napSize.w, napSize.h);
    if (wipe) {
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      empties = true;
    }
    gl.enable(gl.BLEND);
    if (play.raised >= 0) {
      gl.blendFunc(gl.ZERO, gl.SRC_ALPHA);
      gl.bindVertexArray(empty);
      take(air);
      set("uFront", play.raised, play.air[1]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      play.raised = -1;
    }
    if (play.strokes.length) {
      const some = play.strokes.splice(0, MOST_STROKES);
      some.forEach((k, i) => data.set(numbersOf(k), i * STROKE));
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.bindVertexArray(strokes);
      gl.bindBuffer(gl.ARRAY_BUFFER, list);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, some.length * STROKE);
      take(brush);
      napBox();
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, some.length);
      empties = false;
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  };

  return {
    sky: (s, dpr, still) => {
      const t = texture(0, gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, still);
      gl.generateMipmap(gl.TEXTURE_2D);
      canvas.width = Math.round(s.width * dpr);
      canvas.height = Math.round(s.height * dpr);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.disable(gl.BLEND);
      gl.disable(gl.DEPTH_TEST);
      gl.bindVertexArray(empty);
      take(sky);
      gl.uniform1i(at("uStill"), 0);
      set("uSize", s.width, s.height);
      set("uDpr", canvas.height / s.height);
      set("uPhoto", s.photo.left, s.photo.top, s.photo.scale);
      words(s);
      set("uRail", s.rail ? s.top : 0, s.height);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.deleteTexture(t);
      textures.splice(textures.indexOf(t), 1);
      return canvas;
    },
    setView: (s, n, dpr, title) => {
      [stage, scale, folds] = [s, dpr, n];
      hung = null;
      weave(n);
      table = new Float32Array((n + 1) * ROWS * 2 * 4);
      gl.activeTexture(gl.TEXTURE2);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, n + 1, ROWS * 2, 0, gl.RGBA, gl.FLOAT, null);
      gl.activeTexture(gl.TEXTURE4);
      gl.bindTexture(gl.TEXTURE_2D, letters);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, title);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.generateMipmap(gl.TEXTURE_2D);
      napSize = { w: Math.ceil(s.right - s.left + 40), h: Math.ceil(s.hem - s.top + 8), left: s.left - 20, top: s.top };
      gl.activeTexture(gl.TEXTURE3);
      gl.bindTexture(gl.TEXTURE_2D, nap);
      if (half) {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, napSize.w, napSize.h, 0, gl.RGBA, gl.HALF_FLOAT, null);
        if (drawn) gl.deleteFramebuffer(drawn);
        drawn = target(nap);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      }
      empties = true;
    },
    draw: (play) => {
      const s = stage;
      if (!s || gl.isContextLost()) return;
      if (hung !== play.sway || moves !== play.sway.moves) {
        [hung, moves] = [play.sway, play.sway.moves];
        writeTable(play.cut, hung.ux, hung.uz, hung.lag, table);
        gl.activeTexture(gl.TEXTURE2);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, folds + 1, ROWS * 2, gl.RGBA, gl.FLOAT, table);
      }
      comb(play);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.disable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      if (play.rise.night > 0.01) {
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.bindVertexArray(empty);
        take(night);
        sheetOf(s);
        words(s);
        set("uSky", 0, s.rail ? s.top + 20 : 0, Math.min(s.width, s.right + 30), s.rail ? s.height : s.height * 0.72);
        set("uNight", play.rise.night, play.t, play.risen - UP.up - 0.55);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, STARS);
      }
      gl.disable(gl.BLEND);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.bindVertexArray(mesh);
      take(velvet);
      hang(s, play);
      light(s, play);
      words(s);
      napBox();
      gl.uniform1i(at("uPile"), 1);
      gl.uniform1i(at("uNap"), 3);
      gl.uniform1i(at("uTitle"), 4);
      titleBox(s);
      set("uNow", play.t - play.epoch);
      set("uFront", ...play.air);
      const n = play.live && numbersOf(play.live);
      set("uLive[2]", ...(n ? ([n[8], n[9], n[10], n[11]] as const) : ([0, 0, 0, 0] as const)));
      if (n) {
        set("uLive[0]", n[0], n[1], n[2], n[3]);
        set("uLive[1]", n[4], n[5], n[6], n[7]);
        set("uLiveAt", n[12], n[13]);
      }
      set("uDpr", scale);
      gl.drawElements(gl.TRIANGLES, faces, gl.UNSIGNED_SHORT, 0);
      gl.bindVertexArray(empty);
      take(fringe);
      hang(s, play);
      light(s, play);
      words(s);
      const cords = Math.round(((s.right - s.left) * 2) / (s.phone ? 2.1 : 2.5));
      set("uCords", cords);
      set("uCord", s.fringe, s.phone ? 1.05 : 1.3, play.t);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, JOINTS * 2, cords);
      gl.disable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      take(silk);
      sheetOf(s);
      light(s, play);
      gl.uniform1i(at("uTitle"), 4);
      titleBox(s);
      set("uDpr", scale);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      if (play.dust.length) {
        take(dust);
        sheetOf(s);
        light(s, play);
        set("uDpr", scale);
        for (const d of play.dust) {
          set("uPuff", d.x, d.y, play.t - d.at, d.force);
          gl.drawArrays(gl.POINTS, 0, SPECKS);
        }
      }
      gl.bindVertexArray(null);
    },
    dispose: () => {
      textures.forEach((t) => gl.deleteTexture(t));
      if (drawn) gl.deleteFramebuffer(drawn);
      for (const v of [empty, mesh, strokes]) gl.deleteVertexArray(v);
      for (const b of [corners, order, list]) gl.deleteBuffer(b);
    },
  };
}
