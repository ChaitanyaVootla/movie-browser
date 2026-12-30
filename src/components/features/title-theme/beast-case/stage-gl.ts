/** One canvas between the photograph and the words: the street's light, the case, what lives in it, the letter it steals. */
import type { Rect } from "../kit";
import { CASE_FS, CASE_VS, GROUND_FS, GROUND_VS } from "./case.glsl";
import { buildCase, CASE_SIZES } from "./case-shape";
import { openGl, type Program, type Setter } from "./gl";
import { buildNiffler, HAIR_SIZES, SOLID_SIZES } from "./niffler-body";
import { BODY_FS, BODY_VS, HAIR_FS, HAIR_VS } from "./niffler.glsl";
import { NEWT_BOX } from "./newt";
import { piecemeal } from "./piecemeal";
import { FEATHER_FS, FEATHER_VS, STREET_FS, STREET_VS } from "./street.glsl";
import type { V3 } from "./vec";
import { SCRAP_FLOATS, SCRAPS } from "./debris";
import { LETTER_FS, LETTER_VS, SCRAP_FS, SCRAP_VS } from "./debris.glsl";
import { FEATHER_FLOATS, FEATHERS } from "./wings";

export interface StageFrame {
  win: Rect;
  px: number;
  lens: V3;
  unit: number;
  time: number;
  /** Golden light: where, how strong (0 = shut and dark). */
  goldAt: V3;
  gold: number;
  /** 0..1: how much of it gets out past the lid. */
  leak: number;
  day: number;
  storm: number;
  flash: number;
  box: { rows: Float32Array; foot: V3; tilt: number; open: number; turn: readonly [number, number]; up: number };
  niffler: NifflerDraw | null;
  street: StreetDraw;
  /** Rows of `layFeathers`, and how many. */
  feathers: { rows: Float32Array; count: number };
  /** Rows of `layScraps`. */
  scraps: { rows: Float32Array; count: number };
  letter: LetterDraw | null;
}
export interface LetterDraw {
  /** Middle and half its size (layer px). */
  at: readonly [number, number, number, number];
  /** Turn, seen, shine, depth. */
  how: readonly [number, number, number, number];
}
export interface StreetDraw {
  picture: Rect;
  /** Fade on the left, fade at the foot and how far above the picture's foot that begins. */
  veil: readonly [number, number, number, number];
  base: V3;
  /** Where the light pours out (layer px), how far it reaches (px), how strong. */
  source: readonly [number, number, number, number];
  /** How wide the shaft stands open, and how far it leans. */
  fan: readonly [number, number];
  shade: number;
  /** The title: feathers behind it go dark. */
  calm: Rect;
  words: Rect;
  /** The open case: middle and height of its rim, and how far to both sides nothing is seen below it. */
  mouth: readonly [number, number, number, number];
  /** His face, to keep what is behind it calm: x, y, radius, how much. */
  head: readonly [number, number, number, number];
}
export interface NifflerDraw {
  rows: Float32Array;
  /** The point of the ground he is seen from above over, and how far from above. */
  foot: V3;
  tilt: number;
  /** Heights of the case's rim and floor while he is in it; null = out in the daylight. */
  rim: readonly [number, number] | null;
  /** The front of the case: its way, and how far out it stands. */
  wall: readonly [number, number, number, number];
  key: V3;
  wild: number;
  air: readonly [number, number];
}
export interface Stage {
  readonly ready: boolean;
  readonly lost: boolean;
  draw: (f: StageFrame) => void;
  /** Draws one thing that has not been on yet, in a corner pixel: a first draw stalls the graphics card. False = all done. */
  rehearse: (f: StageFrame) => boolean;
  setStill: (still: ImageData) => void;
  setLetter: (letter: HTMLCanvasElement) => void;
  dispose: () => void;
}
interface Geometry {
  vao: WebGLVertexArrayObject;
  count: number;
}

const four = (r: Rect) => [r.left, r.top, r.width, r.height] as const;

