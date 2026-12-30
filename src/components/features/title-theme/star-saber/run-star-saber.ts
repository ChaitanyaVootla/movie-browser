/** Runs the saber: its two pictures, what the visitor does, and how often it is worth drawing. */
import { createRng, devQuery, fadeIn, heroLogoElement, heroOf, loadReadableCopy, randomSeed, runProp, sizeGlCanvas, whenLinked } from "../kit";
import { COOL } from "./cuts";
import { landHeight, landTop, type StarScene } from "./layout";
import { measureStars } from "./measure";
import type { StarSaberParams } from "./params";
import { Play } from "./play";
import { createRock, ROCK_PROGRAMS, type Rock } from "./rock";
import { createSaber, SABER_PROGRAMS, type Saber } from "./saber";

const UNDER: WebGLContextAttributes = { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, powerPreference: "low-power" };
const OVER: WebGLContextAttributes = { ...UNDER, depth: true, antialias: true };
/** A press that went this far is a stroke, not a click. */
const SLOP = 7;

/** `groundClass`: the look of the ground's box, which moves into the words' own layer: under them, over the painting. */
export function runStarSaber(layer: HTMLElement, over: HTMLCanvasElement, groundClass: string, params: StarSaberParams): () => void {
  const section = heroOf(layer)?.section;
  const host = document.createElement("div");
  const under = document.createElement("canvas");
  host.className = groundClass;
  host.setAttribute("aria-hidden", "true");
  host.append(under);
  const query = devQuery();
  return runProp<StarScene>(layer, (api) => {
    const rng = createRng(randomSeed());
    let rock: Rock | null = null;
    let saber: Saber | null = null;
    let play: Play | null = null;
    let laid: StarScene | null = null;
    let ratio = { over: 1, under: 1 };
    let gone = false;
    let asked = false;
    let logo: HTMLImageElement | null = null;
    let grown = 0;
    let clock = 0;
    let held = false;
    let told: number[] = [];
    let kept = "";
    let rockShown = false;
    let saberShown = false;
    let from: { x: number; y: number; at: number } | null = null;
    const finger = window.matchMedia("(pointer: coarse)").matches;

    const ready = (): boolean => {
      const s = api.scene();
      if (!s || !saber) return false;
      if (laid !== s) {
        // Measured again, and nothing has moved: the ground is not carved twice.
        const now = JSON.stringify([s, ratio], (_, v: unknown) => (typeof v === "number" ? Math.round(v * 20) / 20 : v));
        laid = s;
        if (now === kept && play) return true;
        kept = now;
        const old = play;
        play = new Play(s, rng, params.every);
        play.own = query?.get("own") !== "off";
        if (old) play.resume(old);
        saber.place(s, ratio.over);
        rock?.place(s, ratio.under);
        told = [];
      }
      return true;
    };
    const show = (c: HTMLCanvasElement) => {
      c.style.visibility = "visible";
      if (!api.reducedMotion) fadeIn(c);
    };
    const drawRock = () => {
      if (!rock || !play) return;
      if (!rock.carved && !rock.carve()) return;
      const { pose, marks, touch, power, len, time } = play;
      const hot = marks.heat(time) < COOL.rock.gone / COOL.rock.cold;
      const now = [pose.x, pose.y, pose.th * 300, pose.s * 300, pose.z * 100, power * 60, len * 60, touch.k * 30, grown * 60, hot ? time * 1000 : 0];
      let same = told.length > 0;
      for (let i = 0; i < now.length; i++) {
        now[i] = Math.round(now[i]);
        same &&= now[i] === told[i];
      }
      if (same) return;
      told = now;
      rock.draw(play, grown);
      if (!rockShown) {
        rockShown = true;
        under.style.visibility = "visible";
      }
    };
    const draw = () => {
      if (!play || !saber) return;
      drawRock();
      saber.draw(play);
      if (!saberShown) {
        saberShown = true;
        show(over);
      }
    };
    /** Reduced motion: it burns, still, and a line it has cut glows on the rock. */
    const composed = () => {
      if (!ready() || !play) return;
      play.settle();
      grown = 1;
      while (rock && !rock.carved) rock.carve();
      told = [];
      draw();
    };
    const go = () => {
      if (gone || !api.scene()) return;
      if (api.reducedMotion) composed();
      else api.wake();
    };

    const unlink: (() => void)[] = [];
    unlink.push(
      whenLinked(over, OVER, SABER_PROGRAMS, "star-saber", (gl, ...programs) => {
        saber = createSaber(gl, programs);
        saber.letters(logo);
        laid = null;
        go();
        // Then the ground: a page that is still opening must not wait behind both.
        unlink.push(
          whenLinked(under, UNDER, ROCK_PROGRAMS, "star-saber rock", (g, ...own) => {
            rock = createRock(g, own);
            if (laid) rock.place(laid, ratio.under);
            told = [];
            go();
            return () => {
              rock?.dispose();
              rock = null;
            };
          }),
        );
        return () => {
          saber?.dispose();
          saber = null;
        };
      }),
    );
    const load = async () => {
      if (asked || !section) return;
      const el = heroLogoElement(section);
      if (!(el instanceof HTMLImageElement)) return;
      asked = true;
      logo = await loadReadableCopy(el, "star-saber");
      if (gone) return;
      saber?.letters(logo);
      go();
    };

    return {
      id: "star-saber",
      maxDpr: 2,
      place: (ledge, sec, origin) => {
        const words = sec.querySelector<HTMLElement>("[data-hero-content]");
        const s = measureStars(sec, origin, ledge, params.size);
        if (!s || !words) return null;
        if (host.parentElement !== words) words.append(host);
        const at = words.getBoundingClientRect();
        Object.assign(host.style, { left: `${origin.left - at.left}px`, top: `${origin.top - at.top}px`, width: `${ledge.width}px`, height: `${ledge.height}px`, right: "auto", bottom: "auto" });
        void load();
        return s;
      },
      paint: (s, dpr) => {
        ratio = { over: sizeGlCanvas(over, s.width, s.height, dpr, 2_600_000), under: sizeGlCanvas(under, s.width, landHeight(s), dpr, 2_600_000) };
        under.style.top = `${landTop(s)}px`;
        laid = null;
      },
      still: composed,
      frame: (now, dt) => {
        if (!ready() || !play || held) return false;
        const p = play;
        const away = clock && now > clock ? (now - clock) / 1000 : dt;
        clock = now;
        // It slept: only its clock went on.
        if (away > 0.25) p.time += away - 0.016;
        p.step(Math.min(away, 0.05));
        if (rock?.carved || rock === null) grown = Math.min(1, grown + (rock ? dt * 1.6 : 0));
        // It wakes when the ground is there to be lit, or without it.
        if (p.act === "dark" && (rock?.carved || p.t > 0.6)) p.begin();
        draw();
        const carving = rock !== null && !rock.carved;
        if (!p.still() || carving || grown < 1 || !rock) return true;
        const heat = p.marks.heat(p.time);
        const wait = p.untilOwn() * 1000;
        // Lines that cool need few pictures, and fewer the colder they are.
        if (heat < 0.12) return true;
        if (heat < 1.9) {
          api.wakeIn(Math.min(wait, heat < 0.45 ? 50 : heat < 1 ? 90 : 160));
          return false;
        }
        api.wakeIn(wait);
        return false;
      },
      box: () => {
        const s = api.scene();
        if (!s) return null;
        const { rest, hilt, blade } = s;
        const [dx, dy] = [Math.cos(rest.angle), -Math.sin(rest.angle)];
        const xs = [rest.x - dx * hilt * 0.5, rest.x + dx * (hilt * 0.5 + blade)];
        const ys = [rest.y - dy * hilt * 0.5, rest.y + dy * (hilt * 0.5 + blade)];
        return { left: Math.min(...xs) - 12, top: Math.min(...ys), width: Math.abs(xs[1] - xs[0]) + 24, height: Math.abs(ys[1] - ys[0]) };
      },
      onPointer: (at) => {
        const s = api.scene();
        if (!play || !s || at.y < 0 || at.y > s.height) return false;
        play.over(at.x, at.y);
      },
      onPress: (x, y) => {
        const s = api.scene();
        if (!play || !s || y < 0 || y > s.height) return false;
        from = { x, y, at: performance.now() };
        play.press(x, y);
        return true;
      },
      onDrag: (at) => {
        if (!play || !from) return;
        const [dx, dy] = [Math.abs(at.x - from.x), Math.abs(at.y - from.y)];
        // A finger that goes up or down scrolls the page: only a sideways one draws.
        const real = finger ? dx > 9 && dx > dy * 1.1 : Math.hypot(dx, dy) > SLOP;
        play.drag(at.x, at.y, real);
      },
      onRelease: () => {
        play?.release();
        from = null;
      },
      onClick: (x, y) => {
        const s = api.scene();
        if (!play || !s || x < 0 || x > s.width || y < 0 || y > s.height) return false;
        play.click(x, y);
        return true;
      },
      cursor: (x, y) => (play?.onHilt(x, y) ? "pointer" : "grab"),
      clickAt: () => {
        const s = api.scene();
        return s && { x: s.ink.left + s.ink.width * 0.72, y: s.ink.top + s.ink.height * 0.5 };
      },
      force: {
        rest: () => play?.settle(),
        second: () => play && (play.goes = 1),
        third: () => play && (play.goes = 2),
        hold: () => (held = true),
        /** 20 ms on. */
        step: () => {
          if (!play) return;
          play.step(0.02);
          draw();
        },
      },
      dispose: () => {
        gone = true;
        unlink.forEach((end) => end());
        host.remove();
      },
    };
  });
}
