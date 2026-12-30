/** Builds the city under the title: measures the page, paints and uploads a strip at a time, feeds the pointer and the clock to the lean and the story, draws. */
import { backdropPoint, canvasSize, createPictureCanvas, createRng, heroLogoElement, loadReadableCopy, measureBackdrop, NAVBAR_PX, randomSeed, readAlpha, relRect, runProp, type Rect } from "../kit";
import { catchUp, newNap, sleptFor } from "../live-cables/nap";
import { piecemeal } from "../kit/surface/bake";
import { buildCity, buildFronts, buildThings, FLOOR, lotsOf } from "./city";
import { paintFronts, paintRoofs, STYLES, type Fronts } from "./facades";
import { maskOfHim } from "./him";
import { towerUnder } from "./hit";
import { PICTURE, roomFor, shrink, type Room } from "./layout";
import { eyeOver, letGo, lookAt, newLean, stepLean, turnBy } from "./lean";
import { cloudSheet } from "./noise";
import { towersOf, type Tower } from "./outline";
import type { LetterTowersParams } from "./params";
import { shadeOf } from "./shade";
import { createStage } from "./stage";
import { createStory, type Story } from "./story";

const MAX_PIXELS = 1_900_000;
/** Only the traffic creeps: drawn at this pace, ms. */
const CALM_MS = 85;
const SOME_MS = 40;

interface Paint {
  fronts: Fronts;
  noise: Uint8Array;
  roofs: Uint8Array;
  man: Uint8Array | null;
}

function* paintAll(): Generator<void, Paint, void> {
  const fronts = yield* paintFronts();
  const noise = yield* cloudSheet();
  const roofs = paintRoofs();
  yield;
  return { fronts, noise, roofs, man: maskOfHim() };
}

