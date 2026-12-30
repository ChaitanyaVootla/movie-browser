import { createRng, faceCircles, randomSeed, rotation, runProp, sizeGlCanvas, standClear, styleWriter, titleColumnBox, type FaceSpot, type Rect } from "../kit";
import { FIGURES, STRIDE, foldState, loadFigure, spreadCorners } from "./fold-mesh";
import { createPaper, creaseWear, draught, refoldState, startRefold, stepPaper } from "./motion";
import { hangNotes, noteLanes, paintNote, type NoteLane } from "./notes";
import { FLOOR, SPAN, createPaperGl, type PaperGl } from "./paper-gl";
import { paintSheet } from "./paper-texture";
import type { OrigamiParams } from "./params";

interface Scene {
  body: Rect;
  /** The square GL canvas. */
  side: number;
  left: number;
  top: number;
  lanes: NoteLane[];
  /** How far down the notes fall (on a phone they melt away above the title). */
  height: number;
  phone: boolean;
  /** False when it perches on the letters: no table, no reflection there. */
  table: boolean;
}
export interface OrigamiParts {
  layer: HTMLElement;
  paper: HTMLCanvasElement;
  notes: HTMLElement;
  params: OrigamiParams;
}
/** How each figure stands: turned towards the visitor, and its size (a boat is a lower thing than a bird). */
const STAND = {
  crane: { yaw: 0.78, pitch: 0.02, scale: 1.1 },
  boat: { yaw: -0.42, pitch: 0.04, scale: 0.86 },
  pajarita: { yaw: 0.55, pitch: 0, scale: 0.76 },
} as const;
const ASPECT = 1.5;
/** The crew in the still. */
const FACES: readonly FaceSpot[] = [
  [0.73, 0.33, 0.14],
  [0.73, 0.56, 0.12],
];
/** The crane's height, in sheet sides. */
const TALL = 0.52;
/** The open sheet is drawn a little smaller, so it stays off the letters. */
const SHEET_SCALE = 0.7;
/** Left of this share of the width there are no faces in the picture. */
const CAST = 0.7;

