/** Men in Black: the galaxy is on Orion's belt. Roll the glass ball, throw it, let a star in it die; the third click shows where we are ourselves. */
import { clamp, type Point } from "../kit/geometry";
import type { Play, Stage, SurfaceScene, SurfaceSpec } from "../kit/surface";
import { Ball, Letters } from "./ball";
import { MATERIAL, OTHERS } from "./material";

const PEOPLE: readonly (readonly [number, number])[] = [
  [0.545, 1], [0.56, 0.68], [0.52, 0.6], [0.5, 0.3], [0.56, 0.32], [0.605, 0.3], [0.605, 0.13], [0.64, 0.09], [0.68, 0.12], [0.695, 0.3], [0.745, 0.3], [0.755, 0.13], [0.79, 0.1], [0.83, 0.13], [0.83, 0.33], [0.97, 0.2], [1, 0.22], [1, 0.45], [0.96, 0.66], [0.88, 0.7], [0.87, 1],
];
/** The galaxy as it is seen best: leaned towards us and to one side. */
const TILT = (() => {
  const [lean, side] = [0.62, -0.5];
  const [c, s, u, v] = [Math.cos(lean), Math.sin(lean), Math.cos(side), Math.sin(side)];
  // Rows: its x, its axis, its z.
  const rows = [[u, v, 0], [-v * s, u * s, c], [v * c, -u * c, s]];
  return [0, 1, 2].flatMap((k) => rows.map((r) => r[k]));
})();

interface Place extends Point {
  r: number;
  floor: number;
  right: number;
  beside: boolean;
}

/** Beside the last letter, as tall as they are; without room for that it lies in the notch of the M. */
export function placeMarble(s: SurfaceScene): Place {
  const man = Math.min(...s.people.map((p) => p.x));
  const [floor, end] = [s.ink.top + s.ink.height, s.ink.left + s.ink.width];
  const r = clamp(s.ink.height * 0.49, 40, 125);
  if (!s.phone && end + 2 * r + 30 < man) return { beside: true, r, x: end + r + clamp((man - end) * 0.045, 8, 26), y: floor - r, floor, right: man + 10 };
  const small = clamp(s.ink.top * 0.27, 28, 62);
  const notch = s.ink.width * 0.029;
  return { beside: false, r: small, x: s.ink.left + s.ink.width * 0.221, y: s.ink.top - Math.sqrt(small * small - notch * notch), floor, right: Math.max(s.ink.left + s.ink.width * 0.221 + small * 1.5, man + small * 0.6) };
}

