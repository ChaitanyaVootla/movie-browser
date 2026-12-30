/** Stands the table and the case in the hero: measures the page, has the pictures made, feeds time and the hand to the play, draws. */
import { canvasSize, createPictureCanvas, heroLogoElement, loadReadableCopy, measureBackdrop, relRect, runProp, whenLinked, type Rect } from "../kit";
import { newNap, sleptFor } from "../live-cables/nap";
import { caseBox, PICTURE, roomFor, type Room } from "./layout";
import type { BriefcaseParams } from "./params";
import { createPlay } from "./play";
import { createRenderer, PAIRS, type Renderer } from "./renderer";
import { placeParts } from "./shape";

const MAX_PIXELS = 1_500_000;
/** Stitches and brass edges need more than one sample a pixel, also on a plain screen. */
const LEAST_DPR = 1.35;

export function runBriefcase({ layer, params }: { layer: HTMLElement; params: BriefcaseParams }): () => void {
  return runProp<Room>(layer, (api) => {
    const picture = createPictureCanvas();
    const canvas = picture.el;
    const play = createPlay(params);
    const nap = newNap();
    let renderer: Renderer | null = null;
    let title: { el: HTMLImageElement; opacity: string } | null = null;
    let [titleCopy, photoCopy]: [HTMLImageElement | null, HTMLImageElement | null] = [null, null];
    let [titleSrc, photoSrc] = ["", ""];
    let builtFor = "";
    let px = 1;
    let shown = false;
    let disposed = false;

    /** The letters are drawn here, in the case's light; the page's own come back whenever this cannot be. */
    const letters = (ours: boolean) => {
      if (title) title.el.style.opacity = ours ? "0" : title.opacity;
    };
    const lost = () => {
      canvas.style.opacity = "0";
      letters(false);
    };
    canvas.addEventListener("webglcontextlost", lost);

    const unlink = whenLinked(canvas, { alpha: true, antialias: true, depth: true, premultipliedAlpha: true, powerPreference: "low-power" }, PAIRS, "briefcase", (gl, ...programs) => {
      renderer = createRenderer(gl, programs, () => build());
      return () => {
        renderer?.dispose();
        renderer = null;
      };
    });

    function read(section: HTMLElement, still: HTMLImageElement): void {
      const el = heroLogoElement(section);
      if (el instanceof HTMLImageElement && el.naturalWidth > 8) {
        if (title?.el !== el) {
          letters(false);
          title = { el, opacity: el.style.opacity };
        }
        const src = el.currentSrc || el.src;
        if (src !== titleSrc) {
          titleSrc = src;
          titleCopy = null;
          void loadReadableCopy(el, "briefcase").then((copy) => {
            if (disposed || titleSrc !== src) return;
            titleCopy = copy;
            build();
          });
        }
      }
      const src = still.currentSrc || still.src;
      if (src && src !== photoSrc) {
        photoSrc = src;
        photoCopy = null;
        void loadReadableCopy(still, "briefcase").then((copy) => {
          if (disposed || photoSrc !== src) return;
          photoCopy = copy;
          build();
        });
      }
    }

    function build(): void {
      const room = api.scene();
      if (!room || !renderer?.ready || disposed || !photoCopy) return;
      const key = JSON.stringify([room, px, titleSrc, photoSrc, titleCopy !== null]);
      if (key === builtFor) return;
      builtFor = key;
      const size = canvasSize(room.width, room.height, px, MAX_PIXELS);
      canvas.width = size.width;
      canvas.height = size.height;
      Object.assign(canvas.style, { width: `${room.width}px`, height: `${room.height}px` });
      renderer.resize(room, size.width, size.height, titleCopy, photoCopy);
      play.room(room.view, room.phone);
      render();
      if (!shown) {
        picture.show(700);
        nap.since = null;
      }
      shown = true;
      letters(titleCopy !== null);
      api.wake();
    }

    function render(): void {
      renderer?.draw({ pose: play.pose, time: play.time, glow: play.glow, beam: play.beam, day: play.day, seams: play.seams, ball: play.ball, gust: play.gust });
    }

    const box = (): Rect | null => {
      const room = api.scene();
      return room && shown ? caseBox(room.view, placeParts(play.pose)) : null;
    };
    const over = (x: number, y: number) => {
      const b = box();
      return !!b && x > b.left - 12 && x < b.left + b.width + 12 && y > b.top - 16 && y < b.top + b.height + 10;
    };

    return {
      id: "briefcase",
      place: (l, section, origin) => {
        const b = measureBackdrop(section, origin);
        if (!l.ink || !b || !(b.img.currentSrc || b.img.src).includes(PICTURE)) {
          letters(false);
          return null;
        }
        read(section, b.img);
        const quote = section.querySelector("blockquote");
        const words = quote ? round(relRect(quote.getBoundingClientRect(), origin)) : { left: l.ink.left, top: l.ink.top + l.ink.height + 20, width: l.ink.width, height: 40 };
        const room = roomFor({ width: l.width, height: l.height, phone: l.phone, ink: round(l.ink), words, still: round(b.rect) });
        if (l.phone) {
          const content = section.querySelector<HTMLElement>("[data-hero-content]");
          if (!content) return null;
          if (canvas.parentElement !== content) content.prepend(canvas);
          const c = content.getBoundingClientRect();
          Object.assign(canvas.style, { zIndex: "-1", inset: "auto", left: `${origin.left - c.left}px`, top: `${origin.top - c.top}px` });
        } else {
          // Over the still and the page's own fades, behind every word.
          const stage = b.img.closest<HTMLElement>("[data-hero-art]")?.parentElement;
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
        const step = Math.min(Math.max(slept, dt), 0.05);
        if (slept > step) play.rest(slept - step);
        const n = Math.ceil(step / 0.0045);
        for (let i = 0; i < n; i++) play.step(step / n);
        render();
        if (play.busy()) return true;
        nap.since = now;
        api.wakeIn(play.next() * 1000);
        return false;
      },
      box,
      cursor: (x, y) => (over(x, y) ? "grab" : null),
      onPointer: (p) => shown && play.near(over(p.x, p.y)),
      onPress: (x, y) => {
        if (!over(x, y)) return false;
        play.grab(x, y);
        api.wake();
        return true;
      },
      onDrag: (p) => {
        play.drag(p.x, p.y);
        api.wake();
      },
      onRelease: () => {
        play.drop();
        api.wake();
      },
      onClick: (x, y) => {
        if (!over(x, y)) return false;
        play.click();
        api.wake();
        return true;
      },
      clickAt: () => {
        const b = box();
        return b && { x: b.left + b.width * 0.45, y: b.top + b.height * 0.55 };
      },
      force: Object.fromEntries((["peek", "snap", "temper", "ball"] as const).map((act) => [act, () => void (play.start(act), api.wake())])),
      dispose: () => {
        disposed = true;
        unlink();
        canvas.removeEventListener("webglcontextlost", lost);
        letters(false);
        picture.remove();
      },
    };
  });
}
const round = (r: Rect): Rect => ({ left: Math.round(r.left), top: Math.round(r.top), width: Math.round(r.width), height: Math.round(r.height) });
