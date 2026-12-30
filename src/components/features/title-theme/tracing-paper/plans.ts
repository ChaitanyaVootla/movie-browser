/** Prison Break: three thin plans on the wall of the picture's own cell. When they lie right, one way out lights up. */
import { clamp } from "../kit/geometry";
import type { Play, Stage, SurfaceSpec } from "../kit/surface";
import { MATERIAL, MOST_PIECES } from "./material";
import { flat, glide, planWay, reach, type Sheet } from "./way";

/** The cell's window, shares of the still. */
const WINDOW = { left: 0.178, top: 0, right: 0.247, bottom: 0.17 };
const RUNS = 1150;
const smooth = (t: number) => t * t * (3 - 2 * t);

function play({ scene: s, time, bits, field, now }: Stage): Play {
  const { ink, still, phone } = s;
  const window = {
    left: still.left + WINDOW.left * still.width, top: still.top + WINDOW.top * still.height,
    width: (WINDOW.right - WINDOW.left) * still.width, height: (WINDOW.bottom - WINDOW.top) * still.height,
  };
  // On a tablet the two stand behind the title: no plan over them.
  const crowded = !phone && window.left < ink.left + ink.width + 40;
  const way = planWay(ink, window, phone, crowded);
  const right = ink.left + ink.width;
  const foot = ink.top + ink.height;
  const sill = window.top + window.height;
  const room = Math.max(0, ink.top - sill);
  // Middle and half size of each sheet as it hangs, the lowest first.
  const boxes = phone
    ? [[-20, ink.top - 34, s.width + 20, s.height + 30], [-26, ink.top - 22, s.width - 12, s.height + 40], [14, ink.top - 14, s.width + 30, foot + 66]]
    : crowded ? [[-60, sill - 6, right + 128, s.height + 40], [-70, sill + room * 0.3, right + 84, foot + 116], [-50, sill + room * 0.62, right + 40, foot + 58]]
    : [[-60, -30, window.left + 5, s.height + 40], [-70, -46, right + 84, foot + 116], [-50, ink.top * 0.42, right + 40, foot + 58]];
  const homes = boxes.map(([l, t, r, b]) => [(l + r) / 2, (t + b) / 2, (r - l) / 2, (b - t) / 2]);
  const sheets: Sheet[] = [flat(), flat(), flat()];
  let held = -1;
  let heldAt = -9;
  let turnOf = 0;
  let front = way.long;
  let head = 0;
  let glow = 1;
  let win = 0.35;
  let torch = { x: 0, y: 0, much: 0 };
  const beam = { x: 0, much: 0 };
  let act = -1;
  let open = 0;
  let busy = false;

  const again = () => {
    front = Math.min(front, 0);
  };
  const shove = (x: number, y: number, much: number) => {
    sheets.forEach((q, i) => {
      const [dx, dy] = [homes[i][0] - x, homes[i][1] - y];
      const far = Math.hypot(dx, dy) || 1;
      const way_ = i === 1 ? -1 : 1;
      q.vx += (way_ * dx * much) / far;
      q.vy += (way_ * dy * much) / far - much * 0.2 * (i - 1);
      q.spin += (i - 1) * much * 0.0009;
    });
    busy = true;
  };

  return {
    stroke: ({ from, to }) => {
      if (act >= 0) return;
      const t = now();
      if (t - heldAt > 0.2 || held < 0) held = 2 - (turnOf++ % 3);
      heldAt = t;
      const q = sheets[held];
      const [dx, dy] = [to.x - from.x, to.y - from.y];
      const loose = 1 / (1 + (Math.hypot(q.x, q.y) / (phone ? 60 : 130)) ** 2);
      q.x += dx * loose;
      q.y += dy * loose;
      const [ax, ay] = [from.x - homes[held][0], from.y - homes[held][1]];
      q.turn = clamp(q.turn + ((ax * dy - ay * dx) / 260000) * loose, -0.12, 0.12);
      // The others rub against it.
      sheets.forEach((o, i) => {
        if (i === held) return;
        o.x += dx * 0.1 * loose;
        o.y += dy * 0.1 * loose;
      });
      field.stroke(from.x, from.y, to.x, to.y, 15, 5);
      busy = true;
    },
    click: (go, x, y) => {
      again();
      if (go === 3 && act < 0) {
        act = 0;
        return;
      }
      torch = { x, y, much: 1 };
      field.press(x, y, 30, 8);
      if (go === 2) time.over(1.9, (k) => Object.assign(beam, { x: -160 + (right + 520) * k, much: Math.sin(Math.PI * k) ** 0.7 }));
      else shove(x, y, phone ? 130 : 290);
    },
    alone: () => {
      if (act < 0 && now() - heldAt > 1) {
        again();
        shove(right, ink.top, phone ? 140 : 330);
      }
    },
    step: (dt) => {
      const t = now();
      let moving = false;
      const free = t - heldAt > 0.12;
      if (free) held = -1;
      if (act >= 0) {
        act += dt;
        busy = true;
        // Out is out: a draught comes back in by the window and takes the plans off the wall.
        sheets.forEach((q, i) => {
          const leave = clamp((act - 0.75 - (2 - i) * 0.17) / 0.75, 0, 1);
          const back = clamp((act - 3.5 - i * 0.24) / 0.85, 0, 1);
          const off = act < 3.4 ? leave * leave : 1 - smooth(back);
          q.lift = off;
          const side = act < 3.4 ? -1 : 0;
          Object.assign(q, { x: side * off * (s.width * 0.8 + i * 90), y: act < 3.4 ? off * (170 - i * 130) : -off * (s.height + 160), turn: off * (act < 3.4 ? -0.8 + i * 0.35 : 0.05 * (i - 1)), vx: 0, vy: 0, spin: 0 });
        });
        const was = open;
        open = act < 3 ? smooth(clamp((act - 1.05) / 0.9, 0, 1)) : 1 - smooth(clamp((act - 3.6) / 0.7, 0, 1));
        if (was < 0.3 && open >= 0.3 && act < 3) {
          for (const p of way.pieces.slice(2)) bits.throw({ kind: "puff", n: 3, x: (p.a.x + p.b.x) / 2, y: (p.a.y + p.b.y) / 2, wide: 40, size: [9, 34], speed: 24, angle: Math.PI / 2, spread: 1.4, color: [0.42, 0.5, 0.5], life: 1.8 });
          for (const p of way.pieces.slice(2)) bits.throw({ kind: "crumb", n: 3, x: (p.a.x + p.b.x) / 2, y: (p.a.y + p.b.y) / 2, wide: 50, size: [1, 3.2], speed: 40, angle: Math.PI / 2, spread: 1, color: [0.42, 0.47, 0.47], life: 1.2 });
        }
        if (act > 5) {
          act = -1;
          sheets.forEach((q) => Object.assign(q, flat()));
          front = 0;
        }
        moving = true;
      } else if (busy) {
        let any = false;
        sheets.forEach((q, i) => {
          if (i === held) [q.vx, q.vy, q.spin] = [0, 0, 0];
          else if (glide(q, dt)) any = true;
        });
        busy = any || held >= 0;
        moving = busy;
      }
      const goal = act >= 0 ? (act < 0.8 ? way.long : act < 4.6 ? 0 : way.long) : reach(way, sheets);
      if (front < goal) front = Math.min(goal, front + RUNS * dt);
      else if (front > goal) front = Math.max(goal, front - RUNS * 3.4 * dt);
      const running = front !== goal || front < way.long;
      const much = front < goal ? 1 : 0;
      head += (much - head) * Math.min(1, dt * 12);
      const lit = front >= way.long - 1;
      const want = act >= 0 && act < 3.6 ? (act < 0.8 ? 1 : 0.15) : lit ? 0.35 : 0.06;
      if (lit && win < 0.3) win = 1.15;
      win += (want - win) * Math.min(1, dt * (win > want ? 1.7 : 5));
      glow = 1;
      torch.much *= Math.exp(-dt * 2);
      if (torch.much < 0.01) torch.much = 0;
      if (Math.abs(win - want) > 0.004 || head > 0.01 || torch.much > 0) moving = true;
      return moving || (running && front !== goal);
    },
    values: () => {
      const flatWay = new Array<number>(MOST_PIECES * 4).fill(0);
      const flatOf = new Array<number>(MOST_PIECES * 2).fill(-1);
      way.pieces.forEach((p, i) => {
        flatWay.splice(i * 4, 4, p.a.x, p.a.y, p.b.x, p.b.y);
        flatOf.splice(i * 2, 2, p.sheet, p.from);
      });
      const high = phone ? 34 : 74;
      const mid = way.pieces[1].a.y;
      return {
        uAt: sheets.flatMap((q) => [q.x, q.y, q.turn, 1 + 0.35 * q.lift]), uHome: homes.flat(), uTilt: phone ? [0.004, -0.008, 0.01] : [-0.008, 0.013, -0.017],
        uDog: phone ? [0, 14, 20] : [0, 26, 46], uLift: sheets.map((q) => q.lift),
        uWay: flatWay, uWayOf: flatOf, uLong: way.long, uFront: front, uHead: head, uGlow: glow, uOpen: open,
        uWindow: [window.left + window.width * 0.5, window.top + window.height * 0.4, phone ? 190 : 330], uWin: win,
        uStart: [way.pieces[0].a.x, way.pieces[0].a.y, clamp(1 - open, 0, 1)],
        uStone: [high * 2.35, high, way.pieces[2].b.x, mid], uTower: phone ? [330, foot + 120, 60] : [right - 60, 40, 96],
        uCells: phone ? [8, mid] : [right + 24, mid + 24], uTorch: [torch.x, torch.y, torch.much], uBeam: [beam.x, beam.much],
        uFade: [still.left + (phone ? 0.29 : 0.36) * still.width, still.left + 0.46 * still.width, crowded ? 1 : 0, ink.top - 22],
      };
    },
  };
}

