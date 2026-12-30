import { clamp, createGlProp, createRng, faceCircles, normalize3, randomSeed, runProp, sizeCanvas, sizeGlCanvas, smoothstep, springAtRest, standClear, stepSpring, styleWriter, type FaceSpot, type GlProp, type Point, type Rect } from "../kit";
import { lineOf, penAt, price, priceOf, signature, strike, track, type Stroke, type Track } from "./handwriting";
import { PEN_FRAGMENT } from "./napkin-pen.glsl";
import { paintNapkin, paintShadow, paintSheetShadow, paintTable, type TableBox } from "./paper";
import type { NapkinPenParams } from "./params";
import { between, LIGHT, lying, napkinMatrix, onDesk, onScreen, penRotation, shadowOf, toView, writing, type PenPose, type V3 } from "./table";

interface Scene {
  /** Px a unit: half the pen's length. */
  u: number;
  /** The desk's middle, layer px. */
  mid: Point;
  body: Rect;
  table: TableBox;
}
export interface NapkinPenParts {
  layer: HTMLElement;
  table: HTMLCanvasElement;
  sheet: HTMLElement;
  shade: HTMLCanvasElement;
  napkin: HTMLCanvasElement;
  ink: HTMLCanvasElement;
  near: HTMLCanvasElement;
  far: HTMLCanvasElement;
  pen: HTMLCanvasElement;
  params: NapkinPenParams;
}
type Act = "rest" | "rising" | "writing" | "falling";
const RISE_SECONDS = 0.42;
const FALL_SECONDS = 0.5;
/** A used napkin is whisked off and a clean one dropped while the pen is in the air. */
const SWAP_SECONDS = 0.62;
/** The prop's own box round the desk's middle, units: pen, napkin and the shadow under them. */
const BODY = { left: -1.05, right: 1.01, top: -0.66, bottom: 0.84 };
/** Jordan in the still. */
const FACES: readonly FaceSpot[] = [[0.66, 0.19, 0.095]];
/** Half the pen's canvas, units: room for it at any angle. */
const PEN_HALF = 1.14;
/** The napkin's own px a side, before the device's; its matrix does the rest. */
const SHEET = 220;
const KEY = normalize3(toView(LIGHT));
/** Office tubes overhead and the party's warm lamps. */
const LIT = { uKeyDir: KEY, uKey: [1.5, 1.42, 1.28], uFill: [0.13, 0.12, 0.12], uRim: [0.42, 0.3, 0.16] };

