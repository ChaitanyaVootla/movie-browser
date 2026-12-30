/** WebGL2 for the wall: worked out once a size, then lit once a frame. */
import { clamp } from "../kit";
import { lightOfPower, tintOf } from "./glow";
import { splitAt, type Scene } from "./layout";
import { LOOK, MOST_LETTERS, RANGE, type Sheet } from "./letters";
import { LIGHT_FRAG, MOST_ROWS, MOTE_FRAG, MOTE_VERT, SHADOW_FRAG, SHADOW_VERT, SLABS } from "./light.glsl";
import { MOST_MOTES } from "./dust";
import { handShadow, lampOf, type Play } from "./play";
import { lightOf } from "./stray";
import { toolsFor } from "./gl";
import { FULL_VERT, HEIGHT_FRAG, PAINT_FRAG, SLOPE_FRAG } from "./wall.glsl";

export const WALL_PROGRAMS = [
  [FULL_VERT, HEIGHT_FRAG],
  [FULL_VERT, SLOPE_FRAG],
  [FULL_VERT, PAINT_FRAG],
  [SHADOW_VERT, SHADOW_FRAG],
  [FULL_VERT, LIGHT_FRAG],
  [MOTE_VERT, MOTE_FRAG],
] as const;
const [HEIGHT, SLOPE, PAINT, SHADOW, LIGHT, MOTE] = [0, 1, 2, 3, 4, 5];
const UNITS = { uPhoto: 0, uTall: 1, uRelief: 2, uPaint: 3, uShadow: 4, uField: 5 } as const;
const LETTER_FLOATS = 12;
export type Base = readonly [number, number, number];

export interface WallStage {
  photo: (image: HTMLImageElement) => void;
  letters: (sheet: Sheet) => void;
  place: (scene: Scene, dpr: number, base: Base) => void;
  draw: (play: Play) => void;
  readonly ready: boolean;
  dispose: () => void;
}

