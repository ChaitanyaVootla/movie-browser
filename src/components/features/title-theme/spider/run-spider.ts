import { clamp, createRng, heroLogoElement, loadReadableCopy, PAINTED_ONCE, randomSeed, readAlpha, runProp, sizeCanvas, sizeGlCanvas, styleWriter, type PointerSample, type Rect } from "../kit";
import { bellyOf, chestOf, createAnimal, spinneretOf, type Animal } from "./animal";
import { newBones, poseBones } from "./bones";
import { letterGround, placeSpider, type SpiderScene } from "./layout";
import { createMind, type Hand, type Mind } from "./mind";
import type { SpiderParams } from "./params";
import { drawLine, drawOrb, drawStrand, drawDisc, paintDew, type DewArt } from "./silk-draw";
import { createStage, type SpiderLight } from "./stage";
import { norm, toWorld, type V3 } from "./vec";

export interface SpiderParts {
  layer: HTMLElement;
  /** Threads, web and dew: the whole hero. */
  silk: HTMLCanvasElement;
  /** The animal: a window that goes about with it. */
  body: HTMLCanvasElement;
  params: SpiderParams;
}
/** The bright glass stands to its right; the room behind the visitor is dim. */
const LIGHT: SpiderLight = {
  dir: norm([0.78, 0.12, 0.5]), key: [1.95, 1.36, 0.74], sky: [0.115, 0.12, 0.15], bounce: [0.11, 0.07, 0.04], rimDir: norm([0.8, 0.5, -0.35]), rim: [1.5, 1, 0.5],
};
const HAIRS = 12000;
/** Side of its window, body lengths. */
const WINDOW = 3.7;

