import { backdropPoint, besideLogo, clamp, createGlProp, createRng, measureBackdrop, NAVBAR_PX, normalize3, randomSeed, runProp, sizeCanvas, sizeGlCanvas, styleWriter, type GlProp, type Rect } from "../kit";
import { createDusk } from "../studio-light/dusk";
import { paintDoor } from "./door";
import { paintFlakes, shed, stepFlakes, type Flake } from "./flakes";
import { FRAME_FRAGMENT } from "./frame.glsl";
import { bakeVisit, drawView, paintGlass, VISITORS, type Visit } from "./hallway";
import { brush, CROOKED, createHang, knock, lensOpen, onStage, stepHang } from "./motion";
import type { PeepholeParams } from "./params";

interface Scene {
  /** The frame's box, hanging straight. */
  body: Rect;
}
export interface PeepholeParts {
  layer: HTMLElement;
  /** Everything on the door: shudders as one. Its origin is the middle of the frame. */
  door: HTMLElement;
  wood: HTMLCanvasElement;
  shade: HTMLCanvasElement;
  lens: HTMLCanvasElement;
  frame: HTMLCanvasElement;
  bits: HTMLCanvasElement;
  params: PeepholeParams;
}
const ASPECT = 0.875;
/** The shader shows 2.5 units; the frame is 2.27 of them high. */
const VIEW = 2.5 / 2.27;
/** The nail, frame heights above the middle. */
const NAIL = 0.49;
const LENS = 0.258;
const PEEPHOLE = 0.043;
/** Where the group begins in the still (share of its width, at face height): Monica's hair. */
const GROUP_LEFT = 0.335;
/** The bare wall above her and left of Chandler ends here. */
const WALL = { right: 0.465, bottom: 0.41 };
const TEXT = "h1, h2, p, blockquote";

