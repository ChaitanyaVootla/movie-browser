import { clamp } from "../kit";
import { PAINTED, type Lit, type Plumage } from "./plumage";
import { bones, place, scaleOf, seen, type Feather, type Kind, type Wings } from "./wing";

/** Shoulders stand this far from the middle, wing units. */
export const SHOULDER = 0.08;
/** How much of the light from above each layer gets: the coverts lie on top. */
const TOP: Record<Kind, number> = { primary: 0.6, secondary: 0.56, covert: 0.6, small: 0.6 };
const SHEET = 2048;

/** Where each feather lies on the sheet, px there. */
interface Cell {
  f: Feather;
  dir: number;
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  /** CSS size, and its corner as seen from the leading feather's root. */
  w: number;
  h: number;
  ox: number;
  oy: number;
  /** Its root and angle for the arm's pose now, before any ruffle; wing units. */
  x: number;
  y: number;
  angle: number;
  /** How long it looks at this spread. */
  seen: number;
}
export interface Bird {
  sheet: HTMLCanvasElement;
  cells: [Cell[], Cell[]];
  /** Its size now, against the size it was painted at. */
  scale: number;
}

/** Its picture as seen from its root, growing down; CSS px. */
function spriteBox(f: Feather, lit: Lit): { x: number; y: number; w: number; h: number } {
  const s = lit.dark[f.kind][f.variant];
  const k = f.length / PAINTED[f.kind];
  return { x: -s.rootX * k, y: -s.rootY * k, w: s.width * k, h: s.height * k };
}
/**
 * Every feather in its own light, baked once onto one sheet: a frame is then one draw per
 * feather from one texture. The light belongs to its place on the wing half way open.
 */
export function bakeBird(w: Wings, lit: Lit, unit: number, dpr: number): Bird {
  const cells: [Cell[], Cell[]] = [[], []];
  const half = bones(0.35);
  const parts: { cell: Cell; paint: { f: Feather; m: DOMMatrix; p: { x: number; y: number } }[] }[] = [];
  let [x, y, row] = [0, 0, 0];
  w.sides.forEach((side, i) => {
    for (const lead of side) {
      const at = place(lead, half);
      const [cos, sin] = [Math.cos(at.angle + Math.PI / 2), Math.sin(at.angle + Math.PI / 2)];
      const toLead = new DOMMatrix([-cos, sin, sin, cos, 0, 0]);
      let [l, t, r, d] = [Infinity, Infinity, -Infinity, -Infinity];
      const paint = [lead, ...lead.mates].map((f) => {
        const p = place(f, half);
        const [c2, s2] = [Math.cos(p.angle + Math.PI / 2), Math.sin(p.angle + Math.PI / 2)];
        const m = toLead.multiply(new DOMMatrix([-c2, s2, s2, c2, (p.x - at.x) * unit, (at.y - p.y) * unit]));
        const box = spriteBox(f, lit);
        for (const [u, v] of [[box.x, box.y], [box.x + box.w, box.y], [box.x, box.y + box.h], [box.x + box.w, box.y + box.h]]) {
          const q = m.transformPoint({ x: u, y: v });
          [l, t, r, d] = [Math.min(l, q.x), Math.min(t, q.y), Math.max(r, q.x), Math.max(d, q.y)];
        }
        return { f, m, p };
      });
      const [sw, sh] = [Math.ceil((r - l) * dpr) + 2, Math.ceil((d - t) * dpr) + 2];
      if (x + sw > SHEET) [x, y, row] = [0, y + row, 0];
      const cell: Cell = { f: lead, dir: i ? 1 : -1, sx: x, sy: y, sw, sh, w: sw / dpr, h: sh / dpr, ox: l - 1 / dpr, oy: t - 1 / dpr, x: 0, y: 0, angle: 0, seen: 1 };
      cells[i].push(cell);
      parts.push({ cell, paint });
      x += sw;
      row = Math.max(row, sh);
    }
  });
  const sheet = document.createElement("canvas");
  sheet.width = SHEET;
  sheet.height = y + row;
  const ctx = sheet.getContext("2d");
  if (!ctx) return { sheet, cells, scale: 1 };
  for (const { cell: c, paint } of parts) {
    for (const { f, m, p } of paint) {
      const light = clamp(TOP[f.kind] + 0.36 * clamp(p.y, 0, 1) + (f.kind === "small" ? 0.16 : 0.34) * f.tone, 0, 1);
      // The still glows red on the right: it catches that wing's outer feathers.
      const red = clamp((c.dir * (SHOULDER + p.x) - 0.3) * 0.55 + 0.3 * f.tone, 0, 0.62);
      const box = spriteBox(f, lit);
      ctx.setTransform(new DOMMatrix([dpr, 0, 0, dpr, c.sx - c.ox * dpr, c.sy - c.oy * dpr]).multiply(m));
      const put = (set: Plumage, alpha: number) => {
        if (alpha < 0.02) return;
        ctx.globalAlpha = Math.min(1, alpha);
        ctx.drawImage(set[f.kind][f.variant].canvas, box.x, box.y, box.w, box.h);
      };
      put(lit.dark, 1);
      put(lit.bone, light * (1 - Math.min(1, red * 1.35)));
      put(lit.red, red * (0.6 + 0.6 * light));
    }
  }
  const bird: Bird = { sheet, cells, scale: 1 };
  pose(w, bird);
  return bird;
}

/** Takes the arm's pose into the cells. Only needed while the arm or the fan moves. */
export function pose(w: Wings, bird: Bird): void {
  const b = bones(w.arm.x);
  bird.scale = scaleOf(w.arm.x);
  for (const side of bird.cells) for (const c of side) {
    const p = place(c.f, b);
    c.x = c.dir * (SHOULDER + p.x);
    c.y = p.y;
    c.angle = p.angle;
    c.seen = seen(c.f);
  }
}

/** One wing about a point between the shoulders. Leaves the context's transform at plain CSS px. */
export function drawWing(ctx: CanvasRenderingContext2D, bird: Bird, side: 0 | 1, at: { x: number; y: number; unit: number }, dpr: number): void {
  const k = bird.scale * dpr;
  for (const c of bird.cells[side]) {
    const lift = c.f.ruffle.x;
    const a = c.angle + lift + Math.PI / 2;
    const [cos, sin] = [Math.cos(a) * k, Math.sin(a) * k];
    // Mirror by side, turn, and flip the vane so its broad edge trails.
    ctx.setTransform(-c.dir * cos, sin, c.dir * sin * c.seen, cos * c.seen, at.x * dpr + c.x * at.unit * k, at.y * dpr - c.y * at.unit * k);
    ctx.drawImage(bird.sheet, c.sx, c.sy, c.sw, c.sh, c.ox, c.oy, c.w, c.h);
    // A lifted feather turns its face to the light; that is what makes a ruffle visible.
    if (lift > 0.05) {
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = Math.min(0.55, lift * 1.7);
      ctx.drawImage(bird.sheet, c.sx, c.sy, c.sw, c.sh, c.ox, c.oy, c.w, c.h);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
    }
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
