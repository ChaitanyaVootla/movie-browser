/** Runs the snow: its canvases, what the visitor does, and how often it is worth drawing. */
import { createRng, devQuery, fadeIn, heroLogoElement, heroOf, loadReadableCopy, randomSeed, readAlpha, runProp, sizeGlCanvas, whenLinked, type PointerSample } from "../kit";
import { CAP_FRAG, CAP_VERT, FLY_FRAG, FLY_VERT } from "./air.glsl";
import { readCaps, type Caps } from "./caps";
import { buildField, edgeAt, type Field } from "./field";
import { strokesFromLinks } from "./from-links";
import { createFeet, tintTitle } from "./front";
import { grainTile } from "./grain";
import type { Scene } from "./layout";
import { measureSnow, type Found } from "./measure";
import type { SnowFieldParams } from "./params";
import { piecemeal } from "./piecemeal";
import { blow, createPlay, kick, release, stepPlay, stroke, type Play } from "./play";
import { createRenderer, type Renderer } from "./renderer";
import { FIELD_FRAG, FIELD_VERT, PLATE_VERT, SCENE_FRAG } from "./snow.glsl";

const GL: WebGLContextAttributes = { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, powerPreference: "low-power" };

export interface Parts {
  snow: HTMLCanvasElement;
  over: HTMLElement;
  tint: HTMLCanvasElement;
  feet: HTMLCanvasElement;
}

