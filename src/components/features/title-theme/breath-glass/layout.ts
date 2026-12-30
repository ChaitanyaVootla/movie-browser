/** Where everything on the pane is (pure): the picture behind it, what has to stay quiet, where mist lives by itself. */
import { smoothstep, type Point, type Rect } from "../kit";
import { cloud } from "./noise";

/** The still, in its own pixels. */
export const PICTURE = { name: "8MUZz7oPXQftFTslZpRP3CVMOoq", width: 3840, height: 2160 } as const;
/** On the still (shares): the huge shape's middle and the small figure's. Mist keeps thin over both when nobody breathes. */
export const SHAPE = { u: 0.352, v: 0.3, ru: 0.13, rv: 0.46 } as const;
export const FIGURE = { u: 0.555, v: 0.855, ru: 0.055, rv: 0.19 } as const;

export interface Box4 {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface GlassScene {
  w: number;
  h: number;
  phone: boolean;
  /** The picture stands over the title and not beside it: phones, and upright tablets, where the page would crop the shape away. */
  over: boolean;
  /** The picture outside, in the pane's space. */
  view: Box4;
  /** Where the letters are painted; null without a logo. */
  ink: Rect | null;
  /** The text under the title: the glass is quiet there. */
  quiet: Rect | null;
  /** From here to there the outside light comes up, left to right. */
  dawn: [number, number];
  /** From here to there the picture sinks into the page below. */
  dusk: [number, number];
  /** The pane itself ends (to the page's own ground), from here to there. */
  end: [number, number];
  /** How wide a finger is, and how far a breath reaches. */
  finger: number;
  breath: number;
}

export interface Measured {
  w: number;
  h: number;
  phone: boolean;
  /** The page's own picture (its full extent, uncropped). */
  picture: Box4;
  ink: Rect | null;
  quiet: Rect | null;
}

/**
 * A phone shows the picture over the title and lets its lower third sink into the dark, the small figure
 * with it. There the picture is drawn a little smaller, so that the figure stands just over the letters;
 * its right edge stays the pane's (a hill runs out of it), to the left there is only more fog.
 */
export function composeGlass(m: Measured): GlassScene {
  const { w, h, phone } = m;
  const floor = m.ink ? m.ink.top - 5 : h * 0.45;
  const over = phone || m.picture.x < -w * 0.12;
  const k = over ? Math.min(1, Math.max(phone ? 0.7 : 0.5, floor / (m.picture.h * 0.965))) : 1;
  const view: Box4 = over ? { x: w - m.picture.w * k, y: 0, w: m.picture.w * k, h: m.picture.h * k } : m.picture;
  const foot = view.y + view.h;
  return {
    w,
    h,
    phone,
    over,
    view,
    ink: m.ink,
    quiet: m.quiet,
    dawn: over ? [-w, -w * 0.5] : [Math.max(-w * 0.2, view.x - w * 0.12), Math.max(w * 0.3, view.x + view.w * 0.36)],
    dusk: over ? [foot * 0.95, foot * (phone ? 1.16 : 1.3)] : [h - 92, h - 14],
    end: phone ? [h - 60, h - 30] : over ? [h - 40, h - 4] : [h - 64, h - 34],
    finger: phone ? 10 : Math.min(14, 9 + w / 360),
    breath: phone ? w * 0.36 : over ? w * 0.25 : Math.min(230, Math.max(150, w * 0.145)),
  };
}

export const onPane = (s: GlassScene, u: number, v: number): Point => ({ x: s.view.x + u * s.view.w, y: s.view.y + v * s.view.h });

const outside = (r: Rect, x: number, y: number) => Math.hypot(Math.max(r.left - x, 0, x - r.left - r.width), Math.max(r.top - y, 0, y - r.top - r.height));

/** On the text itself: a hand there means the text, not the glass. */
export const onText = (s: GlassScene, x: number, y: number): boolean => s.quiet !== null && outside(s.quiet, x, y) < 12;

/** 1 on the text under the title, 0 a little way off. */
export const quietAt = (s: GlassScene, x: number, y: number): number => (s.quiet ? 1 - smoothstep(4, s.phone ? 26 : 60 + 130 * cloud(x / 90, y / 90, 17), outside(s.quiet, x, y)) : 0);

/**
 * The mist that lives on the pane by itself (0..1): thick along the frame and in the corners, uneven,
 * thin where the picture has something to show and on the text.
 */
export function restingMist(s: GlassScene, x: number, y: number): number {
  const unit = s.phone ? 74 : 132;
  const rough = cloud(x / unit, y / unit, 5) - 0.5;
  const [l, r] = [x, s.w - x];
  const t = y;
  const b = s.end[1] - y;
  const reach = s.phone ? 58 : Math.min(150, s.h * 0.24);
  const side = Math.min(l, r);
  // Corners collect from both edges.
  const edge = Math.max(0, 1 - side / reach) ** 1.3 + Math.max(0, 1 - t / (reach * 0.8)) ** 1.4 + Math.max(0, 1 - b / (reach * 0.85)) ** 1.3;
  // Behind the title the pane is misty in patches: that is where the glass shows, there is nothing else to see.
  const left = s.phone ? 0 : 1 - smoothstep(s.dawn[0], s.dawn[1], x);
  let m = edge * (0.95 + rough) + 0.1 + 0.36 * left + rough * (0.75 + 0.15 * left);
  for (const k of [SHAPE, FIGURE]) {
    const p = onPane(s, k.u, k.v);
    const d = Math.hypot((x - p.x) / (k.ru * s.view.w), (y - p.y) / (k.rv * s.view.h));
    m *= smoothstep(0.55, 1.55, d) * 0.92 + 0.08;
  }
  return Math.min(1, Math.max(0, m)) * (1 - 0.94 * quietAt(s, x, y));
}

export interface Keep {
  w: number;
  h: number;
  /** r: close to a letter, g: quiet, b: the mist that lives here, a: roughness. */
  data: Uint8Array;
}

/** All of it once, for the graphics card. `near` tells how close a letter is (0..1). */
export function bakeKeep(s: GlassScene, cell: number, near: (x: number, y: number) => number): Keep {
  const w = Math.max(2, Math.ceil(s.w / cell));
  const h = Math.max(2, Math.ceil(s.h / cell));
  const data = new Uint8Array(w * h * 4);
  for (let j = 0, i = 0; j < h; j++) {
    for (let k = 0; k < w; k++, i += 4) {
      const x = ((k + 0.5) / w) * s.w;
      const y = ((j + 0.5) / h) * s.h;
      data[i] = near(x, y) * 255;
      data[i + 1] = quietAt(s, x, y) * 255;
      data[i + 2] = restingMist(s, x, y) * 255;
      data[i + 3] = cloud(x / 34, y / 34, 31) * 255;
    }
  }
  return { w, h, data };
}
