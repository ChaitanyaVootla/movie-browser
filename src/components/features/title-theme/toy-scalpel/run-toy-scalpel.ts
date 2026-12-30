import { clamp, clearOf, createGlProp, createRng, faceCircles, faceKeepOut, measureBackdrop, normalize3, randomSeed, rotation, runProp, sizeCanvas, sizeGlCanvas, standClear, styleWriter, type FaceSpot, type GlProp, type Rect } from "../kit";
import type { Line } from "./contours";
import { measureLines, paintFigures } from "./measures";
import { createToy, DRAW, HOLD, see, seeing, sightOf, stepToy, turnOver } from "./motion";
import { drawOrgan, ORGANS } from "./organs";
import type { ToyScalpelParams } from "./params";
import { SCALPEL_FRAGMENT } from "./scalpel.glsl";
import { createSightGl, type SightGl } from "./sight-gl";

interface Scene {
  body: Rect;
  /** Side of the toy's square canvas. */
  side: number;
  sight: { left: number; top: number; side: number };
  phone: boolean;
}
export interface ToyScalpelParts {
  layer: HTMLElement;
  toy: HTMLCanvasElement;
  organ: HTMLCanvasElement;
  marks: HTMLCanvasElement;
  params: ToyScalpelParams;
}
/** The light of the still: a teal wall behind on the right, a white lamp in front. */
/** His face in the still, as shares of the picture. */
const FACE = { u: 0.8, v: 0.28, r: 0.06 };
/** The same face as the narrower screens show it. */
const FACES: readonly FaceSpot[] = [[0.713, 0.25, 0.085]];
const LIGHT = { uKeyDir: normalize3([0.62, 0.5, 0.62]), uKey: [0.94, 0.93, 0.86], uFill: [0.1, 0.1, 0.085], uRim: [0.2, 0.8, 0.95], uZoom: 0.84, uSight: 0, uSeen: normalize3([0.98, -0.1, 0.1]) };

