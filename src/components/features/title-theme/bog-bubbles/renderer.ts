/** Draws the bog in one canvas, from the far bank to the near one. Knows the play's state, changes nothing in it. */
import type { Cut } from "./letters";
import { MOST_LETTERS } from "./common.glsl";
import { inside, MOST_ROWS, project, SUNK, type Bog } from "./layout";
import { CELL } from "./mud";
import { MOST_DOMES } from "./mud.glsl";
import { CARD_FLOATS, LUMP_FLOATS, MOST_SPLATS } from "./things.glsl";
import { NOISE, type Paintings } from "./paint";
import type { Bubble } from "./bubbles";
import { MOST_SCARS, scarLife, type Play } from "./play";
import { Cards, Lumps } from "./batch";
import { drawReeds, reedsOf } from "./reeds";
import { drawBody, drawWings } from "./flies";
import { drawDrops, drawMist, drawStrands } from "./flung";
import { createRng, between } from "../kit";

const LUMP_ROOM = 6000;
const REED_ROOM = 7000;
const CARD_ROOM = 420;
/** Texture units. */
const U = { sheet: 0, shift: 1, noise: 2, weed: 3, shore: 4, still: 5, atlas: 6, paint: 7 } as const;

export interface View {
  bog: Bog;
  /** Device pixels per unit. */
  scale: number;
  width: number;
  height: number;
}
export interface Renderer {
  setView: (v: View) => void;
  /** `vents` false leaves the mud plain; for tests of the light only. */
  draw: (play: Play) => void;
  dispose: () => void;
}

type Loc = (name: string) => WebGLUniformLocation | null;
interface Prog {
  p: WebGLProgram;
  at: Loc;
}

/** The mud's outline as a small soft picture: red = where it is, green = how far in from the bank, for the bank's shade. */
function shorePicture(b: Bog): HTMLCanvasElement {
  const c = document.createElement("canvas");
  const k = 0.35;
  [c.width, c.height] = [Math.max(8, Math.round(b.area.width * k)), Math.max(8, Math.round(b.area.height * k))];
  const g = c.getContext("2d", { willReadFrequently: true });
  if (!g) return c;
  g.fillStyle = "#000";
  g.fillRect(0, 0, c.width, c.height);
  g.setTransform(k, 0, 0, k, -b.area.left * k, -b.area.top * k);
  g.globalCompositeOperation = "lighter";
  // What runs out of the picture runs far out of it, or its edge would be shaded too.
  const far = (n: number, end: number) => (n < 0 ? n - 200 : n > end ? n + 200 : n);
  for (const [tone, soft, out] of [["#f00", 3, false], ["#0f0", 13, true]] as const) {
    g.filter = `blur(${soft}px)`;
    g.fillStyle = tone;
    g.beginPath();
    b.shore.forEach((p) => g.lineTo(out ? far(p.x, b.width) : p.x, out ? far(p.y, b.height) : p.y));
    g.closePath();
    g.fill();
  }
  return c;
}

