/**
 * Batman Begins: the photo's own swarm, awake. Bats peel off his cape, cross the dark and hang under the title. They drop
 * and follow the hand; held, they gather round it in a turning ball (his cape thins out as they come); thrown, they burst.
 * A click is the cave: the whole cape leaves, circles over the title against the burning sky, and comes back to close on
 * him. The next one is the rush: it gathers far off behind him and comes at the lens.
 */
import { clamp, createRng, loadReadableCopy, randomSeed, readAlpha, runProp, smoothstep, type PointerSample, type PropApi, type Rect } from "../kit";
import { CUT_H, CUT_W, cutCape, type Cut } from "./cape";
import { createFlock, type Flock } from "./flock";
import { createSwarmGl, STRIDE, type Shot, type SwarmGl, type Vec4 } from "./gl-swarm";
import { buildMesh, type BatMesh } from "./mesh";
import { paintBat } from "./paint";
import type { BatSwarmParams } from "./params";
import { ceilingHolds, findHolds, plainHolds, type Hold } from "./perch";
import { preparePhoto, type Prepared } from "./photo";
import { GAP, PAINTED, SKY } from "./picture";
import { RUSH, rushDark, rushOpen } from "./rush";
import { around, measureScene, overHim, paintMask, type Scene } from "./stage";
import { SHOW, type Hand, type World } from "./world";

const MAX_BATS = 1600;
const MAX_PIXELS = 1_900_000;
/** The page's ground under the photo (palette base). */
const BASE = [0.024, 0.012, 0.008] as const;
const INVITE_MS = 2300;
const HOLD_MS = 170;
/** How long the sky lights up where they burst. */
const FLASH_S = 1.6;
/** Left of this share of the picture there is only sky. */
const FACE_FROM = 0.36;

interface Parts {
  layer: HTMLElement;
  canvas: HTMLCanvasElement;
  params: BatSwarmParams;
}

export function runBatSwarm({ layer, canvas, params }: Parts): () => void {
  return runProp<Scene>(layer, (api) => createProp(api, layer, canvas, params));
}

