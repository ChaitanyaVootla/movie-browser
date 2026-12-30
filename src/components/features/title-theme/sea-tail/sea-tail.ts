/** On Stranger Tides: night water carries the burning sea on, and out of it, beside the title, stands the tail of a mermaid. */
import { clamp } from "../kit";
import { SCREEN_VERT } from "../ring-mail/gl";
import type { Body, HostSpec, Room } from "../ring-mail/host";
import { berth, nearness, PEOPLE, PICTURE, placeSea } from "./place";
import { FLUKE, tipOf } from "./pose";
import { MOST_DROPS as MOST, Sea } from "./sea";
import { CROWN_FRAG, CROWN_VERT, DROP_FRAG, DROP_VERT, TITLE_FRAG, TITLE_VERT } from "./splash.glsl";
import { Swimmer } from "./swim";
import { BODY_FRAG, BODY_VERT, FLUKE_FRAG, FLUKE_VERT } from "./tail.glsl";
import { MIRROR, SKY, SKY_FRAG, WATER_FRAG, WAVE, WAVE_FRAG } from "./water.glsl";

const [P_SKY, P_WAVE, P_WATER, P_BODY, P_FLUKE, P_CROWN, P_DROP, P_TITLE] = [0, 1, 2, 3, 4, 5, 6, 7];
const DROP = 8;

/** A sheet of `across` x `along` squares; u goes from `from` to 1. */
function sheet(across: number, along: number, from: number): { points: Float32Array<ArrayBuffer>; order: Uint16Array<ArrayBuffer> } {
  const points = new Float32Array((across + 1) * (along + 1) * 2);
  const order = new Uint16Array(across * along * 6);
  let [n, m] = [0, 0];
  for (let j = 0; j <= along; j++)
    for (let i = 0; i <= across; i++) {
      points[n++] = from + (1 - from) * (i / across);
      points[n++] = j / along;
      if (i < across && j < along) {
        const a = j * (across + 1) + i;
        order.set([a, a + 1, a + across + 1, a + 1, a + across + 2, a + across + 1], m);
        m += 6;
      }
    }
  return { points, order };
}