export function runSnowField(layer: HTMLElement, parts: Parts, set: SnowFieldParams): () => void {
  const section = heroOf(layer)?.section;
  const seed = Number(devQuery()?.get("snowSeed")) || randomSeed();
  return runProp<Scene>(layer, (api) => {
    const { snow } = parts;
    const feet = createFeet(parts.feet);
    let grain: Uint8Array | null = null;
    let make: (() => void) | null = null;
    let renderer: Renderer | null = null;
    let play: Play | null = null;
    let logo: HTMLImageElement | null = null;
    let logoFor = "";
    let stopBuilding = () => {};
    let key = "";
    let shown = false;
    let gone = false;
    let still: HTMLElement | null = null;
    let clock = 0;
    let asleep = 0;
    let skipped = false;
    let ratio = 1;
    let links = () => {};
    let eye: [number, number] = [0, 0];

    const draw = () => {
      if (!play || !renderer) return;
      const { l, f } = play;
      renderer.draw(play, eye, () => feet.draw(l, f, snow));
      if (shown) return;
      shown = true;
      for (const el of [snow, parts.tint, parts.feet]) {
        el.style.visibility = "visible";
        if (!api.reducedMotion) fadeIn(el);
      }
    };
    const start = () => {
      if (gone || !renderer || !play) return;
      renderer.lay(play.l, play.f, ratio);
      renderer.caps(play.caps);
      if (api.reducedMotion) draw();
      else api.wake();
    };
    const capsOf = (l: Scene): Caps | null => {
      if (!logo) return null;
      const [w, h] = [Math.round(l.ink.width), Math.round(l.ink.height)];
      const alpha = readAlpha(logo, w, h);
      return alpha && readCaps(alpha, w, h, l.ink, l.phone ? 0.62 : l.s, seed);
    };
    /** The title's own pixels: where snow can lie, and what the light falls on. */
    const readLogo = () => {
      const img = section && heroLogoElement(section);
      if (!(img instanceof HTMLImageElement) || !img.naturalWidth) return;
      const src = img.currentSrc || img.src;
      if (src === logoFor) return;
      logoFor = src;
      void loadReadableCopy(img, "snow").then((copy) => {
        if (gone || logoFor !== src || !copy) return;
        logo = copy;
        const l = api.scene();
        if (!l) return;
        tintTitle(parts.tint, l, copy, ratio);
        if (!play) return;
        play.caps = capsOf(play.l);
        renderer?.caps(play.caps);
        if (api.reducedMotion) draw();
        else api.wake();
      });
    };

    const unlink = [
      piecemeal(grainTile(17), (g) => {
        grain = g;
        make?.();
      }),
      whenLinked(snow, GL, [[FIELD_VERT, FIELD_FRAG], [PLATE_VERT, SCENE_FRAG], [FLY_VERT, FLY_FRAG], [CAP_VERT, CAP_FRAG]], "snow-field", (gl, a, b, c, d) => {
        make = () => {
          if (!grain || renderer) return;
          renderer = createRenderer(gl, [a, b, c, d], grain, createRng(seed ^ 0x51ed));
          grain = null;
          start();
        };
        make();
        return () => {
          make = null;
          renderer?.dispose();
          renderer = null;
        };
      }),
    ];

    /** On narrow screens the still moves aside so that nobody stands under the title; an edge that comes into sight is soft. */
    const aside = (found: Found | null) => {
      const img = found?.still ?? null;
      if (still && still !== img) Object.assign(still.style, { transform: "", transformOrigin: "", maskImage: "" });
      still = img;
      if (!still || !found) return;
      const { shift, scale, photo } = found.scene;
      const moved = scale < 1;
      if (moved && !still.style.transform && !api.reducedMotion) fadeIn(still);
      Object.assign(still.style, {
        transform: moved ? `translateX(${shift}px) scale(${scale.toFixed(4)})` : "",
        transformOrigin: moved ? "0 0" : "",
        maskImage: moved && photo.left > -20 ? "linear-gradient(90deg, transparent, #000 34%)" : "",
      });
    };

    const onSnow = (x: number, y: number) => {
      const l = api.scene();
      return !!play && !!l && shown && x >= 0 && x <= l.width && y <= l.height && y > edgeAt(play.f, x) - 6;
    };
    if (section && !api.reducedMotion) {
      links = strokesFromLinks(
        section,
        (clientX, clientY) => {
          if (!play || !shown) return false;
          const r = layer.getBoundingClientRect();
          Object.assign(play, { pressed: true, last: { x: clientX - r.left, y: clientY - r.top } });
          api.wake();
          return true;
        },
        () => {
          if (!play) return;
          release(play, 0);
          play.last = null;
        },
      );
    }
    const onTitle = (x: number, y: number) => {
      const r = api.scene()?.ink;
      return !!r && x > r.left - 8 && x < r.left + r.width + 8 && y > r.top - 16 && y < r.top + r.height + 8;
    };

    return {
      id: "snow-field",
      maxDpr: 2,
      place: (ledge, sec, origin) => {
        const found = ledge.settled ? measureSnow(sec, origin, ledge) : null;
        aside(found);
        return found?.scene ?? null;
      },
      paint: (l, dpr) => {
        ratio = sizeGlCanvas(snow, l.width, l.height, dpr, l.phone ? 1_100_000 : 2_300_000);
        feet.resize(l, ratio);
        readLogo();
        if (logo) tintTitle(parts.tint, l, logo, ratio);
        const now = JSON.stringify(l);
        if (now === key) {
          start();
          return;
        }
        key = now;
        stopBuilding();
        stopBuilding = piecemeal(buildField(l, seed % 997), (f: Field) => {
          const old = play;
          play = createPlay(l, f, capsOf(l), createRng(seed), set);
          // A new size: the weather goes on as it was.
          if (old) Object.assign(play, { time: old.time, goes: old.goes, nextGust: Math.max(old.nextGust, old.time + 1), gust: old.gust, wind: old.wind, density: old.density });
          start();
        });
      },
      still: draw,
      frame: (now, dt) => {
        if (!play || !renderer) return false;
        if (asleep) play.time += Math.max(0, Math.min(play.nextGust - play.time, (now - asleep) / 1000));
        asleep = 0;
        const real = clock && now > clock ? Math.min(0.07, (now - clock) / 1000) : dt;
        clock = now;
        const steps = Math.max(1, Math.ceil(real / 0.024));
        for (let i = 0; i < steps; i++) stepPlay(play, real / steps);
        const p = api.pointer();
        const l = play.l;
        const to = p ? [(p.x / l.width - 0.5) * 1.6, (p.y / l.height - 0.5) * 1.2] : [0, 0];
        const [ex, ey] = [to[0] - eye[0], to[1] - eye[1]];
        eye = [eye[0] + ex * 0.16, eye[1] + ey * 0.16];
        const turning = Math.abs(ex) + Math.abs(ey) > 0.02;
        // Crystals that turn with the pointer need no more than every other frame.
        skipped = !play.busy && turning && !skipped;
        if (!skipped) draw();
        if (play.busy || turning) return true;
        clock = 0;
        asleep = now;
        api.wakeIn(Math.max(80, (play.nextGust - play.time) * 1000));
        return false;
      },
      box: () => {
        const l = api.scene();
        return l && { left: l.slope[0], top: l.crest, width: l.width - l.slope[0], height: l.height - l.crest };
      },
      onPointer: (p: PointerSample) => {
        if (!play || !shown) return false;
        const near = play.pressed || play.held !== null || onSnow(p.x, p.y) || onTitle(p.x, p.y);
        if (!near) {
          play.last = null;
          return false;
        }
        stroke(play, p.x, p.y, p.vx, p.vy);
        return true;
      },
      onPress: (x, y) => {
        const l = api.scene();
        if (!play || !shown || !l || x < 0 || x > l.width || y < 0 || y > l.height) return false;
        play.pressed = true;
        play.last = { x, y };
        return true;
      },
      onRelease: (p) => {
        if (!play) return;
        release(play, p && performance.now() - p.movedAt < 90 ? p.vx : 0);
        play.last = null;
      },
      onClick: (x, y) => {
        const l = api.scene();
        if (!play || !shown || !l || x < 0 || x > l.width || y < 0 || y > l.height) return false;
        kick(play, x, y);
        return true;
      },
      cursor: (x, y) => (onSnow(x, y) || onTitle(x, y) ? "grab" : null),
      clickAt: () => {
        const l = api.scene();
        return l && { x: l.phone ? l.width * 0.5 : l.slope[1] + 0.05 * l.width, y: l.phone ? l.ink.top + l.ink.height + 4 : l.low + 0.42 * (l.height - l.low) };
      },
      force: {
        gust: () => play && blow(play, 1, 4),
        second: () => play && Object.assign(play, { goes: 1 }),
        third: () => play && Object.assign(play, { goes: 2 }),
        calm: () => play && Object.assign(play, { nextGust: play.time + 900, gust: null }),
      },
      dispose: () => {
        gone = true;
        stopBuilding();
        links();
        unlink.forEach((end) => end());
        aside(null);
      },
    };
  });
}
