/** The Hobbit: The Desolation of Smaug: the still's hill of gold goes on under the title, and something huge moves in it. */
import { pageEnd } from "../climbing-grains/page-end";
import { between, clamp, smoothstep } from "../kit";
import type { SurfaceScene } from "../kit/surface";
import type { Body, HostSpec, Room } from "../ring-mail/host";
import { SPECK_FRAG, SPECK_VERT, speckDrawer, Specks } from "../ring-mail/specks";
import { EACH, faceOf, heap, MOST_LOOSE, Pile } from "./pile";
import { BELOW_FRAG, BELOW_VERT, COIN_FRAG, COIN_VERT, LETTER_FRAG, LETTER_VERT, TAIL_FRAG, TAIL_STEPS, TAIL_VERT } from "./shaders";

const [BELOW, COIN, TAIL, LETTER, SPECK] = [0, 1, 2, 3, 4];

/** On a tablet the still lies behind everything. */
const behind = (s: SurfaceScene) => !s.phone && s.still.left < s.ink.left;

/** Up to where our coins lie: to the right on a desk (short of the beast in the still), from here down on a phone. */
function edgeOf(s: SurfaceScene): number {
  if (s.phone) return s.still.top + s.still.height * 0.6;
  return behind(s) ? s.width + 200 : s.still.left + s.still.width * 0.262;
}