export function runSpider({ layer, silk, body, params }: SpiderParts): () => void {
  return runProp<SpiderScene>(layer, (api) => {
    const rng = createRng(randomSeed());
    const move = styleWriter(body, "transform");
    const bones = newBones();
    const hovers = window.matchMedia("(hover: hover)").matches;
    let sleptAt = 0;
    let mind: Mind | null = null;
    let ctx: CanvasRenderingContext2D | null = null;
    let dew: DewArt | null = null;
    let px = 1;
    let dpr = 1;
    let side = 0;
    let silkDrawn = false;
    let inkFor = "";
    let shown = false;
    let gone = false;

    const stage = createStage(body, window.innerWidth < 768 ? HAIRS * 0.55 : HAIRS, () => {
      const s = api.scene();
      if (gone || !s) return;
      drawBody(s);
      if (!shown) for (const c of [body, silk]) c.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 600, easing: "ease-out" });
      shown = true;
      api.wake();
    });

    /** Where a place in its world is seen in the hero. */
    const seen = (s: SpiderScene, p: V3) => {
      const k = s.eye[2] / (s.eye[2] - p[2]);
      return { x: s.eye[0] + (p[0] - s.eye[0]) * k, y: -(s.eye[1] + (p[1] - s.eye[1]) * k) };
    };
    const drawBody = (s: SpiderScene, a: Animal | null = mind?.animal ?? null) => {
      if (!a || !stage.ready || !side) return;
      poseBones(a, bones);
      const chest = chestOf(a);
      const belly = bellyOf(a, chest);
      const mid = seen(s, toWorld(chest.at, chest.axes, [0, -0.12, 0], a.size));
      // Whole device pixels, or the hairs swim.
      const win: Rect = { left: Math.round((mid.x - side / 2) * px) / px, top: Math.round((mid.y - side / 2) * px) / px, width: side, height: side };
      const high = clamp((a.c[2] / a.size - 0.2) / 0.7, 0, 1);
      stage.draw({
        win, px, eye: s.eye, light: LIGHT, ink: s.ink, floor: 0, size: a.size, mirror: 0.36 - 0.12 * high, shade: 0.72 - 0.3 * high,
        chest: chest.at, belly: toWorld(belly.at, belly.axes, [0, -0.28, 0.02], a.size), bones,
      });
      move(`translate3d(${win.left}px,${win.top}px,0)`);
    };
    const drawSilk = (s: SpiderScene, now: number) => {
      if (!ctx || !mind) return;
      const { strands, orb, hang, trail } = mind;
      const any = strands.length > 0 || !!orb || !!hang || !!trail;
      if (!any && !silkDrawn) return;
      ctx.clearRect(0, 0, s.width, s.height);
      silkDrawn = any;
      const width = s.phone ? 1 : 1.15;
      const disc = 0.075 * s.world.size;
      if (orb) drawOrb(ctx, s.glow, orb, dew, disc, s.phone ? 0.8 : 1);
      for (const line of strands) drawStrand(ctx, s.glow, line, disc, width);
      const tip = seen(s, spinneretOf(mind.animal));
      if (hang) {
        const tie = { x: hang.anchor[0], y: -hang.anchor[1] };
        const top = hang.flip > 0.5 ? seen(s, toWorld(mind.animal.c, mind.animal.axes, [0, 0.8, 0], mind.animal.size)) : tip;
        const loose = Math.max(0, hang.rest - Math.hypot(top.x - tie.x, top.y - tie.y)) * 0.35;
        drawLine(ctx, s.glow, tie, top, Math.min(loose, 26), hang.ring, now / 1000, width + 0.15);
        drawDisc(ctx, tie, disc * 0.8, 3, 1, 0.9);
      } else if (trail) {
        drawLine(ctx, s.glow, trail, tip, 7, 0, 0, width);
        drawDisc(ctx, trail, disc, 5, 1, 1);
      }
    };
    /** The letters' own pixels: ground for its feet, and no mirror image where they are. */
    const readLetters = (s: SpiderScene, section: HTMLElement) => {
      const logo = heroLogoElement(section);
      if (!(logo instanceof HTMLImageElement)) return;
      const key = `${logo.currentSrc || logo.src}|${Math.round(s.ink.width)}|${dpr}`;
      const w = Math.round(s.ink.width);
      const h = Math.round(s.ink.height);
      void loadReadableCopy(logo, "spider").then((copy) => {
        const now = api.scene();
        if (!copy || gone || !now || Math.round(now.ink.width) !== w) return;
        const alpha = readAlpha(copy, w, h);
        if (alpha) now.world.ground = letterGround(now.ink, alpha, w, h, now.world.size);
        if (key === inkFor) return;
        const c = document.createElement("canvas");
        c.width = Math.round(s.ink.width * dpr);
        c.height = Math.round(s.ink.height * dpr);
        const g = c.getContext("2d", PAINTED_ONCE);
        if (!g) return;
        g.imageSmoothingQuality = "high";
        g.drawImage(copy, 0, 0, c.width, c.height);
        g.globalCompositeOperation = "source-in";
        g.fillStyle = "#fff";
        g.fillRect(0, 0, c.width, c.height);
        g.globalCompositeOperation = "destination-over";
        g.fillStyle = "#000";
        g.fillRect(0, 0, c.width, c.height);
        stage.setInk(c);
        inkFor = key;
        drawBody(now);
        api.wake();
      });
    };
    const handOf = (p: PointerSample | null, now = performance.now()): Hand | null => {
      if (!p) return null;
      const ago = (now - p.movedAt) / 1000;
      // A hand that rests keeps its last reading: it is not fast.
      return { x: p.x, y: p.y, vx: ago > 0.07 ? 0 : p.vx, vy: ago > 0.07 ? 0 : p.vy, ago };
    };

    return {
      id: "spider",
      place: (ledge, section, origin) => {
        const s = placeSpider(ledge, section, layer, origin, params);
        if (s) readLetters(s, section);
        return s;
      },
      paint: (s, ratio) => {
        dpr = ratio;
        if (!mind) mind = createMind(s.world, rng);
        else mind.move(s.world);
        side = Math.ceil(WINDOW * s.world.size);
        px = sizeGlCanvas(body, side, side, ratio, 700_000);
        ctx = sizeCanvas(silk, s.width, s.height, Math.min(ratio, 1.5))?.ctx ?? null;
        dew ??= paintDew();
        silkDrawn = true;
        drawSilk(s, 0);
        drawBody(s);
      },
      still: (s) => {
        // Settled on the title's corner; nothing moves.
        const a = createAnimal(s.world.size, s.world.home.x, -s.world.home.y, s.world.home.heading);
        drawBody(s, a);
      },
      frame: (now, dt) => {
        const s = api.scene();
        if (!s || !mind || !stage.ready) {
          api.wakeIn(400);
          return false;
        }
        // The loop slept: that time has passed for the animal and its silk too.
        if (sleptAt) mind.nap((now - sleptAt) / 1000);
        const live = mind.step(dt, hovers || api.pointer()?.movedAt === now ? handOf(api.pointer(), now) : null);
        drawBody(s);
        drawSilk(s, now);
        sleptAt = live ? 0 : now;
        if (!live) api.wakeIn(Math.max(30, mind.rest * 1000));
        return live;
      },
      box: () => {
        const s = api.scene();
        if (!s || !mind) return null;
        const a = mind.animal;
        const at = seen(s, a.c);
        const r = 1.2 * a.size;
        return { left: at.x - r, top: at.y - r, width: 2 * r, height: 2 * r };
      },
      clickAt: () => {
        const s = api.scene();
        return s && mind ? seen(s, mind.animal.c) : null;
      },
      cursor: (x, y) => (mind?.touches(x, y) ? "grab" : null),
      onPointer: (p) => {
        const s = api.scene();
        if (!s || !mind) return false;
        const { c, size } = mind.animal;
        const busy = mind.hang || mind.orb || mind.strands.length > 0;
        if (!busy && Math.hypot(p.x - c[0], p.y + c[1]) > 3.2 * size) return false;
      },
      onPress: (x, y) => mind?.grip(x, y) ?? false,
      onDrag: (p) => mind?.carry(handOf(p) ?? { ...p, ago: 0 }),
      onRelease: (p) => mind?.release(handOf(p)),
      onClick: (x, y) => {
        const s = api.scene();
        if (!s || !mind || !stage.ready || x < 0 || y < 0 || x > s.width || y > s.height) return false;
        mind.click(x, y);
      },
      force: Object.fromEntries(["feel", "stroll", "fidget", "drop", "orb"].map((k) => [k, () => {
        mind?.jump(k);
        api.wake();
      }])),
      dispose: () => {
        gone = true;
        stage.dispose();
      },
    };
  });
}
