import { between, clearOf, createRng, faceCircles, NAVBAR_PX, randomSeed, runProp, sizeCanvas, styleWriter, withRoom, type Circle, type FaceSpot, type LogoLedge, type Rect } from "../kit";
import { LABELS } from "./hand";
import { createHunt, next, putAway, stepHunt } from "./motion";
import { A, CARD, FLAP, PAD } from "./paper.glsl";
import type { EnvelopeParams } from "./params";
import { createPrinter, paintEdgeSugar, paintFoot, WINDOW, type Sheets } from "./sheets";

interface Scene {
  /** The envelope's low left corner, where it stands, and its height. */
  x: number;
  y: number;
  h: number;
}
export interface EnvelopeParts {
  layer: HTMLElement;
  /** Holds the sheets; it leans. */
  body: HTMLElement;
  sheets: Sheets;
  sugar: HTMLCanvasElement;
  foot: HTMLCanvasElement;
  grains: HTMLCanvasElement;
  params: EnvelopeParams;
}
interface Grain {
  x: number;
  y: number;
  vx: number;
  vy: number;
  s: number;
  life: number;
  /** The speed at which the air carries it, px/s. */
  drift: number;
}
/** How it leans on the title, degrees. */
const LEAN = -5.5;
/** How far the card comes out, in envelope heights. */
const OUT = 0.4;
/** Where the card's top sits in the pocket. */
const IN = 0.1;
/** Amy in the still (hair and eyes, mouth and chin), and Nick. */
const FACES: readonly FaceSpot[] = [
  [0.61, 0.36, 0.12],
  [0.575, 0.58, 0.08],
  [0.845, 0.54, 0.075],
];

/** Pure: standing on the title's baseline, leaning on its last letter; on phones on the first letters. */
export function placeEnvelope(l: LogoLedge, size: number): Scene {
  const ink = l.ink ?? { left: l.width * 0.05, top: l.height * 0.4, width: l.width * 0.3, height: l.height * 0.2 };
  const lean = (-LEAN * Math.PI) / 180;
  let h = l.phone ? 70 * size : Math.min(190, Math.max(96, l.height * 0.255 * size));
  const right = ink.left + ink.width;
  const wide = (k: number) => k * (A * Math.cos(lean) + Math.sin(lean));
  if (right + wide(h) + 14 > l.width && !l.phone) h = Math.max(80, (l.width - right - 14) / wide(1));
  // Phones: both faces are over the title's right half, so it stands on the first letters.
  if (l.phone) return { x: Math.max(10, Math.min(ink.left - 18, l.width * 0.47 - wide(h))), y: ink.top + 3, h };
  return { x: right + h * Math.sin(lean) + 3, y: ink.top + ink.height, h };
}

const boxOf = (s: Scene): Rect => ({ left: s.x - s.h * 0.12, top: s.y - s.h - A * s.h * 0.12, width: s.h * (A + 0.11), height: s.h * 1.17 });
/** `placeEnvelope`, with the envelope and its risen card off the faces: smaller beside the title, else on the first letters as on phones. */
function placeClear(l: LogoLedge, size: number, faces: readonly Circle[]): Scene | null {
  const free = (s: Scene) => clearOf(withRoom(boxOf(s), { top: OUT }), faces);
  const usual = placeEnvelope(l, size);
  if (free(usual)) return usual;
  for (let k = 0.96; k >= 0.7; k -= 0.04) {
    const s = { ...usual, x: usual.x - usual.h * (1 - k) * Math.sin((-LEAN * Math.PI) / 180), h: usual.h * k };
    if (free(s)) return s;
  }
  for (let h = Math.min(usual.h, l.height * 0.2); l.ink && h >= 70; h -= 4) {
    const s = { x: l.ink.left + h * 0.06, y: l.ink.top + 3, h };
    if (boxOf(s).top - h * OUT >= NAVBAR_PX - 20 && free(s)) return s;
  }
  return null;
}

