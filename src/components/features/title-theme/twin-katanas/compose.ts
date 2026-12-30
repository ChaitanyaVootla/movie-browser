/** Turns the story into numbers for the two stages: where each body, ring, glow and light is now. No DOM. */
import { clamp, fromPicture, toPicture, type Point } from "../kit";
import { WHOLE } from "./bullet";
import { GRIPS } from "./figure";
import { slugAt } from "./halves";
import { behindHim } from "./layout";
import { RINGS } from "./shaders-picture";
import { FLIGHT, pointing, whereIs, type Shot } from "./shots";
import { gripNow } from "./slash";
import { qRotate, scaleAt, toScreen, type Camera, type V3 } from "./space";
import { BODY_FLOATS, GLOW_FLOATS, MAX_BODIES, MAX_GLOWS, type AirFrame } from "./stage-air";
import type { PictureFrame } from "./stage-picture";
import { lightNow, signNow, type World } from "./world";

export interface Composer {
  air: (w: World, dt: number) => AirFrame;
  picture: (w: World) => PictureFrame;
}

/** Out of focus: far things a little, near ones a lot (css px). */
const blurOf = (s: number, size: number): number => (s > 1.35 ? (s - 1.35) * size * 0.06 : s < 0.62 ? (0.62 - s) * 2.4 : 0);

/** On its way it goes round his back, never across his mask. */
const passing = (cam: Camera, s: Shot): boolean => s.age < FLIGHT && s.straight === 0 && scaleAt(cam, s.hang[2]) < 1.6;

/** How far a sword is lifted when he is ready (share of its grip). */
const READY = 0.2;

interface Ring {
  x: number;
  y: number;
  r: number;
  k: number;
  ax: number;
  ay: number;
  hid: number;
  /** Which one behind the bullet: the later ones are softer and broken. */
  j: number;
}

/** The air a bullet has pushed aside: rings that widen behind it. */
function ringsOf(w: World, s: Shot): Ring[] {
  const { cam, size } = w.scene;
  if (s.age < 0.2 || s.straight > 0) return [];
  const at = whereIs(s);
  const near = scaleAt(cam, at[2]);
  if (near > 1.7 || near < 0.5) return [];
  const nose = qRotate(pointing(s), [1, 0, 0]);
  const flat = Math.hypot(nose[0], nose[1]) || 1;
  // Seen from the side a ring is thin, from the front it is round.
  const thin = 0.16 + 0.84 * Math.abs(nose[2]);
  const there = clamp((s.age - 0.2) / (FLIGHT * 0.6), 0, 1);
  return [0.64, 1.14, 1.82, 2.75, 4].map((d, j) => {
    const p = toScreen(cam, [at[0] - nose[0] * size * d, at[1] - nose[1] * size * d, at[2] - nose[2] * size * d]);
    return { x: p.x, y: p.y, r: size * p.s * (0.33 + 0.15 * d) * (0.7 + 0.3 * there), k: (1 - j * 0.17) * there, ax: (nose[0] / flat) * thin, ay: (nose[1] / flat) * thin, hid: 1, j };
  });
}