function build(room: Room): Body {
  const { gl, store, scene, px, rng, time, bind } = room;
  const s = placeSea(scene);
  const sea = new Sea(rng, s.size, room.toLetters, () => soak(1));
  const she = new Swimmer(s, room, rng, time, sea);
  /** Water on the letters: how much, since when, which drops. */
  const wet = { much: 0, since: 0, seed: 1, stay: 0 };
  const soak = (much: number) => {
    if (wet.much < 0.15) {
      wet.since = 0;
      wet.seed = Math.floor(rng() * 60);
    }
    wet.much = Math.max(wet.much, much);
    wet.stay = 2.6;
  };

  // Once: sky and waves.
  const fine = Math.min(px, 1.25);
  const [w, h] = [Math.round(s.width * fine), Math.round(s.height * fine)];
  const frameOf = (texture: WebGLTexture | null) => {
    const f = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    return f;
  };
  const sky = store.texture(SKY, gl.CLAMP_TO_EDGE, gl.LINEAR_MIPMAP_LINEAR, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null));
  const once = frameOf(sky);
  gl.viewport(0, 0, w, h);
  gl.disable(gl.BLEND);
  gl.disable(gl.DEPTH_TEST);
  const water = { uSky: SKY, uWave: WAVE, uMirror: MIRROR, uSea: [s.horizon, s.home.y, (s.home.y - s.horizon) / 0.21, 1], uEnd: s.end, uShore: s.shore, uPxl: px };
  bind(P_SKY, { ...water, uGrid: [w, h] });
  gl.bindVertexArray(null);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.deleteFramebuffer(once);
  gl.activeTexture(gl.TEXTURE0 + SKY);
  gl.bindTexture(gl.TEXTURE_2D, sky);
  gl.generateMipmap(gl.TEXTURE_2D);
  store.baked(WAVE, 512, room.programs[P_WAVE], { uGrid: [512, 512] }, gl.REPEAT, gl.LINEAR_MIPMAP_LINEAR);

  // Every frame: she alone, small, for the water to mirror.
  const [mw, mh] = [Math.round(s.width * 0.6), Math.round(s.height * 0.6)];
  const mirror = frameOf(store.texture(MIRROR, gl.CLAMP_TO_EDGE, gl.LINEAR, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, mw, mh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)));
  const deep = gl.createRenderbuffer();
  gl.bindRenderbuffer(gl.RENDERBUFFER, deep);
  gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, mw, mh);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, deep);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);

  const solid = (across: number, along: number, from: number) => {
    const { points, order } = sheet(across, along, from);
    const array = store.array((attribute) => {
      store.buffer(gl.ARRAY_BUFFER, points, gl.STATIC_DRAW);
      attribute(0, 2, 2, 0);
      store.buffer(gl.ELEMENT_ARRAY_BUFFER, order, gl.STATIC_DRAW);
    });
    return () => {
      gl.bindVertexArray(array);
      gl.drawElements(gl.TRIANGLES, order.length, gl.UNSIGNED_SHORT, 0);
    };
  };
  const [body, fluke, crown] = [solid(110, 44, 0), solid(150, 44, -1), solid(140, 18, 0)];
  const flying = new Float32Array(MOST * DROP);
  let drops: WebGLBuffer | null = null;
  const dropArray = store.array((attribute) => {
    drops = store.buffer(gl.ARRAY_BUFFER, flying.byteLength, gl.DYNAMIC_DRAW);
    attribute(0, 4, DROP, 0, 1);
    attribute(1, 4, DROP, 4, 1);
  });

  let guests: Swimmer[] = [];
  let playing = false;
  /** Many of them, for the third click: far and near, wherever there is room. */
  const company = (): Swimmer[] => {
    const wide = s.phone ? [[0.92, 0.7]] : [[0.36, 0.35], [0.62, 0.2], [0.72, 0.55], [0.86, 0.3], [0.955, 0.75], [0.5, 0.16]];
    const all: Swimmer[] = [];
    for (const [u, near] of wide) {
      const x = s.phone ? u * s.width : she.s.home.x + (s.width - she.s.home.x) * (u - 0.3) * 1.42;
      const at = berth(s, room, x, s.horizon + near * (s.home.y - s.horizon));
      if (at.up < 0.34 || [she, ...all].some((o) => Math.abs(o.x - at.x) < 58 * s.size && o !== she) || Math.abs(at.x - s.home.x) < 125 * s.size) continue;
      const side = rng() < 0.5 ? -1 : 1;
      all.push(new Swimmer(s, room, rng, time, sea, { a0: side * 0.2, a1: side * 0.05, a2: side * -0.55, turn: side * 0.5 }, at));
    }
    return all.sort((a, b) => a.y - b.y);
  };

  const finale = () => {
    playing = true;
    guests = company();
    const size = s.phone ? 130 : 240;
    she.strike(she.x > s.ink.left + s.ink.width / 2 ? -1 : 1, size, () => she.goHome());
    guests.forEach((g, i) => time.after(1.0 + i * 0.16, () => g.goTo(g.x, g.y)));
    // All at once they look to the title, then strike one after the other, she last.
    time.after(3.0, () => guests.forEach((g) => g.lookAt(s.ink.left + s.ink.width / 2, s.ink.top)));
    guests.forEach((g, i) => time.after(3.9 + i * 0.2, () => g.strike(rng() < 0.5 ? -1 : 1, 120, () => g.leave())));
    time.after(4.0 + guests.length * 0.2, () => she.strike(-1, size * 1.15));
    time.after(6.6 + guests.length * 0.2, () => {
      guests = [];
      playing = false;
    });
  };

  const line = (who: Swimmer) => ({ uAt: who.line.at, uSide: who.line.side, uRoot: who.line.root, uAlong: who.line.along, uSpan: spanOf(who), uStand: [who.x, who.y, who.size, who.pose().up], uFlow: sea.flow });
  const spanOf = (who: Swimmer): number[] => {
    const at = who.line.side.length - 4;
    const [a, b] = [who.line.side, who.line.along];
    const d = a[at] * b[0] + a[at + 1] * b[1] + a[at + 2] * b[2];
    const v = [0, 1, 2].map((i) => a[at + i] - b[i] * d);
    const n = Math.hypot(v[0], v[1], v[2]) || 1;
    return v.map((c) => c / n);
  };
  const tail = (who: Swimmer, flip: number, dim: number, before: number) => {
    if (who.hidden) return;
    const p = who.pose();
    const own = { ...water, ...line(who), uFlip: flip, uDim: dim, uBefore: before, uFan: [0.3 + 0.72 * p.spread, FLUKE, p.curl, 0.35], uWide: 14 };
    bind(P_BODY, own);
    body();
    bind(P_FLUKE, own);
    fluke();
  };

  const inWater = (x: number, y: number) => y > s.horizon + 6 && s.texts.every((t) => x < t.left - 6 || x > t.left + t.width + 6 || y < t.top - 6 || y > t.top + t.height + 6);
  let waits = 0;

  return {
    click(go, x, y) {
      if (playing) return;
      if (go === 3) return finale();
      const size = s.phone ? 96 : 190;
      const far = Math.hypot(x - she.x, (y - she.y) * 2) > 150 * s.size && inWater(x, y);
      sea.ring(x, clamp(y, s.horizon + 8, s.height), inWater(x, y) ? 0.9 : 0);
      if (far || go === 2) return she.goTo(far ? x : s.home.x + (rng() - 0.5) * 60 * s.size, far ? y : s.home.y, () => she.strike(go === 2 ? 1 : -1, size));
      she.strike(x < she.x ? -1 : 1, size);
    },
    stroke(step) {
      const { x, y } = step.to;
      she.lookAt(x, y);
      if (inWater(x, y) && rng() < 0.22) sea.ring(x, y, clamp(step.speed / 1200, 0.2, 0.8));
      const k = she.size;
      const tip = tipOf(she.line);
      const [dx, dy] = [x - she.x - tip[0] * k, y - she.y + tip[1] * k];
      if (Math.hypot(dx, dy) < 120 * k) she.flick(clamp((step.to.x - step.from.x) / 40, -0.5, 0.5));
    },
    hover(p) {
      if (playing) return false;
      she.lookAt(p.x, p.y);
      // Over open water she comes to the hand.
      if (inWater(p.x, p.y) && Math.abs(p.x - she.x) > 170 * s.size && she.state === "stand") {
        const mine = ++waits;
        const { x, y } = p;
        time.after(0.45, () => mine === waits && she.state === "stand" && !playing && berth(s, room, x, y).x !== she.x && Math.abs(berth(s, room, x, y).x - she.x) > 80 * s.size && she.goTo(x, y));
        time.after(9, () => mine === waits && !playing && she.goHome());
      }
      return true;
    },
    alone(turn) {
      if (playing) return;
      if (turn % 2 === 1) {
        she.flick(0.42);
        she.lookAt(s.ink.left + s.ink.width * 0.4, s.ink.top);
        time.after(1.5, () => she.lookAt(she.x + 260 * s.size, s.horizon));
        time.after(2.7, () => she.calm());
      } else she.goHome();
    },
    step(dt) {
      let moves = she.step(dt);
      for (const g of guests) moves = g.step(dt) || moves;
      if (wet.much > 0) {
        wet.since += dt;
        wet.stay -= dt;
        if (wet.stay < 0) wet.much = Math.max(0, wet.much - dt * 0.8);
        moves = true;
      }
      return sea.step(dt, moves);
    },
    draw() {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.clearColor(0, 0, 0, 0);
      gl.depthMask(true);
      gl.depthFunc(gl.LEQUAL);
      gl.enable(gl.DEPTH_TEST);
      gl.bindFramebuffer(gl.FRAMEBUFFER, mirror);
      gl.viewport(0, 0, mw, mh);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      tail(she, 1, 1, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      gl.disable(gl.DEPTH_TEST);
      gl.bindVertexArray(null);
      const { foam } = sea;
      bind(P_WATER, { ...water, uFlow: sea.flow, uRing: sea.rings, uStand: [she.x, she.y, she.size, she.pose().up], uShade: [she.x, she.y + 10 * s.size, 120 * she.size, she.shade], uFoam: [foam.x, foam.y, foam.size, foam.much] });
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      gl.enable(gl.DEPTH_TEST);
      for (const g of guests) {
        const dim = clamp(0.45 + 0.4 * nearness(s, g.y), 0.4, 1);
        tail(g, -1, 0.22, 1);
        gl.clear(gl.DEPTH_BUFFER_BIT);
        tail(g, 1, dim, 1);
        gl.clear(gl.DEPTH_BUFFER_BIT);
      }
      tail(she, 1, 1, 1);
      gl.disable(gl.DEPTH_TEST);
      for (const c of sea.crowns) {
        bind(P_CROWN, { ...water, uCrown: [c.x, c.y, c.age, c.size], uSeed: c.seed, uFlow: sea.flow });
        crown();
      }
      if (sea.drops.length) {
        sea.drops.slice(0, MOST).forEach((d, i) => flying.set([d.x, d.y, d.vx, d.vy, d.soft ? d.r * (1.6 - (0.9 * d.left) / d.life) : d.r, (d.soft ? 0.13 : 0.85) * Math.min(1, (d.left / d.life) * 3), d.white, d.soft], i * DROP));
        bind(P_DROP, water);
        gl.bindVertexArray(dropArray);
        gl.bindBuffer(gl.ARRAY_BUFFER, drops);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, flying, 0, Math.min(MOST, sea.drops.length) * DROP);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Math.min(MOST, sea.drops.length));
      }
      gl.bindVertexArray(null);
      bind(P_TITLE, { uWet: [wet.much, wet.since, wet.seed, 0] });
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
  };
}

export const SEA_TAIL: HostSpec = {
  id: "sea-tail",
  picture: PICTURE,
  people: PEOPLE,
  letters: "mine",
  alone: [0.4, 27, 38], // counted from its start: her own movement and the last rings take 10.5 s, then at least 15 s of rest
  programs: [[SCREEN_VERT, SKY_FRAG], [SCREEN_VERT, WAVE_FRAG], [SCREEN_VERT, WATER_FRAG], [BODY_VERT, BODY_FRAG], [FLUKE_VERT, FLUKE_FRAG], [CROWN_VERT, CROWN_FRAG], [DROP_VERT, DROP_FRAG], [TITLE_VERT, TITLE_FRAG]],
  area: (s) => ({ left: 0, top: 0, width: s.width, height: s.height }),
  build,
};
