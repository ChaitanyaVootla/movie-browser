/** Held: he comes to the hand and beats over it, follows it with his weight behind him. */
import { clamp, lerp } from "../kit/geometry";
import { stepSpring, type Spring } from "../kit/physics";
import type { Frame, Spot } from "./flight";
import { beat, DOWN, ride } from "./motion";
import { standing } from "./pose";
import { add, at, basis, type V3 } from "./vec";

export interface Hover {
  step: (dt: number, to: Spot, unit: number) => Frame;
  /** Where he is and how fast (px per ms), for the way home. */
  at: () => Spot;
  speed: () => Spot;
}

export function createHover(from: Spot, speed: Spot, yaw: number): Hover {
  const [x, y, z]: Spring[] = [{ x: from.x, v: speed.x * 1000 }, { x: from.y, v: speed.y * 1000 }, { x: from.z, v: speed.z * 1000 }];
  const face: Spring = { x: yaw, v: 0 };
  const roll: Spring = { x: 0, v: 0 };
  const pitch: Spring = { x: 0.8, v: 0 };
  let phase = 0.02;
  let clock = 0;
  let side = Math.cos(yaw) >= 0 ? 1 : -1;
  return {
    step: (dt, to, unit) => {
      clock += dt;
      // He sinks and lifts around the place, never quite on it.
      const drift = Math.sin(clock * 1.7) * 0.05 + Math.sin(clock * 2.9 + 1) * 0.03;
      stepSpring(x, to.x + drift * unit * 0.7, dt, 0.82, 0.86);
      stepSpring(y, to.y + Math.sin(clock * 2.3) * unit * 0.035, dt, 0.9, 0.8);
      stepSpring(z, to.z, dt, 0.8, 1);
      const u = 1 / unit;
      const [vx, vy] = [clamp(x.v * u, -9, 9), clamp(y.v * u, -9, 9)];
      if (Math.abs(vx) > 1.1) side = vx > 0 ? 1 : -1;
      const fast = clamp(Math.hypot(vx, vy) / 6, 0, 1);
      // Three quarters to us while he stands in the air, along the way when he is pulled.
      const want = side > 0 ? -0.75 + 0.6 * fast : Math.PI + 0.75 - 0.6 * fast;
      stepSpring(face, want, dt, 1.5, 0.75);
      stepSpring(pitch, lerp(0.92, 0.3, fast) - clamp(vy * 0.05, -0.25, 0.25), dt, 2.2, 0.7);
      stepSpring(roll, clamp(vx * side * -0.02, -0.3, 0.3), dt, 1.6, 0.6);
      const amp = clamp(0.92 - vy * 0.045 + 0.05 * Math.sin(clock * 3.1), 0.62, 1.22);
      phase = (phase + dt * (3.75 - 0.35 * fast + 0.35 * (amp - 0.9) + 0.18 * Math.sin(clock * 1.3))) % 1;
      const bob = 0.07 * amp * ride(phase);
      const p = standing(face.x);
      p.pitch = pitch.x + 0.09 * Math.sin((phase - 0.1) * Math.PI * 2);
      p.roll = roll.x;
      const body = basis(p.yaw, p.pitch, p.roll);
      const o: V3 = [0, 0.5 + bob, 0];
      [p.x, p.y, p.z] = o;
      [p.hx, p.hy, p.hz] = add(at(body, [0, 0.5 + bob * 0.25, 0], 0.35, 0.08, 0), [0, 1, 0], 0.05);
      p.hyaw = face.x;
      p.hpitch = lerp(-0.42, -0.05, fast);
      p.hroll = roll.x * 0.3;
      p.ruffle = -0.25 - 0.4 * fast;
      const w = beat(phase, amp);
      p.left = { ...w };
      p.right = { ...w, flex: w.flex + 0.02 };
      p.tailFan = lerp(0.85, 0.35, fast) + 0.12 * Math.sin(phase * Math.PI * 2);
      p.tailPitch = lerp(-0.42, 0.02, fast) - 0.12 * Math.sin((phase - 0.05) * Math.PI * 2);
      const feet = (s: 1 | -1) => at(body, o, lerp(-0.02, -0.3, fast), lerp(-0.45, -0.3, fast), s * 0.085);
      [p.lx, p.ly, p.lz] = feet(-1);
      [p.rx, p.ry, p.rz] = feet(1);
      p.toes = face.x;
      p.claw = 0.35 + 0.6 * fast;
      p.grip = 0.35 + 0.4 * fast;
      return { x: x.x, y: y.x, z: z.x, pose: p, press: phase < DOWN ? Math.sin((Math.PI * phase) / DOWN) * amp : 0, speed: Math.hypot(x.v, y.v) / 1000 };
    },
    at: () => ({ x: x.x, y: y.x, z: z.x }),
    speed: () => ({ x: x.v / 1000, y: y.v / 1000, z: z.v / 1000 }),
  };
}