export function createStage(canvas: HTMLCanvasElement, hairs: number, onReady: () => void): Stage | null {
  const g = openGl(canvas, "beast-case", true, onReady);
  if (!g) return null;
  const { gl } = g;
  const leather = g.program(CASE_VS, CASE_FS);
  const ground = g.program(GROUND_VS, GROUND_FS);
  const flesh = g.program(BODY_VS, BODY_FS);
  const hair = g.program(HAIR_VS, HAIR_FS);
  const street = g.program(STREET_VS, STREET_FS);
  const feather = g.program(FEATHER_VS, FEATHER_FS);
  const scrap = g.program(SCRAP_VS, SCRAP_FS);
  const silver = g.program(LETTER_VS, LETTER_FS);

  const buffer = (target: number, data: ArrayBufferView) => {
    gl.bindBuffer(target, gl.createBuffer());
    gl.bufferData(target, data, gl.STATIC_DRAW);
  };
  const floats = (sizes: readonly number[], first: number, divisor = 0) => {
    const stride = sizes.reduce((a, b) => a + b, 0) * 4;
    let offset = 0;
    sizes.forEach((n, i) => {
      gl.enableVertexAttribArray(first + i);
      gl.vertexAttribPointer(first + i, n, gl.FLOAT, false, stride, offset);
      gl.vertexAttribDivisor(first + i, divisor);
      offset += n * 4;
    });
  };
  const vao = (fill: () => void, count: number): Geometry => {
    const v = gl.createVertexArray();
    gl.bindVertexArray(v);
    fill();
    gl.bindVertexArray(null);
    return { vao: v, count };
  };
  const mesh = buildCase();
  const box = vao(() => {
    buffer(gl.ARRAY_BUFFER, mesh.data);
    floats(CASE_SIZES, 0);
    buffer(gl.ELEMENT_ARRAY_BUFFER, mesh.index);
  }, mesh.index.length);
  const quad = vao(() => {
    buffer(gl.ARRAY_BUFFER, Float32Array.from([0, -1, 0, 1, 1, -1, 1, 1]));
    floats([2], 0);
  }, 4);
  const holds = (skin: Uint8Array, divisor = 0) => {
    buffer(gl.ARRAY_BUFFER, skin);
    gl.enableVertexAttribArray(6);
    gl.vertexAttribIPointer(6, 4, gl.UNSIGNED_BYTE, 8, 0);
    gl.enableVertexAttribArray(7);
    gl.vertexAttribPointer(7, 4, gl.UNSIGNED_BYTE, true, 8, 4);
    gl.vertexAttribDivisor(6, divisor);
    gl.vertexAttribDivisor(7, divisor);
  };
  const strip = (steps: number): Float32Array => Float32Array.from(Array.from({ length: steps + 1 }, (_, i) => [i / steps, -1, i / steps, 1]).flat());
  const plume = gl.createBuffer();
  const feathers = vao(() => {
    buffer(gl.ARRAY_BUFFER, strip(9));
    floats([2], 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, plume);
    gl.bufferData(gl.ARRAY_BUFFER, FEATHERS * FEATHER_FLOATS * 4, gl.DYNAMIC_DRAW);
    floats([4, 4, 4], 1, 1);
  }, 20);
  const litter = gl.createBuffer();
  const scraps = vao(() => {
    buffer(gl.ARRAY_BUFFER, strip(8));
    floats([2], 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, litter);
    gl.bufferData(gl.ARRAY_BUFFER, SCRAPS * SCRAP_FLOATS * 4, gl.DYNAMIC_DRAW);
    floats([4, 4, 4], 1, 1);
  }, 18);
  const [stillTexture, letterTexture] = [gl.createTexture(), gl.createTexture()];
  let [hasStill, hasLetter] = [false, false];
  const picture = (t: WebGLTexture, source: ImageData | HTMLCanvasElement, premultiply: boolean) => {
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, premultiply);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
  };
  let niffler: { body: Geometry; coat: Geometry; hairs: number } | null = null;
  const stop = piecemeal(buildNiffler(hairs), (m) => {
    const body = vao(() => {
      buffer(gl.ARRAY_BUFFER, m.solid.data);
      floats(SOLID_SIZES, 0);
      holds(m.solid.skin);
      buffer(gl.ELEMENT_ARRAY_BUFFER, m.solid.index);
    }, m.solid.index.length);
    const coat = vao(() => {
      buffer(gl.ARRAY_BUFFER, strip(3));
      floats([2], 0);
      buffer(gl.ARRAY_BUFFER, m.hair.data);
      floats(HAIR_SIZES, 1, 1);
      holds(m.hair.skin, 1);
    }, 8);
    niffler = { body, coat, hairs: m.hair.count };
    g.go();
  });
  const pack = new Float32Array(8 * 4);
  const todo = new Set(["street", "feathers", "scraps", "letter", "niffler"] as const);

  const stage: Stage = {
    get ready() {
      return g.ready;
    },
    get lost() {
      return g.lost;
    },
    setStill(still) {
      if (g.lost) return;
      picture(stillTexture, still, false);
      hasStill = true;
    },
    setLetter(letter) {
      if (g.lost) return;
      picture(letterTexture, letter, true);
      hasLetter = true;
    },
    rehearse(f) {
      if (!g.ready || g.lost || todo.size === 0) return false;
      const next = [...todo].find((k) => (k === "letter" ? hasLetter : k === "niffler" ? niffler && f.niffler : hasStill));
      if (!next) return false;
      todo.delete(next);
      const { street: st } = f;
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(0, 0, 2, 2);
      stage.draw({
        ...f,
        street: next === "street" ? { ...st, source: [st.source[0], st.source[1], st.source[2], 1] } : st,
        feathers: next === "feathers" ? { rows: new Float32Array(FEATHER_FLOATS), count: 1 } : f.feathers,
        scraps: next === "scraps" ? { rows: new Float32Array(SCRAP_FLOATS), count: 1 } : f.scraps,
        letter: next === "letter" ? { at: [9, 9, 9, 9], how: [0, 1, 0, 0] } : f.letter,
      });
      gl.disable(gl.SCISSOR_TEST);
      return true;
    },
    draw(f) {
      if (!g.ready || g.lost || canvas.width < 2) return;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      const common = (p: Program, foot: V3, tilt: number, alpha = 1): Setter => {
        const set = p.use();
        pack.set([f.win.left, f.win.top, f.win.width, f.win.height, ...f.lens, alpha, ...foot, tilt, Math.cos(tilt), Math.sin(tilt), f.px, f.unit, ...f.goldAt, f.gold, f.storm, f.flash, f.time, f.day, f.box.open]);
        set("uC", pack);
        return set;
      };
      const { foot, tilt } = f.box;
      const bodies = (mirror: number) => {
        const s = common(leather, foot, tilt);
        s("uPart", f.box.rows);
        s("uMirror", mirror);
        s("uOpen", f.box.open);
        s("uLeak", f.leak);
        gl.bindVertexArray(box.vao);
        gl.drawElements(gl.TRIANGLES, box.count, gl.UNSIGNED_SHORT, 0);
      };
      const { street: st } = f;
      const scenery = (newt: number, card: readonly [number, number, number, number]) => {
        const s = common(street, foot, tilt);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, stillTexture);
        s("uCard", card);
        s("uPic", four(st.picture));
        s("uVeil", st.veil);
        s("uBase", st.base);
        s("uSrc", st.source);
        s("uFan", st.fan);
        s("uShade", st.shade);
        s("uNewt", newt);
        gl.bindVertexArray(quad.vao);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      };
      gl.disable(gl.DEPTH_TEST);
      if (hasStill && (st.source[3] > 0.002 || f.storm > 0.002 || f.flash > 0.002 || st.shade > 0.002)) scenery(0, four(f.win));
      common(ground, foot, tilt)("uBox", [...f.box.turn, f.box.up, 1]);
      gl.bindVertexArray(quad.vao);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      bodies(1);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      bodies(0);
      if (f.feathers.count > 0) {
        gl.bindBuffer(gl.ARRAY_BUFFER, plume);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, f.feathers.rows.subarray(0, f.feathers.count * FEATHER_FLOATS));
        const s = common(feather, foot, tilt);
        s("uCalm", four(st.calm));
        s("uWords", four(st.words));
        s("uMouth", st.mouth);
        s("uHead", st.head);
        gl.depthMask(false);
        gl.bindVertexArray(feathers.vao);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, feathers.count, f.feathers.count);
        // Newt stands in front of them, the case in front of him.
        const p = st.picture;
        const [l, t, r, b] = NEWT_BOX;
        if (hasStill) scenery(1, [p.left + l * p.width, p.top + t * p.height, (r - l) * p.width, (b - t) * p.height]);
        gl.depthMask(true);
      }
      if (f.letter && hasLetter && f.letter.how[1] > 0.02) {
        const s = common(silver, foot, tilt);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, letterTexture);
        s("uAt", f.letter.at);
        s("uHow", f.letter.how);
        gl.bindVertexArray(quad.vao);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      if (f.niffler && niffler) {
        const n = f.niffler;
        const dress = (p: Program): Setter => {
          const s = common(p, n.foot, n.tilt);
          s("uBone", n.rows);
          s("uRim", n.rim ? [n.rim[0], 1, n.rim[1]] : [0, 0, 0]);
          s("uWall", n.wall);
          s("uKey", n.key);
          return s;
        };
        dress(flesh);
        gl.bindVertexArray(niffler.body.vao);
        gl.drawElements(gl.TRIANGLES, niffler.body.count, gl.UNSIGNED_SHORT, 0);
        const h = dress(hair);
        h("uWild", n.wild);
        h("uAir", n.air);
        gl.bindVertexArray(niffler.coat.vao);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, niffler.coat.count, niffler.hairs);
      }
      if (f.scraps.count > 0) {
        gl.bindBuffer(gl.ARRAY_BUFFER, litter);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, f.scraps.rows.subarray(0, f.scraps.count * SCRAP_FLOATS));
        const s = common(scrap, foot, tilt);
        s("uSrc", st.source);
        s("uHead", st.head);
        s("uCalm", four(st.calm));
        s("uWords", four(st.words));
        gl.disable(gl.DEPTH_TEST);
        gl.bindVertexArray(scraps.vao);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, scraps.count, f.scraps.count);
      }
      gl.bindVertexArray(null);
    },
    dispose() {
      stop();
      g.dispose();
    },
  };
  return stage;
}
