/** The runner: measures the hero, hands the visitor's hand to the play, draws when something moved. */
import { backdropPoint, clamp, createRng, heroLogoElement, loadReadableCopy, measureBackdrop, randomSeed, rectContains, relRect, runProp, sizeGlCanvas, smoothstep, styleWriter, type Point, type Rect } from "../kit";
import { onBox } from "./case-pose";
import { HALF, RIM } from "./case-shape";
import { layScraps, SCRAP_FLOATS, SCRAPS } from "./debris";
import { measureVeil } from "./hero-veil";
import { layOut, type HeroScene } from "./layout";
import { createHole, cutLetter, LETTER } from "./loot";
import { cutNewt, FACE, STILL } from "./newt";
import { BONE } from "./niffler-bones";
import { carry } from "./niffler-pose";
import type { BeastCaseParams } from "./params";
import { createPlay } from "./play";
import { createStage, type LetterDraw, type NifflerDraw, type Stage, type StageFrame } from "./stage-gl";
import { dot, type V3 } from "./vec";
import { CASE_TILT, onLayer, seen } from "./view";
import { FEATHER_FLOATS, FEATHERS, layFeathers } from "./wings";

export interface BeastCaseParts {
  layer: HTMLElement;
  /** Class names of the canvas behind the words and of the gold on the letters. */
  styles: { stage: string; glow: string };
  params: BeastCaseParams;
}
const NOWHERE: Rect = { left: -999, top: -999, width: 1, height: 1 };
/** Any colour the page uses, as shares of the screen's light. */
function readColour(el: HTMLElement, name: string): V3 {
  el.style.color = `var(${name})`;
  const c = document.createElement("canvas");
  c.width = c.height = 1;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  if (!ctx) return [0, 0, 0];
  ctx.fillStyle = getComputedStyle(el).color;
  ctx.fillRect(0, 0, 1, 1);
  const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
  return [r / 255, g / 255, b / 255];
}
const part = (tag: "canvas" | "div", name: string): HTMLElement => {
  const el = document.createElement(tag);
  el.className = name;
  el.setAttribute("aria-hidden", "true");
  return el;
};

