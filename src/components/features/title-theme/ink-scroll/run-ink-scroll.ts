/** Ink scroll: the hand, the clicks and the clock around the scroll (scroll.ts) and its picture (stage.ts). */
import { createRng, devQuery, heroOf, randomSeed, runProp, type Point } from "../kit";
import { fadeIn } from "../kit/link";
import { heroContent, readScene } from "../kit/surface/measure";
import { midAt, PICTURE, placeScroll, type ScrollScene } from "./layout";
import { Scroll } from "./scroll";
import { Smoke } from "./smoke";
import { createStage } from "./stage";

/** Seconds until something happens by itself: soon after it is seen, then now and then. */
const ALONE = [0.35, 14, 25];

export function runInkScroll(layer: HTMLElement, look: { paper: string; smoke: string }): () => void {
  const hero = heroOf(layer)?.section;
  const home = hero && heroContent(hero);
  if (!home) return () => undefined;
  const make = (name: string, into: HTMLElement) => {
    const el = document.createElement("canvas");
    el.setAttribute("aria-hidden", "true");
    el.className = name;
    into.append(el);
    return el;
  };
  const paper = make(look.paper, home);
  const cloud = make(look.smoke, layer);
  paper.style.opacity = "0";
  cloud.style.visibility = "hidden";
  const stop = runProp<ScrollScene>(layer, (api) => {
    const seed = Number(devQuery()?.get("seed")) || randomSeed();
    let scroll: Scroll | null = null;
    let smoke = new Smoke(createRng(seed));
    let corner: Point = { x: 0, y: 0 };
    let [clicks, clickedAt, turns, next] = [0, -99, 0, ALONE[0]];
    let from: (Point & { roll: number | null }) | null = null;
    let [dragged, linked] = [false, false];
    const stage = createStage(paper, cloud, () => {
      linked = true;
      if (scroll) {
        scroll.wet = true;
        stage.draw(scroll, smoke);
      }
      paper.style.opacity = "1";
      fadeIn(paper);
      api.wake();
    });
    const click = (at: Point, go?: number) => {
      if (!scroll || scroll.trick >= 0) return;
      const now = performance.now() / 1000;
      clicks = go ?? (now - clickedAt > 9 ? 1 : clicks + 1);
      clickedAt = now;
      if (clicks >= 3) {
        clicks = 0;
        scroll.puff();
      } else scroll.click(clicks === 1 ? 1 : 2, at);
      api.wake();
    };
    const middle = (): Point => {
      const s = api.scene();
      return s ? { x: s.ink.left + s.ink.width * 0.5, y: s.ink.top + s.ink.height * 0.5 } : { x: 0, y: 0 };
    };
    return {
      id: "ink-scroll",
      place(ledge, section, origin) {
        const read = readScene(section, origin, ledge, PICTURE, []);
        paper.style.visibility = read ? "visible" : "hidden";
        if (!read) return null;
        const { width, height, ink, still, texts } = read.scene;
        corner = read.scene.corner;
        const under = texts.filter((t) => t.top > ink.top + ink.height * 0.6).map((t) => t.top);
        return placeScroll(width, height, ink, still, Math.min(height, ...under));
      },
      paint(s, dpr) {
        stage.resize(s, corner, dpr);
        smoke = new Smoke(createRng(seed + 1));
        scroll = new Scroll(s, createRng(seed), smoke);
        stage.draw(scroll, smoke);
      },
      still() {
        if (scroll) stage.draw(scroll, smoke);
      },
      frame(_now, dt) {
        if (!scroll || !linked) return false;
        next -= dt;
        if (next <= 0) {
          turns++;
          scroll.breeze();
          next = ALONE[1 + (turns % 2)];
        }
        const moves = scroll.step(dt);
        stage.draw(scroll, smoke);
        if (!moves && !from && next > 0.5) {
          // The next gust comes from a timer: no frames until then.
          api.wakeIn(next * 1000);
          next = 0;
          return false;
        }
        return true;
      },
      box: () => {
        const s = api.scene();
        return s && { left: 0, top: midAt(s, s.open) - s.half, width: s.open + s.r, height: s.half * 2 };
      },
      clickAt: middle,
      cursor: (x, y) => (scroll?.onRoll({ x, y }) ? "ew-resize" : scroll?.onPaper({ x, y }) ? "crosshair" : "pointer"),
      onPress(x, y) {
        from = { x, y, roll: scroll?.onRoll({ x, y }) ? x - scroll.x : null };
        dragged = false;
        return true;
      },
      onDrag(p) {
        if (!scroll || !from) return;
        const speed = Math.hypot(p.vx, p.vy);
        if (!dragged) {
          if (Math.hypot(p.x - from.x, p.y - from.y) <= 10) return;
          dragged = true;
          if (from.roll === null) scroll.draw(from, speed);
        }
        if (from.roll !== null) scroll.hold(p.x - from.roll);
        else scroll.draw(p, speed);
      },
      onRelease() {
        scroll?.letGo();
        from = null;
        dragged = false;
      },
      onClick(x, y) {
        click({ x, y });
        return true;
      },
      force: {
        calm: () => { next = 99; },
        alone: () => { next = 0; api.wake(); },
        click1: () => click(middle(), 1),
        click2: () => click(middle(), 2),
        click3: () => click(middle(), 3),
      },
      dispose: () => stage.dispose(),
    };
  });
  return () => {
    stop();
    paper.remove();
    cloud.remove();
  };
}
