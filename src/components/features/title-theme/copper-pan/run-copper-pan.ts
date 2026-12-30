/** Stands the worktop, the ring and the pan at the window: measures the page, has it painted a piece at a time, feeds time and the hand to the play, draws. */
import { canvasSize, createPictureCanvas, createRng, endWithHero, heroLogoElement, loadReadableCopy, measureBackdrop, randomSeed, relRect, runProp, whenLinked, type Rect } from "../kit";
import { catchUp, newNap, sleptFor } from "../live-cables/nap";
import { PICTURE, panBox, roomFor, stepAside, type Page, type Room } from "./layout";
import type { CopperPanParams } from "./params";
import { createPlay } from "./play";
import { createRenderer, PAIRS, type Renderer } from "./renderer";

const MAX_PIXELS = 1_250_000;
/** Only steam moves: drawn at this pace, ms. */
const CALM_MS = 66;
/** The tap points here, seen from above; on a phone away from the title. */
const TAP_AT = 1.12;
const TAP_AT_PHONE = 2.7;
/** Thin bright edges need more than one sample a pixel, also on a plain screen. */
const LEAST_DPR = 1.5;

export function runCopperPan({ layer, params }: { layer: HTMLElement; params: CopperPanParams }): () => void {
  return runProp<Room>(layer, (api) => {
    const picture = createPictureCanvas();
    const canvas = picture.el;
    const play = createPlay(params, createRng(randomSeed()));
    const nap = newNap();
    let renderer: Renderer | null = null;
    let title: HTMLCanvasElement | HTMLImageElement | null = null;
    let logoSrc = "";
    let still: HTMLImageElement | null = null;
    let builtFor = "";
    let px = 1;
    let shown = false;
    let disposed = false;
    let pressed = false;
    const lost = () => (canvas.style.opacity = "0");
    canvas.addEventListener("webglcontextlost", lost);

    const unlink = whenLinked(canvas, { alpha: true, antialias: true, depth: true, premultipliedAlpha: true, powerPreference: "low-power" }, PAIRS, "copper-pan", (gl, ...programs) => {
      renderer = createRenderer(gl, programs, window.innerWidth < 768 ? TAP_AT_PHONE : TAP_AT, window.innerWidth < 768, () => build());
      return () => {
        renderer?.dispose();
        renderer = null;
      };
    });

    const leave = () => {
      if (still) Object.assign(still.style, { transformOrigin: "", transform: "", maskImage: "", webkitMaskImage: "", maskComposite: "", maskRepeat: "", clipPath: "" });
    };

    function read(section: HTMLElement): void {
      const el = heroLogoElement(section);
      if (!(el instanceof HTMLImageElement) || el.naturalWidth < 8) return;
      const src = el.currentSrc || el.src;
      if (src === logoSrc) return;
      logoSrc = src;
      void loadReadableCopy(el, "copper-pan").then((copy) => {
        if (disposed || logoSrc !== src) return;
        title = copy;
        builtFor = "";
        build();
      });
    }

    function build(): void {
      const room = api.scene();
      if (!room || !renderer?.ready || disposed) return;
      const key = JSON.stringify([room, px, logoSrc, title !== null]);
      if (key === builtFor) return;
      builtFor = key;
      const size = canvasSize(room.width, room.height, px, MAX_PIXELS);
      canvas.width = size.width;
      canvas.height = size.height;
      Object.assign(canvas.style, { width: `${room.width}px`, height: `${room.height}px` });
      endWithHero(canvas, room.height);
      renderer.resize(room, size.width, size.height, title);
      play.room(room.view, room.spin, room.bounds);
      if (!shown) play.step(1 / 60);
      render();
      if (!shown) {
        picture.show(700);
        [nap.t, nap.since] = [0, null];
      }
      shown = true;
      api.wake();
    }

    function render(): void {
      const { air, blaze, pan } = play;
      renderer?.draw({
        pan, slices: play.slices, time: play.time, heat: play.heat, gas: 1, blaze: { x: pan.x, y: pan.y + 0.95, z: pan.z, w: blaze * 1.5 },
        tongues: air.tongues, tongueCount: air.tongueCount, puffs: air.puffs, puffCount: air.puffCount, drops: air.drops, dropCount: air.dropCount,
      });
    }

    const over = (x: number, y: number) => {
      const room = api.scene();
      if (!room || !shown) return false;
      const b = panBox(room.view);
      const [hx, hy] = [room.view.cx + Math.cos(room.spin) * 2.4 * room.view.scale, room.view.cy - 0.4 * room.view.scale];
      const inPan = x > b.left - 14 && x < b.left + b.width + 14 && y > b.top - 26 && y < b.top + b.height + 16;
      const inHandle = x > Math.min(hx, room.view.cx) - 10 && x < Math.max(hx, room.view.cx) + 10 && Math.abs(y - hy) < 0.55 * room.view.scale;
      return inPan || inHandle || play.strayAt(x, y) !== null;
    };

    return {
      id: "copper-pan",
      place: (l, section, origin) => {
        read(section);
        const b = measureBackdrop(section, origin);
        if (!l.ink || !b || !(b.img.currentSrc || b.img.src).includes(PICTURE)) return null;
        if (still !== b.img) leave();
        still = b.img;
        // As the page has it, whatever was done to it before.
        const block = b.img.closest<HTMLElement>("[data-hero-art]");
        if (!block) return null;
        const now = new DOMMatrixReadOnly(still.style.transform || undefined).a;
        const bare = { left: b.rect.left + b.rect.width - b.rect.width / now, top: b.rect.top, width: b.rect.width / now, height: b.rect.height / now };
        const box = (selector: string) => {
          const el = section.querySelector(selector);
          return el ? round(relRect(el.getBoundingClientRect(), origin)) : null;
        };
        const ratings = box("[data-testid='ratings-bar']");
        const page: Page = {
          width: l.width, height: l.height, phone: l.phone, ink: round(l.ink), words: box("blockquote"),
          rest: ratings && { right: ratings.left + ratings.width, top: ratings.top }, still: round(bare),
        };
        const aside = stepAside(page);
        const room = roomFor(page, aside);
        const put = aside.scale === 1 ? "" : `scale(${aside.scale.toFixed(4)})`;
        const foot = "linear-gradient(to bottom, #000 72%, transparent 96%)";
        const side = "linear-gradient(to right, transparent, #000 20%)";
        const fade = aside.scale === 1 ? "" : `${foot}, ${side}`;
        if (still.style.transform !== put) Object.assign(still.style, { transformOrigin: "100% 0", transform: put, maskImage: fade, webkitMaskImage: fade, maskComposite: fade ? "intersect" : "", maskRepeat: fade ? "no-repeat" : "", clipPath: fade ? "inset(0 0 2% 0)" : "" });
        if (l.phone) {
          const content = section.querySelector<HTMLElement>("[data-hero-content]");
          if (!content) return null;
          if (canvas.parentElement !== content) content.prepend(canvas);
          const c = content.getBoundingClientRect();
          Object.assign(canvas.style, { zIndex: "-1", inset: "auto", left: `${origin.left - c.left}px`, top: `${origin.top - c.top}px` });
        } else {
          // Over the still and the page's own fades, behind every word.
          const stage = block.parentElement;
          if (!stage) return null;
          if (canvas.parentElement !== stage || canvas.nextElementSibling) stage.append(canvas);
          Object.assign(canvas.style, { zIndex: "", inset: "auto", left: "0px", top: "0px" });
        }
        return room;
      },
      paint: (_room, dpr) => {
        px = Math.max(dpr, LEAST_DPR);
        build();
      },
      still: () => shown && render(),
      frame: (now, dt) => {
        if (!shown || !renderer?.ready) return false;
        const slept = sleptFor(nap, now);
        nap.since = null;
        const step = Math.min(Math.max(slept, dt), 0.07);
        // What slept through nothing is owed no more than its pause.
        if (slept > step) play.rest(slept - step);
        const n = Math.ceil(step / 0.0185);
        for (let i = 0; i < n; i++) play.step(step / n);
        render();
        const busy = play.busy();
        if (busy === 2) return true;
        nap.since = now;
        api.wakeIn(busy ? CALM_MS : play.next() * 1000);
        return false;
      },
      box: () => {
        const room = api.scene();
        return room && shown ? panBox(room.view) : null;
      },
      cursor: (x, y) => (over(x, y) ? "grab" : null),
      onPointer: (p) => {
        if (!shown) return false;
        catchUp(nap, performance.now());
        return play.near(p);
      },
      onPress: (x, y) => {
        if (!over(x, y)) return false;
        pressed = true;
        play.grab(x, y);
        return true;
      },
      onDrag: (p) => {
        if (!pressed) return;
        play.drag(p.x, p.y);
        api.wake();
      },
      onRelease: () => {
        pressed = false;
        play.drop();
        api.wake();
      },
      onClick: (x, y) => {
        if (!over(x, y)) return false;
        play.toss(x, y);
        api.wake();
        return true;
      },
      clickAt: () => {
        const room = api.scene();
        if (!room) return null;
        const b = panBox(room.view);
        return { x: b.left + b.width / 2, y: b.top + b.height * 0.35 };
      },
      force: Object.fromEntries((["wave", "flick", "brandy", "stray", "wisp"] as const).map((kind) => [kind, () => void (play.force(kind), api.wake())])),
      dispose: () => {
        disposed = true;
        unlink();
        canvas.removeEventListener("webglcontextlost", lost);
        picture.remove();
        leave();
      },
    };
  });
}
const round = (r: Rect): Rect => ({ left: Math.round(r.left), top: Math.round(r.top), width: Math.round(r.width), height: Math.round(r.height) });
