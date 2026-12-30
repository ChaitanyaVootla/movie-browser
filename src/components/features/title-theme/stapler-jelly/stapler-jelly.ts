/** The Office: "He put my stuff in jelly again." Poke it, pull it, spoon it; the third blow sends it off the desk and round the title. */
import { clamp } from "../kit/geometry";
import type { Play, Stage, SurfaceScene, SurfaceSpec } from "../kit/surface";
import { Jiggle } from "./jiggle";
import { FRONT, HIGH, MATERIAL } from "./material";
import { TABLE_UNIFORMS, TableCamera, type V3 } from "./table";

const PITCH = 0.31;
const YELLOW = [0.98, 0.74, 0.1] as const;

export interface Place {
  /** With a desk of its own (a wide page); else it stands on what the still shows. */
  desk: boolean;
  camera: TableCamera;
}

export function placeJelly(s: SurfaceScene): Place {
  const { ink, still } = s;
  const at = (u: number, v: number) => [still.left + u * still.width, still.top + v * still.height] as const;
  if (s.phone) return { desk: false, camera: new TableCamera([at(0.395, 0)[0], Math.min(at(0, 0.86)[1], ink.top - 2), still.width / 10.4], PITCH) };
  // On a narrow page the title lies over the people: then it stands on the other desk, the right one.
  if (still.left < ink.left + ink.width * 0.6) return { desk: false, camera: new TableCamera([...at(0.86, 0.835), 46], PITCH) };
  const edge = ink.top - 9;
  const unit = clamp((edge - 66) / 1.84, 60, 150);
  return { desk: true, camera: new TableCamera([ink.left + ink.width * 0.52, edge - FRONT * Math.sin(PITCH) * unit * 1.157, unit], PITCH) };
}

/** Where the desk ends on the right: before the man at the next one. */
const endOf = (s: SurfaceScene) => Math.max(s.still.left + 0.052 * s.still.width, s.ink.left + s.ink.width + 8);

