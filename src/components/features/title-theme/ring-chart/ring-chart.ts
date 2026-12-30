/**
 * Pirates of the Caribbean, At World's End: the sea chart of rings stands in the mist of the harbour behind her and the title.
 * Every ring is turned by the hand, with weight and a soft stop; where the lines meet a route glows green. Third: all fit,
 * the chart goes over until it is only the line of the horizon, the green flash runs along it, and it opens upside down.
 */
import { clamp, smoothstep } from "../kit/geometry";
import type { Stage, SurfaceScene } from "../kit/surface";
import type { Brushes, OwnPlay, OwnSurfaceSpec, Painter } from "../instant-photos/own-surface";
import { drawChart, SHEET } from "./ink";
import { HORIZON, MATERIAL } from "./plate";
import { between, chainOf, EDGES, gapOf, MEETS, nearestTo, NOTCH, onChart, rests, ringAt, turn, type Pose, type Ring } from "./rings";

const TAU = Math.PI * 2;
const LEAN = -0.42;
/** How they lie at first and after the third click: nothing meets. In notches. */
const APART = [0, 1, -1, 1] as const;

/** Where the chart stands, its middle on the horizon: between the title and her, or, where there is no room, before the sail on her other side. */
export function poseOf(s: Pick<SurfaceScene, "still" | "ink" | "phone">): Pose & { fore: boolean } {
  const at = (u: number) => s.still.left + u * s.still.width;
  const fore = s.phone || at(0.15) < s.still.height * 0.55;
  const r = s.still.height * (fore ? 0.58 : 0.555);
  const x = fore ? at(0.53) : clamp((s.ink.left + s.ink.width + at(0.15)) / 2, at(0.15) - r * 0.55, at(0.15) + r * 0.1);
  return { x, y: s.still.top + HORIZON * s.still.height, r, eye: r * 3.4, lean: LEAN, fore };
}

function play({ scene: s, bits, time, rng, now }: Stage): OwnPlay {
  const pose = poseOf(s);
  const rings: Ring[] = APART.map((n) => ({ a: n * NOTCH, w: 0, want: null, goal: null }));
  const glow = [0, 0, 0, 0];
  /** Until when each of them shines brightly, s. */
  const till = [-1, -1, -1, -1];
  const flash = [0, 0];
  let held = -1;
  let heldAt = -9;
  let way = 0;
  let crossed = -1;
  let lean = LEAN;
  let busy = false;

  const dust = (i: number, n: number) => {
    const [a, r] = [rng() * TAU, EDGES[i + 1] * pose.r];
    bits.throw({ kind: "puff", n, x: pose.x + Math.cos(a) * r, y: pose.y + Math.sin(a) * r * 0.9, wide: 20, size: [3, 9], speed: 12, angle: -1.2, spread: 1.5, color: [0.32, 0.27, 0.19], life: 1.3 });
  };
  /** The route lights up from the middle outwards. */
  const shine = (chain: readonly number[], seconds: number) => {
    chain.forEach((i, k) => time.after(k * 0.14, () => (till[i] = now() + seconds)));
    time.after(chain.length * 0.14 + seconds + 0.02, () => undefined);
  };
  const settled = (i: number) => {
    dust(i, 3);
    const chain = chainOf(rings, i);
    if (chain.length > 1 && !busy) shine(chain, chain.length > 2 ? 2.4 : 1.6);
  };
  /** Turns ring i until its line meets that of its neighbour; if it does already, a quarter on to the next one. */
  const fit = (i: number) => {
    const other = i > 0 ? i - 1 : 1;
    const gap = gapOf(rings[other].goal ?? rings[other].a, rings[i].a);
    const to = rings[i].a - gap;
    rings[i].goal = nearestTo(Math.abs(gap) < 0.2 ? to + (rng() < 0.5 ? MEETS : -MEETS) : to, NOTCH);
  };
  const notch = (i: number, by: number) => {
    if (rests(rings[i])) rings[i].goal = nearestTo(rings[i].a, NOTCH) + by * NOTCH;
  };
  const ease = (k: number) => k * k * (3 - 2 * k);

  const finale = () => {
    busy = true;
    held = -1;
    rings.forEach((r, i) => {
      r.want = null;
      time.after(i * 0.16, () => (r.goal = nearestTo(r.a, TAU) + (i % 2 ? -TAU : TAU)));
    });
    time.after(2.1, () => shine([0, 1, 2, 3], 6.2));
    const [over, line, down] = [LEAN, -Math.PI / 2, LEAN - Math.PI];
    // Over until it is the line of the horizon; there the flash runs; then it opens upside down.
    time.over(1.05, (k) => (lean = over + (line - over) * ease(k)), 3);
    time.over(1.5, (k) => (flash[1] = ease(k)), 3.75);
    time.over(2.6, (k) => (flash[0] = smoothstep(0, 0.16, k) * (1 - smoothstep(0.42, 1, k))), 3.75);
    time.over(1.05, (k) => (lean = line + (down - line) * ease(k)), 4.65);
    time.over(1.7, (k) => (lean = down + (LEAN - TAU - down) * ease(k)), 7);
    time.after(8.75, () => {
      lean = LEAN;
      rings.forEach((r, i) => {
        r.a -= nearestTo(r.a, TAU);
        time.after(i * 0.22, () => (r.goal = APART[i] * NOTCH));
      });
      time.after(1.6, () => (busy = false));
    });
  };

  return {
    click: (go, x, y) => {
      if (busy) return;
      if (go === 3) return finale();
      const i = ringAt(onChart(pose, x, y));
      dust(i, 5);
      fit(i);
      if (go === 2) time.after(0.3, () => fit(i < 3 ? i + 1 : 2));
    },
    stroke: ({ from, to, speed, way: far }) => {
      if (busy) return;
      const [a, b] = [onChart(pose, from.x, from.y), onChart(pose, to.x, to.y)];
      if (held < 0 || far < way || now() - heldAt > 0.2) {
        held = ringAt(a);
        rings[held].goal = null;
        rings[held].want = rings[held].a;
        crossed = held;
      }
      [way, heldAt] = [far, now()];
      const ring = rings[held];
      // Near the middle a hand does not turn it as fast.
      ring.want = (ring.want ?? ring.a) + between(Math.atan2(a.y, a.x), Math.atan2(b.y, b.x)) * Math.min(1, Math.hypot(b.x, b.y) / 0.22);
      // A quick one sets every ring spinning that it crosses, and their lines flare up behind it.
      const i = ringAt(b);
      if (speed < 900 || Math.hypot(b.x, b.y) > 1.05) return;
      till[i] = Math.max(till[i], now() + 0.9);
      if (i !== crossed && rings[i].want === null) {
        rings[i].goal = null;
        rings[i].w = clamp((a.x * b.y - a.y * b.x < 0 ? -1 : 1) * (2.5 + speed / 700), -7, 7);
        dust(i, 4);
      }
      crossed = i;
    },
    alone: (times) => {
      if (busy) return;
      if (times === 1) {
        // The outermost moves a notch, the one inside it follows, and their lines meet.
        notch(3, 1);
        time.after(0.75, () => notch(2, 0));
        time.after(0.9, () => fit(2));
        return;
      }
      const i = 1 + Math.floor(rng() * 3);
      if (rng() < 0.5) fit(i);
      else notch(i, rng() < 0.5 ? 1 : -1);
    },
    step: (dt) => {
      if (held >= 0 && now() - heldAt > 0.14) {
        rings[held].want = null;
        held = -1;
      }
      let moving = held >= 0;
      rings.forEach((r, i) => {
        if (rests(r)) return;
        moving = true;
        for (let left = dt; left > 0; left -= 1 / 120) turn(r, Math.min(left, 1 / 120));
        // A quick one takes its neighbours along a little.
        if (!busy && Math.abs(r.w) > 3) for (const k of [i - 1, i + 1]) if (rings[k] && rings[k].want === null && rings[k].goal === null) rings[k].w += clamp(r.w, -6, 6) * dt * 1.7;
        if (rests(r)) settled(i);
      });
      glow.forEach((g, i) => {
        const to = till[i] > now() ? 1 : !busy && chainOf(rings, i).length > 1 ? 0.24 : 0;
        if (g === to) return;
        moving = true;
        glow[i] = Math.abs(g - to) < 0.004 ? to : g + (to - g) * (1 - Math.exp(-dt * (to > g ? 7 : 2.6)));
      });
      return moving;
    },
    values: () => ({ uPose: [pose.x, pose.y, pose.r, pose.eye], uLean: lean, uRings: rings.map((r) => r.a), uBrass: rings[0].a * -0.5, uGlow: glow, uFlash: flash, uFore: pose.fore ? 1 : 0 }),
  };
}