export function runBeastCase({ layer, styles, params }: BeastCaseParts): () => void {
  return runProp<HeroScene>(layer, (api) => {
    const canvas = part("canvas", styles.stage) as HTMLCanvasElement;
    const glow = part("div", styles.glow);
    const shine = styleWriter(glow, "opacity");
    shine("0");
    const play = createPlay(createRng(randomSeed()));
    const feathers = new Float32Array(FEATHERS * FEATHER_FLOATS);
    const scraps = new Float32Array(SCRAPS * SCRAP_FLOATS);
    let stage: Stage | null = null;
    let px = 1;
    let base: V3 = [0.05, 0.04, 0.03];
    let still: HTMLImageElement | null = null;
    let logo: HTMLImageElement | null = null;
    let hole: ReturnType<typeof createHole> | null = null;
    let letterFor = "";
    let hasLetter = false;
    let lit = false;
    let shown = 0;
    let stillFor = "";
    let shudder = "";
    let rehearsing = false;
    let owed = 0;
    let glowDue = true;
    let glowUntil = 0;
    let first = params.first > 0 ? -1 : Infinity;
    let begun = false;
    let press: { x: number; y: number; lid: number; pulling: boolean } | null = null;
    let gone = false;

    /** The logo's own letter, once it can be read; without it nothing is stolen. */
    const readLetter = (img: HTMLImageElement) => {
      const src = img.currentSrc || img.src;
      if (src === letterFor) return;
      letterFor = src;
      hasLetter = lit = false;
      void loadReadableCopy(img, "beast-case").then((copy) => {
        if (gone || !copy || !stage || letterFor !== src) return;
        // A mask is fetched with CORS: the page's own copy may not do, this one does.
        glow.style.maskImage = `url("${copy.src}")`;
        lit = true;
        if (!src.includes(LETTER.logo)) return;
        stage.setLetter(cutLetter(copy));
        hasLetter = true;
        const s = api.scene();
        if (s?.title) s.title.steal = true;
        api.wake();
      });
    };
    const readStill = (img: HTMLImageElement) => {
      const src = img.currentSrc || img.src;
      if (src === stillFor || !src.includes(STILL.name)) return;
      stillFor = src;
      void loadReadableCopy(img, "beast-case").then((copy) => {
        if (gone || !copy) return;
        // Cutting him out takes a few frames' time: not while the page is still settling.
        window.setTimeout(() => {
          const cut = gone ? null : cutNewt(copy, 1280, 720);
          if (!cut) return;
          stage?.setStill(cut);
          api.wake();
        }, 400);
      });
    };

    const letter = (s: HeroScene): LetterDraw | null => {
      const l = play.loot;
      const t = s.title;
      if (!t || !hasLetter || (l.state === "home" && l.glint < 0.01 && Math.abs(l.wobble.x) < 0.002)) return null;
      const held = l.state === "held" || l.state === "pocket";
      const z = held ? seen(carry(play.bones, BONE.chest, [13, -1, 0], play.beast.size), play.beastFoot(), play.beastTilt())[2] : 0;
      return { at: [l.x, l.y, (t.letter.width / 2) * l.size, (t.letter.height / 2) * l.size], how: [l.turn, l.seen, l.glint, l.state === "flying" ? -0.9 : -z / 1400] };
    };
    const draw = (s: HeroScene, now: number) => {
      const { body, box, beast, wings, loot } = play;
      const c = onLayer(onBox(box, [0, 1.3, 0.4]), s.foot, CASE_TILT, s.lens);
      const pour = Math.max(smoothstep(0.12, 1.15, body.lid), wings.rise * 0.85) * (1 - 0.4 * play.storm);
      const flicker = 1 + 0.05 * Math.sin(now * 7.3) + 0.04 * Math.sin(now * 11.9);
      const piece = letter(s);
      hole?.set(piece !== null);
      const root = onBox(box, [0, RIM, -0.4]);
      const above = onLayer(root, s.foot, CASE_TILT, s.lens);
      const count = layFeathers(wings, { root, unit: s.unit, left: above.x + 14, right: s.width - above.x + 14, up: above.y - 8 }, feathers);
      const p = s.picture;
      const inside = !play.out;
      const front: V3 = [box.turn[6], box.turn[7], box.turn[8]];
      const him: NifflerDraw = {
        rows: play.bones.rows, foot: play.beastFoot(), tilt: play.beastTilt(), rim: inside ? [onBox(box, [0, RIM, HALF.z])[1], onBox(box, [0, 0.1, 0])[1]] : null,
        wall: [...front, dot(front, onBox(box, [0, RIM, HALF.z]))],
        key: [0.75, 0.45, 0.2], wild: Math.min(1, play.gust + beast.shiver * 0.25), air: [-play.gust * 0.6, 0],
      };
      const f: StageFrame = {
        win: { left: 0, top: 0, width: s.width, height: s.height }, px, lens: s.lens, unit: s.unit, time: now % 600,
        goldAt: onBox(box, [0, 0.9, 0]), gold: Math.min(1.6, 0.75 + body.lid * 1.2) * flicker, leak: Math.min(1, body.lid * 7), day: 1, storm: play.storm, flash: play.flash,
        box: { rows: box.rows, foot: s.foot, tilt: CASE_TILT, open: Math.min(1, body.lid / 1.2), turn: [Math.cos(play.body.yaw.x - 0.36), Math.sin(play.body.yaw.x - 0.36)], up: (body.up + body.lift) / s.unit },
        niffler: inside && beast.now.y.x < -52 ? null : him,
        street: {
          picture: p ?? s.shown, veil: [s.veil.left, s.veil.bottom, s.veil.lift, 0], base, source: [c.x, c.y, s.unit * 17, pour * flicker],
          fan: [smoothstep(0.2, 1.3, body.lid), -0.34], shade: Math.max(0, -wings.beat) * wings.open * 0.16,
          calm: s.ink ?? NOWHERE, words: s.column ?? NOWHERE,
          mouth: [root[0], root[1], s.unit * (5 + 200 * (1 - smoothstep(0.25, 0.7, wings.open))), 0],
          head: p ? [p.left + FACE.u * p.width, p.top + FACE.v * p.height, FACE.r * p.width * 1.4, 1] : [0, 0, 1, 0],
        },
        feathers: { rows: feathers, count },
        scraps: { rows: scraps, count: layScraps(play.scraps, scraps) },
        letter: piece,
      };
      if (stage?.rehearse({ ...f, niffler: f.niffler ?? him })) rehearsing = true;
      stage?.draw(f);
      // It comes and goes softly: the letter may snap home in the middle of the light.
      const wants = lit && loot.state === "home" ? Math.min(1, pour * 0.9) * (1 - 0.35 * play.storm) : 0;
      shown = loot.state === "home" ? shown + (wants - shown) * 0.22 : 0;
      shine(shown < 0.004 ? (now < glowUntil ? "0.004" : "0") : shown.toFixed(3));
      const to = play.shudder > 0.05 ? `${(Math.sin(now * 71) * play.shudder * 0.5).toFixed(1)}px ${(Math.sin(now * 93) * play.shudder).toFixed(1)}px` : "";
      if (to !== shudder && logo) logo.style.translate = shudder = to;
    };
    const inCase = (x: number, y: number): boolean => {
      const s = api.scene();
      if (!s) return false;
      const m = s.phone ? 14 : 8;
      const high = Math.max(0, play.body.lid - 0.1) * s.unit * 4;
      return rectContains({ left: s.body.left - m, top: s.body.top - m - high, width: s.body.width + 2 * m, height: s.body.height + 2 * m + high }, x, y);
    };
    const onBeast = (x: number, y: number): boolean => {
      const s = api.scene();
      if (!s || !play.out) return false;
      const c = onLayer(play.bones.at[BONE.loin], play.beastFoot(), play.beastTilt(), s.lens);
      return Math.hypot(x - c.x, y - c.y) < 52 * play.beast.size + 12;
    };
    const mine = (x: number, y: number) => inCase(x, y) || onBeast(x, y);
    const begin = () => {
      begun = true;
      first = Infinity;
      if (play.nextRest === 0) play.nextRest = play.time + 4;
    };

    return {
      id: "beast-case",
      place: (ledge, section, origin) => {
        const content = section.querySelector<HTMLElement>("[data-hero-content]");
        const at = measureBackdrop(section, origin);
        let scene: HeroScene | null = null;
        if (content && at) {
          if (canvas.parentElement !== content) content.append(canvas, glow);
          const [a, b] = [backdropPoint(at, 0, 0), backdropPoint(at, 1, 1)];
          const picture: Rect = { left: a.x, top: a.y, width: b.x - a.x, height: b.y - a.y };
          const words = Array.from(section.querySelectorAll("blockquote, [data-testid='ratings-bar'], [data-title-cta], [data-testid='hero-logo'] img"))
            .map((el) => relRect(el.getBoundingClientRect(), origin))
            .filter((r) => r.width > 8 && r.height > 8);
          const el = heroLogoElement(section);
          logo = el instanceof HTMLImageElement ? el : null;
          if (logo) hole ??= createHole(logo);
          scene = layOut(ledge, picture, at.rect, words, measureVeil(section, picture, at.rect, ledge.phone), params.size, hasLetter);
          const c = content.getBoundingClientRect();
          canvas.style.left = `${origin.left - c.left}px`;
          canvas.style.top = `${origin.top - c.top}px`;
          if (scene?.ink && logo) {
            const { ink } = scene;
            Object.assign(glow.style, { left: `${ink.left + origin.left - c.left}px`, top: `${ink.top + origin.top - c.top}px`, width: `${ink.width}px`, height: `${ink.height}px` });
          }
          still = at.img;
          base = readColour(canvas, "--background");
        }
        canvas.style.visibility = glow.style.visibility = scene ? "visible" : "hidden";
        return scene;
      },
      paint: (s, ratio) => {
        stage ??= createStage(canvas, s.phone ? Math.round(params.hairs / 2) : params.hairs, () => {
          const now = api.scene();
          if (now && api.reducedMotion) play.settle(now);
          if (now) draw(now, performance.now() / 1000);
          if (first < 0) first = performance.now() / 1000 + params.first;
          api.wake();
        });
        px = sizeGlCanvas(canvas, s.width, s.height, ratio, 2_400_000);
        if (still) readStill(still);
        if (logo) readLetter(logo);
      },
      still: (s) => {
        play.settle(s);
        draw(s, 0);
      },
      frame: (ms, dt) => {
        const s = api.scene();
        if (!s) return false;
        const now = ms / 1000;
        if (first > 0 && now >= first) {
          first = Infinity;
          if (!begun) play.first();
          begun = true;
        }
        // The small stir at rest needs no more than some seventy pictures a second, however fast the screen is.
        owed += dt;
        if (play.resting && owed < 0.0125 && !play.held) return true;
        play.step(s, Math.min(owed, 0.05), now);
        owed = 0;
        rehearsing = false;
        draw(s, now);
        if (play.stirs()) return true;
        if (glowDue && lit && !rehearsing) {
          // The first gold and the first hole cost the browser a tenth of a second each: spent here, unseen.
          glowDue = false;
          glowUntil = now + 0.15;
          if (hasLetter) hole?.rehearse();
          rehearsing = true;
          draw(s, now);
          api.wakeIn(170);
          return false;
        }
        if (rehearsing) {
          api.wakeIn(70);
          return false;
        }
        const next = Math.min(first > 0 ? first : Infinity, play.nextRest > 0 ? play.nextRest : Infinity);
        if (Number.isFinite(next)) api.wakeIn(Math.max(40, (next - now) * 1000 + 5));
        return false;
      },
      box: () => api.scene()?.body ?? null,
      cursor: (x, y) => (press?.pulling ? "grab" : mine(x, y) ? "pointer" : null),
      onPress: (x, y) => {
        if (!mine(x, y)) return false;
        press = { x, y, lid: play.body.lid, pulling: false };
        return true;
      },
      onDrag: (p) => {
        const s = api.scene();
        if (!press || !s) return;
        const [dx, dy] = [p.x - press.x, press.y - p.y];
        // Up opens it; on a phone up and down belong to the page, so sideways opens it as well.
        const way = Math.max(dy, 0) + Math.abs(dx) * 0.75;
        if (!press.pulling) {
          if (way < 9) return;
          if (!play.grab()) {
            press = null;
            return;
          }
          begin();
          press.pulling = true;
        }
        play.pull(clamp(press.lid + (way - 6) / (s.unit * 5.2), 0, 1.75));
      },
      onRelease: () => {
        if (press?.pulling) play.letDown();
        press = null;
      },
      onClick: (x, y) => {
        if (!mine(x, y)) return false;
        begin();
        play.press();
        return true;
      },
      onPointer: () => false,
      onScroll: () => {
        if (first > 0 && !begun) begin();
        return false;
      },
      clickAt: (): Point | null => {
        const s = api.scene();
        return s && { x: s.body.left + s.body.width * 0.72, y: s.body.top + s.body.height * 0.72 };
      },
      force: Object.fromEntries(
        Object.entries(play.force).map(([k, run]) => [
          k,
          () => {
            begin();
            run();
            api.wake();
          },
        ])
      ),
      dispose: () => {
        gone = true;
        hole?.set(false);
        if (logo) logo.style.translate = "";
        stage?.dispose();
        canvas.remove();
        glow.remove();
      },
    };
  });
}