function play({ scene: s, field, bits, time, rng }: Stage): Play {
  const { desk, camera } = placeJelly(s);
  const unit = camera.at[2];
  const jelly = new Jiggle(desk ? 1.1 : 0.25);
  const dent = { p: [0, 0, 0] as V3, size: 0 };
  const poke = { p: [0, 0, 0] as V3, deep: 0 };
  let healing = 0;
  let title = 0;
  let busy = false;
  let plate = [0, 0];

  /** The place on the jelly's front or top that lies under the pointer; the nearest one when it is beside it. */
  const onJelly = (x: number, y: number): V3 => {
    const foot = camera.project([jelly.pos[0], jelly.pos[1], jelly.pos[2] + 0.88]);
    const [u, v] = [(x - foot.x) / (unit * foot.k), (foot.y - y) / (unit * foot.k)];
    const high = HIGH * Math.cos(PITCH);
    if (v > high) return [clamp(u, -1, 1), HIGH, clamp(0.88 - (v - high) / Math.sin(PITCH), -0.5, 0.7)];
    return [clamp(u, -1.2, 1.2), clamp(v / Math.cos(PITCH), 0.25, 1.1), 0.88];
  };
  const drops = (p: V3, n: number, speed: number) => {
    const at = camera.project([p[0] + jelly.pos[0], p[1] + jelly.pos[1], p[2] + jelly.pos[2]]);
    bits.throw({ kind: "drop", n, x: at.x, y: at.y, wide: unit * 0.12, size: [1.2, Math.max(2.4, unit * 0.05)], speed, angle: -Math.PI / 2, spread: 1.4, color: YELLOW, life: 1.2 });
  };
  /** The letters feel a thump on the desk. */
  const thump = (much: number) => time.over(0.7, (k) => (title = -much * Math.abs(Math.sin(k * 9.5)) * (1 - k) ** 2));

  const roundTheTitle = () => {
    busy = true;
    // The top of the texts is the floor it bounces on.
    const front = FRONT + 1.15;
    const under = s.ink.top + s.ink.height + (desk ? 34 : 26);
    const k = camera.project([0, 0, front]).k;
    const low = -(under - camera.at[1]) / (unit * k * Math.cos(PITCH)) + front * Math.tan(PITCH);
    const x = (px: number) => (px - camera.at[0]) / (unit * k);
    const half = 1.38 * unit * k;
    const [a, b] = [x(Math.max(8 + half, s.ink.left + s.ink.width * 0.2)), x(Math.min(s.width - 8, desk ? endOf(s) - 4 : s.width) - half)];
    jelly.hit(desk ? -1.5 : 0.8, 0.5, 0.4);
    time.after(0.42, () =>
      jelly.jump({ to: [a, low, front], over: 0.55, seconds: 0.62, then: () => {
        drops([0, 0.1, 0.8], 7, 260);
        jelly.jump({ to: [(a + b) / 2, low, front], over: 0.75, seconds: 0.5, then: () =>
          jelly.jump({ to: [b, low, front], over: 0.75, seconds: 0.5, then: () => {
            drops([0, 0.1, 0.8], 7, 260);
            jelly.jump({ to: [desk ? 0.5 : 0, 0, 0], over: 0.5, seconds: 0.72, then: () => {
              thump(4);
              drops([0, 0.1, 0.9], 8, 230);
              // Nearly over the edge, a look down, and back.
              jelly.jump({ to: [0, 0, 0], over: 0.16, seconds: 0.34, then: () => (busy = false) });
            } });
          } }),
        });
      } }));
  };

  return {
    stroke: ({ from, to, speed }) => {
      if (busy) return;
      const [dx, dy] = [(to.x - from.x) / unit, (to.y - from.y) / unit];
      const mid = camera.project([jelly.pos[0], HIGH * 0.5, 0]);
      const near = Math.max(Math.abs(to.x - mid.x) / 1.6, Math.abs(to.y - mid.y)) / unit;
      const quick = clamp(speed / 2400, 0, 1);
      if (near < 0.95) {
        jelly.pull(dx * 0.75, dy * 0.7);
        poke.p = onJelly(to.x, to.y);
        poke.deep = Math.min(0.2, poke.deep + 0.03);
        healing = 0.1;
        if (quick > 0.5) jelly.hit(Math.sign(dx) * quick * 0.09, 0.02, dy * 0.2);
      } else if (desk) {
        // The hand is on the desk: it shakes, and what stands on it sways.
        jelly.hit(clamp(-dx * 0.5, -0.14, 0.14) * (0.4 + quick), clamp(-dy * 0.4, -0.1, 0.1), 0);
        field.stroke(from.x, from.y, to.x, to.y, 12, 4);
      }
    },
    click: (go, x, y) => {
      if (busy) return jelly.hit(0.5, -0.2, 0.4);
      const p = onJelly(x, y);
      if (go === 1) {
        // A spoonful, out of the upper edge, where one sees it; also when the click fell on the title below.
        dent.p = [clamp(p[0], -0.85, 0.85), Math.max(p[1], 0.92), Math.min(p[2], 0.8)];
        time.over(0.16, (k) => (dent.size = 0.5 * k));
        time.over(3.2, (k) => (dent.size = 0.5 * (1 - k * k * (3 - 2 * k))), 1);
        jelly.hit(-p[0] * 0.5, -0.5, p[0] * 0.5);
        drops(p, 9, 300);
      } else if (go === 2) {
        // A slap on the head: flat, then it leaps.
        jelly.land(1.25);
        jelly.hit(p[0] > 0 ? -0.7 : 0.7, -0.2, p[0]);
        time.after(0.16, () => jelly.jump({ to: [0, 0, 0], over: desk ? 0.34 : 0.5, seconds: 0.52, then: () => {
          thump(3);
          drops([0, 0.1, 0.9], 6, 210);
        } }));
      } else roundTheTitle();
    },
    alone: () => {
      // Somebody bumps into the desk.
      jelly.hit(0.85 * (rng() < 0.5 ? -1 : 1), 0.35, 0.25);
      thump(1.6);
    },
    step: (dt) => {
      if (healing > 0) healing -= dt;
      else if (poke.deep > 0) poke.deep = Math.max(0, poke.deep - dt * 0.35);
      const moves = jelly.step(dt);
      if (!jelly.flying && !busy) plate = [jelly.pos[0], jelly.pos[2]];
      return moves || poke.deep > 0;
    },
    values: () => {
      const j = jelly;
      const tall = 1 + j.tall.x;
      // The stapler is stiff: it goes with the jelly round its middle and turns a little.
      const [f, g] = [0.4 * 0.4 * (1.7 - 0.7 * 0.4), Math.sin(Math.PI * 0.4)];
      const roll = j.lean.x - j.swayX.x * 0.42;
      return {
        ...camera.uniforms(), uPos: [...j.pos], uSway: [j.swayX.x, j.swayZ.x, j.twist.x, tall], uWave: [j.waveX.x, j.waveZ.x, j.belly.x],
        uTilt: [Math.sin(j.lean.x), Math.cos(j.lean.x)], uDent: [...dent.p, dent.size], uPoke: [...poke.p, poke.deep],
        uStap: [j.pos[0] + j.swayX.x * f + j.waveX.x * g, j.pos[1] + 0.47 * tall, j.pos[2] + j.swayZ.x * f + j.waveZ.x * g], uStap2: [Math.sin(-roll), Math.cos(roll)],
        uDesk: [0, 1.75, desk ? 1 : 0, s.phone ? 0.8 : 1].map((v, i) => (i === 0 ? (endOf(s) - camera.at[0]) / (unit * camera.project([0, 0, FRONT]).k) : v)),
        uEdge: [s.still.left + s.still.width * 0.1, s.still.left + s.still.width * 0.27, s.ink.top - 9, endOf(s)], uPlate: plate, uHop: [title, 0, 1], uPen: [-2.5, 0.75],
      };
    },
  };
}

