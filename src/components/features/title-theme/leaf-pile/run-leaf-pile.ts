/** Runs the pile of leaves: its canvas, what the visitor does, and how often it is worth drawing. */
import { devQuery, fadeIn, heroOf, randomSeed, runProp, sizeGlCanvas, whenLinked } from "../kit";
import { createInstances, ROOM } from "./instances";
import type { Scene } from "./layout";
import { FRAGMENT, VERTEX } from "./leaves.glsl";
import { measureLeaves, type Found } from "./measure";
import { paintSheet, type Sheet } from "./paint";
import type { LeafPileParams } from "./params";
import { piecemeal } from "./piecemeal";
import { release, stroke } from "./hand";
import { burst, createPlay, nearestLeaf, type Play } from "./pile";
import { go, quietFor, stepPlay, wave } from "./play";
import { createRenderer, type Renderer } from "./renderer";

const GL: WebGLContextAttributes = { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, powerPreference: "low-power" };

export function runLeafPile(layer: HTMLElement, canvas: HTMLCanvasElement, params: LeafPileParams): () => void {
  const section = heroOf(layer)?.section;
  const seed = Number(devQuery()?.get("leafSeed")) || randomSeed();
  return runProp<Scene>(layer, (api) => {
    const instances = createInstances();
    let sheet: Sheet | null = null;
    let build: (() => void) | null = null;
    let renderer: Renderer | null = null;
    let play: Play | null = null;
    let tops: Float32Array | null = null;
    let key = "";
    let shown = false;
    let gone = false;
    let still: HTMLElement | null = null;
    let clock = 0;
    let asleep = 0;
    let quiet = 0;

    const draw = () => {
      if (!play || !renderer) return;
      renderer.draw(instances.data, instances.fill(play, params.size));
      if (shown) return;
      shown = true;
      canvas.style.visibility = "visible";
      if (!api.reducedMotion) fadeIn(canvas);
    };
    const start = () => {
      if (gone || !renderer || !api.scene()) return;
      if (api.reducedMotion) draw();
      else api.wake();
    };
    const unlink = [
      piecemeal(paintSheet(11, (section?.clientWidth ?? 0) < 768 ? 160 : 256), (s) => {
        sheet = s;
        build?.();
      }),
      whenLinked(canvas, GL, [[VERTEX, FRAGMENT]], "leaf-pile", (gl, program) => {
        build = () => {
          if (!sheet || renderer) return;
          renderer = createRenderer(gl, program, sheet, ROOM);
          sheet = null;
          const l = api.scene();
          if (l) renderer.resize(l.width, l.height, l.floor, (l.phone ? 26 : 84) * l.s);
          start();
        };
        build();
        return () => {
          build = null;
          renderer?.dispose();
          renderer = null;
        };
      }),
    ];
    /** The still moves aside where it would put a face under the title; an edge that comes into sight is soft. */
    const aside = (found: Found | null) => {
      const img = found?.still ?? null;
      if (still && still !== img) Object.assign(still.style, { transform: "", transformOrigin: "", maskImage: "", maskComposite: "" });
      still = img;
      if (!still || !found) return;
      const { shift, scale } = found.scene;
      const moved = shift > 0 || scale < 1;
      if (moved && !still.style.transform && !api.reducedMotion) fadeIn(still);
      const masks = [found.edge > -2 && "linear-gradient(90deg, transparent, #000 90px)", scale < 1 && "linear-gradient(0deg, transparent, rgb(0 0 0 / 0.5) 125px, #000 215px)"].filter(Boolean);
      Object.assign(still.style, {
        transform: moved ? `translateX(${shift}px) scale(${scale.toFixed(4)})` : "",
        transformOrigin: moved ? "0 0" : "",
        maskImage: moved ? masks.join(", ") : "",
        maskComposite: masks.length > 1 ? "intersect" : "",
      });
    };
    return {
      id: "leaf-pile",
      maxDpr: 2,
      place: (ledge, sec, origin) => {
        const found = ledge.settled ? measureLeaves(sec, origin, ledge) : null;
        aside(found);
        if (!found) return null;
        tops = ledge.tops;
        return found.scene;
      },
      paint: (l, ratio) => {
        sizeGlCanvas(canvas, l.width, l.height, ratio, l.phone ? 900_000 : 1_500_000);
        renderer?.resize(l.width, l.height, l.floor, (l.phone ? 26 : 84) * l.s);
        const now = JSON.stringify([l, tops?.length ?? 0]);
        if (now === key) return;
        key = now;
        const old = play;
        play = createPlay(l, tops, seed, params);
        if (old) Object.assign(play, { time: old.time, goes: old.goes, nextGust: Math.max(old.nextGust, old.time + 0.4), nextIdle: old.nextIdle });
      },
      still: draw,
      frame: (now, dt) => {
        if (!play || !renderer) return false;
        // It slept: the time went on, but a hand may have woken it early.
        if (asleep) play.time += Math.min(quiet, Math.max(0, now - asleep) / 1000);
        asleep = 0;
        const real = clock && now > clock ? Math.min(0.1, (now - clock) / 1000) : dt;
        clock = now;
        const steps = Math.max(1, Math.ceil(real / 0.018));
        for (let i = 0; i < steps; i++) stepPlay(play, real / steps);
        draw();
        if (play.busy) return true;
        clock = 0;
        asleep = now;
        quiet = quietFor(play);
        api.wakeIn(quiet * 1000);
        return false;
      },
      box: () => {
        const l = api.scene();
        return l && { left: l.crown.x - 120 * l.s, top: l.crown.y - 20 * l.s, width: 260 * l.s, height: 200 * l.s };
      },
      onPointer: (p) => (play ? stroke(play, p.x, p.y, p.vx, p.vy) : false),
      onPress: (x, y) => {
        const l = api.scene();
        if (!play || !l || play.whirl) return false;
        const at = nearestLeaf(play, x, y);
        if (!at || at.dist > (l.phone ? 70 : 90) * l.s) return false;
        Object.assign(play.hand, { x, y, vx: 0, vy: 0, down: true });
        play.touched = play.time;
        return true;
      },
      onRelease: (p) => {
        if (play?.hand.down) release(play, p?.vx ?? 0, p?.vy ?? 0);
      },
      onClick: (x, y) => {
        const l = api.scene();
        if (!play || !l || x < 0 || x > l.width || y < 0 || y > l.height) return false;
        go(play, x, y);
        return true;
      },
      cursor: (x, y) => {
        const at = play && nearestLeaf(play, x, y);
        const l = api.scene();
        return at && l && at.dist < 60 * l.s ? "grab" : null;
      },
      clickAt: () => {
        const l = api.scene();
        return l && { x: l.crown.x, y: l.crown.y + 60 * l.s };
      },
      force: {
        gust: () => play && wave(play, -1, 1.05),
        burst: () => play && burst(play, play.l.crown.x, play.l.crown.y + 60 * play.l.s),
        second: () => play && Object.assign(play, { goes: 1 }),
        third: () => play && Object.assign(play, { goes: 2 }),
        calm: () => play && Object.assign(play, { nextGust: play.time + 900, nextIdle: play.time + 900 }),
        idle: () => play && Object.assign(play, { nextIdle: 0 }),
      },
      dispose: () => {
        gone = true;
        unlink.forEach((end) => end());
        aside(null);
      },
    };
  });
}