export function runLetterTowers({ layer, params }: { layer: HTMLElement; params: LetterTowersParams }): () => void {
  return runProp<Room>(layer, (api) => {
    const picture = createPictureCanvas();
    const canvas = picture.el;
    const rng = createRng(randomSeed());
    const lean = newLean(api.reducedMotion ? 1 : 0.1);
    const nap = newNap();
    let story: Story | null = null;
    let towers: Tower[] = [];
    let logo: HTMLImageElement | null = null;
    let logoEl: HTMLElement | null = null;
    let logoSrc = "";
    let still: HTMLImageElement | null = null;
    let put = { scale: 1, lift: 0 };
    let paint: Paint | null = null;
    let stopPaint: (() => void) | null = null;
    let uploaded = false;
    let px = 1;
    let builtFor = "";
    let shown = false;
    let disposed = false;
    let timer = 0;
    let pressed: { x: number; y: number } | null = null;
    const stage = createStage(canvas, () => build());
    const lost = () => {
      // Without the graphics card the page's own title stands there again.
      if (logoEl) logoEl.style.opacity = "";
      canvas.style.opacity = "0";
    };
    canvas.addEventListener("webglcontextlost", lost);

    /** The still as the page had it. */
    const leave = () => {
      if (still) Object.assign(still.style, { transformOrigin: "", transform: "", maskImage: "", webkitMaskImage: "", maskComposite: "" });
    };

    function read(section: HTMLElement): void {
      const el = heroLogoElement(section);
      if (!(el instanceof HTMLImageElement) || el.naturalWidth < 8) return;
      const src = el.currentSrc || el.src;
      if (src === logoSrc) return;
      logoSrc = src;
      logoEl = el;
      stopPaint ??= piecemeal(paintAll(), (done) => {
        paint = done;
        build();
      });
      void loadReadableCopy(el, "letter-towers").then((copy) => {
        if (disposed || logoSrc !== src) return;
        logo = copy;
        towers = [];
        build();
      });
    }

    function build(): void {
      const room = api.scene();
      if (!room || !stage.ready || !logo || !paint || disposed) return;
      const key = JSON.stringify([room, px, logoSrc]);
      if (key === builtFor) return;
      builtFor = key;
      const [image, art] = [logo, paint];
      const size = canvasSize(room.width, room.height, px, MAX_PIXELS);
      window.clearTimeout(timer);
      const [w, h] = [900, Math.round((900 * image.naturalHeight) / image.naturalWidth)];
      let alpha: ArrayLike<number> | null = null;
      const steps: (() => void)[] = [];
      if (!uploaded) {
        for (let i = 0; i < STYLES; i++) steps.push(() => stage.fronts(art.fronts, i));
        steps.push(() => stage.sheets(art.noise, art.roofs, art.man), () => void (uploaded = true));
      }
      steps.push(
        () => void (alpha = readAlpha(image, w, h)),
        () => {
          if (!towers.length && alpha) towers = towersOf(alpha, w, h);
        },
        () => stage.logo(image),
        () => {
          if (alpha) stage.shade(shadeOf(alpha, w, h, room.ink, room.u));
        },
        () => {
          canvas.width = size.width;
          canvas.height = size.height;
          Object.assign(canvas.style, { width: `${room.width}px`, height: `${room.height}px` });
          const fronts = buildFronts(room, towers);
          stage.build(room, size.width / room.width, fronts, buildCity(room, lotsOf(room, towers)), buildThings(room, towers));
          story ??= createStory(towers, room.deep / (room.u * FLOOR), baysOf(fronts), rng, params.every);
        },
      );
      const go = () => {
        if (disposed || key !== builtFor) return;
        const next = steps.shift();
        if (next) {
          next();
          timer = window.setTimeout(go, 0);
          return;
        }
        if (!towers.length) return;
        render();
        if (!shown) picture.show(700);
        shown = true;
        if (logoEl) logoEl.style.opacity = "0";
        api.wake();
      };
      go();
    }

    function render(): void {
      const room = api.scene();
      if (!room || !story) return;
      const t = nap.t;
      const beat = 0.5 + 0.5 * Math.sin(t * 1.7);
      stage.draw({ ...eyeOver(room, lean, params.lean), time: t + 40, traffic: params.traffic, mast: 0.45 + 0.55 * beat * beat }, story);
    }

    const inRoom = (x: number, y: number) => {
      const room = api.scene();
      return !!room && shown && x > room.ink.left - 20 && x < Math.min(room.far, room.ink.left + room.ink.width + 70 * room.u) && y > Math.max(room.phone ? 0 : NAVBAR_PX, Math.min(room.nadir.y - 20, room.ink.top - 40)) && y < room.ink.top + room.ink.height + 6;
    };
    const under = (x: number, y: number) => {
      const room = api.scene();
      return room && shown ? towerUnder(room, eyeOver(room, lean, params.lean), towers, x, y) : -1;
    };

    return {
      id: "letter-towers",
      place: (l, section, origin) => {
        read(section);
        const b = measureBackdrop(section, origin);
        if (!l.ink || !b || !(b.img.currentSrc || b.img.src).includes(PICTURE)) return null;
        const el = heroLogoElement(section);
        if (!el) return null;
        const ink = round(relRect(el.getBoundingClientRect(), origin));
        if (still !== b.img) {
          leave();
          put = { scale: 1, lift: 0 };
        }
        // The still as the page places it, whatever was done to it here before.
        const [a, z] = [backdropPoint(b, 0, 0), backdropPoint(b, 1, 1)];
        const right = b.rect.left + b.rect.width;
        const page = (x: number, y: number) => ({ x: right + (x - right) / put.scale, y: b.rect.top - put.lift + (y - b.rect.top) / put.scale });
        const [p, q] = [page(a.x, a.y), page(z.x, z.y)];
        const plain = { left: p.x, top: p.y, width: q.x - p.x, height: q.y - p.y };
        const top = b.rect.top - put.lift;
        const quote = section.querySelector("blockquote");
        const words = wordsOf(quote, origin, ink, l.width, l.height, l.phone);
        const sizes = { ink, width: l.width, height: l.height, phone: l.phone, words };
        still = b.img;
        put = shrink(sizes, plain);
        const at = put.scale === 1 && !put.lift ? "" : `translateY(${put.lift.toFixed(1)}px) scale(${put.scale.toFixed(4)})`;
        const foot = "linear-gradient(to bottom, #000 58%, transparent 98%)";
        const side = "linear-gradient(to right, transparent, #000 26%)";
        const fade = at ? `${foot}, ${side}` : "";
        if (still.style.transform !== at) Object.assign(still.style, { transformOrigin: "100% 0", transform: at, maskImage: fade, webkitMaskImage: fade, maskComposite: fade ? "intersect" : "" });
        const pic = round({ left: right + (plain.left - right) * put.scale, top: top + put.lift + (plain.top - top) * put.scale, width: plain.width * put.scale, height: plain.height * put.scale });
        if (l.phone) {
          const content = section.querySelector<HTMLElement>("[data-hero-content]");
          if (!content) return null;
          if (canvas.parentElement !== content) content.prepend(canvas);
          const c = content.getBoundingClientRect();
          Object.assign(canvas.style, { zIndex: "-1", inset: "auto", left: `${origin.left - c.left}px`, top: `${origin.top - c.top}px` });
        } else {
          const block = b.img.closest("[data-hero-art]");
          if (!block) return null;
          if (block.nextElementSibling !== canvas) block.after(canvas);
          Object.assign(canvas.style, { zIndex: "", inset: "auto", left: "0", top: "0" });
        }
        return roomFor(sizes, pic);
      },
      paint: (_room, dpr) => {
        px = dpr;
        build();
      },
      still: () => shown && render(),
      frame: (now, dt) => {
        const room = api.scene();
        if (!room || !story || !shown || !stage.ready) return false;
        const slept = sleptFor(nap, now);
        const step = Math.max(slept, dt);
        nap.t += step;
        nap.since = null;
        if (!pressed) {
          const p = api.pointer();
          if (!p) lookAt(lean, room, null);
        }
        // Not before it has faded in: this first lean is what shows how deep it is.
        lean.opened = nap.t > 0.5;
        lean.own = story.own;
        const moving = stepLean(lean, Math.min(step, 0.12));
        story.step(step);
        render();
        const busy = story.busy();
        if (moving || busy === 2 || pressed) return true;
        nap.since = now;
        api.wakeIn(busy ? SOME_MS : CALM_MS);
        return false;
      },
      box: () => {
        const room = api.scene();
        return room && shown ? room.ink : null;
      },
      cursor: (x, y) => (inRoom(x, y) ? "grab" : null),
      onPointer: (p) => {
        const room = api.scene();
        if (pressed || !shown || !room) return false;
        lookAt(lean, room, p);
        return true;
      },
      onPress: (x, y) => {
        if (!inRoom(x, y)) return false;
        const room = api.scene();
        if (room) lookAt(lean, room, { x, y });
        lean.held = true;
        pressed = { x, y };
        catchUp(nap, performance.now());
        api.wake();
        return true;
      },
      onDrag: (p) => {
        const room = api.scene();
        if (!pressed || !room) return;
        turnBy(lean, room, p.x - pressed.x);
        api.wake();
      },
      onRelease: () => {
        pressed = null;
        letGo(lean);
        api.wake();
      },
      onScroll: (_dy, y) => {
        const room = api.scene();
        const past = room ? Math.min(1, Math.max(0, y / room.height)) : 0;
        if (!shown || Math.abs(past - lean.past) < 0.004) return false;
        lean.past = past;
        return true;
      },
      onClick: (x, y) => {
        if (!inRoom(x, y)) return false;
        const at = under(x, y);
        if (at < 0 || !story) return false;
        catchUp(nap, performance.now());
        story.touch(at);
        api.wake();
        return true;
      },
      clickAt: () => {
        const room = api.scene();
        return room && { x: room.ink.left + room.ink.width * 0.45, y: room.ink.top + room.ink.height * 0.2 };
      },
      force: Object.fromEntries(([1, 2, 3] as const).map((n) => [["one", "wave", "morning"][n - 1], () => void (story?.force(n, 4), api.wake())])),
      dispose: () => {
        disposed = true;
        stopPaint?.();
        window.clearTimeout(timer);
        canvas.removeEventListener("webglcontextlost", lost);
        stage.dispose();
        picture.remove();
        if (logoEl) logoEl.style.opacity = "";
        leave();
      },
    };
  });
}

