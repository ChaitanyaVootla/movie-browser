/** Baby Driver: a red record as a road by night. The hand scratches it, and once in three the title drives a whole round on it. */
import { clamp } from "../kit/geometry";
import { between } from "../kit/rng";
import type { Play, Stage, SurfaceSpec } from "../kit/surface";
import { MATERIAL, MOST_BEATS } from "./material";
import { angleOf, Deck, onHero, onRecord, viewFor } from "./record";

const TURN = Math.PI * 2;
/** Seconds a beat. */
const BEAT = 0.5;

function play({ scene: s, field, bits, time, rng }: Stage): Play {
  const view = viewFor(s.width, s.ink, s.phone);
  const k = s.ink.width / 500;
  // On a phone the title nearly fills the width: it can be pulled less far.
  const deck = new Deck(s.phone ? 0.13 : 0.3);
  const beats = Array.from({ length: MOST_BEATS }, () => ({ at: 0, much: 0 }));
  const middle = onRecord(view, s.ink.left + s.ink.width / 2, s.ink.top + s.ink.height / 2);
  const home = { r: Math.hypot(middle.x, middle.y), a: angleOf(middle) };
  const free = s.phone ? 0.5 : 1;
  const skid = { from: 0, to: 0, much: 0 };
  let [next, fire, drives, show] = [0, 0, false, 0];

  /** A beat runs through the grooves from there outwards and inwards. */
  const pulse = (r: number, much: number, way = 1) => {
    const b = beats[next++ % MOST_BEATS];
    const mine = next;
    time.over(0.85, (t) => next < mine + MOST_BEATS && Object.assign(b, { at: r + way * 2.4 * t, much: much * (1 - t) ** 1.4 }));
  };
  const flare = (much: number, seconds: number) => {
    const mine = ++show;
    const from = Math.max(fire, much);
    time.over(seconds, (t) => mine === show && (fire = from * (1 - t) ** 1.5));
  };
  const smoke = (x: number, y: number, n: number, wide: number) =>
    bits.throw({ kind: "puff", n, x, y, wide, size: [30 * k, 105 * k], speed: 120 * k, angle: -Math.PI / 2, spread: 1.3, color: [0.66, 0.58, 0.64], life: 1.9 });

  const getaway = () => {
    const long = 1.55;
    const over = 0.2;
    drives = true;
    const from = deck.turn;
    flare(1.6, 5);
    // Wheels spin first: a little back, then off, once round, too far, and back on the beat.
    time.over(0.22, (t) => (deck.turn = from + (-0.07 - from) * Math.sin((t * Math.PI) / 2)));
    time.after(0.05, () => smoke(s.ink.left + s.ink.width * 0.2, s.ink.top + s.ink.height, 16, s.ink.width * 0.3));
    time.over(long, (t) => {
      const e = t * t * t * (t * (t * 6 - 15) + 10);
      const now = -0.07 + (TURN + 0.07 + over) * e;
      deck.speed = t >= 1 ? 0 : 6.6 * 4 * t * (1 - t);
      deck.turn = now > Math.PI ? now - TURN : now;
      deck.rush(7 * Math.sin(Math.PI * t));
    }, 0.22);
    const halt = 0.22 + long * 0.82;
    time.after(halt, () => Object.assign(skid, { from: home.a - 0.5, to: home.a - 0.45, much: 1 }));
    time.over(long * 0.18, (t) => (skid.to = home.a - 0.45 + (0.45 + over + 0.42) * t), halt);
    for (let i = 0; i < 3; i++)
      time.after(halt + 0.08 + i * 0.09, () => smoke(s.ink.left + s.ink.width * (0.35 + 0.3 * i), s.ink.top + s.ink.height * 0.95, 12, s.ink.width * 0.2));
    time.after(0.22 + long, () => {
      drives = false;
      deck.speed = -0.5;
      pulse(home.r, 1.3);
      pulse(home.r, 1.1, -1);
    });
    time.over(2.5, (t) => (skid.much = 1 - t), 5.2);
  };

  return {
    stroke: ({ from, to, speed }) => {
      const [a, b] = [onRecord(view, from.x, from.y), onRecord(view, to.x, to.y)];
      const fast = Math.min(1, speed / 1800);
      if (!drives && Math.hypot(b.x, b.y) < view.rim) {
        const by = angleOf(b) - angleOf(a);
        if (Math.abs(by) < 1) deck.pull(by * 0.6);
      }
      // The mark lies on the record and goes with it.
      const back = (q: { x: number; y: number }) => {
        const [c, d] = [Math.cos(deck.turn), Math.sin(deck.turn)];
        return onHero(view, { x: q.x * c - q.y * d, y: q.x * d + q.y * c });
      };
      const [p, q] = [back(a), back(b)];
      field.stroke(p.x, p.y, q.x, q.y, (9 + 9 * fast) * (s.phone ? 0.8 : 1), 9);
      if (fast > 0.25 && fire < 0.5) flare(0.35 + 0.5 * fast, 1.6);
    },
    click: (go, x, y) => {
      const q = onRecord(view, x, y);
      const r = clamp(Math.hypot(q.x, q.y), view.label, view.rim);
      if (go === 1) {
        // One scratch: there, back, there.
        deck.kick(3.4 * free);
        time.after(0.17, () => !drives && deck.kick(-2.6 * free));
        time.after(0.36, () => !drives && deck.kick(2.8 * free));
        deck.rush(1.6);
        flare(0.9, 2.2);
        pulse(r, 1.2);
        pulse(r, 1.2, -1);
      } else if (go === 2) {
        // Four beats: each goes through all grooves, and the record nods to it.
        flare(1.1, 3.4);
        for (let i = 0; i < 4; i++)
          time.after(i * BEAT, () => {
            pulse(view.label, 1.5);
            deck.rush(2.6 - i * 0.3);
            if (!drives) deck.kick(i % 2 ? -1.1 : 1.1);
          });
      } else if (!drives) getaway();
      else {
        // It is still on its round: this click is one more beat.
        flare(1.6, 2.5);
        pulse(r, 1.4);
      }
    },
    alone: (n) => {
      deck.rush(n === 1 ? 2.1 : between(rng, 0.9, 1.6));
      flare(n === 1 ? 0.8 : 0.5, 2.4);
      pulse(view.label, 1);
      time.after(BEAT, () => pulse(view.label, 0.9));
    },
    step: (dt) => deck.step(dt, drives),
    values: () => {
      const low = s.ink.top + s.ink.height;
      return {
        uView3: [view.mid, view.sky, view.focal], uAt: [view.x, view.z, view.rim, view.label], uTurn: deck.turn, uShear: clamp(deck.speed * 0.012, -0.034, 0.034),
        uRun: deck.run, uFire: fire, uBeat: beats.flatMap((b) => [b.at, b.much]), uSkid: [home.r, skid.from, skid.to, skid.much],
        uLamp: [view.x - 1.25, 1.5, view.z + view.rim + 1.1, view.x + 1.5, 1.4, view.z + view.rim + 0.6],
        uCalm: [low + 6 * k, low + 40 * k, s.ink.left + 0.7 * s.ink.width, s.ink.left + 1.35 * s.ink.width],
        uEnd: [view.end, view.back, s.phone ? 1 : 230 * k, 40],
      };
    },
  };
}