export function createWallStage(gl: WebGL2RenderingContext, programs: WebGLProgram[]): WallStage {
  const t = toolsFor(gl, programs);
  const photo = t.texture(UNITS.uPhoto, gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR);
  const tall = t.texture(UNITS.uTall, gl.NEAREST, gl.NEAREST);
  const relief = t.texture(UNITS.uRelief, gl.LINEAR, gl.LINEAR);
  const paint = t.texture(UNITS.uPaint, gl.LINEAR, gl.LINEAR);
  const shadow = t.texture(UNITS.uShadow, gl.LINEAR, gl.LINEAR);
  const field = t.texture(UNITS.uField, gl.LINEAR, gl.LINEAR);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  const targets = [tall, relief, paint, shadow].map((x) => t.target(x));
  const bare = t.array();
  const letterArray = t.array();
  const letterBuffer = t.buffer(MOST_LETTERS * LETTER_FLOATS * 4, gl.DYNAMIC_DRAW);
  for (let i = 0; i < 3; i++) t.attribute(i, 4, LETTER_FLOATS, i * 4, 1);
  const moteArray = t.array();
  const moteBuffer = t.buffer(MOST_MOTES * 16, gl.DYNAMIC_DRAW);
  t.attribute(0, 4, 4, 0, 0);
  const letterData = new Float32Array(MOST_LETTERS * LETTER_FLOATS);
  let warm = false;
  const moteData = new Float32Array(MOST_MOTES * 4);
  const knocks = new Float32Array(16);
  const rows = new Float32Array(MOST_ROWS * 4);

  let scene: Scene | null = null;
  let base: Base = [0, 0, 0];
  let dpr = 1;
  let sheet: Sheet | null = null;
  let has = false;
  let baked = false;
  let [w, h] = [0, 0];
  let [sw, sh] = [0, 0];

  const common = (i: number, s: Scene) => {
    t.use(i);
    t.set("uSize", s.wide, h / dpr);
    t.set("uDpr", dpr);
    t.set("uPic", s.pic.left, s.pic.top, s.pic.width, s.pic.height);
    t.set("uCloses", s.closes);
  };
  const bake = (s: Scene) => {
    [w, h] = [gl.drawingBufferWidth, gl.drawingBufferHeight];
    for (const [unit, tex] of [[UNITS.uTall, tall], [UNITS.uRelief, relief], [UNITS.uPaint, paint]] as const) {
      t.bind(unit, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    }
    [sw, sh] = [w, h];
    t.bind(UNITS.uShadow, shadow);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, sw, sh, 0, gl.RED, gl.UNSIGNED_BYTE, null);
    gl.bindVertexArray(bare);
    gl.disable(gl.BLEND);
    gl.viewport(0, 0, w, h);
    const pass = (program: number, target: number, reads: readonly (keyof typeof UNITS)[]) => {
      common(program, s);
      for (const name of reads) t.unit(name, UNITS[name]);
      gl.bindFramebuffer(gl.FRAMEBUFFER, targets[target]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    pass(HEIGHT, 0, ["uPhoto"]);
    pass(SLOPE, 1, ["uTall"]);
    pass(PAINT, 2, ["uPhoto", "uTall", "uRelief"]);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    rows.fill(0);
    s.rows.slice(0, MOST_ROWS).forEach((r, i) => rows.set([r.left + r.width / 2, r.top + r.height / 2, r.width / 2, r.height / 2], i * 4));
    baked = true;
  };

  const drawShadows = (p: Play, s: Scene) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, targets[3]);
    gl.viewport(0, 0, sw, sh);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (!sheet || !sheet.letters.length) return 0;
    const lamp = lampOf(p);
    const hand = handShadow(p);
    const k = s.ink.width / LOOK;
    const ky = s.ink.height / (LOOK * (s.ink.height / s.ink.width));
    sheet.letters.forEach((l, i) => {
      const shade = p.strays.shades[i];
      const [x, y, z, long] = shade ? lightOf(shade, lamp, hand) : [lamp.x, lamp.y, lamp.z, 1];
      const [bw, bh] = [l.box.width + 2 * RANGE, l.box.height + 2 * RANGE];
      letterData.set([s.ink.left + (l.box.left - RANGE) * k, s.ink.top + (l.box.top - RANGE) * ky, bw * k, bh * ky, l.at.x, l.at.y, bw, bh, x, y, z, long], i * LETTER_FLOATS);
    });
    t.use(SHADOW);
    t.set("uSize", s.wide, h / dpr);
    t.set("uStand", s.stand[0], s.stand[1]);
    t.set("uLook", k);
    t.set("uBulb", 0, 0, 0, s.lamp.size * 0.16);
    t.unit("uField", UNITS.uField);
    gl.bindVertexArray(letterArray);
    gl.bindBuffer(gl.ARRAY_BUFFER, letterBuffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, letterData);
    gl.enable(gl.BLEND);
    gl.blendEquation(gl.MAX);
    gl.blendFunc(gl.ONE, gl.ONE);
    for (let i = 0; i < SLABS; i++) {
      t.set("uSlab", i);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, sheet.letters.length);
    }
    gl.blendEquation(gl.FUNC_ADD);
    gl.disable(gl.BLEND);
    return 1;
  };

  return {
    get ready() {
      return has && baked && sheet !== null;
    },
    photo(image) {
      t.bind(UNITS.uPhoto, photo);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
      gl.generateMipmap(gl.TEXTURE_2D);
      has = true;
      baked = false;
      if (scene) bake(scene);
    },
    letters(next) {
      sheet = next;
      t.bind(UNITS.uField, field);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, next.width, next.height, 0, gl.RED, gl.UNSIGNED_BYTE, next.field);
    },
    place(s, ratio, ground) {
      scene = s;
      dpr = ratio;
      base = ground;
      baked = false;
      if (has) bake(s);
    },
    draw(p) {
      const s = scene;
      if (!s || !has || !baked) return;
      const some = drawShadows(p, s);
      const lamp = lampOf(p);
      const [power, tint] = [lightOfPower(p.power), tintOf(p.power)];
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, w, h);
      gl.bindVertexArray(bare);
      common(LIGHT, s);
      for (const name of ["uPaint", "uRelief", "uShadow", "uPhoto"] as const) t.unit(name, UNITS[name]);
      const swing = p.swing;
      const [sr, cr, st] = [Math.sin(swing.roll.x), Math.cos(swing.roll.x), Math.sin(swing.pitch.x)];
      const long = Math.hypot(sr, cr, st);
      t.set("uLamp", lamp.x, lamp.y, lamp.z, power);
      t.set("uAxis", -sr / long, cr / long, st / long);
      t.set("uTint", ...tint);
      t.set("uUnit", s.lamp.size / 45);
      t.set("uFoldK", s.pic.width / 960);
      t.set("uCalm", s.ink.top + s.ink.height * 1.3, s.phone ? 60 : 120);
      t.set("uBase", ...base);
      t.set("uDay", clamp(p.day, 0, 1), s.through ? 1 : 0, s.phone ? 1 : 0, !s.through && s.closes < 2 ? 1 : 0);
      // As the page's own fade: solid at the hero's foot; on a phone the wall ends before the ratings.
      t.set("uFoot", s.phone ? s.height * 0.97 : s.height, s.phone ? s.height * 0.42 : s.height * 0.22);
      const hand = handShadow(p);
      t.set("uHand", hand?.x ?? p.hand.x, hand?.y ?? p.hand.y, s.lamp.size * 0.8, hand ? p.hand.seen : 0);
      knocks.fill(0);
      p.knocks.forEach((k, i) => knocks.set([k.x, k.y, k.age, k.force], i * 4));
      t.list("uKnock", knocks);
      t.list("uRow", rows);
      t.set("uLetters", some);
      gl.disable(gl.BLEND);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      const motes = p.motes.filter((m) => m.age > 0).slice(0, MOST_MOTES);
      if (warm && (!motes.length || power < 0.01)) return;
      // One mote without light in the first picture, so that the first knock does not wait for the driver.
      if (!motes.length) moteData.fill(0, 0, 4);
      motes.forEach((m, i) => {
        const [, r] = splitAt((m.y - s.pic.top) / s.pic.height);
        const free = m.x < s.pic.left + 0.335 * s.pic.width || m.x > s.pic.left + r * s.pic.width;
        moteData.set([m.x, m.y, m.size, free ? Math.min(1, m.age * 6) * Math.max(0, 1 - m.age / m.life) * m.bright * 0.9 : 0], i * 4);
      });
      t.use(MOTE);
      t.set("uSize", s.wide, h / dpr);
      t.set("uDpr", dpr);
      t.set("uLamp", lamp.x, lamp.y, lamp.z, power);
      t.set("uTint", ...tint);
      gl.bindVertexArray(moteArray);
      gl.bindBuffer(gl.ARRAY_BUFFER, moteBuffer);
      const n = Math.max(1, motes.length);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, moteData.subarray(0, n * 4));
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.drawArrays(gl.POINTS, 0, n);
      warm = true;
      gl.disable(gl.BLEND);
    },
    dispose: t.dispose,
  };
}