/** The drawing, made once and then only looked at. */
function paint({ gl, unit }: Brushes): Painter<OwnPlay> {
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = [SHEET, SHEET];
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (ctx) for (const _ of drawChart(ctx));
  const texture = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0 + unit("uChart"));
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  [canvas.width, canvas.height] = [1, 1];
  return { dispose: () => gl.deleteTexture(texture) };
}

export const RING_CHART: OwnSurfaceSpec<OwnPlay> = {
  id: "ring-chart", picture: "rZ1wlDK9ja9x1saU7ivxALHGUPg",
  // She, from behind; what is dark in the rigging the shader finds by itself.
  people: [
    [0.17, 1.02], [0.175, 0.93], [0.187, 0.86], [0.178, 0.8], [0.168, 0.73], [0.155, 0.66], [0.139, 0.61], [0.145, 0.55], [0.155, 0.51], [0.17, 0.47], [0.19, 0.42], [0.2, 0.38], [0.205, 0.33], [0.213, 0.29], [0.23, 0.262],
    [0.257, 0.247], [0.28, 0.262], [0.296, 0.3], [0.302, 0.34], [0.303, 0.45], [0.309, 0.49], [0.322, 0.51], [0.333, 0.55], [0.336, 0.59], [0.35, 0.635], [0.36, 0.68], [0.372, 0.73], [0.38, 0.77], [0.393, 0.81],
    [0.405, 0.85], [0.418, 0.89], [0.428, 0.915], [0.455, 0.925], [0.461, 0.95], [0.45, 0.97], [0.4, 0.96], [0.385, 0.955], [0.36, 1.02],
  ],
  material: MATERIAL,
  uniforms: { uPose: "vec4", uLean: "float", uRings: "vec4", uBrass: "float", uGlow: "vec4", uFlash: "vec2", uFore: "float" },
  samplers: ["uChart"],
  passes: [],
  heal: 1, rim: 0, alone: [0.4, 21, 32],
  play, paint,
  clickAt: (s) => ({ x: poseOf(s).x, y: poseOf(s).y - poseOf(s).r * 0.62 }),
};