export function createRenderer(gl: WebGL2RenderingContext, programs: readonly WebGLProgram[], art: Paintings, still: HTMLImageElement, cut: Cut): Renderer {
  const [mud, dome, letter, lump, card]: Prog[] = programs.map((p) => {
    const known = new Map<string, WebGLUniformLocation | null>();
    return {
      p,
      at: (name) => {
        if (!known.has(name)) known.set(name, gl.getUniformLocation(p, name));
        return known.get(name) ?? null;
      },
    };
  });
  const all = [mud, dome, letter, lump, card];
  const textures: WebGLTexture[] = [];
  const texture = (unit: number, wrap: number, min: number): WebGLTexture => {
    const t = gl.createTexture();
    textures.push(t);
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, t);
    for (const [k, v] of [[gl.TEXTURE_WRAP_S, wrap], [gl.TEXTURE_WRAP_T, wrap], [gl.TEXTURE_MIN_FILTER, min], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return t;
  };
  const picture = (unit: number, source: TexImageSource, wrap: number, premultiplied: boolean): WebGLTexture => {
    const t = texture(unit, wrap, gl.LINEAR_MIPMAP_LINEAR);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, premultiplied);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.generateMipmap(gl.TEXTURE_2D);
    return t;
  };
  texture(U.sheet, gl.CLAMP_TO_EDGE, gl.LINEAR);
  texture(U.shift, gl.CLAMP_TO_EDGE, gl.LINEAR);
  // Smaller copies of a half-float picture need this extension; without it the far mud is only a little grainier.
  const halves = gl.getExtension("EXT_color_buffer_float") ?? gl.getExtension("EXT_color_buffer_half_float");
  texture(U.noise, gl.REPEAT, halves ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, NOISE, NOISE, 0, gl.RGBA, gl.FLOAT, art.noise);
  if (halves) gl.generateMipmap(gl.TEXTURE_2D);
  picture(U.weed, art.weed, gl.REPEAT, false);
  const sharp = gl.getExtension("EXT_texture_filter_anisotropic");
  if (sharp) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 4);
  texture(U.shore, gl.CLAMP_TO_EDGE, gl.LINEAR);
  const small = document.createElement("canvas");
  [small.width, small.height] = [640, 360];
  small.getContext("2d", { willReadFrequently: true })?.drawImage(still, 0, 0, 640, 360);
  picture(U.still, small, gl.CLAMP_TO_EDGE, false);
  picture(U.atlas, cut.sheet, gl.CLAMP_TO_EDGE, true);
  const leaves = picture(U.paint, art.leaves, gl.CLAMP_TO_EDGE, true);
  const wings = picture(U.paint, art.wings, gl.CLAMP_TO_EDGE, true);

  const lumps = new Lumps(LUMP_ROOM);
  /** The reeds have a list of their own: they stand still most of the time. */
  const blades = new Lumps(REED_ROOM);
  const cards = new Cards(CARD_ROOM);
  const bare = gl.createVertexArray();
  const layouts = ([[LUMP_FLOATS, LUMP_ROOM, [2, 4, 3, 2]], [CARD_FLOATS, CARD_ROOM, [4, 4]], [LUMP_FLOATS, REED_ROOM, [2, 4, 3, 2]]] as const).map(([stride, room, parts]) => {
    const vao = gl.createVertexArray();
    const buffer = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, stride * room * 4, gl.DYNAMIC_DRAW);
    let from = 0;
    parts.forEach((n, i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride * 4, from * 4);
      from += n;
    });
    return { vao, buffer };
  });
  all.forEach(({ p, at }) => {
    gl.useProgram(p);
    const units: [string, number][] = [["uSheet", U.sheet], ["uShift", U.shift], ["uNoise", U.noise], ["uWeed", U.weed], ["uShore", U.shore], ["uStill", U.still], ["uAtlas", U.atlas], ["uPaint", U.paint]];
    units.forEach(([name, unit]) => gl.uniform1i(at(name), unit));
  });

  let view: View | null = null;
  let reeds = { back: [], front: [] } as ReturnType<typeof reedsOf>;
  let fallen: { x: number; z: number; size: number; turn: number; which: number; sunk: number; light: number }[] = [];
  let sheetSize = "";
  const scars = new Float32Array(MOST_SCARS * 4);
  const scarsB = new Float32Array(MOST_SCARS * 2);
  const domes = new Float32Array(MOST_DOMES * 4);
  const pose = new Float32Array(MOST_LETTERS * 4);
  const boxes = new Float32Array(MOST_LETTERS * 4);
  const rects = new Float32Array(MOST_LETTERS * 4);
  const splats = new Float32Array(MOST_SPLATS * 4);

  cut.letters.slice(0, MOST_LETTERS).forEach((l, i) => {
    const mid = (l.box.left + l.box.right) / 2;
    boxes.set([l.box.left - mid, l.box.right - mid, 0, l.at[3] * ((l.box.right - l.box.left) / l.at[2])], i * 4);
    rects.set([l.at[0] / cut.width, l.at[1] / cut.height, l.at[2] / cut.width, l.at[3] / cut.height], i * 4);
  });

  function setView(v: View): void {
    view = v;
    const b = v.bog;
    gl.activeTexture(gl.TEXTURE0 + U.shore);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, shorePicture(b));
    const rows = new Float32Array(MOST_ROWS * 4);
    for (let i = 0; i < MOST_ROWS; i++) {
      const r = b.rows[i];
      rows.set(r ? [r.left + r.width / 2, r.top + r.height / 2, r.width / 2, r.height / 2] : [-9999, -9999, 1, 1], i * 4);
    }
    const end = b.kind === "phone" ? [b.height, b.height * 0.1] : [b.height, b.height * 0.2];
    all.forEach(({ p, at }) => {
      gl.useProgram(p);
      gl.uniform4f(at("uCam"), b.cam.cx, b.cam.horizon, b.cam.height, b.cam.focal);
      gl.uniform4f(at("uView"), b.area.left, b.area.top, v.scale, v.height);
      gl.uniform2f(at("uSize"), v.width, v.height);
      gl.uniform4f(at("uPhoto"), b.photo.left, b.photo.top, 1 / b.photo.width, 1 / b.photo.height);
      gl.uniform4fv(at("uRows[0]"), rows);
      gl.uniform2f(at("uEnd"), end[0], end[1]);
      gl.uniform1f(at("uSoft"), b.kind === "phone" ? 78 : 66);
      gl.uniform4f(at("uArea"), b.area.left, b.area.top, b.area.width, b.area.height);
      const far = b.cam.focal * (1 - b.cam.height / (b.shore[0].y - b.cam.horizon));
      gl.uniform2f(at("uFar"), far - 10, far + 130);
      gl.uniform1f(at("uGrain"), b.grain);
      gl.uniform4fv(at("uBoxes[0]"), boxes);
      gl.uniform4fv(at("uAt[0]"), rects);
    });
    reeds = reedsOf(b);
    blown = { at: -1, still: false, back: 0 };
    const rng = createRng(31);
    fallen = [];
    // Leaves drown where no dome stands.
    for (let i = 0; i < 40 && fallen.length < 6; i++) {
      const [p, q] = [b.vents[Math.floor(rng() * b.vents.length)], b.vents[Math.floor(rng() * b.vents.length)]];
      if (!p || !q || p === q) continue;
      const [x, z] = [(p.x + q.x) / 2 + between(rng, -20, 20), (p.z + q.z) / 2 + between(rng, -12, 12)];
      if (b.seats.some((s) => Math.hypot(s.x - x, s.z - z) < s.room + 26) || fallen.some((f) => Math.hypot(f.x - x, f.z - z) < 60)) continue;
      const at = project(b.cam, x, 0, z);
      if (!inside(b.shore, at.x + 34, at.y) || !inside(b.shore, at.x, at.y + 12)) continue;
      fallen.push({ x, z, size: between(rng, 14, 23) * Math.sqrt(b.grain), turn: rng() * 6.28, which: i % 2, sunk: between(rng, 0.2, 0.5), light: between(rng, 0.7, 1.1) });
    }
  }

  function sheets(play: Play): void {
    const { nx, nz, sheet, shift, x0, z0 } = play.mud;
    const key = `${nx}x${nz}`;
    if (!play.mud.fresh && key === sheetSize) return;
    play.mud.fresh = false;
    const parts: [number, number, number, Float32Array][] = [[U.sheet, gl.RGBA16F, gl.RGBA, sheet], [U.shift, gl.RG16F, gl.RG, shift]];
    for (const [unit, inner, format, data] of parts) {
      gl.activeTexture(gl.TEXTURE0 + unit);
      if (key !== sheetSize) gl.texImage2D(gl.TEXTURE_2D, 0, inner, nx, nz, 0, format, gl.FLOAT, data);
      else gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, nx, nz, format, gl.FLOAT, data);
    }
    if (key === sheetSize) return;
    sheetSize = key;
    all.forEach(({ p, at }) => {
      gl.useProgram(p);
      gl.uniform4f(at("uGrid"), x0 - CELL / 2, z0 - CELL / 2, 1 / (nx * CELL), 1 / (nz * CELL));
    });
  }

  const box = (prog: Prog, x: number, y: number, w: number, h: number) => {
    gl.uniform4f(prog.at("uBox"), x, y, w, h);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };

  function drawDome(play: Play, b: Bubble): void {
    if (!view || b.h < 0.6 || b.r < 1) return;
    const cam = view.bog.cam;
    const near = project(cam, b.x, 0, b.z + b.r);
    const back = project(cam, b.x, 0, b.z - b.r);
    const mid = project(cam, b.x, b.h, b.z);
    const wide = b.r * near.w * 1.12 + 4 + Math.abs(b.leanX.x) * b.h;
    const top = Math.min(mid.y, back.y) - b.h * 0.25 - 4;
    gl.uniform4f(dome.at("uAtG"), b.x, 0, b.z, b.r);
    gl.uniform4f(dome.at("uLean"), b.leanX.x, b.leanZ.x, b.shake.x, 0);
    gl.uniform4f(dome.at("uSkin"), b.h, b.thin, b.most > 200 ? 1 : 0, b.seed);
    gl.uniform4f(dome.at("uTear"), ...b.at, b.torn < 0 ? 0 : b.hole);
    gl.uniform4f(dome.at("uRing"), b.r * 0.62, 0, 0, 0);
    box(dome, mid.x - wide, top, wide * 2, near.y - top + 5);
  }

  let blown = { at: -1, still: false, back: 0 };
  /** Bends the reeds: twenty times a second in the wind, not at all without. */
  function bend(play: Play): void {
    const still = Math.abs(play.gust) + Math.abs(play.tug) < 0.006;
    if (blown.at >= 0 && ((still && blown.still) || Math.abs(play.now - blown.at) < 0.05)) return;
    blades.clear();
    drawReeds(blades, reeds.back, play.now, still ? 0 : play.gust, still ? 0 : play.tug);
    const back = blades.count;
    drawReeds(blades, reeds.front, play.now, still ? 0 : play.gust, still ? 0 : play.tug);
    gl.bindBuffer(gl.ARRAY_BUFFER, layouts[2].buffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, blades.data, 0, blades.used);
    blown = { at: play.now, still, back };
  }

  function run(prog: Prog, which: 0 | 1 | 2, from: number, to: number): void {
    if (to <= from) return;
    gl.useProgram(prog.p);
    gl.bindVertexArray(layouts[which].vao);
    gl.drawArrays(gl.TRIANGLES, from, to - from);
  }

  function draw(play: Play): void {
    if (!view || gl.isContextLost()) return;
    const b = view.bog;
    const cam = b.cam;
    sheets(play);
    bend(play);

    // Everything that is a list of vertices, written first and sent once.
    lumps.clear();
    cards.clear();
    const marks = { lumps: [0], cards: [0] };
    const mark = (k: "lumps" | "cards") => marks[k].push(k === "lumps" ? lumps.count : cards.count);
    drawStrands(lumps, cam, play.strands, (s) => play.strandTop(s));
    drawDrops(lumps, cam, play.drops);
    mark("lumps");
    for (const f of play.flies) {
      drawBody(lumps, f, play.seatOf(f.perch));
      mark("lumps");
    }
    for (const l of fallen) {
      const h = play.mud.at(l.x, l.z);
      const [c, s] = [Math.cos(l.turn), Math.sin(l.turn)];
      const at = (u: number, v: number) => {
        const p = project(cam, l.x + (u * c - v * s) * l.size, h + 0.5, l.z + (u * s + v * c) * l.size);
        return [p.x, p.y, (l.which + (u + 1) / 2) / 2, (v + 1) / 2] as const;
      };
      cards.card(at(-1, -1), at(1, -1), at(-1, 1), at(1, 1), [l.light, 1, l.sunk, 0]);
    }
    mark("cards");
    for (const f of play.flies) {
      drawWings(cards, f, false);
      mark("cards");
      drawWings(cards, f, true);
      mark("cards");
    }
    drawMist(cards, play.mist);
    mark("cards");
    for (const [i, list] of [lumps, cards].entries()) {
      gl.bindBuffer(gl.ARRAY_BUFFER, layouts[i].buffer);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, list.data, 0, list.used);
    }

    scars.fill(0);
    play.scars.forEach((s, i) => {
      // It runs out quickly, then stands and melts.
      const out = 1 - Math.exp(-s.age * 1.5);
      scars.set([s.x, s.z, s.size * (0.95 + 0.75 * out), Math.min(1, s.age * 6) * (1 - s.age / scarLife(s.size)) ** 1.6], i * 4);
      scarsB.set([5 + s.size * 0.16 + 5 * out, s.seed], i * 2);
    });
    domes.fill(0);
    // The enormous one rises under everything: it needs no moat.
    play.bubbles.filter((d) => d.h > 0.6).slice(-MOST_DOMES).forEach((d, i) => domes.set([d.x, d.z, d.r, d.h], i * 4));
    play.letters.slice(0, MOST_LETTERS).forEach((l, i) => pose.set([l.x + l.side.x, l.lift.x - SUNK, l.turn.x, i * 0.37], i * 4));

    gl.viewport(0, 0, view.width, view.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    run(lump, 2, 0, blown.back);
    gl.bindVertexArray(bare);
    gl.useProgram(mud.p);
    gl.uniform4fv(mud.at("uScar[0]"), scars);
    gl.uniform2fv(mud.at("uScarB[0]"), scarsB);
    gl.uniform4fv(mud.at("uDome[0]"), domes);
    gl.uniform4fv(mud.at("uPose[0]"), pose);
    const top = b.shore.reduce((n, p) => Math.min(n, p.y), 1e9) - 12;
    box(mud, b.area.left, top, b.area.width, b.area.top + b.area.height - top);

    gl.activeTexture(gl.TEXTURE0 + U.paint);
    gl.bindTexture(gl.TEXTURE_2D, leaves);
    gl.useProgram(card.p);
    gl.uniform1f(card.at("uKind"), 0);
    run(card, 1, marks.cards[0], marks.cards[1]);

    const sorted = [...play.bubbles].sort((p, q) => p.z - q.z);
    const someDomes = (list: Bubble[]) => {
      if (!list.length) return;
      gl.bindVertexArray(bare);
      gl.useProgram(dome.p);
      gl.uniform1f(dome.at("uTime"), play.now);
      gl.uniform4fv(dome.at("uPose[0]"), pose);
      list.forEach((d) => drawDome(play, d));
    };
    someDomes(sorted.filter((d) => d.z < 0));

    gl.bindVertexArray(bare);
    gl.useProgram(letter.p);
    play.letters.slice(0, MOST_LETTERS).forEach((l, i) => {
      const [r, t] = [cut.letters[i], boxes.subarray(i * 4, i * 4 + 4)];
      const pad = 18;
      const k = l.box.right - l.box.left;
      gl.uniform4f(letter.at("uBoxL"), t[0] - pad, t[1] + pad, -pad, t[3] + 6);
      const [pu, pv] = [(pad / k) * (r.at[2] / cut.width), (pad / t[3]) * (r.at[3] / cut.height)];
      const up = (6 / t[3]) * (r.at[3] / cut.height);
      gl.uniform4f(letter.at("uRect"), rects[i * 4] - pu, rects[i * 4 + 1] - up, rects[i * 4 + 2] + 2 * pu, rects[i * 4 + 3] + pv + up);
      gl.uniform4f(letter.at("uPoseL"), l.x + l.side.x, l.lift.x, l.turn.x, i * 0.37);
      gl.uniform1f(letter.at("uWet"), Math.exp(-l.wet * 0.9));
      splats.fill(0);
      play.splats.filter((s) => s.letter === i).slice(0, MOST_SPLATS).forEach((s, n) => splats.set([s.u, s.v, s.r * Math.min(1, 0.4 + s.age * 9), s.age], n * 4));
      gl.uniform4fv(letter.at("uSplat[0]"), splats);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    });

    someDomes(sorted.filter((d) => d.z >= 0));
    run(lump, 0, marks.lumps[0], marks.lumps[1]);
    run(lump, 2, blown.back, blades.count);

    gl.activeTexture(gl.TEXTURE0 + U.paint);
    gl.bindTexture(gl.TEXTURE_2D, wings);
    gl.useProgram(card.p);
    gl.uniform1f(card.at("uKind"), 1);
    play.flies.forEach((_, i) => {
      run(card, 1, marks.cards[1 + i * 2], marks.cards[2 + i * 2]);
      run(lump, 0, marks.lumps[1 + i], marks.lumps[2 + i]);
      run(card, 1, marks.cards[2 + i * 2], marks.cards[3 + i * 2]);
    });
    gl.useProgram(card.p);
    gl.uniform1f(card.at("uKind"), 2);
    const n = marks.cards.length;
    run(card, 1, marks.cards[n - 2], marks.cards[n - 1]);
    gl.bindVertexArray(null);
  }

  return {
    setView, draw,
    dispose: () => {
      textures.forEach((t) => gl.deleteTexture(t));
      layouts.forEach((l) => [gl.deleteVertexArray(l.vao), gl.deleteBuffer(l.buffer)]);
      gl.deleteVertexArray(bare);
    },
  };
}
