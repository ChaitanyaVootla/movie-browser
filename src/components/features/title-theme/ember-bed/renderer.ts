/** Draws the fire, the bank and the storm on one canvas under the title, and keeps the small sheet of air the flames live in. */
import { clamp, type Rect } from "../kit";
import { MOTE_PROGRAM, SPOT_PROGRAM, TRACE_PROGRAM } from "./air.glsl";
import { BAKE_PROGRAM, BANK_PROGRAM, MOST_ROWS } from "./bank.glsl";
import { FULL_VERT, RECT_VERT } from "./common.glsl";
import { COALS_PROGRAM, STICK_PROGRAM } from "./fire.glsl";
import { AIR_FRAG, FLAME_FRAG, GAS_FRAG, PRESS_FRAG, SOURCES, SPREAD_FRAG } from "./flame.glsl";
import { createGpu } from "./gpu";
import { bankRect, BED, CREST_POINTS, flameRect, type EmberScene } from "./layout";
import { busy, sourcesOf, type Play } from "./play";
import { COALS, NOISE, SKIN, type Relief } from "./relief";
import { MOST_PIECES, MOST_SPOTS, writeTraces } from "./sparks";
import { MOST_STICKS, SLOTS, type Stick } from "./sticks";

export const PROGRAMS = [
  [FULL_VERT, AIR_FRAG], [FULL_VERT, SPREAD_FRAG], [FULL_VERT, PRESS_FRAG], [FULL_VERT, GAS_FRAG],
  BAKE_PROGRAM, BANK_PROGRAM, COALS_PROGRAM, STICK_PROGRAM, [RECT_VERT, FLAME_FRAG], MOTE_PROGRAM, TRACE_PROGRAM, SPOT_PROGRAM,
] as const;
const [AIR, SPREAD, PRESS, GAS, BAKE, BANK, COAL, STICK, FLAME, MOTE, TRACE, SPOT] = PROGRAMS.map((_, i) => i);
/** Texture units, one picture each for good. */
const U = { heights: 9, noise: 0, air: 1, press: 2, gas: 3, spread: 4, coals: 5, skins: 6, sky: 7, warm: 8 };
/** One cell of the sheet of air, px at scale 1. */
const CELL = 1.35;
const PRESSES = 2;
const STARS = 150;

export interface Renderer {
  place: (l: EmberScene, dpr: number) => void;
  draw: (p: Play, dt: number) => void;
  dispose: () => void;
}

