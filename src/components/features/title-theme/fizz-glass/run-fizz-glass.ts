/** Runs the glass: its canvas, what the visitor does with it, and how often it is worth drawing. */
import { devQuery, endWithHero, fadeIn, heroOf, loadReadableCopy, randomSeed, runProp, sizeGlCanvas, whenLinked } from "../kit";
import { BEADS_FRAGMENT, BEADS_VERTEX } from "./beads.glsl";
import { paintBehind } from "./behind";
import { COPY_FRAGMENT, COUNTER_FRAGMENT, FLOOR_FRAGMENT, LETTERS_FRAGMENT } from "./counter.glsl";
import { BOIL_FRAGMENT, GLASS_FRAGMENT, LOOSE_FRAGMENT, QUAD_VERTEX } from "./glass.glsl";
import { glassBox, type Scene } from "./layout";
import { measureHero, type Found } from "./measure";
import type { FizzGlassParams } from "./params";
import { busy, createPlay, drag, go, letGo, press, quietFor, shove, stepPlay, stir, type Play } from "./play";
import { createRenderer, type Renderer } from "./renderer";

const GL: WebGLContextAttributes = { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, powerPreference: "low-power" };
const PAIRS = [COUNTER_FRAGMENT, COPY_FRAGMENT, FLOOR_FRAGMENT, LETTERS_FRAGMENT, LOOSE_FRAGMENT, GLASS_FRAGMENT, BOIL_FRAGMENT].map((f) => [QUAD_VERTEX, f] as const);
/** A press that moved further than this is no click. */
const STILL_PX = 10;