function play({ scene: s, field, bits, time, rng, toLetters: near }: Stage): Play {
  const at = placeMarble(s);
  /** The kit knows the letters only close by; further off their box is good enough, and the ball is big. */
  const toLetters = (x: number, y: number) =>
    Math.max(near(x, y), Math.hypot(x - clamp(x, s.ink.left, s.ink.left + s.ink.width), y - clamp(y, s.ink.top, s.ink.top + s.ink.height)));
  const { r } = at;
  const letters = new Letters();
  const star = { x: 0.3, y: 0, z: 0.2, much: 0 };
  const blast = { r: 0, much: 0 };
  const wave = { x: at.x, y: at.y, r: 0, much: 0 };
  let glow = 0;
  let spin = 0;
  let spinV = 0.12;
  let awake = 0;
  let out = 0;
  let busy = false;
  let grip: Point | null = null;
  let letGo = 0;
  let onBall = false;

  const sparks = (x: number, y: number, n: number, speed: number) =>
    bits.throw({ kind: "spark", n, x, y, wide: 4, size: [0.8, 2.2], speed, angle: -Math.PI / 2, spread: 2.4, color: [0.62, 0.74, 1], life: 0.6 });
  const ball = new Ball({
    home: at, r, floor: at.floor, left: -r * 0.6, right: at.right, toLetters,
    hit: (x, y, speed, isLetter) => {
      if (speed > 160) sparks(x, y, Math.min(16, Math.round(speed / 70)), 90 + speed * 0.35);
      if (!isLetter) return;
      const u = (x - s.ink.left) / s.ink.width;
      const push = Math.min(200, speed * 0.24) * Math.sign(s.ink.left + s.ink.width / 2 - x || 1);
      letters.knock(u < 0.457 ? 0 : u < 0.647 ? 1 : 2, push);
      if (speed > 260) ripple(x, y, Math.min(0.8, speed / 1500), r * 2.5, 0.7);
    },
  });
  const ripple = (x: number, y: number, much: number, far: number, seconds: number) => {
    Object.assign(wave, { x, y });
    time.over(seconds, (k) => {
      wave.r = far * (1 - (1 - k) ** 2);
      wave.much = much * (1 - k) ** 1.6;
    });
  };
  /** A star of the galaxy, given where it is seen on the ball (or anywhere), dies. */
  const dies = (x: number, y: number) => {
    const [qx, qy] = [(x - ball.x) / r, (y - ball.y) / r];
    const angle = Math.hypot(qx, qy) < 0.95 ? Math.atan2(qy, qx) : rng() * 6.3;
    const far = clamp(Math.hypot(qx, qy), 0.22, 0.5);
    Object.assign(star, { x: Math.cos(angle) * far, y: 0.01, z: Math.sin(angle) * far });
    time.over(3.4, (k) => (star.much = Math.min(1, k * 26) * (0.18 * (1 - k) + 0.82 * Math.exp(-k * 9))));
    time.over(3, (k) => {
      blast.r = 0.75 * k ** 0.6;
      blast.much = 1.15 * (1 - k) ** 1.7;
    }, 0.1);
    time.over(2.6, (k) => (glow = 1.5 * Math.min(1, k * 18) * Math.exp(-k * 4.2) * (1 - k)));
    ripple(ball.x, ball.y, 0.75, Math.max(s.width * 0.45, r * 5), 1.6);
    awake = 4;
  };

  return {
    stroke: ({ from, to, speed }) => {
      if (busy) return;
      if (letGo <= 0) {
        onBall = Math.hypot(from.x - ball.x, from.y - ball.y) < r * 1.12;
        grip = onBall ? { x: from.x - ball.x, y: from.y - ball.y } : null;
      }
      letGo = 0.12;
      awake = 3.5;
      const [dx, dy] = [to.x - from.x, to.y - from.y];
      if (grip) {
        ball.held = { x: to.x - grip.x, y: Math.min(at.floor - r, to.y - grip.y) };
        ball.wy = clamp(ball.wy + (dx / r) * 5, -16, 16);
        ball.wx = clamp(ball.wx - (dy / r) * 5, -16, 16);
        ball.flight = 0;
        return;
      }
      // The hand drags space along, and what lies in it.
      field.stroke(from.x, from.y, to.x, to.y, s.phone ? 20 : 34, 16);
      const long = Math.hypot(dx, dy) || 1;
      const near = Math.hypot(to.x - ball.x, to.y - ball.y) / r;
      const much = near < 1.25 ? 0.36 : 0.07 / (0.4 + near * 0.35);
      ball.push((dx / long) * Math.min(speed, 2400) * much, Math.min(0, dy / long) * Math.min(speed, 2400) * much * 0.6);
      spinV = clamp(spinV + Math.sign(dx) * Math.min(1, speed / 3000) * 0.25, -3, 3);
      const u = (to.x - s.ink.left) / s.ink.width;
      if (speed > 900 && toLetters(to.x, to.y) < 4) letters.knock(u < 0.457 ? 0 : u < 0.647 ? 1 : 2, Math.sign(dx) * 46);
    },
    click: (go, x, y) => {
      if (busy) return;
      if (go === 1) dies(x, y);
      else if (go === 2) {
        // Somebody plays: it is flicked hard at the letters, they hand the knock on, and back it comes.
        const way = x < ball.x || !at.beside ? -1 : 1;
        ball.push(way * (at.beside ? 1250 : -520), at.beside ? -140 : -420);
        ball.wx = 7 * (rng() - 0.5);
        spinV = 2.6;
        sparks(ball.x - way * r * 0.9, ball.y, 14, 320);
        ripple(ball.x, ball.y, 0.5, r * 4, 0.8);
        awake = 5;
      } else {
        busy = true;
        awake = 8;
        spinV = 0.8;
        ripple(ball.x, ball.y, 0.5, s.width * 0.5, 1.2);
        const ease = (k: number) => k * k * k * (k * (6 * k - 15) + 10);
        time.over(1.9, (k) => (out = ease(k)), 0.1);
        time.over(1.9, (k) => {
          out = 1 - ease(k);
          if (k === 1) busy = false;
        }, 3.1);
        time.after(4.9, () => dies(ball.x + r * 0.3, ball.y - r * 0.2));
      }
    },
    alone: (turn) => {
      awake = 4.5;
      spinV = 1.1;
      if (at.beside) ball.push(turn % 2 ? -430 : 520, 0);
      else ball.push(turn % 2 ? 150 : -150, -260);
      ball.wy = 1.2;
      if (turn > 1 && rng() < 0.6) time.after(1.6, () => dies(ball.x - r * 0.3, ball.y));
    },
    step: (dt) => {
      if (letGo > 0 && (letGo -= dt) <= 0) {
        ball.held = grip = null;
      }
      const rolls = ball.step(dt);
      const swings = letters.step(dt, s.ink.width * 0.012);
      awake = Math.max(0, awake - dt);
      spinV += ((awake > 0 ? 0.16 * Math.sign(spinV || 1) : 0) - spinV) * (1 - Math.exp(-dt * (awake > 0 ? 0.8 : 2.2)));
      if (Math.abs(spinV) < 0.012 && awake <= 0) spinV = 0;
      spin += spinV * dt;
      return rolls || swings || letGo > 0 || awake > 0 || spinV !== 0;
    },
    values: () => {
      const { turn: m } = ball;
      const [first, last] = [s.width * 0.64, Math.min(s.height * 0.43, s.width * 0.39)];
      const far = first * (last / first) ** out;
      // Outside, all of the page just fits into its marble.
      const zoom = ((s.width * (s.phone ? 0.53 : 0.6)) / (last * 1.48)) ** out;
      const middle = s.phone ? { x: s.width * 0.5, y: s.height * 0.34 } : { x: s.width * (0.5 + 0.07 * out), y: s.height * 0.47 };
      // The others drift outwards with the view.
      const others = Array.from({ length: OTHERS }, (_, i) => {
        const a = i * 2.4 + 0.5;
        const d = (1.75 + 0.5 * ((i * 0.618) % 1) + 0.17 * i) * far;
        const size = far * (0.34 + 0.42 * ((i * 0.414 + 0.2) % 1));
        return [middle.x + Math.cos(a) * d * 1.45, middle.y + Math.sin(a) * d * 0.62, size, ((i * 0.733) % 1) * 0.8];
      });
      return {
        uBall: [ball.x, ball.y, r], uTurn: [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]], uTilt: TILT,
        uSpin: [spin, 0], uStar: [star.x, star.y, star.z, star.much], uBlast: [blast.r, blast.much], uGlow: glow, uJolt: [...letters.at],
        uWave: [wave.x, wave.y, wave.r, wave.much], uFloor: [at.floor + (at.beside ? 0 : 1), 0], uOnFloor: clamp(1 - (at.floor - r - ball.y) / (r * 0.8), 0, 1),
        uEdge: s.phone ? [-60, -40] : at.beside ? [at.right - 230, at.right - 10] : [s.ink.left, s.ink.left + s.ink.width * 0.6],
        uFar: [middle.x, middle.y, far, out], uWorld: [s.width * 0.5, middle.y], uZoom: zoom, uOther: others.flat(),
      };
    },
  };
}

export const GALAXY_MARBLE: SurfaceSpec = {
  id: "galaxy-marble", picture: "iZLhGwaMiENflPp4MgRxGwgwV7P", people: PEOPLE, material: MATERIAL,
  uniforms: {
    uBall: "vec3", uTurn: "vec3[3]", uTilt: "vec3[3]", uSpin: "vec2", uStar: "vec4", uBlast: "vec2", uGlow: "float", uJolt: "vec3", uWave: "vec4", uFloor: "vec2", uOnFloor: "float",
    uEdge: "vec2", uFar: "vec4", uWorld: "vec2", uZoom: "float", uOther: `vec4[${OTHERS}]`,
  },
  letters: "mine", heal: 2.6, rim: 0.25, alone: [0.4, 21, 32], play,
};
