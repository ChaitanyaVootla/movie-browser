/** Vikings: an axe in an old beam. Pull it out, throw it, it bites. */
import { clamp } from "../kit/geometry";
import type { SurfaceSpec } from "../kit/surface";
import { AXE_MATERIAL } from "./axe.glsl";
import type { Pointer } from "./pointer";
import { EYE, Flight, inHand, inWood, LEAN, placeAxe, type Pose, reach, seam, toScreen, toWorld, turned, within, YAWED } from "./throw";

const smooth = (k: number) => k * k * (3 - 2 * k);
const RAW = [0.78, 0.56, 0.32] as const;
const BARK = [0.3, 0.22, 0.15] as const;
const DUST = [0.3, 0.28, 0.25] as const;
const GOLD = [1, 0.66, 0.28] as const;
/** The spread of its handle that a hand can take, along it. */
const GRIP = [0.1, 2.1] as const;

export const beardedAxe = (pointer: Pointer): SurfaceSpec => ({
  id: "bearded-axe",
  picture: "uoyVGQ2nMGZSYyXdUNg6m7KxLaR",
  letters: "mine",
  heal: 5,
  rim: 0,
  alone: [0.4, 21, 32],
  follow: true,
  // Head, hand, fur and cloak.
  people: [
    [0.65, 0.17], [0.67, 0.05], [0.72, 0.03], [0.785, 0.1], [0.78, 0.28], [0.82, 0.35], [0.875, 0.52], [0.87, 0.7], [0.9, 1], [0.27, 1], [0.28, 0.86], [0.4, 0.6],
    [0.385, 0.42], [0.49, 0.27], [0.57, 0.17],
  ],
  material: AXE_MATERIAL,
  uniforms: { uPlace: "vec3", uBeam: "vec3", uEye: "vec2", uAxe: "vec3", uTurn: "vec4", uSplit: "vec4", uCrack: "vec2", uGash: "vec4[4]", uWave: "vec4[2]" },
  play: ({ scene: s, field, bits, time, rng, now }) => {
    const p = placeAxe(s);
    const lane = reach(p, s.width);
    const far = Math.hypot(s.width, s.height);
    const waves = [0, 1].map(() => [0, 0, 0, 0]);
    // [x, z, half its length, how fresh]; the first one is where the axe sits or sat last.
    const cuts = [0, 1, 2, 3].map(() => [0, 0, 0.36, 0]);
    let pose: Pose = { at: inWood(0, LEAN), lean: LEAN };
    let site = 0;
    let flight: { path: Flight; land: () => void } | null = null;
    let grip: { x: number; y: number; along: number; free: boolean; hand: number; speed: number } | null = null;
    let quiver = 0;
    let quiverSpeed = 0;
    let spin = 0;
    let split = 0;
    let light = 0;
    let crack = 0.9;
    let sink = 0;
    let sinkSpeed = 0;
    let own = false;
    let next: { x: number; y: number; much: number } | null = null;
    let touched = 0;
    let turn = 0;
    let rubbed = -9;
    cuts[0] = [0.02, seam(0), 0.36, 1];
    cuts[1] = [within(-1.25, lane), seam(within(-1.25, lane)) - 0.2, 0.3, 0.22];

    const wave = (x: number, y: number, px: number, seconds = 1) => {
      const w = waves[turn++ % 2];
      time.over(seconds, (k) => w.splice(0, 4, x, y, 16 + far * 0.9 * k * (1.25 - 0.25 * k), px * (1 - k) * Math.min(1, k * 14)));
    };
    const chips = (x: number, much: number) => {
      const o = toScreen(p, [x, 0.04, seam(x)]);
      const u = p.unit / 130;
      for (const side of [-1, 1]) bits.throw({ kind: "crumb", n: Math.round(11 * much), x: o.x + side * 18 * u, y: o.y, wide: 26 * u, size: [1.4 * u, 6.4 * u], speed: 330 * u * Math.sqrt(much), angle: -Math.PI / 2 + side * 0.62, spread: 0.8, color: RAW, life: 1.8 });
      bits.throw({ kind: "crumb", n: Math.round(7 * much), x: o.x, y: o.y, wide: 60 * u, size: [0.8 * u, 2.2 * u], speed: 170 * u, angle: -Math.PI / 2, spread: 1.3, color: BARK, life: 1.4 });
      bits.throw({ kind: "puff", n: Math.round(3 * much), x: o.x, y: o.y, wide: 50 * u, size: [5 * u, 24 * u], speed: 40 * u, angle: -Math.PI / 2, spread: 1.2, color: DUST, life: 1.5 });
    };
    /** It is in the wood: a cut, chips, a blow through title and picture, the handle trembles. */
    const bite = (x: number, much: number) => {
      site = x;
      if (Math.abs(cuts[0][0] - x) > 0.16) cuts.unshift(...cuts.splice(3, 1));
      cuts[0].splice(0, 4, x + 0.02, seam(x), 0.36 + 0.05 * much, 1);
      pose = { at: inWood(x, LEAN), lean: LEAN };
      quiver = 0;
      quiverSpeed = (rng() < 0.5 ? -1 : 1) * 3.4 * much;
      sinkSpeed = 90 * much;
      crack = Math.max(crack, 1.1 + 1.5 * much);
      chips(x, much);
      const o = toScreen(p, [x, 0, 0.1]);
      wave(o.x, o.y, 6.5 * much, 0.95);
    };
    const throwTo = (x: number, high: number, much: number, turns = 1) => {
      const to = within(x, lane);
      const apart = Math.abs(to - pose.at[0]);
      if (!flight && !grip) chips(site, 0.45);
      flight = { path: new Flight(pose, { at: inWood(to, LEAN), lean: LEAN }, 0.55 + 0.1 * high + 0.035 * apart, high, turns), land: () => bite(to, much) };
      quiver = quiverSpeed = 0;
    };
    const home = () => {
      if (!own && !grip && !flight && Math.abs(site) > 0.2 && now() - touched > 6.5) throwTo(0, 1.1, 0.8);
    };
    const touch = () => {
      touched = now();
      time.after(7, home);
    };
    /** Where on the handle or head the hand is, null = not on the axe. */
    const onAxe = (x: number, y: number): number | null => {
      let best: number | null = null;
      let near = Math.max(24, p.unit * 0.2);
      for (let i = 0; i <= 24; i++) {
        const along = GRIP[0] + ((GRIP[1] - GRIP[0]) * i) / 24;
        const v = turned(pose.lean, along, i < 3 ? -0.25 : 0);
        const o = toScreen(p, [pose.at[0] + v[0], pose.at[1] + v[1], pose.at[2] + v[2]]);
        const d = Math.hypot(o.x - x, o.y - y) * (i < 3 ? 0.55 : 1);
        if (d < near) [best, near] = [along, d];
      }
      return best;
    };

    /** Up it goes, hangs, comes down with all its weight: the beam splits, stands in light, and shuts again. */
    const cleave = () => {
      own = true;
      grip = null;
      const top: Pose = { at: inWood(0, LEAN), lean: LEAN - 0.75 };
      top.at = [top.at[0] + 0.1, Math.min(2.2, (p.y / p.unit) * 0.8), top.at[2] + 0.2];
      if (!flight) chips(site, 0.6);
      flight = { path: new Flight(pose, top, 0.85, 0.25, 1, (k) => 1 - (1 - k) ** 2.2), land: () => {
        pose = top;
        time.after(0.24, () => (flight = { path: new Flight(top, { at: inWood(0, LEAN), lean: LEAN }, 0.2, 0, 0, (k) => k * k), land: open }));
      } };
    };
    const open = () => {
      bite(0, 1.9);
      crack = 14;
      time.over(0.55, (k) => (split = 0.27 * (1 + 0.28 * Math.sin(k * Math.PI) * (1 - k)) * (1 - (1 - k) ** 3)), 0.08);
      time.over(0.6, (k) => (light = smooth(k)), 0.08);
      for (let i = 0; i < 7; i++) time.after(0.25 + i * 0.26, () => {
        const x = lane[0] + (p.beam[2] > 3 ? lane[1] - lane[0] : 0.6 - lane[0]) * rng();
        const o = toScreen(p, [x, 0, seam(x)]);
        bits.throw({ kind: "spark", n: 5, x: o.x, y: o.y, wide: p.unit * 0.8, size: [0.8, 1.9], speed: 120, angle: -Math.PI / 2, spread: 0.5, color: GOLD, life: 1.5 });
      });
      time.over(1.5, (k) => (split = 0.27 + 0.012 * Math.sin(k * 9)), 0.7);
      time.over(0.42, (k) => (split = 0.27 * (1 - k * k * k)), 2.35);
      time.over(0.5, (k) => (light = 1 - smooth(k)), 2.3);
      time.after(2.77, () => {
        split = light = 0;
        crack = 2.2;
        quiverSpeed = 5;
        sinkSpeed = 130;
        const o = toScreen(p, [0, 0, 0.1]);
        wave(o.x, o.y, 9, 1);
        for (let i = 0; i < 5; i++) {
          const x = -0.4 - i * 0.9;
          const d = toScreen(p, [Math.max(lane[0], x), 0.02, seam(x)]);
          bits.throw({ kind: "puff", n: 4, x: d.x, y: d.y, wide: p.unit * 0.9, size: [6, 26], speed: 50, angle: -Math.PI / 2, spread: 1.1, color: DUST, life: 1.7 });
        }
        chips(0, 0.6);
        own = false;
        touch();
      });
    };

    return {
      click: (go, x, y) => {
        if (own) return;
        touch();
        wave(x, y, 3.5, 0.8);
        if (go === 3) {
          next = null;
          cleave();
          return;
        }
        // Up through the place that was touched, and down into the beam under it.
        const v = toWorld(p, x, y, 2, 0.1);
        const aim = { x: v[0], y: clamp(v[1] - 0.2, 0.85, 2.3), much: go === 1 ? 1 : 1.35 };
        if (flight) next = aim;
        else throwTo(aim.x, aim.y, aim.much, go);
      },
      stroke: ({ from, to, speed, way }) => {
        if (own) return;
        touch();
        const along = !grip && !flight && way < 60 ? onAxe(from.x, from.y) : null;
        if (along !== null) grip = { x: from.x, y: from.y, along, free: false, hand: to.x, speed: 0 };
        if (grip) return;
        // Anywhere else the hand is a blade: a pale furrow in the wood, torn cloud in the sky.
        const wood = to.y > p.y - p.unit * 0.2 && toWorld(p, to.x, to.y, 2, p.beam[1])[0] < p.beam[2];
        field.stroke(from.x, from.y, to.x, to.y, wood ? 5 + 6 * Math.min(1, speed / 1800) : 22 + 20 * Math.min(1, speed / 1800), wood ? 9 : 11);
        if (wood && rng() < 0.5) bits.throw({ kind: "crumb", n: 2, x: to.x, y: to.y, wide: 5, size: [1, 3.2], speed: 150, angle: Math.atan2(to.y - from.y, to.x - from.x) - 0.6, spread: 0.7, color: RAW, life: 1.1 });
        rubbed = now();
      },
      alone: (go) => {
        if (own || flight || grip) return;
        if (go === 1) throwTo(0, 1.15, 1);
        else {
          throwTo(-1.1 - rng() * 0.8, 1.5, 1);
          touched = now() - 5;
          time.after(2.6, home);
        }
      },
      step: (dt) => {
        if (grip) {
          const hand = toWorld(p, pointer.x, pointer.y, 2, 0.3);
          const v = (pointer.x - grip.hand) / Math.max(dt, 1e-3) / p.unit;
          grip.hand = pointer.x;
          grip.speed += (v - grip.speed) * Math.min(1, dt * 14);
          const pull = Math.hypot(pointer.x - grip.x, pointer.y - grip.y) / p.unit;
          if (!grip.free) {
            // Still in the wood: it gives a little, creaks, opens the crack, and then it is out.
            const a = toWorld(p, grip.x, grip.y, 2, 0.3);
            const lever = (hand[1] - a[1]) * Math.cos(LEAN) - (hand[0] - a[0]) * Math.sin(LEAN);
            const want = 0.34 * Math.tanh((lever / Math.max(0.7, grip.along)) * 1.3) + 0.012 * Math.sin(now() * 60) * Math.min(1, pull * 2);
            quiver += (want - quiver) * Math.min(1, dt * 18);
            quiverSpeed = 0;
            split = 0.035 * Math.min(1, pull / 0.6);
            if (pointer.down && pull > 0.62) {
              grip.free = true;
              pose = { at: inWood(site, LEAN + quiver, 0, -0.05), lean: LEAN + quiver };
              quiver = spin = 0;
              time.over(0.3, (k) => (split = 0.035 * (1 - k)));
              chips(site, 0.9);
              const o = toScreen(p, [site, 0, 0.1]);
              wave(o.x, o.y, 4, 0.8);
            }
          } else {
            spin += ((1.3 + clamp(-grip.speed * 0.16, -0.9, 0.9) - pose.lean) * 46 - spin * 6.5) * dt;
            const lean = pose.lean + spin * dt;
            const to = inHand(hand, lean, grip.along);
            // Its head never sinks into the beam.
            if (to[0] < p.beam[2] + 0.4) to[1] = Math.max(to[1], 0.24 + 0.68 * Math.abs(Math.cos(lean)) + 0.2 * Math.abs(Math.sin(lean)));
            const k = Math.min(1, dt * 26);
            pose = { at: pose.at.map((c, i) => c + (to[i] - c) * k) as Pose["at"], lean };
          }
          if (!pointer.down) {
            const g = grip;
            grip = null;
            if (g.free) throwTo(hand[0] + clamp(g.speed * 0.16, -1.6, 1.6), clamp(0.5 + hand[1] * 0.35, 0.5, 1.5), 1.1);
            else {
              quiverSpeed = -quiver * 20;
              time.over(0.2, (k) => (split = 0.035 * (1 - k) * Math.min(1, pull / 0.6)));
            }
          }
        }
        if (flight) {
          const f = flight;
          const to = f.path.step(dt);
          pose = { at: to.at, lean: to.lean };
          if (to.done) {
            flight = null;
            f.land();
            if (next && !own && !flight) {
              const n = next;
              next = null;
              time.after(0.16, () => throwTo(n.x, n.y, n.much));
            }
          }
        }
        if (!grip) {
          quiverSpeed += (-quiver * 2600 - quiverSpeed * 7) * dt;
          // Small steps: it is a fast tremble.
          quiver = clamp(quiver + quiverSpeed * dt, -0.12, 0.12);
          if (Math.abs(quiver) + Math.abs(quiverSpeed) * 0.02 < 0.0012) quiver = quiverSpeed = 0;
        }
        sinkSpeed += (-sink * 900 - sinkSpeed * 26) * dt;
        sink += sinkSpeed * dt;
        if (Math.abs(sink) + Math.abs(sinkSpeed) * 0.03 < 0.05) sink = sinkSpeed = 0;
        let fresh = false;
        for (const c of cuts.slice(1)) {
          const to = Math.max(0.2, c[3] - dt * 0.05);
          if (c[3] > 0.2 && now() - touched < 6) {
            c[3] = to;
            fresh = true;
          }
        }
        return fresh || !!flight || !!grip || quiver !== 0 || quiverSpeed !== 0 || sink !== 0 || own || now() - rubbed < 3.5;
      },
      values: () => {
        const lean = pose.lean + (flight ? 0 : quiver);
        const at = flight || grip?.free || own && split === 0 && pose.at[1] > 1 ? pose.at : inWood(site, lean, split);
        return {
          uPlace: [p.x, p.y + sink, p.unit], uBeam: p.beam, uEye: [...EYE], uAxe: at, uTurn: [Math.cos(lean), Math.sin(lean), YAWED[0], YAWED[1]],
          uSplit: [split, crack > 10 ? 14 : 1.6, site, light], uCrack: [site, crack], uGash: cuts.flat(), uWave: waves.flat(),
        };
      },
    };
  },
});