export function runOrigami({ layer, paper, notes, params }: OrigamiParts): () => void {
  const rng = createRng(randomSeed());
  const figures = FIGURES.map(loadFigure);
  const state = new Float32Array(Math.max(...figures.map((f) => f.verts)) * 3);
  const corners = figures.map((f) => new Float32Array(f.tris.length * STRIDE));
  return runProp<Scene>(layer, (api) => {
    const sheet = createPaper();
    const move = styleWriter(paper, "transform");
    let gl: PaperGl | null = null;
    let drawn = "";
    let nextStir = performance.now() + 3200;
    let picture = "";
    let unhang: (() => void) | null = null;
    let gone = false;
    let hung = "";

    const hang = (s: Scene) => {
      const key = JSON.stringify(s.lanes);
      if (!picture || key === hung) return;
      hung = key;
      unhang?.();
      notes.style.height = `${s.height}px`;
      notes.dataset.melt = String(s.phone);
      unhang = hangNotes(notes, s.lanes, s.height, picture);
    };
    const pose = () => {
      const table = api.scene()?.table ?? true;
      const at = refoldState(sheet.t);
      const id = FIGURES[sheet.figure];
      const [stand, mesh, out] = [STAND[id], figures[sheet.figure], corners[sheet.figure]];
      // Turned to its stand as a figure, square to the visitor as a sheet.
      const yaw = stand.yaw * (1 - at.open) - 0.16 * at.open + sheet.yaw.x;
      const lift = at.lift + sheet.hop.x;
      const key = [sheet.figure, sheet.t < 0 ? 0 : sheet.t, at.open, at.flip, yaw, lift, sheet.flutter.x].map((v) => v.toFixed(3)).join();
      if (key === drawn || !gl) return;
      drawn = key;
      const low = foldState(mesh, at.open, sheet.flutter.x, state);
      const scale = stand.scale + ((api.scene()?.phone ? 0.55 : SHEET_SCALE) - stand.scale) * at.open;
      for (let i = 0; i < mesh.verts * 3; i++) state[i] *= scale;
      spreadCorners(mesh, state, at.open, out);
      // rotation() is made for the ray marcher (world to object): its transpose turns the object.
      const r = rotation(yaw, stand.pitch - at.flip, 0.05 * sheet.yaw.x);
      const turn = [r[0], r[3], r[6], r[1], r[4], r[7], r[2], r[5], r[8]];
      // As a figure it stands on its lowest fold; as a sheet it hangs in the air by its middle.
      const base = FLOOR * SPAN * 0.5 - low * scale;
      const y = base + (0.06 - base) * at.open + lift * (1 - 0.6 * at.open);
      const wear = creaseWear(sheet, FIGURES.length);
      gl.draw(out, { table, turn, move: [0.1 * at.open, y, 0], air: Math.min(1, lift * 3 + at.open), crease: [wear[0], wear[1], wear[2]] });
    };

    return {
      id: "origami",
      place: (ledge, section, origin) => {
        const faces = faceCircles(section, origin, FACES);
        const put = (share: number) => standClear(ledge, { aspect: ASPECT, share: share * params.size, phonePx: 70 * params.size, gap: 0.1 }, faces);
        let at = put(0.275);
        if (!at) return null;
        const room = (ledge.width * CAST - at.rect.left) / at.rect.width;
        if (!ledge.phone && room < 1) at = put(0.275 * Math.max(0.74, room)) ?? at;
        const side = Math.round((at.rect.height / TALL) * SPAN);
        const cx = at.rect.left + at.rect.width / 2;
        const column = titleColumnBox(section, layer, origin, ledge.width);
        const from = ledge.phone ? ledge.width * 0.06 : Math.max(at.rect.left + at.rect.width, (column ? column.left + column.width : 0) + 12);
        return {
          body: at.rect,
          side,
          left: Math.round(cx - side / 2),
          top: Math.round(at.floor - side * (0.5 - FLOOR / 2)),
          lanes: noteLanes(ledge.phone ? Math.min(3, params.notes) : params.notes, from, ledge.width * (ledge.phone ? 0.5 : 0.68), ledge.width, ledge.phone),
          height: ledge.phone ? (ledge.ink?.top ?? ledge.height * 0.4) : ledge.height,
          phone: ledge.phone,
          table: at.mode === "beside",
        };
      },
      paint: (s, dpr) => {
        sizeGlCanvas(paper, s.side, s.side, dpr);
        move(`translate3d(${s.left}px,${s.top}px,0)`);
        if (!gl) {
          const skin = paintSheet(figures);
          gl = skin && createPaperGl(paper, skin);
          paintNote()?.toBlob((blob) => {
            if (!blob || gone) return;
            picture = URL.createObjectURL(blob);
            const now = api.scene();
            if (now) hang(now);
          });
        }
        hang(s);
        drawn = "";
        pose();
      },
      still: () => pose(),
      frame: (now, dt) => {
        if (!api.scene()) return false;
        if (now > nextStir && sheet.t < 0) {
          nextStir = now + params.stir * (700 + 800 * rng());
          sheet.flutter.v -= 2.2 + 2 * rng();
          sheet.yaw.v += (rng() - 0.5) * 0.35;
        }
        const moving = stepPaper(sheet, dt, FIGURES.length);
        pose();
        if (moving) return true;
        api.wakeIn(Math.max(200, nextStir - now));
        return false;
      },
      box: () => api.scene()?.body ?? null,
      onPointer: (p) => {
        const s = api.scene();
        if (!s) return false;
        const dx = p.x - (s.body.left + s.body.width / 2);
        const near = 1 - Math.hypot(dx / s.body.width, (p.y - s.body.top - s.body.height / 2) / s.body.height) / 0.95;
        if (near <= 0) return false;
        draught(sheet, Math.sign(dx), near, Math.hypot(p.vx, p.vy));
      },
      onClick: (x, y) => {
        const b = api.scene()?.body;
        if (!b || x < b.left - 12 || x > b.left + b.width + 12 || y < b.top - 12 || y > b.top + b.height + 12) return false;
        return startRefold(sheet);
      },
      onScroll: (dy) => {
        sheet.flutter.v -= Math.min(2.4, Math.abs(dy) * 0.03);
      },
      force: {
        boat: () => {
          sheet.figure = 1;
          api.wake();
        },
        pajarita: () => {
          sheet.figure = 2;
          api.wake();
        },
      },
      dispose: () => {
        gone = true;
        gl?.dispose();
        unhang?.();
        if (picture) URL.revokeObjectURL(picture);
      },
    };
  });
}