export const VINYL_GROOVE: SurfaceSpec = {
  id: "vinyl-groove", picture: "oFom12vWaX0Hpbj9vocfzhNg9dB",
  people: [[0.575, 0.22], [0.6, 0.0], [0.98, 0.0], [0.97, 0.3], [0.95, 0.58], [1, 0.62], [1, 1], [0.46, 1], [0.5, 0.86], [0.7, 0.68], [0.64, 0.6], [0.63, 0.42]],
  material: MATERIAL,
  uniforms: {
    uView3: "vec3", uAt: "vec4", uTurn: "float", uShear: "float", uRun: "float", uFire: "float", uBeat: `vec2[${MOST_BEATS}]`, uSkid: "vec4", uLamp: "vec3[2]", uCalm: "vec4", uEnd: "vec4",
  },
  letters: "mine", heal: 6, rim: 0, alone: [0.6, 9, 20],
  area: (s) => {
    const v = viewFor(s.width, s.ink, s.phone);
    const top = Math.max(0, Math.floor(v.sky + v.focal / (v.z + v.rim)) - 60);
    return s.phone ? { left: 0, top, width: s.width, height: s.height - top } : { left: 0, top: 0, width: clamp(v.end + 6, s.ink.left + s.ink.width + 40, s.width), height: s.height };
  },
  play,
};