export function runNapkinPen({ layer, table, sheet, shade, napkin, ink, near, far, pen, params }: NapkinPenParts): () => void {
  const rng = createRng(randomSeed());
  return runProp<Scene>(layer, (api) => {
    const movePen = styleWriter(pen, "transform");
    const moveSheet = styleWriter(sheet, "transform");
    const showSheet = styleWriter(sheet, "opacity");
    const shadows = [near, far].map((el) => ({ move: styleWriter(el, "transform"), show: styleWriter(el, "opacity") }));
    const roll = { x: 0, v: 0 };
    let gl: GlProp | null = null;
    let inkCtx: CanvasRenderingContext2D | null = null;
    let act: Act = "rest";
    let t = 0;
    let click = 0;
    /** How many sales so far; the price for this one is on the napkin when the pen lies down. */
    let sale = 0;
    let onNapkin: Stroke[] = [];
    let run: Track | null = null;
    let inked = { i: 0, j: 0 };
    let from: PenPose = lying(0);
    let fresh = false;
    let turn = 0;
    let drawn: { rot: number[]; click: number; fine: boolean } | null = null;

    const drawInk = (s: Stroke, a: number, b: number) => {
      if (!inkCtx) return;
      for (let j = Math.max(1, a); j <= b && j < s.length; j++) {
        // A ballpoint on crepe: it skips, and presses harder on the way down.
        const down = s[j].b > s[j - 1].b;
        inkCtx.globalAlpha = 0.72 + 0.28 * Math.abs(Math.sin(j * 12.9 + s[0].a * 91));
        inkCtx.lineWidth = SHEET * (down ? 0.0125 : 0.0088);
        inkCtx.beginPath();
        inkCtx.moveTo(s[j - 1].a * SHEET, s[j - 1].b * SHEET);
        inkCtx.lineTo(s[j].a * SHEET, s[j].b * SHEET);
        inkCtx.stroke();
      }
    };
    const clearInk = () => {
      inkCtx?.clearRect(0, 0, SHEET, SHEET);
      onNapkin = [];
    };
    const pose = (): PenPose => {
      const down = lying(roll.x);
      if (act === "rest" || !run) return down;
      if (act === "falling") return between(from, down, smoothstep(0, 1, t / FALL_SECONDS), 0.05);
      const p = penAt(run, act === "writing" ? t : 0);
      const d = onDesk(p.a, p.b);
      const up = writing(d.x, d.z, 0.012 + 0.045 * p.lift, Math.sin(t * 21) * (act === "writing" ? 0.6 : 0));
      return act === "writing" ? up : between(from, up, smoothstep(0, 1, t / RISE_SECONDS), 0.34);
    };
    const drawPen = (s: Scene, p: PenPose, fine: boolean) => {
      const at = (v: V3): Point => {
        const q = onScreen(v, s.u);
        return { x: q.x + s.mid.x, y: q.y + s.mid.y };
      };
      const tip: V3 = [p.mid[0] - p.axis[0], p.mid[1] - p.axis[1], p.mid[2] - p.axis[2]];
      const top: V3 = [p.mid[0] + p.axis[0], p.mid[1] + p.axis[1], p.mid[2] + p.axis[2]];
      const depth = 5 / (5 - toView(p.mid)[2]);
      // The shader draws the pen as if it were in the middle of the view: set its tip down where the tip really is.
      const v = toView(p.axis);
      const f = (5 / (5 + v[2])) * s.u * depth;
      const tipAt = at(tip);
      const c = { x: tipAt.x + v[0] * f, y: tipAt.y - v[1] * f };
      const half = PEN_HALF * s.u;
      const rot = penRotation(p);
      // A turn too small to see is only moved, not drawn again.
      const same = drawn && drawn.fine === fine && Math.abs(drawn.click - click) < 0.02 && drawn.rot.every((r, i) => Math.abs(r - rot[i]) < 0.006);
      if (!same && gl) {
        gl.draw({ uRot: rot, uZoom: depth / PEN_HALF, uClick: click, uFine: fine ? 1 : 0 });
        drawn = { rot, click, fine };
      }
      movePen(`translate3d(${(c.x - half).toFixed(1)}px,${(c.y - half).toFixed(1)}px,0)`);
      // Its shadow lies along the desk from under the tip to under the button.
      const [a, b] = [at(shadowOf(tip)), at(shadowOf(top))];
      const lift = smoothstep(0.1, 0.6, p.mid[1]);
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      const angle = Math.atan2(b.y - a.y, b.x - a.x);
      const h = 0.13 * s.u;
      const stretch = (len + h * 2) / (2 * s.u + h * 2);
      const place = `translate3d(${a.x.toFixed(1)}px,${a.y.toFixed(1)}px,0) rotate(${angle.toFixed(3)}rad) scale(${stretch.toFixed(3)},1) translate(${(-h).toFixed(1)}px,${(-h).toFixed(1)}px)`;
      const height = 1 - 0.7 * smoothstep(0.02, 0.4, tip[1]);
      shadows.forEach((el, i) => {
        el.move(place);
        el.show(((i ? lift : 1 - lift) * height).toFixed(2));
      });
    };
    /** Old napkin off to the right, clean one down from above. */
    const swap = () => {
      const k = t / SWAP_SECONDS;
      if (k < 0.42) {
        const e = (k / 0.42) ** 2;
        moveSheet(`translate3d(${(e * 150).toFixed(1)}px,${(e * 34).toFixed(1)}px,0) rotate(${(turn + e * 0.4).toFixed(3)}rad)`);
        showSheet((1 - smoothstep(0.35, 1, e)).toFixed(2));
        return;
      }
      if (fresh) {
        fresh = false;
        clearInk();
        turn = (rng() - 0.5) * 0.024;
      }
      const e = 1 - smoothstep(0.42, 1, k);
      moveSheet(`translate3d(${(e * 26).toFixed(1)}px,${(-e * 46).toFixed(1)}px,0) rotate(${(turn - e * 0.16).toFixed(3)}rad)`);
      showSheet(Math.min(1, (1 - e) * 1.6).toFixed(2));
    };
    /** Everything this click writes. */
    const plan = (): Track => {
      const line = lineOf(sale);
      const strokes = [...(line ? strike(0, priceOf(sale - 1)) : []), ...price(priceOf(sale), line, rng), ...(line ? signature() : [])];
      return track(strokes, line ? 3.4 : 2.1);
    };

    return {
      id: "napkin-pen",
      place: (ledge, section, origin) => {
        // The desk runs on past the napkin, over and right of it: that stays off his face too.
        const beside = standClear(ledge, { aspect: (BODY.right - BODY.left) / (BODY.bottom - BODY.top), share: 0.32 * params.size, phonePx: 90 * params.size, gap: 0.055, room: { right: 0.4, top: 0.2 } }, faceCircles(section, origin, FACES));
        if (!beside) return null;
        const { rect } = beside;
        const u = rect.height / (BODY.bottom - BODY.top);
        const mid = { x: rect.left - BODY.left * u, y: rect.top - BODY.top * u };
        // Never over the title or the lines under it: beside the logo it starts right of it, above the logo it ends there.
        const above: TableBox = { left: -1.9, right: (ledge.width - mid.x) / u, top: -0.96, bottom: ((ledge.ink?.top ?? beside.floor) - mid.y) / u, solid: { left: -0.75, right: 9, bottom: 0.3 } };
        const right: TableBox = { left: -0.98, right: 2.12, top: -0.96, bottom: 1.95, solid: { left: -0.55, right: 1.55, bottom: 0.9 } };
        return { u, mid, body: rect, table: beside.mode === "beside" ? right : above };
      },
      paint: (s, dpr) => {
        const { u, mid, table: desk } = s;
        const [w, h] = [(desk.right - desk.left) * u, (desk.bottom - desk.top) * u];
        const ground = sizeCanvas(table, w, h, dpr);
        const under = sizeCanvas(shade, w, h, Math.min(dpr, 1.5));
        for (const el of [table, shade]) {
          el.style.left = `${(mid.x + desk.left * u).toFixed(1)}px`;
          el.style.top = `${(mid.y + desk.top * u).toFixed(1)}px`;
        }
        if (ground) paintTable(ground.ctx, u, desk, createRng(1987));
        if (under) paintSheetShadow(under.ctx, u, desk);
        const fold = napkinMatrix(mid, u, SHEET);
        const paper = sizeCanvas(napkin, SHEET, SHEET, Math.min(dpr, 2) * 1.25);
        if (paper) {
          const raw = paper.ctx.canvas.width;
          paintNapkin(paper.ctx, raw, createRng(20));
        }
        inkCtx = sizeCanvas(ink, SHEET, SHEET, Math.min(dpr, 2) * 1.25)?.ctx ?? null;
        for (const el of [napkin, ink]) el.style.transform = fold;
        sheet.style.transformOrigin = `${mid.x.toFixed(1)}px ${mid.y.toFixed(1)}px`;
        if (inkCtx) {
          inkCtx.strokeStyle = "rgb(24,34,112)";
          inkCtx.lineCap = "round";
        }
        if (!onNapkin.length) onNapkin = price(priceOf(sale), lineOf(sale), rng);
        for (const stroke of onNapkin) drawInk(stroke, 0, stroke.length);
        const soft = 0.13 * u;
        [near, far].forEach((el, i) => {
          const sh = sizeCanvas(el, 2 * u + soft * 2, soft * 2, Math.min(dpr, 1.5));
          if (sh) paintShadow(sh.ctx, 2 * u + soft * 2, soft, i === 1);
        });
        sizeGlCanvas(pen, PEN_HALF * 2 * u, PEN_HALF * 2 * u, dpr);
        gl ??= createGlProp(pen, PEN_FRAGMENT, LIT);
        drawn = null;
        drawPen(s, pose(), true);
      },
      still: (s) => {
        act = "rest";
        roll.x = roll.v = click = 0;
        drawPen(s, lying(0), true);
      },
      frame: (_now, dt) => {
        const s = api.scene();
        if (!s) return false;
        t += dt;
        stepSpring(roll, 0, dt, 0.8, 0.3);
        const rolling = !springAtRest(roll, 0, 0.004);
        if (!rolling) roll.x = roll.v = 0;
        if (act === "rest") {
          drawPen(s, pose(), !rolling);
          return rolling;
        }
        if (act === "rising") {
          click = smoothstep(0, 0.09, t);
          const swapping = lineOf(sale) === 0;
          if (swapping) swap();
          if (t >= (swapping ? SWAP_SECONDS : RISE_SECONDS)) {
            if (swapping) {
              moveSheet(`rotate(${turn.toFixed(3)}rad)`);
              showSheet("1");
            }
            act = "writing";
            t = 0;
          }
        } else if (act === "writing" && run) {
          const p = penAt(run, t);
          for (let i = inked.i; i <= p.i; i++) {
            const stroke = run.strokes[i];
            const to = i < p.i ? stroke.length : p.j;
            drawInk(stroke, i === inked.i ? inked.j : 0, to);
          }
          inked = { i: p.i, j: p.j };
          if (t >= run.seconds) {
            onNapkin.push(...run.strokes);
            from = pose();
            roll.x = 0.1;
            roll.v = -0.5;
            act = "falling";
            t = 0;
          }
        } else if (act === "falling") {
          click = 1 - smoothstep(0.2, 0.3, t);
          if (t >= FALL_SECONDS) act = "rest";
        }
        drawPen(s, pose(), false);
        return true;
      },
      box: () => api.scene()?.body ?? null,
      clickAt: () => {
        const s = api.scene();
        return s && { x: s.mid.x, y: s.mid.y };
      },
      onPointer: (p) => {
        const s = api.scene();
        if (!s || act !== "rest") return false;
        // Its line on the screen: the pen rolls away from whatever comes near it.
        const c = onScreen(lying(roll.x).mid, s.u);
        const [dx, dy] = [p.x - s.mid.x - c.x, p.y - s.mid.y - c.y];
        const side = (dx * 0.86 + dy * 0.5) / s.u;
        const along = (dy * 0.86 - dx * 0.5) / s.u;
        if (Math.abs(side) > 0.42 || Math.abs(along) > 1.05 || Math.hypot(p.vx, p.vy) < 30) return false;
        roll.v = clamp(roll.v - Math.sign(side || 1) * (0.42 - Math.abs(side)) * 1.5, -1.1, 1.1);
      },
      onClick: (x, y) => {
        const s = api.scene();
        if (!s || act !== "rest") return false;
        const b = s.body;
        if (x < b.left - 10 || x > b.left + b.width + 10 || y < b.top - 10 || y > b.top + b.height + 10) return false;
        from = pose();
        sale++;
        fresh = lineOf(sale) === 0;
        run = plan();
        inked = { i: 0, j: 0 };
        act = "rising";
        t = 0;
        return true;
      },
      onScroll: (dy) => {
        if (act === "rest") roll.v = clamp(roll.v + dy * 0.008, -0.7, 0.7);
      },
      force: { dear: () => (sale = 6) },
      dispose: () => gl?.dispose(),
    };
  });
}