export function runFizzGlass(layer: HTMLElement, canvas: HTMLCanvasElement, params: FizzGlassParams): () => void {
  const section = heroOf(layer)?.section;
  if (!section) return () => undefined;
  const seed = Number(devQuery()?.get("fizzSeed")) || randomSeed();
  return runProp<Scene>(layer, (api) => {
    let renderer: Renderer | null = null;
    let play: Play | null = null;
    let pictures: { still: HTMLImageElement; logo: HTMLImageElement } | null = null;
    let wanted = "";
    let moved: HTMLImageElement | null = null;
    let ratio = 1;
    let viewed = false;
    let shown = false;
    let gone = false;
    let clock = 0;
    let asleep = 0;
    let quiet = 0;
    let from = { x: 0, y: 0 };
    let far = false;
    let settled = 0;

    const units = (px: number) => px / (api.scene()?.u ?? 90);
    const view = () => {
      const l = api.scene();
      if (gone || !l || !renderer || !pictures) return false;
      if (viewed) return true;
      const behind = paintBehind(l, pictures.still, pictures.logo);
      if (!behind) return false;
      viewed = true;
      renderer.setView(l, ratio, behind, pictures.logo);
      return true;
    };
    const draw = (fine: boolean) => {
      if (!play || !view()) return;
      renderer?.draw(play, fine);
      if (shown) return;
      shown = true;
      canvas.style.visibility = "visible";
      if (!api.reducedMotion) fadeIn(canvas);
    };
    const start = () => {
      if (gone || !api.scene()) return;
      if (api.reducedMotion) draw(true);
      else api.wake();
    };
    const load = (found: Found) => {
      const key = `${found.img.currentSrc || found.img.src} ${found.logo.currentSrc || found.logo.src}`;
      if (key === wanted) return;
      wanted = key;
      void Promise.all([loadReadableCopy(found.img, "fizz"), loadReadableCopy(found.logo, "fizz")]).then(([still, logo]) => {
        if (gone || wanted !== key || !still || !logo) return;
        pictures = { still, logo };
        viewed = false;
        start();
      });
    };
    const unlink = whenLinked(canvas, GL, [...PAIRS, [BEADS_VERTEX, BEADS_FRAGMENT]], "fizz-glass", (gl, ...programs) => {
      renderer = createRenderer(gl, programs);
      viewed = false;
      start();
      return () => {
        renderer?.dispose();
        renderer = null;
      };
    });
    /** The still goes to the right (smaller where the title would lie on a face); edges that come into sight are soft. */
    const aside = (found: Found | null) => {
      const img = found?.img ?? null;
      if (moved && moved !== img) Object.assign(moved.style, { transform: "", transformOrigin: "", maskImage: "", maskComposite: "" });
      moved = img;
      if (!moved || !found) return;
      const { shift, scale, photo, soft } = found.scene;
      const on = shift !== 0 || scale !== 1;
      if (on && !moved.style.transform && !api.reducedMotion) fadeIn(moved);
      const masks = [photo.left > 0 && `linear-gradient(90deg, transparent, rgb(0 0 0 / 0.3) ${Math.round((soft * 0.5) / scale)}px, #000 ${Math.round(soft / scale)}px)`, scale < 1 && "linear-gradient(0deg, transparent, rgb(0 0 0 / 0.5) 80px, #000 170px)"].filter(Boolean);
      Object.assign(moved.style, {
        transform: on ? `translateX(${shift}px) scale(${scale.toFixed(4)})` : "",
        transformOrigin: on ? "0 0" : "",
        maskImage: masks.join(", "),
        maskComposite: masks.length > 1 ? "intersect" : "",
      });
    };
    const down = (e: PointerEvent) => {
      from = { x: e.clientX, y: e.clientY };
      far = false;
    };
    const track = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - from.x, e.clientY - from.y) > STILL_PX) far = true;
    };
    window.addEventListener("pointerdown", down, { passive: true, capture: true });
    window.addEventListener("pointermove", track, { passive: true, capture: true });
    const onText = (x: number, y: number) => {
      const l = api.scene();
      return !!l && l.rows.some((r) => x > r.left - 6 && x < r.left + r.width + 6 && y > r.top - 4 && y < r.top + r.height + 4);
    };
    const onGlass = (x: number, y: number, more = 8) => {
      const l = api.scene();
      if (!l || !play) return false;
      const b = glassBox(l, play.x.x, play.lift.x);
      return x > b.left - more && x < b.left + b.width + more && y > b.top - more && y < b.top + b.height + more;
    };
    const inside = (x: number, y: number) => {
      const l = api.scene();
      return !!l && x >= 0 && x <= l.width && y >= 0 && y <= l.height;
    };
    return {
      id: "fizz-glass",
      maxDpr: 2,
      place: (ledge, sec, origin) => {
        const found = ledge.settled ? measureHero(sec, origin, ledge) : null;
        aside(found);
        if (!found) return null;
        load(found);
        return found.scene;
      },
      paint: (l, dpr) => {
        Object.assign(canvas.style, { left: `${l.box.left}px`, top: `${l.box.top}px` });
        ratio = sizeGlCanvas(canvas, l.box.width, l.box.height, dpr, 2_600_000);
        endWithHero(canvas, l.height, l.height - l.box.top - l.box.height);
        viewed = false;
        if (!play || play.s.side !== l.side || play.s.phone !== l.phone || Math.abs(play.s.room - l.room) > 0.2) play = createPlay({ side: l.side, room: l.room, reach: l.reach, phone: l.phone, every: params.every }, seed);
        else play.s.reach = l.reach;
      },
      still: () => {
        if (play && !play.started) {
          // A moment in the middle of it.
          for (let i = 0; i < 60 * 4.4; i++) stepPlay(play, 1 / 60);
        }
        draw(true);
      },
      frame: (now, dt) => {
        if (!play || !renderer || !pictures) return false;
        if (asleep) play.time += Math.min(quiet, Math.max(0, now - asleep) / 1000);
        asleep = 0;
        const real = clock && now > clock ? Math.min(0.1, (now - clock) / 1000) : dt;
        clock = now;
        const steps = Math.max(1, Math.ceil(real / 0.024));
        for (let i = 0; i < steps; i++) stepPlay(play, real / steps);
        if (busy(play)) {
          settled = 0;
          draw(false);
          return true;
        }
        // One last picture with the finest edges, then nothing.
        draw(true);
        if (settled++ < 1) return true;
        clock = 0;
        asleep = now;
        quiet = quietFor(play);
        api.wakeIn(quiet * 1000);
        return false;
      },
      box: () => {
        const l = api.scene();
        return l && glassBox(l, play?.x.x ?? 0, play?.lift.x ?? 0);
      },
      onPointer: (p) => {
        if (!play || play.held || !onGlass(p.x, p.y, 0)) return false;
        const v = units(p.vx);
        if (Math.abs(v) < 5) return false;
        shove(play, Math.sign(v) * Math.min(1.1, Math.abs(v) * 0.045));
        return true;
      },
      onPress: (x, y) => {
        const l = api.scene();
        if (!play || !l || !inside(x, y) || (onText(x, y) && !onGlass(x, y))) return false;
        press(play, units(x), units(-y));
        return true;
      },
      onDrag: (p) => play && drag(play, units(p.x), units(-p.y)),
      onRelease: (p) => play && letGo(play, units(p?.vx ?? 0)),
      onClick: (x, y) => {
        if (!play || far || !inside(x, y)) return false;
        go(play);
        return true;
      },
      cursor: (x, y) => (onGlass(x, y) ? "grab" : inside(x, y) && !onText(x, y) ? "pointer" : null),
      clickAt: () => {
        const l = api.scene();
        const b = l && glassBox(l);
        return b && { x: b.left + b.width / 2, y: b.top + b.height * 0.6 };
      },
      force: {
        first: () => play && Object.assign(play, { started: true }) && go(play),
        second: () => play && Object.assign(play, { started: true, goes: 1 }) && go(play),
        third: () => play && Object.assign(play, { started: true, goes: 2 }) && go(play),
        calm: () => play && Object.assign(play, { started: true, nextStir: play.time + 900 }),
        stir: () => play && stir(play),
        ring: () => play && Object.assign(play, { ring: 1 }),
      },
      dispose: () => {
        gone = true;
        window.removeEventListener("pointerdown", down, { capture: true });
        window.removeEventListener("pointermove", track, { capture: true });
        unlink();
        aside(null);
      },
    };
  });
}