export function createComposer(): Composer {
  const bodies = new Float32Array(MAX_BODIES * BODY_FLOATS);
  const glows = new Float32Array(MAX_GLOWS * GLOW_FLOATS);
  const mark = new Float32Array(GLOW_FLOATS);
  const rings = new Float32Array(RINGS * 4);
  const axes = new Float32Array(RINGS * 2);
  /** Where each body was drawn last, for its smear. */
  const last = new WeakMap<object, Point>();

  return {
    air(w, dt) {
      const { scene } = w;
      const { cam, size, ink, view } = scene;
      let n = 0;
      const all = [
        ...w.shots.filter((s) => s.age >= 0).map((s) => ({ key: s as object, at: whereIs(s), q: pointing(s), a: WHOLE, b: WHOLE, seed: s.seed, hot: 0, life: clamp(s.age / 0.06, 0, 1), front: 0, hid: passing(cam, s) ? 1 : undefined })),
        ...w.halves.map((h) => ({ key: h as object, at: slugAt(h), q: h.q, a: h.a, b: h.b, seed: h.seed, hot: h.hot, life: h.life, front: h.front, hid: 2 })),
      ].sort((a, b) => a.at[2] - b.at[2]);
      for (const o of all.slice(-MAX_BODIES)) {
        const p = toScreen(cam, o.at);
        if (cam.p - o.at[2] < 60) continue;
        const was = last.get(o.key);
        last.set(o.key, p);
        const shutter = dt > 0 && was ? Math.min(1, 0.012 / dt) : 0;
        const most = size * p.s * 0.8;
        const dx = clamp((p.x - (was?.x ?? p.x)) * shutter, -most, most);
        const dy = clamp((p.y - (was?.y ?? p.y)) * shutter, -most, most);
        const far = clamp((0.62 - p.s) / 0.4, 0, 1);
        bodies.set(
          [
            o.at[0], o.at[1], o.at[2], size, o.q[0], o.q[1], o.q[2], o.q[3], ...o.a, ...o.b,
            n, o.hot, o.seed, 0.94 - 0.2 * far, blurOf(p.s, size), dx, dy, o.life, o.hid ?? behindHim(o.at[2]), o.front, 0, 0,
          ],
          n * BODY_FLOATS,
        );
        n++;
      }

      let g = 0;
      const glow = (x: number, y: number, hx: number, hy: number, c: V3, a: number, kind: number, turn = 0, hid = 0, more = 0) => {
        if (g >= MAX_GLOWS || a < 0.004) return;
        glows.set([x, y, hx, hy, c[0], c[1], c[2], a, kind, turn, hid, more], g++ * GLOW_FLOATS);
      };
      // A soft dark place on the letters under what lies on them.
      for (const h of w.halves) if (h.rest) glow(h.com[0], h.com[1] + h.size * 0.21, h.size * 0.34, h.size * 0.09, [0, 0, 0], 0.5 * h.life, 3);
      for (const s of w.shots) for (const r of ringsOf(w, s)) {
        const thin = Math.hypot(r.ax, r.ay);
        glow(r.x, r.y, (r.r / 0.8) * thin, r.r / 0.8, [0.62, 0.86, 0.94], 0.2 * r.k, 4, Math.atan2(r.ay, r.ax), r.hid, r.j + s.seed);
      }
      const cuts = [0, 0, 0, 0, 0, 0, 0, 0];
      const lights = Array.from({ length: 12 }, () => 0);
      w.lights.forEach((l, i) => {
        const p = toScreen(cam, l.at);
        const k = lightNow(l);
        cuts.splice(i * 4, 4, l.at[0], l.at[1], l.at[2], k * 1.6);
        lights.splice(i * 4, 4, p.x, p.y, size * 1.9, k * 1.25);
        const pop = Math.exp(-l.t * 13);
        glow(p.x, p.y, size * (1.3 + 1.5 * pop) * Math.max(0.6, p.s), size * (1.3 + 1.5 * pop) * Math.max(0.6, p.s), [1, 0.86, 0.62], 1.15 * pop * l.k, 1, l.t * 0.8 + i);
        glow(p.x, p.y, size * 2.6, size * 2.6, [1, 0.52, 0.2], 0.17 * k, 0);
      });
      if (w.mark) {
        const { s, dir, k, t } = w.mark;
        const p = toScreen(cam, whereIs(s));
        // The line, and the glint that runs along it once.
        mark.set([p.x, p.y, size * (0.35 + 0.8 * p.s), 6, 0.86, 0.96, 1, k, 5, Math.atan2(dir.y, dir.x), 0, clamp((t - 0.12) / 0.55, 0, 1) * 2.8 - 1.4]);
      }
      GRIPS.forEach((g, i) => {
        // Bare steel shows at the collar, and catches the light as it comes up.
        const k = w.drawn[i] < 0 ? w.ready[i] : 0;
        const ting = k * (1 - k) * 4;
        if (ting < 0.05) return;
        const at = fromPicture(view, g.base[0] + g.out[0] * g.length * READY * 0.6, g.base[1] + g.out[1] * g.length * READY * 0.6);
        glow(at.x, at.y, size * 0.8, size * 0.8, [0.86, 0.95, 1], 0.9 * ting, 1, 0.5);
      });
      const sign = signNow(w.dark);
      const neon = { x: view.x + 290 * view.scale, y: view.y + 330 * view.scale };
      return {
        cam, view: [scene.w, scene.h], text: scene.text, picture: view, bodies, count: n, glows, glowCount: g, mark: w.mark && mark, slashes: w.slashes, half: scene.blade.half,
        sparks: w.sparks, now: w.clock, neon: [neon.x, neon.y, -700], sign, cuts, ink, lights,
      };
    },

    picture(w) {
      const { cam, view } = w.scene;
      let n = 0;
      for (const s of w.shots) for (const r of ringsOf(w, s)) {
        if (n >= RINGS) break;
        const p = toPicture(view, r.x, r.y);
        rings.set([p.x, p.y, r.r / view.scale, r.k], n * 4);
        axes.set([r.ax, r.ay], n * 2);
        n++;
      }
      const flashes = [0, 0, 1, 0, 0, 0, 1, 0];
      let f = 0;
      for (const s of w.shots) {
        if (s.age < 0 || s.age > 0.22 || f > 1) continue;
        const from = toScreen(cam, s.from);
        const p = toPicture(view, from.x, from.y);
        flashes.splice(f++ * 4, 4, p.x, p.y, 21, Math.exp(-s.age * 14) * 1.3);
      }
      const cuts = [0, 0, 1, 0, 0, 0, 1, 0];
      w.lights.forEach((l, i) => {
        const at = toScreen(cam, l.at);
        const p = toPicture(view, at.x, at.y);
        cuts.splice(i * 4, 4, p.x, p.y, 230, lightNow(l) * 1.5);
      });
      const grips = GRIPS.map((g, i) => (w.drawn[i] < 0 ? { slide: g.length * READY * w.ready[i], gone: 0 } : gripNow(w.drawn[i], g.length))) as [ReturnType<typeof gripNow>, ReturnType<typeof gripNow>];
      const sign = signNow(w.dark);
      return { rings, axes, count: n, grips, cuts, flashes, sign };
    },
  };
}
