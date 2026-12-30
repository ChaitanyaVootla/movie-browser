/** Runs the pane: reads the title's pixels, paints the ten hands in slices, then moves one quad. */
import { createRng, devQuery, fadeIn, heroLogoElement, heroOf, loadReadableCopy, randomSeed, readAlpha, runProp, sizeGlCanvas, whenLinked } from "../kit";
import { INK_W, type Board } from "./board";
import { FRAG, VERT } from "./glass.glsl";
import { HANDS, makeBoard } from "./hands";
import type { Scene } from "./layout";
import { measureHero, type Found } from "./measure";
import type { RibbedGlassParams } from "./params";
import { piecemeal } from "./piecemeal";
import { createPlay, knock, letGo, moving, press, stepPlay, type Play } from "./play";
import { createRenderer, packGrain, type Renderer } from "./renderer";

const LOOK = { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: "low-power" } as const;

export function runRibbedGlass(layer: HTMLElement, canvas: HTMLCanvasElement, params: RibbedGlassParams): () => void {
  const section = heroOf(layer)?.section;
  const shown = section && heroLogoElement(section);
  if (!section || !(shown instanceof HTMLImageElement)) return () => undefined;
  const logo: HTMLImageElement = shown;
  const seed = Number(devQuery()?.get("glassSeed")) || randomSeed();
  const ends: (() => void)[] = [];
  let gone = false;
  let play: Play | null = null;
  let renderer: Renderer | null = null;
  let img: HTMLElement | null = null;
  /** The title's picture while ours stands in for it, and the opacity it had. */
  let hidden: { el: HTMLElement; had: string } | null = null;
  let clock = 0;
  /** When it fell asleep; its own time stands still then. */
  let asleep = 0;

  return runProp<Scene>(layer, (api) => {
    const hideLogo = (yes: boolean) => {
      if (yes === !!hidden) return;
      if (hidden) {
        hidden.el.style.opacity = hidden.had;
        hidden = null;
        return;
      }
      const el = heroLogoElement(section);
      if (!(el instanceof HTMLElement)) return;
      hidden = { el, had: el.style.opacity };
      el.style.opacity = "0";
    };
    const draw = () => {
      if (!play || !renderer) return;
      const ours = play.swept !== null;
      renderer.draw(play, ours);
      hideLogo(ours);
    };
    const start = () => {
      canvas.style.visibility = "visible";
      fadeIn(canvas);
      if (api.reducedMotion) draw();
      else api.wake();
    };

    /** Everything that is made once: the board, the hands, the grain; each into its layer as soon as it is dry. */
    async function make(gl: WebGL2RenderingContext, program: WebGLProgram): Promise<void> {
      const copy = await loadReadableCopy(logo, "ribbed-glass");
      const inkH = copy ? Math.round((INK_W * copy.naturalHeight) / copy.naturalWidth) : 0;
      const ink = copy && inkH > 40 && inkH < 500 ? readAlpha(copy, INK_W, inkH) : null;
      if (gone || !ink) return;
      const random = createRng(7);
      const work = function* (): Generator<void, Renderer, void> {
        const { board, alpha } = yield* makeBoard(ink, inkH, random);
        const r = createRenderer(gl, program, board, yield* packGrain(board.grain));
        ends.push(() => r.dispose());
        yield;
        r.put(0, plain(board, alpha));
        for (const [i, hand] of HANDS.entries()) {
          const px = yield* hand.draw(board);
          yield;
          r.put(i + 1, px);
          yield;
        }
        r.seal();
        return r;
      };
      ends.push(
        piecemeal(work(), (r) => {
          if (gl.isContextLost()) return;
          renderer = r;
          start();
        }),
      );
    }

    ends.push(
      whenLinked(canvas, LOOK, [[VERT, FRAG]], "ribbed-glass", (gl, program) => {
        void make(gl, program);
        return () => {
          renderer = null;
        };
      }),
    );
    const lost = () => {
      renderer = null;
      hideLogo(false);
      canvas.style.visibility = "hidden";
    };
    canvas.addEventListener("webglcontextlost", lost);
    ends.push(() => canvas.removeEventListener("webglcontextlost", lost));

    const wipe = () => img && Object.assign(img.style, { transform: "", transformOrigin: "", maskImage: "", maskComposite: "" });
    /** Puts the still where the faces are clear of the title. */
    const aside = (found: Found | null) => {
      if (img && img !== found?.img) wipe();
      img = found?.img ?? null;
      if (!img || !found) return;
      const { x, y, scale, cut, foot } = found.scene.still;
      if (!img.style.transform && !api.reducedMotion) fadeIn(img);
      const masks = [
        cut ? `linear-gradient(90deg, transparent ${(cut * 100 - 0.4).toFixed(2)}%, #000 ${(cut * 100 + 0.5).toFixed(2)}%)` : found.edge > -2 && !found.scene.phone && "linear-gradient(90deg, transparent, #000 90px)",
        foot && "linear-gradient(0deg, transparent, rgb(0 0 0 / 0.55) 14%, #000 27%)",
      ].filter(Boolean);
      Object.assign(img.style, { transform: `translate(${x}px, ${y}px) scale(${scale.toFixed(4)})`, transformOrigin: "0 0", maskImage: masks.join(", ") || "none", maskComposite: masks.length > 1 ? "intersect" : "" });
    };

    return {
      id: "ribbed-glass",
      maxDpr: 2,
      place: (ledge, sec, origin) => {
        const found = ledge.settled ? measureHero(sec, origin, ledge, params.rest) : null;
        aside(found);
        if (!found) hideLogo(false);
        return found?.scene ?? null;
      },
      paint: (l, dpr) => {
        sizeGlCanvas(canvas, l.view.width, l.view.height, dpr, 900_000);
        canvas.style.left = `${l.view.left}px`;
        canvas.style.top = `${l.view.top}px`;
        const old = play;
        play = createPlay(l, params, createRng(seed), api.reducedMotion);
        if (old && !api.reducedMotion) {
          // Same share of the way on the new rail; a trick that was on is over.
          const t = (old.x - old.l.min) / Math.max(1, old.l.max - old.l.min);
          Object.assign(play, { time: old.time, x: Math.abs(old.x - old.l.rest) < 2 ? l.rest : l.min + t * (l.max - l.min), goes: old.goes, opened: old.opened, nextMove: old.time + 1, roll: old.roll });
          play.ribs.forEach((r, i) => Object.assign(r, { now: old.ribs[i].now || r.now, next: old.ribs[i].now || r.now }));
        }
      },
      still: draw,
      frame: (now, dt) => {
        if (!play || !renderer) return false;
        const real = clock && now > clock ? Math.min(0.1, (now - clock) / 1000) : dt;
        if (asleep) play.time += Math.max(0, now - asleep) / 1000;
        asleep = 0;
        clock = now;
        const steps = Math.max(1, Math.ceil(real / 0.009));
        for (let i = 0; i < steps && real > 0; i++) stepPlay(play, real / steps);
        draw();
        if (moving(play)) return true;
        clock = 0;
        api.wakeIn(Math.max(0.05, play.nextMove - play.time) * 1000);
        asleep = now;
        return false;
      },
      box: () => {
        const l = api.scene();
        return l && { left: l.rest - l.pane.half, top: l.pane.top, width: 2 * l.pane.half, height: l.pane.bottom - l.pane.top };
      },
      onPointer: (p) => {
        const l = api.scene();
        if (!play || !l || p.y > l.height) return false;
        play.lampTo = p.x;
        const over = onPane(play, p.x, p.y);
        // A touch makes it tremble, a stroke along the ribs more so.
        if (over) play.ring.v += Math.max(-3, Math.min(3, p.vx * 0.0035));
        return true;
      },
      onPress: (x, y) => {
        if (!play || !renderer || play.act !== "none" || !onPane(play, x, y, api.scene()?.phone ? 12 : 3)) return false;
        press(play, x);
        return true;
      },
      onDrag: (p) => {
        if (play) play.hand.x = p.x;
      },
      onRelease: (p) => play && letGo(play, p && performance.now() - p.movedAt < 90 ? p.vx : 0),
      onClick: (x, y) => {
        if (!play || !renderer || !onPane(play, x, y, 6)) return false;
        letGo(play, 0);
        knock(play, x);
        return true;
      },
      cursor: (x, y) => (play && renderer && onPane(play, x, y) ? "grab" : null),
      clickAt: () => {
        const l = api.scene();
        return l && play && { x: play.x - 0.3 * l.pane.half, y: (l.pane.top + l.pane.bottom) / 2 };
      },
      force: {
        second: () => play && Object.assign(play, { goes: 1 }),
        third: () => play && Object.assign(play, { goes: 2 }),
        calm: () => play && Object.assign(play, { nextMove: play.time + 900 }),
        idle: () => play && Object.assign(play, { nextMove: 0 }),
      },
      dispose: () => {
        gone = true;
        ends.reverse().forEach((end) => end());
        hideLogo(false);
        wipe();
      },
    };
  });
}

/** The title as it is, white. */
function plain(b: Board, alpha: Uint8ClampedArray): Uint8ClampedArray {
  const out = new Uint8ClampedArray(b.w * b.h * 4);
  for (let i = 0; i < alpha.length; i++) out.set([alpha[i], alpha[i], alpha[i], alpha[i]], i * 4);
  return out;
}

function onPane(s: Play, x: number, y: number, more = 0): boolean {
  const { pane, wheel } = s.l;
  return Math.abs(x - s.x) < pane.half + more && y > wheel.y - wheel.r && y < pane.bottom + more;
}
