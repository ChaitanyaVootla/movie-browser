/**
 * The raven on Game of Thrones' logo: the loop, the input and the page's rules.
 *
 * Cost model: the bird is one small canvas (about 3.6 x 3.8 body lengths)
 * moved with a CSS transform and redrawn only on frames where something
 * moves: a head turn (about 150 ms), a blink, a flight (about 2.4 s). Between
 * those it sleeps: no rAF, a timer wakes it for the next glance. Nothing in
 * the frame loop or the input handlers reads layout.
 *
 * Input never blocks the page: the layer is `pointer-events: none`, listeners
 * are passive on window, and a click on a control stays the control's.
 */

import { propDpr, sizeCanvas, styleWriter } from "../kit/canvas";
import { isInteractiveTarget, pageOrigin, watchHeroLayout } from "../kit/hero-dom";
import { isTapClick, listenPassive } from "../kit/input";
import { letterTops, loadReadableCopy, readAlpha } from "../kit/logo-pixels";
import { createPropLoop } from "../kit/loop";
import { createRng, randomSeed } from "../kit/rng";

import { drawRaven, PERCHED, REACH, type RavenPose } from "./draw";
import { flightFrame, planFlight, type FlightPlan, type Pt } from "./flight";
import { aimHead, createHead, lookAt, stepHead, type HeadPose } from "./head";
import { fallbackPerches, measureRavenScene, nearestPerch, perchesFromTops, type RavenScene } from "./layout";
import type { RavenParams } from "./params";

export interface RavenParts {
  layer: HTMLElement;
  section: HTMLElement;
  /** The title's <article> (carries `data-fx-quality`). */
  article: HTMLElement | null;
  bird: HTMLCanvasElement;
  params: RavenParams;
  reducedMotion: boolean;
  seed?: number;
}

/** Development counters and shoot hooks (`window.__raven`). */
interface RavenDebug {
  frames: number;
  workMs: number;
  mode: string;
  flights: number;
  x: number;
  y: number;
  scene: () => (RavenScene & { perches: Pt[]; perch: number }) | null;
  /** Fly to perch i (or the next one). */
  fly: (i?: number) => void;
  /** Freeze the flight at a share of its length (stills). */
  flyAt: (share: number, i?: number) => void;
  look: (yaw: number, pitch?: number, tilt?: number) => void;
}

const BLINK_MS = 150;
const RUFFLE_MS = 1150;
const TURN_MS = 320;
const DUCK_MS = 750;

