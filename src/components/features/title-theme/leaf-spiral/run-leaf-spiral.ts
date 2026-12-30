/** Leaf spiral: the hand, the clicks and the clock around the wind (wind.ts) and its picture (stage.ts). */
import { createRng, devQuery, heroOf, randomSeed, rectContains, runProp, type Point } from "../kit";
import { fadeIn } from "../kit/link";
import { heroContent, readScene } from "../kit/surface/measure";
import { PICTURE, placeWind, type WindScene } from "./layout";
import { createStage } from "./stage";
import { Wind } from "./wind";

/** Seconds until the wind blows by itself: soon after it is seen, then now and then. */
const ALONE = [0.35, 22, 27];

export function runLeafSpiral(layer: HTMLElement, look: string): () => void {
  const hero = heroOf(layer)?.section;
  const home = hero && heroContent(hero);
  if (!home) return () => undefined;
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  canvas.className = look;
  canvas.style.opacity = "0";
  home.append(canvas);
  const stop = runProp<WindScene>(layer, (api) => {
    const seed = Number(devQuery()?.get("seed")) || randomSeed();
    let wind: Wind | null = null;
    let [clicks, clickedAt, turns, next] = [0, -99, 0, ALONE[0]];
    let from: Point | null = null;
    let [held, linked, seen] = [false, false, false];
    const stage = createStage(canvas, () => {
      linked = true;
      const s = api.scene();
      if (s && wind) stage.draw(wind);
      canvas.style.opacity = "1";
      if (!seen) fadeIn(canvas);
      seen = true;
      api.wake();
    });
    const click = (x: number, y: number, go?: number) => {
      const s = api.scene();
      if (!wind || !s || wind.great >= 0) return;
      const now = performance.now() / 1000;
      clicks = go ?? (now - clickedAt > 9 ? 1 : clicks + 1);
      clickedAt = now;
      if (clicks >= 3) {
        clicks = 0;
        wind.greatSpiral();
      } else {
        // Behind the title it must be wider than the letters are high, or nobody sees it.
        const wide = rectContains(s.calm[0], x, y) ? 1.9 : 1;
        wind.whirl(x, y, s.r * wide * (clicks === 1 ? 0.62 : 0.85), clicks === 1 ? 0.16 : 0.24);
      }
      api.wake();
    };
    return {
      id: "leaf-spiral",
      maxDpr: 2,
      place(ledge, section, origin) {
        const read = readScene(section, origin, ledge, PICTURE, []);
        canvas.style.visibility = read ? "visible" : "hidden";
        if (!read) return null;
        const { width, height, ink, still, texts, corner } = read.scene;
        canvas.style.left = `${corner.x}px`;
        canvas.style.top = `${corner.y}px`;
        return placeWind(width, height, ink, still, texts);
      },
      paint(s, dpr) {
        stage.resize(s, dpr);
        wind = new Wind(s, createRng(seed));
        stage.draw(wind);
      },
      still() {
        if (wind) stage.draw(wind);
      },
      frame(_now, dt) {
        if (!wind || !linked) return false;
        next -= dt;
        if (next <= 0) {
          turns++;
          wind.breeze(turns === 1 ? 4.2 : 3, turns === 1 ? 0.55 : 0.45);
          next = ALONE[1 + (turns % 2)];
        }
        const moves = wind.step(dt);
        stage.draw(wind);
        if (!moves && next > 0.5) {
          // The next breeze comes from a timer: no frames until then.
          api.wakeIn(next * 1000);
          next = 0;
          return false;
        }
        return true;
      },
      box: () => {
        const s = api.scene();
        return s && { left: s.home.x - s.r * 1.2, top: s.home.y - s.r * 1.1, width: s.r * 2.4, height: s.r * 2.2 };
      },
      cursor: () => "grab",
      onPress(x, y) {
        from = { x, y };
        held = false;
        return true;
      },
      onDrag(p) {
        if (!wind || !from) return;
        if (!held && Math.hypot(p.x - from.x, p.y - from.y) > 10) {
          held = true;
          wind.take(p);
        }
        if (held) wind.lead(p, { x: p.vx, y: p.vy });
      },
      onRelease(p) {
        if (held) wind?.release(p && performance.now() - p.movedAt < 120 ? { x: p.vx, y: p.vy } : null);
        from = null;
        held = false;
      },
      onPointer: (p) => (held || !wind ? false : wind.brush(p, { x: p.vx, y: p.vy }, 0.8)),
      onClick(x, y) {
        click(x, y);
        return true;
      },
      force: {
        calm: () => { next = 99; },
        alone: () => { next = 0; api.wake(); },
        click1: () => { const s = api.scene(); if (s) click(s.width * 0.3, s.home.y, 1); },
        click2: () => { const s = api.scene(); if (s) click(s.width * 0.3, s.home.y, 2); },
        click3: () => { const s = api.scene(); if (s) click(s.home.x, s.home.y, 3); },
      },
      dispose: () => stage.dispose(),
    };
  });
  return () => {
    stop();
    canvas.remove();
  };
}
