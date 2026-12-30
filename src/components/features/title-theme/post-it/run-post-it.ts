import { clamp, createRng, faceCircles, randomSeed, runProp, sizeGlCanvas, standClear, type FaceSpot, type Rect } from "../kit";
import { layoutNote, NOTES, type Script } from "./hand";
import { brush, createDesk, gust, HANG, LINES, penPose, press, stepDesk, writeUpTo } from "./motion";
import { createNoteGl, type NoteGl, type Sheet } from "./note-gl";
import type { PostItParams } from "./params";
import { paintInk, paintPaper } from "./sheet";

interface Scene {
  note: Rect;
  /** The canvas: room for the pen above and to the right. */
  stage: Rect;
}
export interface PostItParts {
  layer: HTMLElement;
  note: HTMLCanvasElement;
  params: PostItParams;
}
/** Room round the note, in note widths. */
const ROOM = { left: 0.2, top: 0.62, right: 0.85, bottom: 0.2 };
const INK = 1024;
/** Derek and Meredith in the still. */
const FACES: readonly FaceSpot[] = [
  [0.6, 0.32, 0.105],
  [0.365, 0.47, 0.09],
];

export function runPostIt({ layer, note: canvas, params }: PostItParts): () => void {
  const rng = createRng(randomSeed());
  return runProp<Scene>(layer, (api) => {
    const scripts = new Map<number, Script>();
    const scriptOf = (n: number): Script => {
      const i = n % NOTES.length;
      const known = scripts.get(i);
      if (known) return known;
      const made = layoutNote(NOTES[i], 1416 + i * 31);
      scripts.set(i, made);
      return made;
    };
    const desk = createDesk(scriptOf(0), 2);
    let gl: NoteGl | null = null;
    let want = { left: 0, right: 0.16 };
    let drawn = "";
    let begun = false;
    let nextDraught = performance.now() + 9000;

    const load = (n: number) => {
      const { ink, clock } = paintInk(scriptOf(n), INK, 77 + n);
      gl?.setNote(n % 2 === 0 ? 0 : 1, paintPaper(640, 9 + n), ink, clock);
    };
    const pose = () => {
      const s = api.scene();
      if (!s || !gl) return;
      const w = s.note.width;
      const lift = desk.lift.x;
      const top: Sheet = {
        slot: desk.note % 2 === 0 ? 0 : 1,
        turn: HANG + (desk.note % 2 ? 0.05 : 0) + desk.swing.x,
        bend: [lift, clamp(Math.abs(desk.lift.v) * 0.03, 0.004, 0.03), desk.ripple, desk.height],
        curl: [clamp(desk.left.x, 0, 0.8), clamp(desk.right.x, 0, 0.8)],
        written: desk.written,
        dim: 1,
      };
      const sheets: Sheet[] = desk.under === null ? [top] : [{ slot: top.slot ? 0 : 1, turn: HANG + (desk.under % 2 ? 0.05 : 0), bend: [0.02, 0.003, 1, 0], curl: [0, 0.05], written: 1, dim: 0.7 }, top];
      const pen = penPose(desk, (_, v) => lift * clamp((v - 0.16) / 0.89, 0, 1) ** 3.2);
      const view = [(s.note.left - s.stage.left) / s.stage.width, (s.note.top - s.stage.top) / s.stage.height, w / s.stage.width, w / s.stage.height] as const;
      const key = JSON.stringify([top, desk.under, pen], (_, v) => (typeof v === "number" ? Math.round(v * 2500) : v));
      if (key === drawn) return;
      drawn = key;
      gl.draw({ view, sheets, ...pen, pen: 1 });
    };
    const near = (x: number, y: number, reach: number) => {
      const s = api.scene();
      if (!s) return null;
      const { left, top, width, height } = s.note;
      const dx = Math.max(left - x, 0, x - left - width);
      const dy = Math.max(top - y, 0, y - top - height);
      const k = 1 - Math.hypot(dx, dy) / (width * reach);
      return k > 0 ? { k, u: (x - left) / width, v: (y - top) / height } : null;
    };

    return {
      id: "post-it",
      place: (ledge, section, origin) => {
        // Its glued strip sits on the edge of the last letter: that is what it hangs from.
        const at = standClear(ledge, { aspect: 1, share: 0.285 * params.size, phonePx: 76 * params.size, gap: -0.05, lift: -0.05, reach: 0, onLetters: 0, room: { right: 0.3 } }, faceCircles(section, origin, FACES));
        if (!at) return null;
        const { rect } = at;
        const w = rect.width;
        const stage = { left: rect.left - w * ROOM.left, top: rect.top - w * ROOM.top, width: w * (1 + ROOM.left + ROOM.right), height: w * (1 + ROOM.top + ROOM.bottom) };
        return { note: rect, stage };
      },
      paint: (s, dpr) => {
        sizeGlCanvas(canvas, s.stage.width, s.stage.height, dpr, 900_000);
        canvas.style.left = `${s.stage.left}px`;
        canvas.style.top = `${s.stage.top}px`;
        if (!gl) {
          gl = createNoteGl(canvas);
          load(0);
        }
        drawn = "";
        pose();
      },
      still: () => {
        desk.written = 1;
        desk.done = LINES + 2;
        desk.tip = { u: 0.93, v: 0.86, up: 0.05 };
        desk.handU.x = 0.93;
        desk.handV.x = 0.86;
        pose();
      },
      frame: (now, dt) => {
        if (!begun && dt > 0) {
          begun = true;
          writeUpTo(desk, 3, 0.9);
        }
        if (now > nextDraught) {
          nextDraught = now + params.draught * (700 + 700 * rng());
          gust(desk, 0.35 + rng() * 0.4);
        }
        const moving = stepDesk(desk, dt, want, scriptOf(desk.note), () => {
          desk.under = desk.note;
          desk.note += 1;
          load(desk.note);
          return scriptOf(desk.note);
        });
        pose();
        if (moving) return true;
        api.wakeIn(Math.max(200, nextDraught - now));
        return false;
      },
      box: () => api.scene()?.note ?? null,
      onPointer: (p) => {
        const at = near(p.x, p.y, 0.7);
        const before = want;
        want = at ? brush(desk, at.u, at.v, clamp(at.k * 1.6, 0, 1), Math.hypot(p.vx, p.vy)) : { left: 0, right: 0.16 };
        return at !== null || want.left !== before.left || want.right !== before.right;
      },
      onClick: (x, y) => (near(x, y, 0.16) ? press(desk) : false),
      onScroll: (dy) => gust(desk, Math.min(0.5, Math.abs(dy) / 220)),
      force: {
        signed: () => {
          writeUpTo(desk, LINES + 2, 40);
          api.wake();
        },
      },
      dispose: () => gl?.dispose(),
    };
  });
}