export function runToyScalpel({ layer, toy: canvas, organ, marks, params }: ToyScalpelParts): () => void {
  const rng = createRng(randomSeed());
  return runProp<Scene>(layer, (api) => {
    const toy = createToy();
    const lines = new Map<number, Line[]>();
    let gl: GlProp | null = null;
    let sight: SightGl | null = null;
    let shown = -1;
    let dpr = 1;
    let drawn = "";
    let timer = 0;
    let begun = false;
    let lean = { roll: 0, yaw: 0 };
    let was = 0;
    let nextTurn = performance.now() + 9000;
    const move = styleWriter(canvas, "transform");
    const fade = styleWriter(organ, "opacity");
    const fadeMarks = styleWriter(marks, "opacity");

    /** Works out a drawing a few milliseconds at a time, long before it is asked for. */
    const prepare = (i: number, then?: () => void) => {
      const steps = drawOrgan(ORGANS[i]);
      const work = () => {
        const until = performance.now() + 5;
        do {
          const s = steps.next();
          if (s.done) {
            lines.set(i, [...s.value, ...measureLines(ORGANS[i])]);
            then?.();
            return;
          }
        } while (performance.now() < until);
        timer = window.setTimeout(work, 24);
      };
      work();
    };
    const load = (s: Scene): boolean => {
      const l = lines.get(toy.organ);
      if (!l) return false;
      if (shown !== toy.organ) {
        shown = toy.organ;
        sight?.setLines(l);
        paintFigures(marks, ORGANS[toy.organ], s.sight.side, dpr);
      }
      return true;
    };
    const pose = () => {
      const s = api.scene();
      if (!s || !gl) return;
      const look = sightOf(toy, ORGANS[toy.organ]);
      const lit = look.light * look.drawn;
      const quiet = !api.running() || (Math.abs(toy.turn.v) < 0.05 && Math.abs(toy.nod.v) < 0.05 && Math.abs(toy.roll.v) < 0.05);
      const key = [toy.turn.x * 700, toy.roll.x * 700, toy.nod.x * 700, lit * 60].map(Math.round).join() + quiet;
      if (key !== drawn) {
        drawn = key;
        gl.draw({ uRot: rotation(HOLD.yaw + toy.turn.x, HOLD.nod + toy.nod.x * 0.5, HOLD.roll + toy.roll.x), uSight: lit, uFine: quiet || dpr < 1.5 ? 1 : 0 });
      }
      const { left, top, width, height } = s.body;
      move(`translate3d(${left + width / 2 - s.side / 2}px,${(top + height / 2 - s.side / 2 - toy.up.x * height).toFixed(2)}px,0)`);
      if (look.light > 0 && load(s)) sight?.draw({ drawn: look.drawn, turn: look.turn, nod: 0.12, swell: look.swell, line: (s.phone ? 0.62 : 0.72) * dpr });
      fade(look.light.toFixed(3));
      fadeMarks((s.phone ? 0 : look.figures).toFixed(3));
    };
    /** 1 on the slanting toy, 0 at `reach` of its height from it. */
    const near = (x: number, y: number, reach: number): number => {
      const s = api.scene();
      if (!s) return 0;
      const cx = x - s.body.left - s.body.width / 2;
      const cy = y - s.body.top - s.body.height / 2;
      const [dx, dy] = [-Math.sin(HOLD.roll), -Math.cos(HOLD.roll)];
      const k = clamp(cx * dx + cy * dy, -s.body.height * 0.48, s.body.height * 0.48);
      return clamp(1 - Math.hypot(cx - dx * k, cy - dy * k) / (s.body.height * reach), 0, 1);
    };

    return {
      id: "toy-scalpel",
      place: (ledge, section, origin) => {
        const faces = faceCircles(section, origin, FACES);
        const at = standClear(ledge, { aspect: 0.88, share: 0.35 * params.size, phonePx: 88 * params.size, gap: 0.2, lift: -0.04 }, faces);
        if (!at) return null;
        const { rect } = at;
        const side = Math.round(rect.height * 1.3);
        let wide = Math.round(ledge.phone ? 150 : Math.min(330, ledge.height * 0.58));
        // What he sees hangs in the dark past the toy, clear of his face.
        let left = rect.left + (ledge.phone ? -wide - 4 : rect.width * 0.98);
        let top = ledge.phone ? Math.max(4, (ledge.ink?.top ?? rect.top + rect.height * 0.8) - wide * 0.95) : clamp(rect.top + rect.height / 2 - wide * 0.5, 24, ledge.height - wide);
        const back = measureBackdrop(section, origin);
        const face = back && faceKeepOut(back, FACE.u, FACE.v, FACE.r, ledge.width);
        if (face && !ledge.phone) left = Math.min(left, face.x - face.r - wide * 0.96);
        if (faces.length && ledge.ink && !clearOf({ left, top, width: wide, height: wide }, faces)) {
          // Smaller, behind the toy, up to his face; with the title in the way there, over the title on the other side of him.
          const cheek = faces[0].x - faces[0].r;
          const small = Math.min(wide, Math.max(150, cheek - rect.left - rect.width * 0.45));
          const over = cheek - small < ledge.ink.left + ledge.ink.width;
          wide = Math.round(over ? Math.min(wide, ledge.ink.top - 24, cheek - 12) : small);
          left = cheek - wide;
          top = over ? ledge.ink.top - wide : rect.top + (rect.height - wide) / 2;
        }
        return { body: rect, side, sight: { left, top, side: wide }, phone: ledge.phone };
      },
      paint: (s, at) => {
        dpr = at;
        sizeGlCanvas(canvas, s.side, s.side, at);
        sizeGlCanvas(organ, s.sight.side, s.sight.side, at, 500_000);
        sizeCanvas(marks, s.sight.side, s.sight.side, at);
        for (const c of [organ, marks]) c.style.transform = `translate3d(${s.sight.left}px,${s.sight.top}px,0)`;
        gl ??= createGlProp(canvas, SCALPEL_FRAGMENT, LIGHT);
        sight ??= createSightGl(organ);
        shown = -1;
        drawn = "";
        if (!lines.has(0) && !timer && !api.reducedMotion) timer = window.setTimeout(() => prepare(0, () => prepare(1, () => prepare(2))), 700);
        pose();
      },
      still: () => {
        // The toy, and the heart he sees beside it, finished.
        toy.t = DRAW + 0.9;
        if (lines.has(0)) pose();
        else prepare(0, pose);
      },
      frame: (now, dt) => {
        if (!begun && lines.has(0) && dt > 0) {
          // The first time he sees it without being asked.
          begun = true;
          see(toy);
        }
        if (now > nextTurn) {
          nextTurn = now + params.turn * (800 + 700 * rng());
          if (!seeing(toy)) turnOver(toy, rng() > 0.3 ? 1 : -1);
        }
        // A drawing still being worked out holds the pen back.
        if (toy.t >= 0 && !lines.has(toy.organ)) toy.t = 0;
        const moving = stepToy(toy, dt, lean, ORGANS.length);
        pose();
        if (moving) return true;
        api.wakeIn(begun ? Math.max(120, nextTurn - now) : 200);
        return false;
      },
      box: () => api.scene()?.body ?? null,
      onPointer: (p) => {
        const s = api.scene();
        if (!s) return false;
        const k = near(p.x, p.y, 0.55);
        if (k > 0.45 && was <= 0.45 && !seeing(toy)) {
          turnOver(toy, p.vx < 0 ? -1 : 1);
          nextTurn = performance.now() + params.turn * 1000;
        }
        const before = was;
        was = k;
        const side = clamp((p.x - s.body.left - s.body.width / 2) / s.body.width, -1, 1) * Math.min(1, k * 2);
        lean = { roll: -side * 0.16, yaw: side * 0.5 };
        return k > 0 || before > 0;
      },
      onClick: (x, y) => {
        if (near(x, y, 0.3) <= 0) return false;
        see(toy);
        return true;
      },
      onScroll: (dy) => {
        toy.up.v += clamp(dy / 900, -0.25, 0.25);
        toy.roll.v += clamp(dy / 500, -0.4, 0.4);
      },
      force: Object.fromEntries(
        ORGANS.map((name, i) => [
          name,
          () => {
            toy.organ = i;
            toy.t = 0;
            toy.again = false;
            api.wake();
          },
        ]),
      ),
      dispose: () => {
        window.clearTimeout(timer);
        gl?.dispose();
        sight?.dispose();
      },
    };
  });
}