export function runClueEnvelope({ layer, body, sheets, sugar, foot, grains, params }: EnvelopeParts): () => void {
  const rng = createRng(randomSeed());
  return runProp<Scene>(layer, (api) => {
    const hunt = createHunt();
    const printer = createPrinter(sheets);
    const falling: Grain[] = [];
    const writeBody = styleWriter(body, "transform");
    const writeOut = styleWriter(sheets.flapOut, "transform");
    const writeIn = styleWriter(sheets.flapIn, "transform");
    const writeCard = styleWriter(sheets.card, "transform");
    const showOut = styleWriter(sheets.flapOut, "visibility");
    const showIn = styleWriter(sheets.flapIn, "visibility");
    const dimIn = styleWriter(sheets.flapIn, "opacity");
    let ctx: CanvasRenderingContext2D | null = null;
    let label = 0;
    let line = 0;
    let dusted = true;
    let printed = false;
    body.style.visibility = foot.style.visibility = "hidden";
    let grainBox = { left: 0, top: 0, w: 0, h: 0 };

    const pose = (s: Scene) => {
      const { x: lift } = hunt.lift;
      writeBody(`translate3d(${s.x.toFixed(1)}px,${(s.y - s.h).toFixed(1)}px,0) perspective(${Math.round(s.h * 6)}px) rotate(${(LEAN - 2.6 * lift).toFixed(2)}deg) rotateY(${(-17 * lift).toFixed(2)}deg)`);
      // Shut the flap hugs the pocket; under a finger its point comes up a little.
      const angle = hunt.flap.x * 176 + (1 - Math.min(1, hunt.flap.x * 5)) * 38 * lift;
      const outer = angle < 90;
      showOut(outer ? "visible" : "hidden");
      showIn(outer ? "hidden" : "visible");
      if (outer) writeOut(`perspective(${Math.round(s.h * 5)}px) rotateX(${angle.toFixed(1)}deg)`);
      else {
        writeIn(`perspective(${Math.round(s.h * 5)}px) rotateX(${(angle - 180).toFixed(1)}deg)`);
        dimIn((0.55 + 0.45 * Math.min(1, (angle - 90) / 70)).toFixed(2));
      }
      const up = IN - (IN + OUT) * hunt.card.x;
      writeCard(`translate3d(0,${(up * s.h).toFixed(1)}px,0) rotate(${(0.9 * hunt.card.x).toFixed(2)}deg)`);
    };
    /** Powder slides off the edge when the envelope is touched. */
    const shed = (s: Scene, n: number) => {
      const lean = (LEAN * Math.PI) / 180;
      const [ax, ay] = [s.x + Math.sin(lean) * s.h, s.y - Math.cos(lean) * s.h];
      for (let i = 0; i < n && falling.length < 160; i++) {
        const u = rng() * A * s.h;
        falling.push({ x: ax + u * Math.cos(lean), y: ay + u * Math.sin(lean) - 1, vx: between(rng, -10, 12), vy: between(rng, -26, 30), s: between(rng, 0.7, 1.5), life: between(rng, 0.8, 2.3), drift: 22 + 120 * rng() ** 2 });
      }
    };
    const dust = (on: boolean) => {
      if (on === dusted) return;
      dusted = on;
      sugar.style.transition = on ? "opacity 16s linear 3s" : "opacity 0.5s ease-out";
      sugar.style.opacity = on ? "1" : "0";
    };
    const drawGrains = (dt: number) => {
      if (!ctx) return;
      ctx.clearRect(0, 0, grainBox.w, grainBox.h);
      ctx.fillStyle = "rgb(232,240,248)";
      for (let i = falling.length - 1; i >= 0; i--) {
        const g = falling[i];
        g.life -= dt;
        // Powder, not gravel: the air carries it almost at once.
        g.vy += (g.drift - g.vy) * Math.min(1, dt * 3.2);
        g.vx += (9 - g.vx) * Math.min(1, dt * 1.4);
        g.x += g.vx * dt;
        g.y += g.vy * dt;
        if (g.life <= 0) {
          falling.splice(i, 1);
          continue;
        }
        ctx.globalAlpha = Math.min(0.85, g.life * 1.4);
        ctx.fillRect(g.x - grainBox.left, g.y - grainBox.top, g.s, g.s);
      }
      ctx.globalAlpha = 1;
    };

    return {
      id: "clue-envelope",
      place: (ledge, section, origin) => placeClear(ledge, params.size, faceCircles(section, origin, FACES)),
      paint: (s, dpr) => {
        const ratio = dpr > 1 ? dpr : 1.5; // it leans, so its lines need more than one sample a pixel
        // The first print waits for the shader; until then there is nothing to show.
        printer.all(s.h, ratio, () => hunt, (ok) => {
          layer.style.display = ok ? "" : "none";
          if (!ok || printed) return;
          printed = true;
          for (const el of [body, foot]) {
            el.style.visibility = "";
            el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 420, easing: "ease-out" });
          }
        });
        for (const id of ["back", "pocket", "flapOut", "flapIn"] as const) {
          sheets[id].style.left = `${WINDOW[id][0] * s.h}px`;
          sheets[id].style.top = `${WINDOW[id][1] * s.h}px`;
        }
        sheets.card.style.left = `${((A - CARD.w) / 2 - PAD) * s.h}px`;
        sheets.card.style.top = `${-PAD * s.h}px`;
        sheets.flapOut.style.transformOrigin = `50% ${PAD * s.h}px`;
        sheets.flapIn.style.transformOrigin = `50% ${(FLAP + PAD) * s.h}px`;
        body.style.width = `${A * s.h}px`;
        body.style.height = `${s.h}px`;
        const heap = sizeCanvas(sugar, A * s.h, s.h * 0.7, ratio);
        sugar.style.top = `${-s.h * 0.1}px`;
        if (heap) paintEdgeSugar(heap.ctx, 0, s.h * 0.1, A * s.h, s.h);
        const floor = sizeCanvas(foot, A * s.h * 1.7, s.h * 0.4, ratio);
        foot.style.left = `${s.x - A * s.h * 0.35}px`;
        foot.style.top = `${s.y - s.h * 0.2}px`;
        if (floor) paintFoot(floor.ctx, A * s.h * 0.35, s.h * 0.2, s.h);
        grainBox = { left: s.x - s.h * 0.5, top: s.y - s.h * 1.4, w: s.h * 2.6, h: s.h * 1.7 };
        ctx = sizeCanvas(grains, grainBox.w, grainBox.h, dpr)?.ctx ?? null;
        grains.style.left = `${grainBox.left}px`;
        grains.style.top = `${grainBox.top}px`;
        pose(s);
      },
      still: (s) => pose(s),
      frame: (_now, dt) => {
        const s = api.scene();
        if (!s) return false;
        const moving = stepHunt(hunt, dt);
        if (hunt.label !== label) printer.label(s.h, (label = hunt.label));
        if (hunt.line !== line) printer.line(s.h, (line = hunt.line));
        pose(s);
        if (falling.length) drawGrains(dt);
        if (!moving && !falling.length) {
          if (!hunt.cardTo) {
            dust(true);
            return false;
          }
          const left = params.stay - hunt.out;
          if (left > 0) {
            hunt.out = params.stay; // asleep until then
            api.wakeIn(left * 1000);
            return false;
          }
          putAway(hunt, LABELS.length);
        }
        return true;
      },
      box: () => {
        const s = api.scene();
        return s && boxOf(s);
      },
      onPointer: (p) => {
        const s = api.scene();
        if (!s) return false;
        const b = boxOf(s);
        const near = Math.hypot((p.x - b.left - b.width / 2) / b.width, (p.y - b.top - b.height / 2) / b.height) < 0.68 ? 1 : 0;
        if (near === hunt.liftTo) return false;
        hunt.liftTo = near;
        if (near && dusted && !hunt.cardTo) shed(s, 26);
      },
      onClick: (x, y) => {
        const s = api.scene();
        if (!s) return false;
        const b = boxOf(s);
        if (x < b.left - 10 || x > b.left + b.width + 10 || y < b.top - (hunt.cardTo ? s.h * 0.6 : 10) || y > b.top + b.height + 10) return false;
        if (!next(hunt, LABELS.length)) return true;
        if (dusted) shed(s, 90);
        dust(false);
        return true;
      },
      onScroll: (dy) => {
        if (Math.abs(dy) < 24 || hunt.queue.length) return false;
        hunt.lift.v += Math.min(2.4, Math.abs(dy) * 0.03);
      },
      dispose: () => printer.dispose(),
    };
  });
}