export const STAPLER_JELLY: SurfaceSpec = {
  id: "stapler-jelly", picture: "klDoi212oi2ewNSvbzPOvOP0KCl",
  people: [[0.06, 0.6], [0.075, 0.42], [0.105, 0.35], [0.13, 0.32], [0.17, 0.33], [0.18, 0.22], [0.19, 0.08], [0.24, 0.08], [0.25, 0.2], [0.3, 0.26], [0.33, 0.12], [0.375, 0.12], [0.4, 0.24], [0.43, 0.3], [0.43, 0.54], [0.35, 0.56], [0.27, 0.6], [0.19, 0.72], [0.12, 0.73]],
  material: MATERIAL,
  uniforms: {
    ...TABLE_UNIFORMS, uPos: "vec3", uSway: "vec4", uWave: "vec3", uTilt: "vec2", uDent: "vec4", uPoke: "vec4", uStap: "vec3", uStap2: "vec2", uDesk: "vec4", uEdge: "vec4", uPlate: "vec2", uHop: "vec3", uPen: "vec2",
  },
  letters: "mine", heal: 1.5, rim: 0, alone: [0.4, 21, 32],
  area: (s) => {
    const { desk, camera } = placeJelly(s);
    if (desk) return { left: 0, top: 0, width: s.still.left + s.still.width * 0.27, height: s.height };
    const [x, y, unit] = camera.at;
    const left = Math.max(0, Math.min(s.ink.left - 10, x - 2.4 * unit));
    const top = Math.max(0, Math.min(s.ink.top - 12, y - 2.7 * unit));
    return { left, top, width: Math.min(s.width, Math.max(s.ink.left + s.ink.width + 10, x + 2.4 * unit)) - left, height: Math.min(s.height, Math.max(s.ink.top + s.ink.height + 40, y + 1.4 * unit)) - top };
  },
  play,
};