function build(room: Room): Body {
  const { gl, store, scene: s, time, bind, rng, now, toLetters, toPeople } = room;
  const k = s.phone ? 0.74 : Math.min(1.5, s.height / 540);
  const edge = edgeOf(s);
  const right = Math.min(s.width, s.phone ? s.width : edge);
  const { still } = s;
  const canvas = gl.canvas as HTMLCanvasElement;
  // The host lets the foot of the canvas go; here the page's half-dark still would shine through the gold. We end in its dark.
  for (const p of ["-webkit-mask-image", "mask-image"]) canvas.style.removeProperty(p);
  const end = pageEnd(canvas.closest("section"), s.phone, s.height);
  /** The still's coins, measured: small behind, bigger before. */
  const coin = still.width / 960;
  const radius = (y: number) => {
    if (!s.phone) return coin * (4 + 3 * clamp((y - still.top) / still.height, 0, 1.1));
    return Math.max(2.2, coin * 6 * (1 + Math.max(0, y - edge) / 90));
  };
  const pile = new Pile(heap({
    width: right, height: s.height, size: k, radius, toLetters,
    there: (x, y) => (s.phone ? smoothstep(edge + 6, edge + 90, y) : 1 - smoothstep(still.left - 60, edge - 4, x)) * smoothstep(4, 34, toPeople(x, y)),
  }, rng), k, rng, s.phone ? 5 : 6.2 * coin);
  const { heap: coins } = pile;
  const specks = new Specks(rng);
  const breath = { x: s.phone ? s.width * 0.5 : right * 0.56, y: s.height * 0.52, r: (s.phone ? 210 : 300) * (s.phone ? 1 : k), rise: 0 };
  const tail = { front: 0, back: 0, high: 0, slide: 0, heat: 0, half: s.phone ? 22 : 46 * k };
  /** Where the tail comes up: over the title, on a tablet to the right of it. */
  const way = behind(s) ? [s.ink.left + s.ink.width + 10, s.width] : [0, right];
  const path = behind(s) ? [s.ink.top + s.ink.height * 0.62, 30, way[0], s.width + 60] : s.phone ? [s.ink.top - 14, 0, 0, s.width + 60] : [Math.max(104 * k, s.ink.top - 30 * k), 52 * k, right * 0.6, right - 2];
  const pathAt = (x: number) => path[0] + path[1] * smoothstep(path[2], path[3], x);
  const waves: { x: number; y: number; from: number; much: number }[] = [];
  /** Where it was dug open: the warmth below shows for a moment. */
  const digs: { x: number; y: number; r: number; from: number; much: number }[] = [];
  const GLOWS = 1.5;
  let busy = false;

  const own = coins.n - coins.over;
  const [rest, turn, off] = [store.buffer(gl.ARRAY_BUFFER, coins.rest, gl.STATIC_DRAW), store.buffer(gl.ARRAY_BUFFER, coins.turn, gl.STATIC_DRAW), store.buffer(gl.ARRAY_BUFFER, coins.off, gl.DYNAMIC_DRAW)];
  const some = (first: number) => store.array((attribute) => {
    [rest, turn, off].forEach((b, i) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      attribute(i, 4, EACH, first * EACH, 1);
    });
  });
  const mine = some(0);
  const feet = some(own);
  const flying = new Float32Array(MOST_LOOSE * 12);
  let flyingBuffer: WebGLBuffer | null = null;
  const flies = store.array((attribute) => {
    flyingBuffer = store.buffer(gl.ARRAY_BUFFER, flying.byteLength, gl.DYNAMIC_DRAW);
    for (let i = 0; i < 3; i++) attribute(i, 4, 12, i * 4, 1);
  });
  const none = store.array(() => undefined);
  const drawSpecks = speckDrawer(store);

  /** How high the ground is lifted there; as in the shader. */
  const lift = (x: number, y: number) => {
    const [dx, dy] = [(x - breath.x) / breath.r, ((y - breath.y) / breath.r) * 1.4];
    return -breath.rise * Math.exp(-dx * dx - dy * dy);
  };
  const ripple = (x: number, y: number, much: number) => {
    waves.push({ x, y, from: now(), much });
    if (waves.length > 3) waves.shift();
  };
  const dig = (x: number, y: number, r: number, much: number) => {
    const last = digs[digs.length - 1];
    if (last && Math.hypot(last.x - x, last.y - y) < r * 0.55) {
      last.from = now();
      last.much = Math.min(1, Math.max(last.much, much));
      return;
    }
    digs.push({ x, y, r, from: now(), much });
    if (digs.length > 8) digs.shift();
  };
  const glitter = (x: number, y: number, n: number, wide: number) =>
    specks.throw({ n, x, y, wide, high: wide * 0.5, speed: 60, angle: -Math.PI / 2, spread: 3, size: [0.5, 1.6], color: [1, 0.82, 0.4], much: 0.9, life: 0.8, gravity: 60, drag: 2, soft: 0.5 });
  /** Gold comes down from (x, y): each frame a push where the front is. */
  const avalanche = (x: number, y: number, wide: number, far: number, seconds: number, drift: number, wait = 0) => {
    let last = 0;
    time.over(seconds, (t) => {
      const [px, py] = [x + drift * t, y + far * t];
      const dt = (t - last) * seconds;
      last = t;
      if (dt <= 0) return;
      pile.push(px, py, wide, drift * 5 * dt, 3300 * k * dt, 500 * k * dt);
      if (rng() < 0.6) pile.throw(1 + Math.floor(rng() * 2), px, py + wide * 0.3, wide * 0.9, drift * 0.8, -150 * k, 90 * k);
    }, wait);
  };
  /** The tail comes up through the gold, from the left to the beast in the still, and goes down again. */
  const rise = (high: number, seconds: number, from: number, to: number, heat: number, wait: number) => {
    const long = to - from;
    let last = 0;
    time.over(seconds, (t) => {
      const dt = (t - last) * seconds;
      last = t;
      const go = t * t * (3 - 2 * t);
      tail.front = from + long * Math.min(1, go * 1.9) + tail.half;
      tail.back = from - tail.half * 3 + long * Math.max(0, go * 1.9 - 0.9) * 1.25;
      tail.high = high * Math.sin(Math.PI * Math.min(1, t * 1.02)) ** 0.55;
      tail.slide = go * long * 0.42;
      tail.heat = heat * Math.sin(Math.PI * t) ** 2;
      if (dt <= 0 || t > 0.9) return;
      // Gold runs down before it all along the piece that is out.
      const [a, b] = [Math.max(from, tail.back + tail.half * 2), Math.min(to, tail.front)];
      for (let i = 0; i < 3; i++) {
        const x = between(rng, a, b);
        const y = pathAt(x) + tail.half * between(rng, 0.2, 1);
        pile.push(x, y, tail.half * 2, between(rng, -260, 260) * k * dt * 6, 1500 * k * dt * high, 700 * k * dt);
        if (rng() < 0.2 * high) pile.throw(1 + Math.floor(rng() * 2.2), x, y - tail.half * 1.7 * high, tail.half, between(rng, -60, 60), -170 * k, 70 * k, heat > 0 ? 80 : 34);
      }
    }, wait);
    time.after(wait + seconds + 0.02, () => (tail.high = tail.heat = 0));
  };
  const turnOver = () => {
    busy = true;
    time.after(0, () => ripple(way[1] * 0.92, pathAt(way[1]), 1));
    // It holds its breath, then it moves.
    time.over(0.5, (t) => (breath.rise = -13 * k * Math.sin((t * Math.PI) / 2)));
    time.over(1.1, (t) => (breath.rise = k * (-13 + 34 * t * t * (3 - 2 * t))), 0.5);
    time.over(1.5, (t) => (breath.rise = 21 * k * (1 - t * t * (3 - 2 * t))), 2.3);
    rise(1, 3.3, way[0], way[1], 1, 0.35);
    // The slope below it gives way, over the title.
    for (let i = 0; i < 4; i++) avalanche(right * (0.14 + 0.23 * i), pathAt(right * 0.3) + 20 * k, 120 * k, s.height * 0.55, 1.1, 40 * k * (i % 2 ? 1 : -1), 0.9 + i * 0.22);
    time.after(4, () => (busy = false));
  };

  return {
    click(go, x, y) {
      if (go === 3 && !busy) {
        turnOver();
        return;
      }
      ripple(x, y, go === 1 ? 0.8 : 1.1);
      const r = (go === 1 ? 104 : 128) * k;
      pile.push(x, y, r, 0, -40 * k, 520 * k);
      pile.throw(go === 1 ? 20 : 26, x, y, 46 * k, 0, -520 * k, 190 * k);
      glitter(x, y, 10, 90 * k);
      dig(x, y, r * 0.8, 1);
      if (go === 2 && !busy) {
        // The slope above gives way.
        avalanche(clamp(x - 40 * k, 60, right - 90), 10, 190 * k, s.height * 0.86, 0.95, 90 * k, 0.12);
        avalanche(clamp(x + 180 * k, 60, right - 70), -20, 150 * k, s.height * 0.8, 1, -60 * k, 0.3);
      }
    },
    stroke({ from: a, to: b, speed }) {
      const [dx, dy] = [b.x - a.x, b.y - a.y];
      const [x, y] = [(a.x + b.x) / 2, (a.y + b.y) / 2];
      pile.push(x, y, 94 * k, clamp(dx * 17, -620, 620), clamp(dy * 17, -620, 620), 270 * k);
      dig(x, y, 74 * k, Math.min(1, 0.6 + speed / 1500));
      if (speed > 500 && rng() < 0.8) pile.throw(1 + Math.round(rng() * 1.4), x, y, 34 * k, clamp(dx * 14, -420, 420), -230 * k, 70 * k);
    },
    hover(p) {
      const v = Math.hypot(p.vx, p.vy);
      if (v < 110 || (!s.phone && p.x > right)) return false;
      pile.push(p.x, p.y, 44 * k, clamp(p.vx * 0.09, -70, 70), clamp(p.vy * 0.09, -70, 70), 12);
      return true;
    },
    alone() {
      if (busy) return;
      // It breathes in its sleep: the whole hill lifts and sinks, its back shows, and gold runs down.
      const high = (s.phone ? 12 : 20) * (s.phone ? 1 : k);
      const ease = (t: number) => t * t * (3 - 2 * t);
      time.over(1.5, (t) => !busy && (breath.rise = high * ease(t)));
      time.over(2.1, (t) => !busy && (breath.rise = high * (1 - ease(t))), 1.75);
      rise(0.62, 3.4, way[0] + (way[1] - way[0]) * 0.3, way[1], 0, 0.25);
      avalanche(s.phone ? s.width * 0.8 : right - 170 * k, s.phone ? edge + 50 : s.height * 0.3, 74 * k, s.height * (s.phone ? 0.4 : 0.5), 1.15, 36 * k, 0.9);
    },
    step(dt) {
      const slides = pile.step(dt);
      const sparks = specks.step(dt);
      const t = now();
      for (let i = waves.length - 1; i >= 0; i--) if (t - waves[i].from > 1.1) waves.splice(i, 1);
      while (digs.length && t - digs[0].from > GLOWS) digs.shift();
      return digs.length > 0 || slides || sparks || waves.length > 0 || busy;
    },
    draw() {
      const { canvas } = gl;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.disable(gl.DEPTH_TEST);
      const t = now();
      const shared = {
        uBreath: [breath.x, breath.y, breath.r, breath.rise], uTail: [tail.front, tail.back, tail.high, tail.half], uPath: path, uEdge: edge, uBegin: edge,
        uWave: [0, 1, 2].flatMap((i) => {
          const w = waves[i];
          return w ? [w.x, w.y, 12 + (t - w.from) * 520 * k, w.much * (1 - smoothstep(0.4, 1.1, t - w.from))] : [0, -999, 0, 0];
        }),
        uDig: Array.from({ length: 8 }, (_, i) => digs[i]).flatMap((d) => (d ? [d.x, d.y, d.r, d.much * (1 - smoothstep(0.1, GLOWS, t - d.from))] : [-999, -999, 1, 0])),
      };
      bind(BELOW, { ...shared, uEnd: end, uLast: 0 });
      gl.bindVertexArray(none);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      const out = tail.high > 0.01;
      if (out) {
        // First, with its depth: the coins behind it are hidden by it, those before it lie over its foot.
        gl.enable(gl.DEPTH_TEST);
        bind(TAIL, { ...shared, uSlide: tail.slide, uHeat: tail.heat });
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, (TAIL_STEPS + 1) * 2);
        gl.depthMask(false);
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, off);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, coins.off);
      bind(COIN, { ...shared, uFree: 0 });
      gl.bindVertexArray(mine);
      if (own) gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, own);
      gl.depthMask(true);
      gl.disable(gl.DEPTH_TEST);
      // The letters lie on the heap: they go with it, but not as far.
      const uLift = lift(s.ink.left + s.ink.width / 2, s.ink.top + s.ink.height / 2) * 0.6;
      bind(LETTER, { ...shared, uLift });
      gl.bindVertexArray(none);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      if (coins.over) {
        bind(COIN, { ...shared, uFree: 0 });
        gl.bindVertexArray(feet);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, coins.over);
      }
      if (pile.loose.length) {
        pile.loose.forEach((c, i) => {
          const [nx, ny] = faceOf(c);
          flying.set([c.x, c.y, c.r, 1, nx, ny, c.seed, 0, 0, 0, 0, c.age < 0 ? 0 : c.lies < 0 ? 1 : 1 - c.lies / 0.45], i * 12);
        });
        bind(COIN, { ...shared, uBreath: [0, 0, 1, 0], uTail: [0, 0, 0, 1], uWave: [0, -999, 0, 0, 0, -999, 0, 0, 0, -999, 0, 0], uFree: 1 });
        gl.bindVertexArray(flies);
        gl.bindBuffer(gl.ARRAY_BUFFER, flyingBuffer);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, flying, 0, pile.loose.length * 12);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, pile.loose.length);
      }
      bind(SPECK);
      drawSpecks(specks.list);
      bind(BELOW, { ...shared, uEnd: end, uLast: 1 });
      gl.bindVertexArray(none);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}

export const GOLD_HOARD: HostSpec = {
  id: "gold-hoard",
  picture: "v2dPlEBSzwGazPyCmuth41LYilI",
  // What sleeps in the still: nothing of ours lies on it.
  people: [[0.278, 0.33], [0.31, 0.25], [0.4, 0.13], [0.5, 0.04], [0.58, 0.0], [0.66, 0.03], [0.77, 0.02], [0.72, 0.12], [0.66, 0.2], [0.65, 0.33], [0.6, 0.37], [0.5, 0.39], [0.42, 0.45], [0.33, 0.43], [0.285, 0.37]],
  letters: "mine",
  alone: [0.4, 23, 34],
  programs: [[BELOW_VERT, BELOW_FRAG], [COIN_VERT, COIN_FRAG], [TAIL_VERT, TAIL_FRAG], [LETTER_VERT, LETTER_FRAG], [SPECK_VERT, SPECK_FRAG]],
  area: (s) => {
    const top = s.phone ? Math.max(0, edgeOf(s) - 50) : 0;
    return { left: 0, top, width: s.phone ? s.width : Math.min(s.width, edgeOf(s) + 300), height: s.height - top };
  },
  build,
};
