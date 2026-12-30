/** The runner: measures the hero, tells the play what the hand does, draws the two canvases when something changed. */
import {
  backdropPoint, clamp, createRng, heroLogoElement, loadReadableCopy, measureBackdrop, randomSeed, relRect, runProp, sizeGlCanvas, styleWriter,
  type Point, type Rect,
} from "../kit";
import { measureVeil } from "./hero-veil";
import { layOut, type HeroScene } from "./layout";
import type { MouseSpoolParams } from "./params";
import { createPlay, type Hand } from "./play";
import { CH } from "./rig";
import { createRoom, type Room } from "./room";
import { createStage, type Stage } from "./stage-gl";
import { createView } from "./view";

export interface MouseSpoolParts {
  layer: HTMLElement;
  stage: HTMLCanvasElement;
  room: HTMLCanvasElement;
  params: MouseSpoolParams;
}

export function runMouseSpool({ layer, stage: canvas, room: air, params }: MouseSpoolParts): () => void {
  const fingers = window.matchMedia("(pointer: coarse)").matches;
  return runProp<HeroScene>(layer, (api) => {
    const play = createPlay(createRng(randomSeed()));
    const view = createView();
    const move = styleWriter(canvas, "transform");
    let stage: Stage | null = null;
    let room: Room | null = null;
    let win: Rect | null = null;
    let px = 1;
    let dpr = 1;
    let inkFor = "";
    let stillFor = "";
    let firstAt = 0;
    let shown = false;
    let lastRoom: number[] = [];
    let lifted = false;
    let grabbedAt: Point = { x: 0, y: 0 };
    /** When it last went to sleep; 0 = awake. */
    let asleep = 0;
    let disposed = false;

    const cast = () => ({ mice: play.mice.map((m) => m.rig), crumbs: play.crumbs, lights: play.lights });
    const draw = (s: HeroScene) => {
      if (win !== s.home) {
        win = s.home;
        px = sizeGlCanvas(canvas, win.width, win.height, dpr, 2_100_000);
        move(`translate3d(${win.left}px,${win.top}px,0)`);
      }
      stage?.draw(view.frame(s, cast(), win, px));
      const l = view.room(s, play.lights);
      // Only what the eye would see change.
      const now = [l.bulb[0] * 4, l.glow * 250, l.answer[0] * 250, l.answer[1] * 250, l.answer[2] * 250, l.answer[3] * 250];
      if (room?.ready && now.some((v, i) => Math.round(v) !== lastRoom[i])) {
        lastRoom = now.map(Math.round);
        room.draw(s.room, l);
      }
    };
    /** The letters' own pixels, and the photograph's: both from readable copies. */
    const pictures = (s: HeroScene, section: HTMLElement) => {
      const logo = heroLogoElement(section);
      const { ink } = s;
      const key = logo instanceof HTMLImageElement ? `${logo.currentSrc || logo.src}|${Math.round(ink.width)}|${dpr}` : "";
      if (logo instanceof HTMLImageElement && key !== inkFor)
        void loadReadableCopy(logo, "mouse-spool").then((copy) => {
          if (!copy || !stage || disposed || api.scene()?.ink.width !== ink.width) return;
          const c = document.createElement("canvas");
          c.width = Math.round(ink.width * dpr);
          c.height = Math.round(ink.height * dpr);
          const ctx = c.getContext("2d");
          if (!ctx) return;
          // White letters on black: the red channel is where there is ink.
          ctx.imageSmoothingQuality = "high";
          ctx.drawImage(copy, 0, 0, c.width, c.height);
          ctx.globalCompositeOperation = "source-in";
          ctx.fillStyle = "#fff";
          ctx.fillRect(0, 0, c.width, c.height);
          ctx.globalCompositeOperation = "destination-over";
          ctx.fillStyle = "#000";
          ctx.fillRect(0, 0, c.width, c.height);
          stage.setInk(c);
          inkFor = key;
          again();
        });
      const still = measureBackdrop(section, layer.getBoundingClientRect())?.img;
      const src = still ? still.currentSrc || still.src : "";
      if (still && src !== stillFor)
        void loadReadableCopy(still, "mouse-spool").then((copy) => {
          if (!copy || disposed) return;
          room?.setStill(copy);
          stillFor = src;
          again();
        });
    };
    const again = () => {
      const s = api.scene();
      if (!s) return;
      lastRoom = [];
      draw(s);
      api.wake();
    };
    const ready = () => {
      const s = api.scene();
      if (!s || !stage?.ready || !room?.ready) return;
      shown = true;
      if (api.reducedMotion) play.pose();
      again();
      for (const c of [canvas, air]) c.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 700, easing: "ease-out" });
      if (params.first > 0 && !api.reducedMotion) firstAt = performance.now() + params.first * 1000;
    };
    const works = () => shown && !!stage?.ready && !stage.lost;
    const me = () => play.mice[0]?.rig;
    const onLamp = (s: HeroScene, x: number, y: number) => Math.hypot(x - s.lamp.x, y - s.lamp.y - 30 * s.lamp.size) < 44 * s.lamp.size;
    /** Over the letters, as high as a mouse can see, down to their feet. */
    const onTitle = (s: HeroScene, x: number, y: number) => {
      const { ink, floor, u } = s;
      if (x < ink.left || x > ink.left + ink.width + 12 * u || y > ink.top + ink.height) return false;
      return y > (x > floor.left - 24 * u ? -floor.body(x) - (s.phone ? 66 : 84) * u : ink.top - 8 * u);
    };
    const swing = (s: HeroScene, x: number) => {
      play.lights.push += (x < s.lamp.x ? 1 : -1) * 1.5;
      play.lights.flicker = 0.3;
    };

    return {
      id: "mouse-spool",
      place: (ledge, section, origin) => {
        const still = measureBackdrop(section, origin);
        const words = Array.from(section.querySelectorAll("blockquote, [data-testid='ratings-bar'], [data-title-cta], button, a"))
          .filter((el) => !layer.contains(el) && !el.closest("[aria-hidden='true'], nav, header"))
          .map((el) => relRect(el.getBoundingClientRect(), origin))
          .filter((r) => r.width > 8 && r.height > 8 && r.left < ledge.width * 0.5 && r.top > (ledge.ink?.top ?? 0));
        let picture: Rect | null = null;
        if (still) {
          const [a, b] = [backdropPoint(still, 0, 0), backdropPoint(still, 1, 1)];
          picture = { left: a.x, top: a.y, width: b.x - a.x, height: b.y - a.y };
        }
        return layOut(ledge, picture, words, measureVeil(section, picture, ledge.phone), params.size);
      },
      paint: (s, ratio) => {
        dpr = ratio;
        win = null;
        lastRoom = [];
        stage ??= createStage(canvas, s.phone ? Math.round(params.hairs * 0.55) : params.hairs, ready);
        room ??= createRoom(air, ready);
        // Only light: half as sharp as the letters is enough.
        sizeGlCanvas(air, s.width, s.height, Math.min(dpr, 1.25), 1_100_000);
        play.place({ floor: s.floor, u: s.u, lamp: s.lamp.x });
        if (shown && api.reducedMotion) play.pose();
        const section = layer.closest("section");
        if (section) pictures(s, section);
        draw(s);
      },
      still: (s) => draw(s),
      frame: (now, dt) => {
        const s = api.scene();
        if (!s || !works()) return false;
        const p = api.pointer();
        const hand: Hand | null = p ? { x: p.x, y: -p.y, speed: now - p.movedAt < 90 ? Math.hypot(p.vx, p.vy) : 0, still: (now - p.movedAt) / 1000 } : null;
        if (firstAt && now > firstAt) {
          firstAt = 0;
          if (window.scrollY < 200) play.outing();
        }
        if (asleep) play.slept(Math.max(0, (now - asleep) / 1000 - dt));
        asleep = 0;
        const moves = play.step(dt, hand);
        draw(s);
        if (moves) return true;
        asleep = now;
        api.wakeIn(clamp(Math.min(play.nap() * 1000, firstAt ? firstAt - now : Infinity), 20, 30_000));
        return false;
      },
      box: () => {
        const r = me();
        if (!r) return null;
        const [l, w] = [Math.min(r.v[CH.px], r.v[CH.cx]) - 40 * r.u, 104 * r.u];
        return { left: l, top: -Math.max(r.v[CH.cy], r.v[CH.py]) - 34 * r.u, width: w, height: 60 * r.u };
      },
      clickAt: () => {
        const s = api.scene();
        if (!s) return { x: 0, y: 0 };
        const x = s.floor.left + (s.floor.right - s.floor.left) * 0.72;
        return { x, y: -s.floor.body(x) - 40 * s.u };
      },
      cursor: (x, y) => {
        const s = api.scene();
        return s && works() && (onLamp(s, x, y) || onTitle(s, x, y)) ? "pointer" : null;
      },
      onPress: (x, y) => {
        const s = api.scene();
        if (!s || !works() || onLamp(s, x, y) || !onTitle(s, x, y)) return false;
        lifted = false;
        grabbedAt = { x, y };
        return true;
      },
      onDrag: (p) => {
        // A finger that goes up or down wants the page, not a crumb.
        const [dx, dy] = [Math.abs(p.x - grabbedAt.x), Math.abs(p.y - grabbedAt.y)];
        if (!lifted && (fingers ? dx > 6 && dx > dy : dx + dy > 7)) {
          lifted = true;
          play.take(p.x, -p.y);
        }
        if (lifted) play.carry(p.x, -p.y);
      },
      onRelease: (p) => {
        if (!lifted) return;
        lifted = false;
        const still = !p || performance.now() - p.movedAt > 120;
        play.release(still ? 0 : p.vx, still ? 0 : -p.vy);
      },
      onPointer: (p) => {
        const [s, r] = [api.scene(), me()];
        return !!s && !!r && Math.hypot(p.x - r.v[CH.cx], p.y + r.v[CH.cy]) < 150 * s.u;
      },
      onClick: (x, y) => {
        const s = api.scene();
        if (!s || !works()) return false;
        if (onLamp(s, x, y)) swing(s, x);
        else if (onTitle(s, x, y)) {
          firstAt = 0;
          if (x > s.floor.left - 8 * s.u) play.drop(x, -y);
          else {
            // Over the letters it does not go to: the crumb flies across to it.
            play.take(x, -y);
            play.carry(x, -y);
            play.release(0, 0);
          }
        } else return false;
        return true;
      },
      onScroll: (dy) => {
        play.lights.push += clamp(dy, -80, 80) * 0.004;
      },
      force: {
        go: () => {
          const s = api.scene();
          if (!s) return;
          firstAt = 0;
          play.drop(s.floor.left + (s.floor.right - s.floor.left) * 0.72, -s.ink.top);
          api.wake();
        },
        out: () => {
          play.outing();
          api.wake();
        },
      },
      dispose: () => {
        disposed = true;
        stage?.dispose();
        room?.dispose();
      },
    };
  });
}
