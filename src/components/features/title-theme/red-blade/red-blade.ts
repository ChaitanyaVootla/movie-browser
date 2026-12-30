/** The steel wall behind the title and the two-ended blade before it: what the hand and the clicks do. */
import { clamp } from "../kit/geometry";
import type { Play, Stage, SurfaceSpec } from "../kit/surface";
import { saber } from "./saber";
import { Staff, staffOf } from "./staff";
import { WALL_MATERIAL } from "./wall.glsl";

function play({ scene: s, rng }: Stage): Play {
  const staff = new Staff(staffOf(s), rng);
  saber.open(staff);
  const { wheel } = staff;
  return {
    stroke: ({ from, to }) => staff.stroke(from.x, from.y, to.x, to.y),
    click: (go, x, y) => staff.click(go, x, y),
    alone: (turn) => staff.twirl(turn),
    step: (dt) => staff.step(dt),
    values: () => {
      saber.draw();
      return {
        uTips: [...staff.shown(1), ...staff.shown(-1)],
        uBeam: [staff.whirl, wheel.x, wheel.y, wheel.r],
        uPic: [s.phone ? s.width * 2 : s.still.left, clamp(s.still.height / 540, 0.45, 1.6), s.ink.top - 64, s.ink.top - 8],
      };
    },
  };
}

export const RED_BLADE: SurfaceSpec = {
  id: "red-blade",
  picture: "9YCTvqzELOKyVwgTFnVI5JQGLuv",
  people: [[0.035, 0.99], [0.085, 0.8], [0.165, 0.7], [0.255, 0.62], [0.295, 0.54], [0.28, 0.47], [0.232, 0.42], [0.22, 0.26], [0.24, 0.2], [0.222, 0.02], [0.26, 0], [0.56, 0], [0.575, 0.12], [0.602, 0.15], [0.585, 0.3], [0.575, 0.58], [0.7, 0.76], [0.82, 0.88], [0.96, 0.99]],
  material: WALL_MATERIAL,
  uniforms: { uTips: "vec4", uBeam: "vec4", uPic: "vec4" },
  letters: "page",
  heal: 1,
  rim: 0,
  alone: [0.5, 5, 9],
  follow: true,
  area: (s) => (s.phone ? { left: 0, top: s.ink.top - 80, width: s.width, height: s.height - s.ink.top + 80 } : { left: 0, top: 0, width: Math.min(s.width, s.still.left + 440 * clamp(s.still.height / 540, 0.45, 1.6)), height: s.height }),
  play,
};