export function runRaven(parts: RavenParts): () => void {
  const { layer, section, article, bird, params, reducedMotion } = parts;
  const rng = createRng(parts.seed ?? randomSeed());
  const setTransform = styleWriter(bird, "transform");

  let scene: RavenScene | null = null;
  let perches: Pt[] = [];
  let perch = -1;
  let dir: 1 | -1 = 1;
  let mode: "perch" | "fly" = "perch";
  let plan: FlightPlan | null = null;
  let target = -1;
  let frozen: number | null = null;
  let pos: Pt = { x: 0, y: 0 };
  const head = createHead(PERCHED.head);
  let ctx: CanvasRenderingContext2D | null = null;
  let paintKey = "";
  let dpr = 1;
  let pageLeft = 0;
  let pageTop = 0;
  let disposed = false;
  let ready = false;
  let readable: HTMLImageElement | null | undefined;
  let readableFor = "";
  let alphaKey = "";
  let tops: Float32Array | null = null;
  // Pointer in layer px, and when it last moved.
  let px = 0;
  let py = 0;
  let movedAt = -1e9;
  let behindSince = 0;
  let lastTouch = -1e9;
  let blinkAt = -1e9;
  let ruffleAt = -1e9;
  let turnAt = -1e9;
  let turned = true;
  let duckAt = -1e9;

  const debug: RavenDebug | null =
    process.env.NODE_ENV !== "production"
      ? {
          frames: 0,
          workMs: 0,
          mode: "perch",
          flights: 0,
          x: 0,
          y: 0,
          scene: () => (scene ? { ...scene, logoImg: null, perches, perch } : null),
          fly: (i) => flyTo(i ?? (perch + 1) % Math.max(1, perches.length)),
          flyAt: (share, i) => {
            frozen = null;
            flyTo(i ?? (perch + 1) % Math.max(1, perches.length));
            frozen = share;
            render(performance.now());
          },
          look: (yaw, pitch = 0, tilt = 0) => {
            head.pose = { yaw, pitch, tilt };
            head.to = { ...head.pose };
            head.t1 = 0;
            head.holdUntil = performance.now() + 60000;
            render(performance.now());
          },
        }
      : null;
  if (debug) (window as unknown as { __raven?: RavenDebug }).__raven = debug;

  // ---- drawing -----------------------------------------------------------------------
  function paintSize(): void {
    if (!scene) return;
    dpr = propDpr(loop.level());
    const key = `${scene.unit}@${dpr}`;
    if (key === paintKey) return;
    paintKey = key;
    const S = scene.unit;
    const sized = sizeCanvas(bird, Math.ceil((REACH.left + REACH.right) * S), Math.ceil((REACH.up + REACH.down) * S), dpr);
    ctx = sized?.ctx ?? null;
    dpr = sized?.size.dpr ?? dpr;
  }

  function draw(pose: RavenPose, x: number, y: number): void {
    if (!scene || !ctx) return;
    const S = scene.unit;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, (REACH.left + REACH.right) * S, (REACH.up + REACH.down) * S);
    ctx.translate(REACH.left * S, REACH.up * S);
    ctx.scale(dir * S, S);
    drawRaven(ctx, pose);
    setTransform(`translate3d(${(x - REACH.left * S).toFixed(1)}px, ${(y - REACH.up * S).toFixed(1)}px, 0)`);
    if (debug) {
      debug.mode = mode;
      debug.x = x;
      debug.y = y;
    }
  }

  /** The head's target for the pointer, in the bird's frame. */
  function pointerLook(): HeadPose & { behind: boolean } {
    const S = scene?.unit ?? 60;
    const hx = pos.x + dir * 0.62 * S;
    const hy = pos.y - 1.05 * S;
    const dx = ((px - hx) * dir) / S;
    const dy = (py - hy) / S;
    return { ...lookAt(dx, dy), behind: dx < -1.6 };
  }

  /** Composes and draws the frame for `now`. Returns true while something is moving. */
  function render(now: number): boolean {
    if (!scene || perch < 0) return false;
    if (mode === "fly" && plan) {
      const at = frozen === null ? now : plan.t0 + frozen * (plan.crouchMs + plan.airMs + plan.settleMs);
      const f = flightFrame(plan, at);
      // In the air the head leads: forward, a touch toward us, pitched along the path.
      const k = f.phase === "crouch" ? 0.25 : 0.4;
      head.pose = {
        yaw: head.pose.yaw + (0.14 - head.pose.yaw) * k,
        pitch: head.pose.pitch + (f.lookPitch - head.pose.pitch) * k,
        tilt: head.pose.tilt * (1 - k),
      };
      pos = { x: f.x, y: f.y };
      draw({ ...f.pose, head: head.pose, blink: 0, ruffle: 0 }, f.x, f.y);
      if (f.phase === "done" && frozen === null) {
        mode = "perch";
        perch = target;
        pos = { ...perches[perch] };
        plan = null;
        head.to = { ...head.pose };
        head.t1 = now;
        head.holdUntil = now + 500;
        // It shakes its feathers down as it settles.
        ruffleAt = now - 120;
        behindSince = 0;
        // Home: one look at whoever sent it.
        movedAt = Math.max(movedAt, now - 500);
      }
      return frozen === null;
    }

    let active = false;
    const pose: RavenPose = { ...PERCHED };
    pos = { ...perches[perch] };
    let y = pos.y;

    // The pointer: look at it, in jumps with holds between.
    const watching = now - movedAt < 3200;
    if (watching) {
      const want = pointerLook();
      aimHead(head, want, now, rng(), 0.26);
      active = true;
      if (want.behind) {
        if (!behindSince) behindSince = now;
        else if (now - behindSince > 2200 && now - turnAt > 4000) {
          turnAt = now;
          turned = false;
        }
      } else behindSince = 0;
    }
    if (stepHead(head, now)) active = true;

    // A hop round to face the other way.
    const tk = (now - turnAt) / TURN_MS;
    if (tk < 1) {
      active = true;
      const up = Math.sin(Math.PI * tk);
      if (tk >= 0.5 && !turned) {
        turned = true;
        dir = dir === 1 ? -1 : 1;
        // The head keeps looking where it was looking.
        const flip = (h: HeadPose): HeadPose => ({ yaw: Math.PI - h.yaw, pitch: h.pitch, tilt: -h.tilt });
        head.pose = flip(head.pose);
        head.from = flip(head.from);
        head.to = flip(head.to);
      }
      y -= up * 0.16 * scene.unit;
      pose.crouch = tk < 0.2 ? tk * 3 : 0;
      pose.wing = 0.3 * up;
      pose.flap = 0.9;
      pose.fold = 0.9;
      pose.tailFan = 0.4 * up;
      pose.legs = 0.25 * up;
    }

    // Scrolling: it ducks and watches the page go.
    const dk = (now - duckAt) / DUCK_MS;
    if (dk < 1) {
      active = true;
      const d = Math.sin(Math.PI * Math.min(1, dk * 1.15)) * (1 - dk * 0.3);
      pose.crouch = Math.max(pose.crouch, 0.45 * d);
      pose.bodyAngle -= 0.1 * d;
      pose.tailAngle += 0.12 * d;
    }

    const bk = (now - blinkAt) / BLINK_MS;
    if (bk < 1) {
      active = true;
      pose.blink = Math.sin(Math.PI * bk);
    }
    const rk = (now - ruffleAt) / RUFFLE_MS;
    if (rk < 1) {
      active = true;
      const r = Math.sin(Math.PI * rk);
      pose.ruffle = r;
      pose.bodyAngle += 0.035 * Math.sin(rk * 44) * r;
      pose.tailFan = 0.35 * r;
      pose.wing = Math.max(pose.wing, 0.12 * r);
      pose.flap = 0.8;
      pose.fold = 1;
    }

    pose.head = head.pose;
    draw(pose, pos.x, y);
    return active;
  }

  // ---- behaviour ------------------------------------------------------------------------
  /** Something to do on its own: a glance, sometimes with a blink, a cocked head or a ruffle. */
  function idleAct(): void {
    const now = performance.now();
    if (mode !== "perch" || now - movedAt < 3200) return;
    const r = rng();
    if (r < 0.1) ruffleAt = now;
    else {
      // Mostly it watches the visitor's side of the glass; now and then it looks away.
      const yaw = r < 0.6 ? 1.1 + rng() * 0.6 : 0.1 + rng() * 0.9;
      aimHead(head, { yaw, pitch: -0.12 + (rng() - 0.5) * 0.3, tilt: rng() < 0.15 ? (rng() - 0.5) * 0.35 : 0 }, now, rng(), 0.05);
    }
    // It hardly ever blinks.
    if (rng() < 0.1) blinkAt = now + 400;
  }

  function scheduleIdle(): void {
    if (params.restless <= 0) return;
    const wait = (4200 + rng() * 5200) / params.restless;
    loop.sleepFor(wait, () => {
      idleAct();
    });
  }

  function flyTo(i: number): void {
    if (!scene || mode === "fly" || perch < 0 || i < 0 || i >= perches.length || i === perch) return;
    const now = performance.now();
    target = i;
    plan = planFlight(perches[perch], perches[i], scene.unit, scene.top, now, rng());
    dir = plan.dir;
    mode = "fly";
    frozen = null;
    turnAt = -1e9;
    if (debug) debug.flights++;
    loop.start();
  }

  // ---- layout --------------------------------------------------------------------------
  function findPerches(): void {
    if (!scene) return;
    const ink = scene.ink;
    let next: Pt[] = [];
    if (ink && readable) {
      const w = Math.max(8, Math.round(ink.width));
      const h = Math.max(8, Math.round(ink.height));
      const key = `${w}x${h}`;
      if (key !== alphaKey) {
        alphaKey = key;
        const alpha = readAlpha(readable, w, h);
        tops = alpha ? letterTops(alpha, w, h, { depth: Math.max(3, Math.round(scene.unit * 0.07)) }) : null;
      }
      if (tops) next = perchesFromTops(tops, ink, scene.unit);
    }
    if (next.length < 2 && ink) next = fallbackPerches(ink, scene.unit);
    if (next.length < 2) next = [
      { x: scene.width * 0.2, y: scene.height * 0.5 },
      { x: scene.width * 0.4, y: scene.height * 0.5 },
    ];
    const keepX = perch >= 0 && perches[perch] ? perches[perch].x : ink ? ink.left + ink.width * params.perch : next[0].x;
    perches = next;
    if (mode === "perch") {
      perch = Math.max(0, nearestPerch(perches, keepX));
      pos = { ...perches[perch] };
    } else target = Math.min(target, perches.length - 1);
  }

  function measure(): void {
    if (disposed) return;
    scene = measureRavenScene(layer, section, params);
    const page = pageOrigin(layer);
    pageLeft = page.x;
    pageTop = page.y;
    paintSize();
    const img = scene.logoImg;
    const src = img ? img.currentSrc || img.src : "";
    if (img && src && src !== readableFor) {
      readableFor = src;
      readable = undefined;
      alphaKey = "";
      void loadReadableCopy(img, "raven").then((copy) => {
        if (disposed || readableFor !== src) return;
        readable = copy;
        show();
      });
    } else if (!img && scene.ink) readable = null;
    if (readable !== undefined || !img) show();
  }

  /** The perches are known (or never will be): stand on one and appear. */
  function show(): void {
    if (!scene) return;
    findPerches();
    if (!ready) {
      ready = true;
      // Face the picture.
      dir = pos.x < scene.width * 0.55 ? 1 : -1;
      bird.dataset.on = "1";
    }
    render(performance.now());
    if (!reducedMotion && !loop.queued() && !loop.sleeping()) scheduleIdle();
  }

  // ---- the loop ------------------------------------------------------------------------
  const loop = createPropLoop({
    section,
    article,
    reducedMotion,
    ready: () => ready && !!scene,
    stats: debug,
    onLevel: (next, previous) => {
      if (next < 3 && (next >= 2) !== (previous >= 2)) {
        paintSize();
        render(performance.now());
      }
    },
    frame: (now) => {
      if (frozen !== null) return false;
      const more = render(now);
      if (!more) scheduleIdle();
      return more;
    },
  });

  // ---- input ---------------------------------------------------------------------------
  function track(clientX: number, clientY: number): void {
    px = clientX + window.scrollX - pageLeft;
    py = clientY + window.scrollY - pageTop;
    movedAt = performance.now();
    if (ready && !loop.queued()) loop.start();
  }

  function onPointerMove(e: PointerEvent): void {
    if (e.pointerType === "touch") return;
    track(e.clientX, e.clientY);
  }

  function onTouch(e: TouchEvent): void {
    const t = e.touches[0];
    if (!t) return;
    if (e.type === "touchstart") lastTouch = performance.now();
    track(t.clientX, t.clientY);
  }

  function send(clientX: number, clientY: number, to: EventTarget | null): void {
    if (!scene || !ready || mode === "fly" || !loop.running()) return;
    if (isInteractiveTarget(to)) return;
    const x = clientX + window.scrollX - pageLeft;
    const y = clientY + window.scrollY - pageTop;
    if (y < 0 || y > scene.height || x < 0 || x > scene.width) return;
    // To the letter nearest the click; if that is where it stands, to any other.
    let i = nearestPerch(perches, x, perches[perch], scene.unit * 1.5);
    if (i < 0) i = nearestPerch(perches, x, perches[perch], 1);
    flyTo(i);
  }

  function onPointerDown(e: PointerEvent): void {
    if (e.pointerType === "touch" || e.button !== 0) return;
    send(e.clientX, e.clientY, e.target);
  }

  function onClick(e: MouseEvent): void {
    if (!isTapClick(lastTouch, performance.now())) return;
    send(e.clientX, e.clientY, e.target);
  }

  let lastScrollY = window.scrollY;
  function onScroll(): void {
    const y = window.scrollY;
    const d = y - lastScrollY;
    lastScrollY = y;
    const now = performance.now();
    if (!ready || mode === "fly" || Math.abs(d) < 4 || now - duckAt < DUCK_MS) return;
    duckAt = now;
    // Watch the page go: down past its feet.
    aimHead(head, { yaw: 0.5, pitch: d > 0 ? -0.5 : 0.35, tilt: 0 }, now, rng(), 0.05);
    if (!loop.queued()) loop.start();
  }

  // ---- lifecycle -----------------------------------------------------------------------
  const unwatch = watchHeroLayout(section, measure);
  measure();
  const unlisten = reducedMotion
    ? () => undefined
    : listenPassive({
        pointermove: onPointerMove,
        pointerdown: onPointerDown,
        click: onClick,
        touchstart: onTouch,
        touchmove: onTouch,
        scroll: onScroll,
      });

  return () => {
    disposed = true;
    loop.dispose();
    unwatch();
    unlisten();
    if (debug) delete (window as unknown as { __raven?: RavenDebug }).__raven;
  };
}