const round = (r: Rect): Rect => ({ left: Math.round(r.left), top: Math.round(r.top), width: Math.round(r.width), height: Math.round(r.height) });

/** Everything under the title, as wide as its longest line; all of the width on a phone, where the words stand in the middle. */
function wordsOf(quote: Element | null, origin: DOMRect, ink: Rect, width: number, height: number, phone: boolean): Rect {
  let [right, top] = [ink.left + ink.width * 0.8, ink.top + ink.height + 26];
  if (quote) {
    const range = document.createRange();
    range.selectNodeContents(quote);
    const lines = Array.from(range.getClientRects()).filter((r) => r.width > 1);
    if (lines.length) {
      right = Math.max(...lines.map((r) => r.right)) - origin.left;
      top = Math.min(...lines.map((r) => r.top)) - origin.top;
    }
  }
  return round({ left: 0, top, width: phone ? width : Math.min(right, width), height: height - top });
}

/** Bays of the long fronts, for windows that go on and off by themselves. */
function baysOf(fronts: Float32Array): { tower: number; bay: number }[] {
  const out: { tower: number; bay: number }[] = [];
  for (let i = 0; i < fronts.length; i += 8) {
    if (fronts[i + 7] < 10) continue;
    for (let bay = fronts[i + 4]; bay < fronts[i + 5]; bay++) out.push({ tower: fronts[i + 6], bay });
  }
  return out;
}