export function runPeephole({ layer, door, wood, shade, lens, frame, bits, params }: PeepholeParts): () => void {
  const rng = createRng(randomSeed());
  return runProp<Scene>(layer, (api) => {
    const hang = createHang();
    const dusk = createDusk(0.85);
    const flakes: Flake[] = [];
    const shake = styleWriter(door, "transform");
    const swing = styleWriter(frame, "transform");
    const swingShade = styleWriter(shade, "transform");
    const grow = styleWriter(lens, "transform");
    const showLens = styleWriter(lens, "opacity");
    let gl: GlProp | null = null;
    let glass: HTMLCanvasElement | null = null;
    let eye: CanvasRenderingContext2D | null = null;
    let air: CanvasRenderingContext2D | null = null;
    let visitor = params.visitor;
    let visit: Partial<Visit> = {};
    let baked = false;
    let hadFlakes = false;
    let waitGl = 0;
    let lensPx = 0;

    const put = (s: Scene) => {
      const h = s.body.height;
      const a = `rotate(${hang.a.x.toFixed(4)}rad)`;
      swing(a);
      swingShade(`translate(${(h * 0.022).toFixed(1)}px,${(h * 0.034).toFixed(1)}px) ${a}`);
      const d = (hang.door.x * h) / 200;
      shake(Math.abs(d) < 0.05 ? "none" : `translate3d(${(d * 0.35).toFixed(2)}px,${(d * 0.2).toFixed(2)}px,0) scale(${(1 + d * 0.0012).toFixed(4)})`);
      const open = lensOpen(hang.visit);
      showLens(open > 0.004 ? String(Math.min(1, open * 9)) : "0");
      if (open > 0.004) grow(`scale(${(PEEPHOLE / LENS + (1 - PEEPHOLE / LENS) * open).toFixed(4)})`);
    };
    /** Its shadow on the door comes from the finished picture, once. */
    const castShadow = (s: Scene, dpr: number) => {
      window.clearTimeout(waitGl);
      if (gl?.lost) return;
      if (!gl?.ready) {
        waitGl = window.setTimeout(() => castShadow(s, dpr), 90);
        return;
      }
      const side = s.body.height * VIEW;
      const c = sizeCanvas(shade, side, side, Math.min(dpr, 1.5));
      if (!c) return;
      c.ctx.shadowColor = "rgba(12,5,30,0.78)";
      c.ctx.shadowBlur = s.body.height * 0.05 * c.size.dpr;
      c.ctx.shadowOffsetX = side * 2 * c.size.dpr;
      c.ctx.drawImage(frame, -side * 2, 0, side, side);
    };

    return {
      id: "peephole-frame",
      place: (ledge, section, origin) => {
        if (ledge.phone) {
          // The six sit in the middle and right of the picture above the title: the door is in the dark left of them.
          const h = clamp(ledge.width * 0.23, 70, 90) * params.size;
          const w = h * ASPECT;
          return { body: { left: Math.round(ledge.width * 0.195 - w / 2), top: Math.round(Math.max(18, (ledge.ink?.top ?? 190) * 0.5 - h * 0.52)), width: w, height: h } };
        }
        const at = besideLogo(ledge, { aspect: ASPECT, share: 0.385 * params.size, phonePx: 88 * params.size, gap: 0.34, lift: -0.06 });
        const b = at.rect;
        const foot = b.top + b.height;
        b.top = Math.max(NAVBAR_PX + 12, b.top);
        // Short windows: the navbar holds it down, so it gets smaller instead of reaching the tagline.
        b.height = clamp(foot - b.top, b.height * 0.6, b.height);
        b.width = b.height * ASPECT;
        // Narrow windows push the six under it: then it hangs smaller, in the dark above the title.
        const picture = measureBackdrop(section, origin);
        const free = picture ? backdropPoint(picture, GROUP_LEFT, 0.4).x : Infinity;
        const words = Array.from(section.querySelectorAll(TEXT), (el) => el.getBoundingClientRect()).filter((r) => r.width > 0 && r.left - origin.left < ledge.width * 0.4);
        dusk.place(picture, ledge.width, words.reduce((r, w) => Math.max(r, w.right - origin.left), 0));
        if (picture && free < 140) {
          // On a tablet the photo lies under everything: the door is in the bare wall left of Chandler.
          const wall = backdropPoint(picture, WALL.right, WALL.bottom);
          const height = clamp(Math.min((wall.x - 34) / ASPECT, wall.y - NAVBAR_PX - 30), 64, 190);
          return { body: { left: 18, top: NAVBAR_PX + 14, width: height * ASPECT, height } };
        }
        const room = (free - 6 - b.left) / 1.02;
        if (room < b.width && room > b.width * 0.6) {
          // A little smaller, so that it ends before her hair.
          const middle = b.top + b.height / 2;
          b.width = room;
          b.height = room / ASPECT;
          b.top = middle - b.height / 2;
        }
        if (ledge.ink && b.left + b.width * 1.02 > free) {
          b.height = clamp(Math.min((free * 0.6) / ASPECT, ledge.ink.top - NAVBAR_PX - 16, ledge.height * 0.26), 56, 200);
          b.width = b.height * ASPECT;
          b.left = clamp(ledge.ink.left + ledge.ink.width * 0.5, b.width, free * 0.56) - b.width / 2;
          b.top = Math.max(NAVBAR_PX + 8, ledge.ink.top - b.height * 1.1);
        }
        return { body: { left: Math.round(b.left), top: Math.round(b.top), width: b.width, height: b.height } };
      },
      paint: (s, dpr) => {
        const { left, top, width, height: h } = s.body;
        Object.assign(door.style, { left: `${left + width / 2}px`, top: `${top + h / 2}px` });
        const [w2, h2] = [h * 0.78, h * 0.76];
        const w = sizeCanvas(wood, 2 * w2, 2 * h2, dpr);
        Object.assign(wood.style, { left: `${-w2}px`, top: `${-h2}px` });
        w?.ctx.translate(w2, h2);
        if (w) paintDoor(w.ctx, h, w2, h2);
        const side = h * VIEW;
        sizeGlCanvas(frame, side, side, dpr);
        gl ??= createGlProp(frame, FRAME_FRAGMENT, {
          uKeyDir: normalize3([-0.52, 0.66, 0.56]), // the studio light on their faces: high, from the left, warm
          uKey: [0.98, 0.88, 0.74],
          uFill: [0.12, 0.1, 0.17],
          uRim: [0.12, 0.09, 0.18],
          uZoom: 0.8,
          uShadow: 0,
        });
        gl?.draw({ uFine: 1 });
        for (const c of [frame, shade]) Object.assign(c.style, { left: `${-side / 2}px`, top: `${-side / 2}px`, transformOrigin: `${side / 2}px ${side / 2 - h * NAIL}px` });
        castShadow(s, dpr);
        const r = h * LENS;
        const e = sizeCanvas(lens, 2 * r, 2 * r, Math.max(dpr, 1.5));
        Object.assign(lens.style, { left: `${-r}px`, top: `${-r}px` });
        eye = e?.ctx ?? null;
        eye?.setTransform(1, 0, 0, 1, 0, 0);
        lensPx = lens.width;
        glass = paintGlass(lensPx);
        visit = {};
        baked = false;
        const a = sizeCanvas(bits, h * 1.3, h * 1.6, 1);
        Object.assign(bits.style, { left: `${-h * 0.65}px`, top: `${-h * 0.65}px` });
        a?.ctx.translate(h * 0.65, h * 0.65);
        air = a?.ctx ?? null;
        put(s);
      },
      still: put,
      frame: (_now, dt) => {
        const s = api.scene();
        if (!s) return false;
        const h = s.body.height;
        const was = hang.visit;
        const moving = stepHang(hang, dt, (i) => shed(flakes, rng, h, [7, 6, 14][i]));
        if (hang.visit >= 0) {
          // The hallway is painted between the knocks, one piece per frame.
          if (!baked) baked = bakeVisit(visitor, lensPx, visit);
          if (eye && glass && lensOpen(hang.visit) > 0) drawView(eye, lensPx, visit, onStage(hang.visit), glass);
        } else if (was >= 0) {
          visitor = (visitor + 1) % VISITORS;
          visit = {};
          baked = false;
        }
        stepFlakes(flakes, dt, h);
        if (air && (flakes.length || hadFlakes)) {
          air.clearRect(-h, -h, 3 * h, 3 * h);
          paintFlakes(air, flakes);
          hadFlakes = flakes.length > 0;
        }
        if (!moving && !flakes.length) hang.a = { x: CROOKED, v: 0 };
        put(s);
        return moving || flakes.length > 0;
      },
      box: () => api.scene()?.body ?? null,
      onPointer: (p) => {
        const s = api.scene();
        if (!s) return false;
        const b = s.body;
        const [dx, dy] = [(p.x - b.left - b.width / 2) / b.height, (p.y - b.top - b.height / 2) / b.height];
        const near = 1 - Math.hypot(dx / 0.62, dy / 0.68);
        if (near <= 0) return false;
        brush(hang, clamp(dx * 2.4, -1, 1), p.vx / b.height, p.vy / b.height, Math.min(1, near * 1.8));
        return true;
      },
      onClick: (x, y) => {
        const s = api.scene();
        if (!s) return false;
        const b = s.body;
        if (x < b.left - 12 || x > b.left + b.width + 12 || y < b.top - 12 || y > b.top + b.height + 12) return false;
        return knock(hang);
      },
      onScroll: (dy) => {
        hang.a.v += clamp(dy * 0.004, -0.35, 0.35);
        return true;
      },
      dispose: () => {
        window.clearTimeout(waitGl);
        dusk.remove();
        gl?.dispose();
      },
    };
  });
}