export function createRenderer(gl: WebGL2RenderingContext, programs: readonly WebGLProgram[], relief: Relief): Renderer | null {
  // Without half floats to draw into there is no air to burn in.
  if (!gl.getExtension("EXT_color_buffer_float") && !gl.getExtension("EXT_color_buffer_half_float")) return null;
  const g = createGpu(gl, programs);
  const bare = gl.createVertexArray();
  const picture = (unit: number, w: number, h: number, bytes: Uint8Array, wrap: number) => {
    const t = g.texture({ wrap, min: gl.LINEAR_MIPMAP_LINEAR });
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, bytes);
    gl.generateMipmap(gl.TEXTURE_2D);
    g.bind(unit, t);
  };
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  g.bind(U.noise, g.texture({ wrap: gl.REPEAT, min: gl.LINEAR }));
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, NOISE, NOISE, 0, gl.RGBA, gl.FLOAT, relief.noise);
  picture(U.coals, COALS.width, COALS.height, relief.coals, gl.CLAMP_TO_EDGE);
  picture(U.skins, SKIN.width, SKIN.height * SKIN.rows, relief.skins, gl.REPEAT);

  const [gw, gh] = [Math.round(400 / CELL), Math.round(226 / CELL)];
  const sheet = (w: number, h: number) => {
    const texture = g.texture({ wrap: gl.CLAMP_TO_EDGE, min: gl.LINEAR });
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    return { texture, target: g.target(texture), w, h };
  };
  type Sheet = ReturnType<typeof sheet>;
  const half = [gw >> 1, gh >> 1] as const;
  const air: [Sheet, Sheet] = [sheet(gw, gh), sheet(gw, gh)];
  const gas: [Sheet, Sheet] = [sheet(gw, gh), sheet(gw, gh)];
  const press: [Sheet, Sheet] = [sheet(...half), sheet(...half)];
  const parts = sheet(...half);

  g.bind(U.air, air[0].texture);
  g.bind(U.press, press[0].texture);
  g.bind(U.gas, gas[0].texture);
  g.bind(U.spread, parts.texture);

  const names: Record<string, number> = { uNoise: U.noise, uAir: U.air, uPress: U.press, uGas: U.gas, uSpread: U.spread, uCoals: U.coals, uSkin: U.skins, uSky: U.sky, uWarm: U.warm, uHeights: U.heights };
  programs.forEach((_, i) => {
    g.use(i);
    for (const [name, unit] of Object.entries(names)) g.sampler(name, unit);
  });

  // Behind the flames, before them, and those that do not burn.
  const sticks = [0, 1, 2].map(() => ({ ...g.instances(3, MOST_STICKS), n: 0 }));
  let owedSticks = 0;
  const traces = g.instances(2, MOST_PIECES);
  const spots = g.instances(2, MOST_SPOTS);
  const stickData = new Float32Array(MOST_STICKS * 12);
  const traceData = new Float32Array(MOST_PIECES * 8);
  const spotData = new Float32Array(MOST_SPOTS * 8);
  const sources = new Float32Array(SOURCES * 4);

  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.clearColor(0, 0, 0, 0);

  let l: EmberScene | null = null;
  let [bank, flames]: Rect[] = [{ left: 0, top: 0, width: 1, height: 1 }, { left: 0, top: 0, width: 1, height: 1 }];
  let baked: { heights: Sheet; sky: Sheet; warm: Sheet } | null = null;
  let bakedAt = "";
  let flakes = 0;

  let wide = 0;
  const into = (t: Sheet) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.target);
    if (wide !== t.w) gl.viewport(0, 0, (wide = t.w), t.h);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const swap = (pair: [Sheet, Sheet], unit: number) => {
    into(pair[1]);
    pair.reverse();
    g.bind(unit, pair[0].texture);
  };
  const rect = (r: Rect) => g.set("uRect", r.left, r.top, r.width, r.height);

  /** One step of the air: it is pushed, made to keep its volume, and carries the burning gas. */
  const breathe = (p: Play, s: EmberScene, dt: number) => {
    const cell = CELL * s.s;
    const ground = (flames.top + flames.height - s.fire.y) / cell;
    const h = p.hand;
    const moving = clamp(1 - (p.time - h.seen) * 7, 0, 1) * (p.held ? 0.3 : 1);
    gl.bindVertexArray(bare);
    const wind = p.wind / CELL;
    const blown = clamp(Math.abs(p.wind) / 420, 0, 1);
    g.use(AIR);
    g.set("uGrid", gw, gh, ground, dt);
    g.set("uTime", p.time);
    g.set("uWind", wind, 0, 1.5 + 5 * blown, 1500 * (1 - 0.72 * p.shelter));
    g.set("uHand", (h.x - flames.left) / cell, (flames.top + flames.height - h.y) / cell, clamp(h.vx / cell, -700, 700), clamp(-h.vy / cell, -500, 500));
    g.set("uReach", 42 / CELL, moving * 0.5);
    g.set("uLift", 980 + 300 * p.breath + 180 * p.shelter);
    swap(air, U.air);
    g.use(SPREAD);
    g.set("uGrid", gw, gh, ground, 0);
    into(parts);
    g.use(PRESS);
    for (let i = 0; i < PRESSES; i++) swap(press, U.press);
    g.use(GAS);
    g.set("uGrid", gw, gh, ground, dt);
    g.set("uTime", p.time);
    sourcesOf(p, sources);
    for (let i = 0; i < SOURCES; i++) {
      sources[i * 4] = (s.fire.x + sources[i * 4] * s.s - flames.left) / cell;
      sources[i * 4 + 1] = ground + sources[i * 4 + 1] / CELL;
      sources[i * 4 + 2] /= CELL;
    }
    g.list("uSources[0]", sources);
    g.set("uBurn", clamp(1.95 - 0.85 * p.flame - 0.2 * p.shelter, 0.72, 2.2) * (1 + 0.25 * blown), wind, 0, 0);
    swap(gas, U.gas);
  };

  const bake = (s: EmberScene, dpr: number) => {
    const [w, h] = [Math.max(1, Math.round(bank.width * dpr)), Math.max(1, Math.round(bank.height * dpr))];
    const key = JSON.stringify([s, dpr]);
    if (key === bakedAt) return;
    bakedAt = key;
    const plain = () => {
      const texture = g.texture({ wrap: gl.CLAMP_TO_EDGE, min: gl.LINEAR });
      return { texture, target: g.target(texture), w, h };
    };
    baked ??= { heights: plain(), sky: plain(), warm: plain() };
    gl.disable(gl.BLEND);
    gl.bindVertexArray(bare);
    g.use(BAKE);
    rect(bank);
    g.set("uThin", ...s.thin);
    const crest = new Float32Array(CREST_POINTS * 2);
    s.crest.forEach(([x, y], i) => crest.set([x, y], i * 2));
    gl.uniform2fv(gl.getUniformLocation(programs[BAKE], "uCrest[0]"), crest);
    const rows = new Float32Array(MOST_ROWS * 4);
    s.rows.slice(0, MOST_ROWS).forEach((r, i) => rows.set([r.left, r.top, r.width, r.height], i * 4));
    g.list("uRows[0]", rows);
    for (const [i, t] of [baked.heights, baked.sky, baked.warm].entries()) {
      // The heights need no more than one a css px.
      Object.assign(t, i ? { w, h } : { w: Math.round(bank.width), h: Math.round(bank.height) });
      g.bind(15, t.texture);
      if (i) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, t.w, t.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, t.w, t.h, 0, gl.RGBA, gl.HALF_FLOAT, null);
      g.set("uSize", t.w, t.h);
      g.set("uEnd", s.foot, s.soft, i, Math.min(MOST_ROWS, s.rows.length));
      into(t);
      if (!i) g.bind(U.heights, t.texture);
    }
    g.bind(U.sky, baked.sky.texture);
    g.bind(U.warm, baked.warm.texture);
  };

  const layerOf = (k: Stick) => (k.place !== "fire" ? 2 : SLOTS[k.slot].back ? 0 : 1);
  /** They burn slowly: at rest a few times a second is enough. */
  const writeSticks = (list: readonly Stick[]) => {
    sticks.forEach((layer, which) => {
      layer.n = 0;
      for (const k of list) {
        if (layerOf(k) !== which) continue;
        const rock = k.rock.x;
        stickData.set([k.x, k.y - Math.abs(rock) * 6, k.angle + rock * 0.25, k.half, k.thick, k.skin, k.left, k.right, k.seed, k.snow, k.heat, k.rest], layer.n++ * 12);
      }
      if (layer.n) layer.write(stickData, layer.n);
    });
  };
  const drawSticks = (which: number) => {
    if (!sticks[which].n) return;
    gl.bindVertexArray(sticks[which].vao);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, sticks[which].n);
  };

  return {
    place(scene, dpr) {
      l = scene;
      [bank, flames] = [bankRect(scene), flameRect(scene)];
      programs.forEach((_, i) => {
        g.use(i);
        g.set("uView", scene.width, scene.height, dpr, scene.s);
        g.set("uFire", scene.fire.x, scene.fire.y, scene.beside ? 1 : 0, scene.phone ? 1 : 0);
      });
      flakes = Math.round(clamp((scene.width * scene.height) / 3000, 60, 250));
      bake(scene, dpr);
    },
    draw(p, dt) {
      if (!l || !baked) return;
      const s = l;
      gl.disable(gl.BLEND);
      if (dt > 0) breathe(p, s, Math.min(dt, 1 / 28));
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
      wide = 0;
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND);
      owedSticks -= dt;
      if (owedSticks <= 0 || dt <= 0 || busy(p)) {
        owedSticks = 0.17;
        writeSticks(p.sticks);
      }
      const shine = (p.light.left + p.light.right) / 2;
      const coals = p.coals + p.coal.hot * 0.5;

      // The light in the snowy air, then what flies in it.
      let n = 0;
      const spot = (x: number, y: number, r: number, much: number, kind: number, seed: number, warm: number, turn: number) => {
        if (n < MOST_SPOTS) spotData.set([x, y, r, much, kind, seed, warm, turn], n++ * 8);
      };
      spot(s.fire.x + p.lean * 34 * s.s, s.fire.y - 34 * s.s, (s.phone ? 250 : 330) * s.s, clamp(0.3 * shine + 0.03 * coals, 0, 0.5), 2, 0, 0, 0);
      const near = (x: number, y: number) => clamp((shine * 0.9 + coals * 0.12) / (1 + ((x - s.fire.x) ** 2 + (y - s.fire.y) ** 2) / (70 * s.s) ** 2), 0, 1);
      for (const c of p.crumbs) spot(c.x, c.y, c.r, 1, 1, c.r, near(c.x, c.y), 0);
      for (const f of p.puffs) {
        const t = f.age / f.life;
        spot(f.x, f.y, f.r, f.thick * Math.min(1, t * 7) * (1 - t) ** 1.3, 0, f.seed, near(f.x, f.y), f.turn);
      }
      gl.bindVertexArray(bare);
      g.use(BANK);
      rect(bank);
      g.set("uTime", p.time);
      g.set("uLight", p.light.left * 0.62, p.light.right * 0.62, coals * 0.55, 0.9);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      g.use(COAL);
      rect({ left: s.fire.x - (BED.rx + 9) * s.s, top: s.fire.y - (BED.ry + 10) * s.s, width: (BED.rx + 9) * 2 * s.s, height: (BED.rx + 9) * 0.667 * s.s });
      g.set("uTime", p.time);
      g.set("uHeat", p.coals, shine, p.coal.x, p.coal.hot);
      g.set("uDraught", p.draught, 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      g.use(STICK);
      g.set("uTime", p.time);
      g.set("uFlames", shine, coals, 0.8, 1);
      drawSticks(0);
      if (p.flame > 0.015) {
        gl.bindVertexArray(bare);
        g.use(FLAME);
        rect(flames);
        g.set("uGrid", gw, gh, (flames.top + flames.height - s.fire.y) / (CELL * s.s), 0);
        g.set("uBright", clamp(0.45 + p.flame * 0.75, 0, 1.25));
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      g.use(STICK);
      drawSticks(1);
      g.set("uFlames", shine, coals, 0.8, 0);
      drawSticks(2);

      spots.write(spotData, n);
      g.use(SPOT);
      g.set("uTime", p.time);
      gl.bindVertexArray(spots.vao);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
      const pieces = writeTraces(p.sparks, p.time, traceData);
      if (pieces) {
        traces.write(traceData, pieces);
        g.use(TRACE);
        g.set("uFace", s.face);
        gl.bindVertexArray(traces.vao);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, pieces);
      }
      g.use(MOTE);
      gl.bindVertexArray(bare);
      g.set("uTime", p.time);
      g.set("uDrift", p.drift.x, p.drift.y, p.drift.vx, p.drift.vy);
      g.set("uHand", p.hand.x, p.hand.y, 78 * s.s, p.shelter);
      g.set("uLit", shine, s.face, -1, 0);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Math.round(flakes * clamp(p.params.storm, 0, 1.6)));
      if (p.stars >= 0) {
        g.set("uLit", shine, s.face, p.stars, 0);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, s.phone ? 80 : STARS);
      }
    },
    dispose() {
      g.dispose();
      gl.deleteVertexArray(bare);
    },
  };
}