function createProp(api: PropApi<Scene>, layer: HTMLElement, canvas: HTMLCanvasElement, params: BatSwarmParams) {
  const rng = createRng(api.reducedMotion ? 1939 : randomSeed());
  let gone = false;
  let mesh: BatMesh | null = null;
  let gl: SwarmGl | null = null;
  let photo: Prepared | null = null;
  let cut: Cut | null = null;
  let letters: HTMLImageElement | null = null;
  let loaded = false;
  let flock: Flock | null = null;
  let scene: Scene | null = null;
  let bats = new Float32Array(0);
  let fadedIn = false;
  let last = 0;
  let half = false;
  let level = { flare: 0, glow: 0, dark: 0, open: 1 };
  let caveAt = -99;
  let caves = 0;
  let played = false;
  let nextAt = 0;
  let pressed: { x: number; y: number; at: number } | null = null;
  let holding = false;
  let heldUntil = -9999;
  let bornAt = 0;
  let ratio = 1;
  let glowAt = { x: 0, y: 0 };
  const mask = document.createElement("canvas");

  // Heavy one-off work goes in slices, after the page has painted. The photo first, WebGL last: asked while the page's
  // own pictures are still on their way to the GPU, a new context waits for them and holds up everything (0.3-0.6 s).
  const later = (fn: () => void, ms: number) => window.setTimeout(() => !gone && fn(), ms);
  const timers = [
    later(() => {
      mesh = buildMesh();
      void load();
    }, 60),
  ];
  /** Runs one-off work a slice at a time, so the page stays smooth. */
  const sliced = <T>(work: Generator<undefined, T>): Promise<T | null> =>
    new Promise((resolve) => {
      const next = () => {
        const step = work.next();
        if (step.done) resolve(step.value);
        else timers.push(later(next, 8));
      };
      next();
    });
  function startGl(): void {
    if (!mesh) return;
    const paint = document.createElement("canvas");
    if (!paintBat(paint)) return;
    gl = createSwarmGl(canvas, mesh, paint, MAX_BATS, settle);
  }
  async function load(): Promise<void> {
    const section = layer.closest("section");
    const back = section?.querySelector<HTMLImageElement>("img[data-hero-backdrop]");
    const logo = section?.querySelector<HTMLImageElement>("[data-testid='hero-logo'] img");
    // A small copy is enough: the sky is soft and his outline is plain.
    const small = back ? new Image() : null;
    if (small && back) {
      small.crossOrigin = "anonymous";
      small.src = (back.currentSrc || back.src).replace(/\/t\/p\/(?:w\d+|original)\//, "/t/p/w780/");
    }
    const [picture, word] = await Promise.all([small ? loadReadableCopy(small, "bat-swarm") : null, logo ? loadReadableCopy(logo, "bat-swarm") : null]);
    if (gone) return;
    letters = word;
    if (picture) photo = await sliced(preparePhoto(picture));
    if (gone) return;
    cut = await sliced(cutCape(isPhoneLike() ? Math.round(params.swarm * 0.72) : params.swarm, photo?.holes ?? null));
    loaded = true;
    timers.push(later(startGl, 16));
  }
  const isPhoneLike = () => (api.scene()?.width ?? window.innerWidth) < 768;

  /** Everything is there: make the flock for this layout and show it. */
  function settle(): void {
    const s = api.scene();
    if (!s || !gl?.ready || !loaded || !mesh || !cut) return;
    scene = s;
    gl.resize(s.width, s.height, ratio);
    const p = s.picture;
    const k = clamp(p.width / 960, 0.5, 1.25);
    const holds = findRoost(s, k);
    const world: World = {
      width: s.width,
      height: s.height,
      phone: s.phone,
      eye: [s.title.left + s.title.width * 0.5 + s.width * 0.1, s.height * 0.5, 1000],
      k,
      title: s.title,
      painted: PAINTED.map((b) => ({ x: p.left + b.u * p.width, y: p.top + b.v * p.height, size: b.span * p.width * 0.94, nose: b.nose })),
      pieces: cut.pieces.map((b) => ({ x: p.left + b.u * p.width, y: p.top + b.v * p.height, size: clamp(b.span * p.width * params.size, 13, 60), leaves: b.leaves })),
      holds,
      roost: Math.min(params.roost, Math.max(0, holds.length - (holds.length > 3 ? 1 : 0))),
      words: s.words.some((r) => r.top > s.title.top) ? around(s.words.filter((r) => r.top > s.title.top)) : null,
      controls: s.controls,
      rush: {
        sky: [p.left + SKY[0] * p.width, p.top + SKY[1] * p.height],
        gap: gapAt(s),
        tube: Math.hypot(s.width, s.height) * 0.135,
        ball: p.width * 0.075,
      },
    };
    flock = createFlock(world, Math.floor(rng() * 1e9));
    bats = new Float32Array(flock.capacity * STRIDE);
    gl.stage({ width: s.width, height: s.height, picture: p, fade: s.fade, words: wordsBox(s), base: BASE, eye: world.eye });
    gl.sky(photo?.sky ?? plainSky());
    if (photo) gl.behind(photo.behind);
    gl.cape(cut.pixels, CUT_W, CUT_H);
    if (paintMask(mask, s, photo?.body ?? null, letters)) gl.mask(mask);
    const now = performance.now();
    if (!nextAt) {
      bornAt = now / 1000;
      nextAt = bornAt + INVITE_MS / 1000;
    }
    if (api.reducedMotion) {
      // Composed: some hang, some are on their way.
      flock.peel(0, 9, false);
      for (let i = 0; i < 26; i++) flock.step(i / 24, 1 / 24);
      flock.clear([...s.words, s.title], s.phone ? 16 : 30);
    }
    draw(now, true);
    if (!fadedIn) {
      fadedIn = true;
      canvas.style.opacity = "1";
      if (!api.reducedMotion) canvas.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 420, easing: "ease-out" });
    }
    api.wake();
  }

  function findRoost(s: Scene, k: number): Hold[] {
    // On a phone the words follow too close: whoever hangs there would only be a smudge.
    if (s.phone) return ceilingHolds(s.width, s.width * FACE_FROM);
    const length = 60 * Math.max(0.8, Math.min(1.15, k)) * params.size;
    const o = { length, least: length * 0.66, below: Math.max(0, s.below + 3), apart: length * 1.1, count: params.roost + 1 };
    const { width, height, left, top } = s.title;
    const alpha = letters && s.hasLetters ? readAlpha(letters, width, height) : null;
    const found = alpha ? findHolds(alpha, width, height, o) : [];
    return (found.length ? found : plainHolds(width, height, o)).map((h) => ({ ...h, x: h.x + left, y: h.y + top }));
  }

  function draw(now: number, still = false): void {
    if (!gl?.ready || !flock || !scene) return;
    const t = now / 1000;
    const { shadows, sharp, near } = flock.fill(bats);
    const away = PAINTED.map((_, i) => flock?.away(i) ?? 0);
    const since = t - flock.flash.at;
    const burst = since < FLASH_S ? (1 - since / FLASH_S) ** 1.7 * smoothstep(0, 0.05, since) : 0;
    const flicker = 1 + 0.05 * Math.sin(t * 31) + 0.04 * Math.sin(t * 17.3);
    const s = scene;
    const flare: Vec4 = level.flare > 0.004 ? [s.phone ? s.width * 0.26 : s.title.left + s.title.width * 0.55, s.title.top - s.height * 0.22, Math.max(s.width * 0.58, 330), level.flare * flicker] : [flock.flash.x, flock.flash.y, s.phone ? 190 : 380, burst * 0.95];
    const shot: Shot = {
      bats,
      shadows,
      sharp,
      near,
      shutter: still || !flock.flying() ? 0 : 0.011,
      flare,
      glow: [glowAt.x, glowAt.y, s.phone ? 120 : 210, level.glow],
      dark: [gapAt(s)[0], gapAt(s)[1], (s.phone ? 52 : clamp(s.picture.width * 0.125, 80, 150)) * level.open, level.dark * 0.92],
      away,
      gone: flock.cape.gone,
      whole: flock.cape.whole,
      time: t,
    };
    gl.draw(shot);
  }

  /** The hand as the swarm sees it: while it is over the ratings or the buttons they wait beside them. */
  const handOf = (p: PointerSample): Hand => {
    const c = scene?.controls;
    let { x, y } = p;
    if (c && scene?.phone) y = Math.min(y, c.top - 60);
    else if (c && y > c.top - 40) x = Math.max(x, c.left + c.width + 110);
    return { x, y, vx: x === p.x ? p.vx : 0, vy: y === p.y ? p.vy : 0, behind: !!scene && overHim(scene.picture, x, y) };
  };
  const inHero = (x: number, y: number) => !!scene && x > 0 && y > 0 && x < scene.width && y < scene.height;
  const onWords = (x: number, y: number) => !!scene && scene.words.some((r: Rect) => x > r.left - 6 && x < r.left + r.width + 6 && y > r.top - 4 && y < r.top + r.height + 4);

  function startBall(now: number): void {
    const p = api.pointer();
    if (!flock || !p) return;
    holding = true;
    played = true;
    flock.gather(handOf(p), now / 1000);
  }
  function cave(now: number): boolean {
    if (!flock) return false;
    const p = api.pointer();
    if (flock.cave(now / 1000, caves % 2 === 1)) {
      caveAt = now / 1000;
      caves++;
    } else if (p) flock.scatter(p.x, p.y);
    played = true;
    return true;
  }

  return {
    id: "bat-swarm",
    place: measureScene,
    paint: (s: Scene, dpr: number) => {
      // Thin wings need more than one pixel per px, also on a plain screen.
      ratio = Math.min(Math.max(dpr, 1.5), Math.sqrt(MAX_PIXELS / (s.width * s.height)));
      settle();
    },
    still: () => undefined,
    frame: (now: number): boolean => {
      if (!flock || !scene) return false;
      const t = now / 1000;
      const quiet = !holding && !flock.playing() && flock.followers === 0 && level.flare < 0.01;
      // Nobody is playing: every other frame will do, blurred like film.
      half = !half;
      if (quiet && half) return true;
      const dt = clamp(t - last, 0.001, 0.05);
      last = t;
      if (pressed && !holding && now - pressed.at > HOLD_MS) startBall(now);
      if (t > nextAt && quiet) {
        // A flight takes 5 to 8 s: counted from its start, this leaves a real rest after most of them.
        nextAt = t + 7 + rng() * 5;
        const roll = rng();
        if (!played && caves === 0 && t - bornAt < 6) {
          flock.peel(t, scene.phone ? 9 : 12, true);
          nextAt = t + 14;
        } else if (roll < 0.45) flock.fidget(t);
        else flock.peel(t, roll < 0.8 ? 1 : 2, roll > 0.7);
      }
      const busy = flock.step(t, dt);
      const since = t - caveAt;
      const rush = caves > 0 && caves % 2 === 0;
      // The rush begins in the photo's own light; the rest of the sky catches fire as they come.
      const end = rush ? RUSH.back + 0.35 : SHOW.back + 0.5;
      const flare = (rush ? smoothstep(1.2, 2.5, since) : smoothstep(0, 0.28, since)) * (1 - smoothstep(end, end + 1.3, since));
      const follow = flock.followers;
      const e = 1 - Math.exp(-dt * 6);
      level = { flare, dark: rush ? rushDark(since) : 0, open: rushOpen(since), glow: level.glow + ((follow ? clamp(0.25 + follow / 60, 0, 0.85) : 0) - level.glow) * e };
      if (follow) {
        // The first ones drop out of the roost: it starts where they are.
        const q = level.glow < 0.03 ? 1 : 1 - Math.exp(-dt * 9);
        glowAt = { x: glowAt.x + (flock.middle.x - glowAt.x) * q, y: glowAt.y + (flock.middle.y - glowAt.y) * q };
      }
      draw(now);
      if (busy || pressed || level.glow > 0.01 || flare > 0.004 || t - flock.flash.at < FLASH_S) return true;
      api.wakeIn(Math.max(60, (nextAt - t) * 1000));
      return false;
    },
    box: () => scene && { left: scene.title.left, top: scene.title.top, width: scene.title.width, height: scene.title.height + Math.min(scene.below, 40) },
    clickAt: () => scene && (scene.phone ? { x: scene.width * 0.24, y: scene.height * 0.16 } : { x: scene.width * 0.3, y: scene.height * 0.3 }),
    cursor: (x: number, y: number) => (flock && inHero(x, y) && !onWords(x, y) ? ("grab" as const) : null),
    onPointer: (p: PointerSample) => {
      if (!flock || !scene || !inHero(p.x, p.y)) {
        flock?.leave();
        return false;
      }
      if (pressed && !holding && Math.hypot(p.x - pressed.x, p.y - pressed.y) > 9) startBall(performance.now());
      return flock.lead(handOf(p), performance.now() / 1000, scene.phone ? 12 : 26, scene.phone ? 90 : 150);
    },
    onPress: (x: number, y: number) => {
      if (!flock || !inHero(x, y) || onWords(x, y)) return false;
      pressed = { x, y, at: performance.now() };
      return true;
    },
    onDrag: (p: PointerSample) => {
      flock?.lead(handOf(p), performance.now() / 1000, 0, 0);
    },
    onRelease: (p: PointerSample | null) => {
      const now = performance.now();
      if (holding && flock) {
        const at = p ?? { x: glowAt.x, y: glowAt.y, vx: 0, vy: 0, movedAt: now };
        // A hand that stopped before it let go throws nothing.
        const still = now - at.movedAt > 90;
        flock.burst(handOf(still ? { ...at, vx: 0, vy: 0 } : at), now / 1000);
        heldUntil = now;
      }
      pressed = null;
      holding = false;
    },
    onClick: (x: number, y: number) => {
      const now = performance.now();
      if (!inHero(x, y) || onWords(x, y) || now - heldUntil < 400) return false;
      return cave(now);
    },
    force: { cave: () => cave(performance.now()) },
    maxDpr: 2,
    dispose: () => {
      gone = true;
      timers.forEach((id) => window.clearTimeout(id));
      gl?.dispose();
    },
  };
}

/** What the wings leave open for a moment: his face, and the burning sky in front of it. */
const gapAt = (s: Scene): readonly [number, number] => [s.picture.left + GAP[0] * s.picture.width, s.picture.top + GAP[1] * s.picture.height];

/** The words and buttons under the title as one box. */
function wordsBox(s: Scene): Vec4 {
  const under = s.words.filter((r) => r.top > s.title.top);
  if (!under.length) return [-999, -999, -900, -900];
  const b = around(under);
  return [b.left, b.top, b.left + b.width, b.top + b.height];
}

/** When the photo cannot be read: its colours, burning low and dark on top. */
function plainSky(): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 36;
  const ctx = c.getContext("2d");
  if (!ctx) return c;
  const g = ctx.createLinearGradient(0, 0, 0, 36);
  g.addColorStop(0, "rgb(74 42 26)");
  g.addColorStop(0.55, "rgb(120 66 34)");
  g.addColorStop(0.8, "rgb(196 128 62)");
  g.addColorStop(1, "rgb(150 88 44)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 36);
  return c;
}