export const TRACING_PAPER: SurfaceSpec = {
  id: "tracing-paper", picture: "1c7XHaBKCN7pt9G3fk3g97C1XzV",
  people: [[0.31, 1.01], [0.36, 0.72], [0.41, 0.55], [0.5, 0.48], [0.535, 0.45], [0.52, 0.3], [0.53, 0.2], [0.57, 0.14], [0.65, 0.17], [0.7, 0.13], [0.78, 0.12], [0.85, 0.2], [0.85, 0.35], [0.83, 0.45], [0.89, 0.55], [0.92, 1.01]],
  material: MATERIAL,
  uniforms: {
    uAt: "vec4[3]", uHome: "vec4[3]", uTilt: "float[3]", uDog: "float[3]", uLift: "float[3]", uWay: `vec4[${MOST_PIECES}]`, uWayOf: `vec2[${MOST_PIECES}]`,
    uLong: "float", uFront: "float", uHead: "float", uGlow: "float", uOpen: "float", uWindow: "vec3", uWin: "float", uStart: "vec3", uStone: "vec4",
    uTower: "vec3", uCells: "vec2", uTorch: "vec3", uBeam: "vec2", uFade: "vec4",
  },
  letters: "page", heal: 2.6, rim: 0.2, alone: [0.4, 21, 32],
  area: (s) => (s.phone ? { left: 0, top: 0, width: s.width, height: s.height } : { left: 0, top: 0, width: s.still.left + 0.47 * s.still.width, height: s.height }),
  play,
};
