/** Marvel's Daredevil: his rings of sound go on over the dark side and draw the roofs there out of the rain. */
import { clamp } from "../kit/geometry";
import type { Play, Stage, SurfaceSpec } from "../kit/surface";
import { FINGER_MS, type HandAt } from "../one-way-glass/hand-at";
import { pick, RING, WIRES } from "./city";
import { MATERIAL, WAVES } from "./material";

/** Where the visitor's hand is; the layer keeps it up to date. */
export const HAND: HandAt = { x: 0, y: 0, here: false, at: 0 };

const ease = (k: number) => k * k * (3 - 2 * k);
/** So long a wave can still be seen anywhere. */
const LIFE = 6.5;
const FAR = 9;

function play({ scene: s, time, rng, now }: Stage): Play {
  const K = s.phone ? 0.62 : clamp(s.height / 540, 0.72, 1.2);
  const he = s.people.reduce((m, p) => Math.min(m, p.x), Infinity);
  const end = s.phone ? s.width : clamp(he - 8, s.width * 0.34, s.width);
  const cam = s.phone ? { x: s.width * 0.7, y: s.ink.top + 26, f: s.width * 1.02 } : { x: Math.max(end * 0.99, s.width * 0.4), y: s.height * 0.43, f: 600 * clamp(s.height / 540, 0.8, 1.25) };
  const world = (x: number, y: number) => pick((x - cam.x) / cam.f + 1e-5, (cam.y - y) / cam.f + 1e-5);
  const head = { x: s.still.left + RING.x * s.still.width, y: s.still.top + RING.y * s.still.height };
  const waves = Array.from({ length: WAVES }, () => ({ x: 0, y: 0, z: 0, age: 99, pow: 0 }));
  const here = { x: 0, y: 0, z: 2, pow: 0 };
  let [phase, reach, pour, show, walked, last] = [0, FAR, 0, 0, 0, -9];

  const send = (at: readonly [number, number, number], pow: number) => {
    // The one that is heard least makes room.
    const w = waves.reduce((m, v) => (v.pow * Math.exp(-v.age) < m.pow * Math.exp(-m.age) ? v : m));
    [w.x, w.y, w.z] = at;
    Object.assign(w, { age: 0, pow });
  };
  /** Each ring goes on to where the next one stood: at the end all is as before. */
  const pulse = (seconds: number) => time.over(seconds, (t) => (phase = t === 1 ? 0 : ease(t)));

  const downpour = () => {
    const mine = ++show;
    const only = (run: (t: number) => void) => (t = 1) => void (mine === show && run(t));
    time.over(0.55, only((t) => (pour = ease(t))));
    time.over(0.9, only((t) => (pour = 1 - ease(t))), 3.6);
    // Silence: even his rings are gone. Then he listens again.
    time.over(0.7, only((t) => (reach = t === 1 ? 0 : FAR * (1 - ease(t)) * 0.16)), 3.7);
    time.over(2.4, only((t) => (reach = t === 1 ? FAR : 0.12 + 2.6 * t * t)), 5.6);
  };

  return {
    stroke: ({ from, to, speed }) => {
      walked += Math.hypot(to.x - from.x, to.y - from.y);
      if (walked < 70 * K || now() - last < 0.17) return;
      [walked, last] = [0, now()];
      send(world(to.x, to.y), clamp(0.55 + speed / 2600, 0.6, 1.15));
    },
    click: (go, x, y) => {
      if (go === 3) return downpour();
      send(world(x, y), go === 1 ? 1.5 : 1.8);
      // What is thrown back by the last houses comes over the roofs to us.
      if (go === 2) time.after(1.25, () => send([-1.9 + rng(), 0.7, 7.5], 2.4));
    },
    alone: () => pulse(5.2),
    step: (dt) => {
      let moves = false;
      for (const w of waves) {
        if (w.pow === 0) continue;
        w.age += dt;
        if (w.age > LIFE) w.pow = 0;
        moves = true;
      }
      const near = HAND.here && HAND.x < end + 20 && performance.now() - HAND.at < (s.phone ? FINGER_MS : 1e9);
      const k = 1 - Math.exp(-dt * 9);
      if (near) {
        const [x, y, z] = world(HAND.x, HAND.y);
        const jump = here.pow < 0.05 ? 1 : k;
        const far = Math.hypot(x - here.x, y - here.y, z - here.z);
        here.x += (x - here.x) * jump;
        here.y += (y - here.y) * jump;
        here.z += (z - here.z) * jump;
        if (far > 0.004) moves = true;
      }
      const want = near ? 1.1 : 0;
      if (Math.abs(want - here.pow) > 0.004) moves = true;
      here.pow += (want - here.pow) * k;
      return moves;
    },
    values: () => {
      const low = s.ink.top + s.ink.height;
      const at = (q: readonly [number, number, number]) => [cam.x + (q[0] / q[2]) * cam.f, cam.y - (q[1] / q[2]) * cam.f];
      return {
        uCam: [cam.x, cam.y, cam.f], uEar: [(head.x - cam.x) / cam.f, (cam.y - head.y) / cam.f, 1, cam.f / s.still.width],
        uPhase: phase, uReach: reach, uPour: pour,
        // A wave dies away before its place is given back.
        uWave: waves.flatMap((w) => [w.x, w.y, w.z, w.age]), uPow: waves.map((w) => w.pow * clamp((LIFE - w.age) / 1.5, 0, 1)),
        uHere: [here.x, here.y, here.z, here.pow],
        uWire: WIRES.flatMap(([a, b]) => [...at(a), ...at(b)]), uWireZ: WIRES.flatMap(([a, b]) => [1 / a[2], 1 / b[2]]),
        uCalm: [low - 16 * K, low + 34 * K, s.ink.left + s.ink.width, K],
        uEnd: s.phone ? [s.width * 3, s.width * 2, s.width * 2, s.still.width] : [end + 10, end - 130 * K, Math.min(end - 90 * K, s.still.left + s.still.width * 0.06), s.still.width],
      };
    },
  };
}

export const ECHO_RAIN: SurfaceSpec = {
  id: "echo-rain", picture: "jYU7cj7ETOV3o7Bfk6cweAAbnq1",
  people: [[0.215, 1], [0.215, 0.88], [0.235, 0.8], [0.24, 0.68], [0.28, 0.58], [0.325, 0.53], [0.32, 0.46], [0.28, 0.41], [0.29, 0.35], [0.275, 0.28], [0.28, 0.19], [0.26, 0.135], [0.3, 0.11], [0.34, 0.05], [0.4, 0.015], [0.46, 0.04], [0.51, 0.12], [0.53, 0.22], [0.53, 0.36], [0.58, 0.42], [0.65, 0.5], [0.75, 0.62], [0.82, 0.72], [0.86, 1]],
  material: MATERIAL,
  uniforms: { uCam: "vec3", uEar: "vec4", uPhase: "float", uReach: "float", uPour: "float", uWave: `vec4[${WAVES}]`, uPow: `float[${WAVES}]`, uHere: "vec4", uWire: `vec4[${WIRES.length}]`, uWireZ: `vec2[${WIRES.length}]`, uCalm: "vec4", uEnd: "vec4" },
  letters: "mine", heal: 1, rim: 0, alone: [0.4, 21, 32], follow: true,
  area: (s) => (s.phone
    ? { left: 0, top: Math.max(0, s.ink.top - 110), width: s.width, height: s.height }
    : { left: 0, top: 0, width: Math.min(s.width, Math.max(s.still.left + s.still.width * 0.3, s.ink.left + s.ink.width + 60)), height: s.height }),
  play,
};
