/** Puts the box on the bench beside him: measures the page, moves the still aside, feeds time and the hand to the play, draws. */
import { canvasSize, createPictureCanvas, createRng, devQuery, endWithHero, measureBackdrop, randomSeed, relRect, runProp, whenLinked, type Rect } from "../kit";
import { boxOn, PICTURE, roomFor, type Room } from "./layout";
import type { ChocolateBoxParams } from "./params";
import { createPlay } from "./play";
import { createRenderer, PAIRS, type Renderer } from "./renderer";

const MAX_PIXELS = 2_500_000;
/** Thin bright edges need more than one sample a pixel, also on a plain screen. */
const LEAST_DPR = 1.5;

export function runChocolateBox({ layer, params }: { layer: HTMLElement; params: ChocolateBoxParams }): () => void {
  return runProp<Room>(layer, (api) => {
    const picture = createPictureCanvas();
    const canvas = picture.el;
    const play = createPlay(params, createRng(Number(devQuery()?.get("boxSeed")) || randomSeed()));
    let renderer: Renderer | null = null;
    let still: HTMLImageElement | null = null;
    let builtFor = "";
    let px = 1;
    let shown = false;
    let disposed = false;
    let slept = 0;
    const lost = () => (canvas.style.opacity = "0");
    canvas.addEventListener("webglcontextlost", lost);

    const unlink = whenLinked(canvas, { alpha: true, antialias: true, depth: true, premultipliedAlpha: true, powerPreference: "low-power" }, PAIRS, "chocolate-box", (gl, ...programs) => {
      renderer = createRenderer(gl, programs, window.innerWidth < 768, () => build());
      return () => {
        renderer?.dispose();
        renderer = null;
      };
    });

    const leave = () => {
      if (still) Object.assign(still.style, { transformOrigin: "", transform: "", maskImage: "", webkitMaskImage: "", maskComposite: "" });
    };

    function build(): void {
      const room = api.scene();
      if (!room || !renderer?.ready || disposed) return;
      const key = JSON.stringify([room, px]);
      if (key === builtFor) return;
      builtFor = key;
      const size = canvasSize(room.width, room.height, px, MAX_PIXELS);
      canvas.width = size.width;
      canvas.height = size.height;
      Object.assign(canvas.style, { width: `${room.width}px`, height: `${room.height}px` });
      renderer.resize(room);
      play.room(room);
      if (api.reducedMotion) play.force("open");
      play.step(1 / 240);
      render();
      if (!shown) picture.show(api.reducedMotion ? 0 : 600);
      shown = true;
      api.wake();
    }

    function render(): void {
      renderer?.draw(play);
    }

    const over = (x: number, y: number) => shown && (play.at(x, y) >= 0 || play.onLid(x, y));

    return {
      id: "chocolate-box",
      place: (l, section, origin) => {
        const b = measureBackdrop(section, origin);
        if (!l.ink || !b || !(b.img.currentSrc || b.img.src).includes(PICTURE)) return null;
        if (still !== b.img) leave();
        still = b.img;
        const block = b.img.closest<HTMLElement>("[data-hero-art]");
        if (!block) return null;
        // As the page has it, whatever was done to it before.
        const now = new DOMMatrixReadOnly(still.style.transform || undefined);
        const bare = { left: b.rect.left - now.e, top: b.rect.top, width: b.rect.width / now.a, height: b.rect.height / now.a };
        const quote = section.querySelector("blockquote");
        const room = roomFor({ width: l.width, height: l.height, phone: l.phone, ink: round(l.ink), words: quote && round(relRect(quote.getBoundingClientRect(), origin)), still: round(bare) });
        const { x, scale } = room.aside;
        const moved = x !== 0 || scale !== 1;
        const put = moved ? `translateX(${x}px) scale(${scale})` : "";
        if (still.style.transform !== put) {
          const masks = [bare.left + x > 0 && "linear-gradient(90deg, transparent, #000 24%)", scale !== 1 && "linear-gradient(0deg, transparent 3%, #000 34%)"].filter(Boolean).join(", ");
          Object.assign(still.style, { transformOrigin: "0 0", transform: put, maskImage: masks, webkitMaskImage: masks, maskComposite: masks.includes("), ") ? "intersect" : "" });
        }
        if (l.phone) {
          const foot = `linear-gradient(180deg, #000 ${Math.round(room.foot[0])}px, transparent ${Math.round(room.foot[1])}px)`;
          Object.assign(canvas.style, { maskImage: foot, webkitMaskImage: foot, maskSize: "", webkitMaskSize: "", maskPosition: "", webkitMaskPosition: "" });
        } else endWithHero(canvas, room.height);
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
        // The clock went on while nothing was drawn.
        if (slept) play.rest(Math.max(0, (now - slept) / 1000 - dt));
        slept = 0;
        play.step(dt);
        render();
        if (play.busy()) return true;
        slept = now;
        api.wakeIn(play.next() * 1000);
        return false;
      },
      box: () => {
        const room = api.scene();
        return room && shown ? boxOn(room.view, room.yaw) : null;
      },
      cursor: (x, y) => (!shown ? null : play.at(x, y) >= 0 ? "grab" : over(x, y) ? "pointer" : null),
      onPointer: (p) => shown && play.stroke(p),
      onPress: (x, y) => {
        const i = shown ? play.at(x, y) : -1;
        if (i < 0 || play.pieces[i].act.kind !== "home") return false;
        play.press(i, x, y);
        return true;
      },
      onDrag: (p) => play.drag(p.x, p.y),
      onRelease: () => play.release(),
      onClick: (x, y) => shown && play.click(x, y),
      force: Object.fromEntries((["calm", "third", "open", "stir"] as const).map((k) => [k, () => void (play.force(k), api.wake())])),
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
