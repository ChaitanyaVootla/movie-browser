/** GoodFellas: the blade goes through the clove in tiny strokes, slices fall over that wood shows through; the hand slides them, the third click melts them in the oil. */
import type { Play, Stage, SurfaceScene, SurfaceSpec } from "../kit/surface";
import { TABLE_UNIFORMS, TableCamera, type V3 } from "../stapler-jelly/table";
import { MATERIAL } from "./material";
import { Slicing } from "./slicing";

const PITCH = 0.62;

type Way = "board" | "table" | "phone";
export function placeGarlic(s: SurfaceScene): { way: Way; camera: TableCamera } {
  const { ink, still } = s;
  if (s.phone) return { way: "phone", camera: new TableCamera([ink.left + ink.width * 0.3, ink.top - 12, still.width / 10.6], PITCH) };
  // On a narrow page the title lies over the people: then the garlic lies on the table on the right.
  if (still.left < ink.left + ink.width * 0.6) return { way: "table", camera: new TableCamera([still.left + still.width * 0.815, still.top + still.height * 0.87, 47], PITCH) };
  const unit = Math.min(92, Math.max(56, (ink.top - 62) / 1.98));
  return { way: "board", camera: new TableCamera([ink.left + ink.width * 0.335, ink.top - unit * 0.42, unit], PITCH) };
}

function play({ scene: s, bits, time, rng }: Stage): Play {
  const { way, camera } = placeGarlic(s);
  const unit = camera.at[2];
  // Parked in the dark on the right; on a narrow page out of sight.
  const [park, use] = way === "board" ? [3.75, 3.2] : [4.6, way === "phone" ? 3.3 : 1.9];
  const pan = (): V3 => [use, 0, way === "board" ? -0.72 : way === "phone" ? -0.2 : 0.2];
  const work = new Slicing(rng, pan);
  let tossed = 0;
  let busy = false;

  const at = (p: V3) => camera.project(p);
  work.on = (what, p) => {
    const q = at(p);
    if (what === "cut") bits.throw({ kind: "drop", n: 3, x: q.x, y: q.y, wide: unit * 0.3, size: [0.6, Math.max(1.2, unit * 0.02)], speed: unit * 1.6, angle: -Math.PI / 2, spread: 1.6, color: [1, 0.86, 0.6], life: 0.6 });
    else if (what === "oil") {
      bits.throw({ kind: "drop", n: 7, x: q.x, y: q.y, wide: unit * 0.4, size: [0.6, Math.max(1.4, unit * 0.026)], speed: unit * 2.6, angle: -Math.PI / 2, spread: 0.9, color: [1, 0.72, 0.28], life: 0.7 });
      bits.throw({ kind: "puff", n: 1, x: q.x, y: q.y - unit * 0.2, wide: unit * 0.5, size: [unit * 0.2, unit * 0.5], speed: unit * 0.7, angle: -Math.PI / 2, spread: 0.5, color: [0.34, 0.21, 0.15], life: 1.4 });
    }
  };

  const melt = () => {
    busy = true;
    work.panTo = 1;
    time.after(way === "board" ? 0.12 : 0.45, () => {
      work.scrape();
      work.toPan = true;
      // What is left of the clove goes after them.
      work.slice(9, 0.085);
    });
    time.after(1.5, () => {
      work.toPan = false;
      work.freshClove();
    });
    time.after(3.1, () => work.slice(5, 0.26));
    time.after(4.6, () => {
      work.panTo = 0;
      busy = false;
    });
  };

  return {
    stroke: ({ from, to, speed }) => {
      if (busy) return;
      const [dx, dy] = [(to.x - from.x) / unit, (to.y - from.y) / unit];
      // The slices go along with the hand, the blade is drawn a little.
      work.slide(camera.onHeight(to.x, to.y), dx, dy / camera.uniforms().uPitch[0]);
      work.draw((dy * 0.8 - dx * 0.6) * 0.3);
      if (speed < 1300 || tossed > 0) return;
      tossed = 0.7;
      work.toss(3);
      const q = at([1.3, 0.05, -0.3]);
      bits.throw({ kind: "drop", n: 9, x: q.x, y: q.y, wide: unit * 1.1, size: [0.7, Math.max(1.4, unit * 0.026)], speed: unit * 2.6, angle: Math.atan2(dy, dx) - 0.5 * Math.sign(dx || 1), spread: 0.9, color: [1, 0.86, 0.6], life: 0.7 });
    },
    click: (go) => {
      if (busy) return work.on("oil", pan());
      if (go === 1) work.slice(3, 0.62);
      else if (go === 2) work.slice(3, 0.42, 3);
      else melt();
    },
    alone: () => work.slice(2, 1.25),
    step: (dt) => {
      tossed = Math.max(0, tossed - dt);
      return work.step(dt);
    },
    values: () => {
      const k = work;
      const p = pan();
      const px = park + (use - park) * k.pan;
      return {
        ...camera.uniforms(), uClove: [k.away, k.roll, k.cut], uBlade: [k.lift + 0.5, k.saw, k.clock, k.knife], uPan: [px, p[2], k.heat, way === "board" ? 1 : Math.min(1, k.pan * 1.6 + 0) * (k.pan > 0.02 ? 1 : 0)],
        uAt: k.slices.flatMap((l) => [...l.pos, l.size]), uFace: k.slices.flatMap((l) => [...l.n, l.spin]), uState: k.slices.flatMap((l) => [l.cook, l.mode === "none" ? 0 : l.there]),
        uLook: [way === "board" ? 1 : 0, way === "board" ? 0.8 : 0.72, way === "table" ? 0 : way === "phone" ? 0.76 : 1],
        uEdge: way === "board" ? [s.still.left + s.still.width * 0.03, s.still.left + s.still.width * 0.17, 0] : [way === "phone" ? 1 : 0, s.ink.top - 34, s.ink.top + 24],
      };
    },
  };
}

export const THIN_GARLIC: SurfaceSpec = {
  id: "thin-garlic", picture: "qfZ1l7ySLkkveCg5btB9G6QmYXg",
  people: [[0.02, 0.5], [0.05, 0.12], [0.12, 0.05], [0.2, 0.12], [0.24, 0.3], [0.3, 0.15], [0.36, 0.3], [0.4, 0.05], [0.55, 0.05], [0.6, 0.35], [0.62, 0.6], [0.35, 0.7]],
  material: MATERIAL,
  uniforms: { ...TABLE_UNIFORMS, uClove: "vec3", uBlade: "vec4", uPan: "vec4", uAt: "vec4[12]", uFace: "vec4[12]", uState: "vec2[12]", uLook: "vec3", uEdge: "vec3" },
  letters: "mine", heal: 1.5, rim: 0, alone: [0.4, 21, 32],
  area: (s) => {
    const { way, camera } = placeGarlic(s);
    if (way === "board") return { left: 0, top: 0, width: s.still.left + s.still.width * 0.27, height: s.height };
    const [x, y, unit] = camera.at;
    const top = Math.max(0, Math.min(s.ink.top - 12, y - 2.6 * unit));
    const left = way === "phone" ? 0 : Math.max(0, Math.min(s.ink.left - 10, x - 3.4 * unit));
    return { left, top, width: Math.min(s.width, Math.max(s.ink.left + s.ink.width + 10, x + 5 * unit)) - left, height: s.height - top };
  },
  play,
};
