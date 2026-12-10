/**
 * Quill's mixtape over the Guardians hero: the DOM, the loop, the input and
 * the page's rules (pause off screen and in hidden tabs, the frame-time
 * governor, reduced motion).
 *
 * Cost model: the cassette is a CSS 3D box whose parts are painted ONCE (face,
 * glass, edges, two hub sprites each sharp and blurred). The zero-g float is a
 * looping Web Animation, and at steady play the reels are too, so at rest the
 * compositor runs it all and the frame loop is stopped (a 2 s timer advances the
 * tape and repaints the small pack canvas when it has visibly changed). The
 * loop runs only while something reacts: the pointer's tilt, a scroll wind, a
 * play/pause jolt. Nothing in the loop or the input handlers reads layout.
 *
 * Input never blocks the page: the layer is `pointer-events: none`, every
 * listener is passive on window, nothing calls preventDefault, and a click on
 * a control stays the control's.
 */

import { HUB_BOX, INTERIOR, WINDOW, paintFace, paintGlass, paintHub, paintInterior } from "./draw";
import { ASPECT, measureMixtape, type MixtapePlace } from "./layout";
import {
  FLOAT_PERIOD_S,
  POP_MS,
  REST_TILT,
  createTilt,
  floatPose,
  flashEnvelope,
  kickTilt,
  popEnvelope,
  stepTilt,
  tiltSettled,
  tiltTarget,
} from "./motion";
import type { MixtapeParams } from "./params";
import {
  HUB_LEFT,
  HUB_RIGHT,
  V_PLAY,
  createTransport,
  packRadius,
  reelOmega,
  reelTurnsPerSecond,
  scrollWind,
  settleTransport,
  stepTransport,
  tapeSpeed,
  togglePlay,
  transportSettled,
} from "./reels";
import styles from "./mixtape.module.css";

export interface MixtapeParts {
  layer: HTMLElement;
  section: HTMLElement;
  /** The title's <article> (carries `data-fx-quality`). */
  article: HTMLElement | null;
  params: MixtapeParams;
  reducedMotion: boolean;
  startPaused?: boolean;
}

/** Development counters for the perf and render checks (`window.__mixtape`). */
interface MixtapeDebug {
  frames: number;
  workMs: number;
  mode: string;
  p: number;
  playing: boolean;
  speed: number;
  width: number;
  cx: number;
  cy: number;
  toggle: () => void;
  setP: (p: number) => void;
}

/** The real soundtrack album, "Guardians of the Galaxy: Awesome Mix Vol. 1" (Hollywood Records), on Spotify. */
/** The owner's pick (Dec 10): a YouTube playlist of Awesome Mix Vol. 1. */
export const ALBUM_URL = "https://www.youtube.com/watch?v=NrI-UBIB8Jk&list=PLpRjkOHBe_TgmznCle__jWDhoV4aFgCjw";

const INTERACTIVE =
  "a, button, input, select, textarea, label, summary, [role='button'], [role='link'], [role='tab'], [contenteditable='true']";
const CHEAP_FRAME_MS = 1000 / 30;
const DEG = 180 / Math.PI;

function quality(article: HTMLElement | null): number {
  const raw = article?.dataset.fxQuality ?? document.documentElement.dataset.fxQuality;
  const n = raw ? Number(raw) : 0;
  return Number.isFinite(n) ? n : 0;
}

function smoothstep(a: number, b: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

function make<K extends keyof HTMLElementTagNameMap>(tag: K, cls: string[], parent: HTMLElement): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  el.className = cls.filter(Boolean).join(" ");
  parent.appendChild(el);
  return el;
}

function floatKeyframes(roll: number, amp: number, shadow: boolean): Keyframe[] {
  const N = 96;
  const frames: Keyframe[] = [];
  for (let i = 0; i <= N; i++) {
    const f = floatPose((i / N) * FLOAT_PERIOD_S, amp);
    frames.push({
      transform: shadow
        ? `translate(${(f.x * 0.8).toFixed(2)}px, ${(f.y * 0.8).toFixed(2)}px) rotate(${(f.roll + roll).toFixed(2)}deg)`
        : `translate3d(${f.x.toFixed(2)}px, ${f.y.toFixed(2)}px, 0) rotateZ(${(f.roll + roll).toFixed(2)}deg) rotateX(${f.pitch.toFixed(2)}deg) rotateY(${f.yaw.toFixed(2)}deg)`,
    });
  }
  return frames;
}

export function runMixtape(parts: MixtapeParts): () => void {
  const { layer, section, article, params, reducedMotion } = parts;

  // ---- DOM: a 3D box ------------------------------------------------------------------
  const drift = make("div", [styles.drift], layer);
  const anchor = make("div", [styles.anchor], drift);
  anchor.dataset.mixtapeBody = "";
  const shadowFloat = make("div", [styles.shadowFloat], anchor);
  shadowFloat.setAttribute("aria-hidden", "true");
  const shadow = make("div", [styles.shadow], shadowFloat);
  const floatEl = make("div", [styles.float], anchor);
  floatEl.setAttribute("aria-hidden", "true");
  const tiltEl = make("div", [styles.tilt], floatEl);
  const edges = [styles.edgeTop, styles.edgeBottom, styles.edgeLeft, styles.edgeRight].map((c) => make("div", [styles.part, c], tiltEl));
  const interior = make("canvas", [styles.part], tiltEl);
  const hubs = [HUB_LEFT, HUB_RIGHT].map((hub) => {
    const wrap = make("div", [styles.part], tiltEl);
    const spin = make("div", [styles.spin], wrap);
    const sharp = make("canvas", [], spin);
    const blur = make("canvas", [styles.blur], spin);
    return { hub, wrap, spin, sharp, blur, anim: null as Animation | null, angle0: 0, omega0: 0, lastBlur: -1 };
  });
  const face = make("canvas", [styles.part], tiltEl);
  const glass = make("div", [styles.part, styles.glass], tiltEl);
  const glassCanvas = make("canvas", [], glass);
  const glint = make("div", [styles.glint], glass);
  const flash = make("div", [styles.flash], glass);
  const sheen = make("div", [styles.part, styles.sheen], tiltEl);
  // The cassette itself is a real link to the album (the layer stays click-through).
  const link = make("a", [styles.link], anchor);
  link.href = ALBUM_URL;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.setAttribute("aria-label", "Listen to Awesome Mix Vol. 1 on YouTube (opens in a new tab)");
  link.title = "Listen to Awesome Mix Vol. 1";
  let popAt = -1e9;

  const T = createTransport(params.start, !parts.startPaused);
  const S = createTilt();
  const debug: MixtapeDebug | null =
    process.env.NODE_ENV !== "production"
      ? {
          frames: 0,
          workMs: 0,
          mode: "loop",
          p: T.p,
          playing: T.playing,
          speed: 0,
          width: 0,
          cx: 0,
          cy: 0,
          toggle: () => toggle(),
          setP: (p: number) => {
            leaveRest(performance.now());
            T.p = p;
            paintPacks(true);
            start();
          },
        }
      : null;
  if (debug) (window as unknown as { __mixtape?: MixtapeDebug }).__mixtape = debug;

  let place: MixtapePlace | null = null;
  let builtKey = "";
  let pageLeft = 0;
  let pageTop = 0;
  let level = quality(article);
  let visible = true;
  let frame = 0;
  let last = 0;
  let disposed = false;
  let resting = false;
  let restT0 = 0;
  let restP0 = 0;
  let restTimer = 0;
  let paintedP = -1;
  let lastTouch = -1e9;
  let lastScrollY = window.scrollY;
  let lastScrollT = performance.now();
  let pointer: { cx: number; cy: number; present: boolean } = { cx: 0, cy: 0, present: false };
  let touchOff = 0;
  let floatAnims: Animation[] = [];

  const width = () => place?.width ?? 160;
  /** The CSS scroll glide (`.drift`, over the first 600 px of scroll; see placeMixtape's drift). */
  const driftOn = !reducedMotion && typeof CSS !== "undefined" && CSS.supports("animation-timeline: scroll()");
  const driftNow = (): { x: number; y: number } => {
    if (!driftOn || !place) return { x: 0, y: 0 };
    const t = Math.min(1, Math.max(0, window.scrollY) / 600);
    return { x: place.driftX * t, y: place.driftY * t };
  };
  const born = performance.now();
  let logoSeen = false;
  const isPhone = () => place?.phone ?? false;

  // ---- geometry + painting --------------------------------------------------------------
  function dpr(): number {
    return level >= 2 ? 1 : Math.min(2, window.devicePixelRatio || 1);
  }

  function paintPacks(force = false): void {
    if (!place) return;
    if (!force && Math.abs(T.p - paintedP) < 0.0012) return;
    paintedP = T.p;
    paintInterior(interior, place.width, dpr(), packRadius(1 - T.p), packRadius(T.p));
  }

  function build(): void {
    if (!place) return;
    const W = place.width;
    const H = W * ASPECT;
    const D = W * 0.12;
    const k = W / 100;
    const key = `${W}@${dpr()}`;
    anchor.style.width = `${W}px`;
    anchor.style.height = `${H}px`;
    anchor.style.transform = `translate(${(place.cx - W / 2).toFixed(1)}px, ${(place.cy - H / 2).toFixed(1)}px)`;
    // The viewer's eye toward the middle of the hero (we see the cassette a little from below-right).
    const heroW = layer.clientWidth || W * 6;
    const ox = Math.max(-W, Math.min(W, (heroW * 0.5 - place.cx) * 0.25));
    drift.style.setProperty("--mt-dx", `${place.driftX.toFixed(0)}px`);
    drift.style.setProperty("--mt-dy", `${place.driftY.toFixed(0)}px`);
    anchor.style.perspective = `${Math.round(W * 5.5)}px`;
    anchor.style.perspectiveOrigin = `${(W / 2 + ox).toFixed(0)}px ${(H / 2 + H * 0.5).toFixed(0)}px`;
    if (key === builtKey) return;
    builtKey = key;
    const set = (el: HTMLElement, w: number, h: number, x: number, y: number, transform: string) => {
      el.style.width = `${w}px`;
      el.style.height = `${h}px`;
      el.style.left = `${x}px`;
      el.style.top = `${y}px`;
      el.style.transform = transform;
    };
    const [top, bottom, left, right] = edges;
    set(top, W - 2.4 * k, D, 1.2 * k, (H - D) / 2, `rotateX(90deg) translateZ(${H / 2}px)`);
    set(bottom, W - 2.4 * k, D, 1.2 * k, (H - D) / 2, `rotateX(-90deg) translateZ(${H / 2}px)`);
    set(left, D, H - 2.4 * k, (W - D) / 2, 1.2 * k, `rotateY(-90deg) translateZ(${W / 2}px)`);
    set(right, D, H - 2.4 * k, (W - D) / 2, 1.2 * k, `rotateY(90deg) translateZ(${W / 2}px)`);
    paintFace(face, W, dpr(), params.vol);
    face.style.transform = `translateZ(${D / 2}px)`;
    paintPacks(true);
    interior.style.left = `${INTERIOR.x * k}px`;
    interior.style.top = `${INTERIOR.y * k}px`;
    interior.style.transform = `translateZ(${(D / 2 - D * 0.42).toFixed(2)}px)`;
    for (const h of hubs) {
      const side = HUB_BOX * k;
      set(h.wrap, side, side, (h.hub.x - HUB_BOX / 2) * k, (h.hub.y - HUB_BOX / 2) * k, `translateZ(${(D / 2 - D * 0.36).toFixed(2)}px)`);
      paintHub(h.sharp, W, dpr(), false);
      paintHub(h.blur, W, dpr(), true);
    }
    set(glass, WINDOW.w * k, WINDOW.h * k, WINDOW.x * k, WINDOW.y * k, `translateZ(${(D / 2 + 0.3).toFixed(2)}px)`);
    glass.style.borderRadius = `${WINDOW.r * k}px`;
    paintGlass(glassCanvas, W, dpr());
    set(sheen, W, H, 0, 0, `translateZ(${(D / 2 + 0.5).toFixed(2)}px)`);
    sheen.style.borderRadius = `${3.6 * k}px`;
    shadow.style.borderRadius = `${6 * k}px`;
    shadow.style.filter = `blur(${Math.max(6, W * 0.07).toFixed(1)}px)`;
    // Over the cassette's (rolled) face, a little larger to cover the float.
    link.style.width = `${W * 1.06}px`;
    link.style.height = `${H * 1.1}px`;
    link.style.left = `${-W * 0.03}px`;
    link.style.top = `${-H * 0.05}px`;
    link.style.borderRadius = `${5 * k}px`;
    link.style.transform = `rotate(${params.roll}deg)`;
    applyTilt(0);
    applyHubs();
    anchor.classList.add(styles.ready);
  }

  function measure(): void {
    if (disposed) return;
    const logoEl = section.querySelector("[data-testid='hero-logo']");
    if (logoEl && !logoSeen) {
      logoSeen = true;
      ro.observe(logoEl);
    }
    // The logo streams in: wait for it (up to 3 s) so the cassette does not jump.
    const logoReady = !logoEl || logoEl.getBoundingClientRect().height > 8;
    if (!logoReady && performance.now() - born < 3000) return;
    place = measureMixtape(layer, section, params.size, params.roll);
    const rect = layer.getBoundingClientRect();
    pageLeft = rect.left + window.scrollX;
    pageTop = rect.top + window.scrollY;
    build();
    if (debug) {
      debug.width = place.width;
      debug.cx = place.cx;
      debug.cy = place.cy;
    }
  }

  // ---- writing the pose (transforms + opacity only) --------------------------------------
  let lastTilt = "";
  let lastFlash = "";
  function applyTilt(jitter: number): void {
    const z = S.z + jitter;
    // The link's pop: out toward the viewer, turning to face them, then back.
    const since = performance.now() - popAt;
    const pop = popEnvelope(since);
    const face = 1 - Math.max(0, pop) * 0.75;
    const lift = pop * width() * 0.38;
    const t = `translateZ(${lift.toFixed(2)}px) translateY(${S.dy.toFixed(2)}px) rotateX(${(S.x * face).toFixed(2)}deg) rotateY(${(S.y * face).toFixed(2)}deg) rotateZ(${z.toFixed(2)}deg) scale(${(1 + pop * 0.05).toFixed(4)})`;
    const fl = flashEnvelope(since).toFixed(2);
    if (fl !== lastFlash) flash.style.opacity = lastFlash = fl;
    if (t === lastTilt) return;
    lastTilt = t;
    tiltEl.style.transform = t;
    const ex = S.x - REST_TILT.x;
    const ey = S.y - REST_TILT.y;
    const gw = WINDOW.w * (width() / 100);
    // The streak slides across the window with the turn and brightens as it turns.
    const u = 0.5 + ey / 34 - ex / 46;
    glint.style.transform = `translateX(${((u * 1.4 - 0.4) * gw).toFixed(1)}px)`;
    glint.style.opacity = (0.18 + 0.82 * Math.min(1, Math.hypot(ex, ey) / 8)).toFixed(2);
    const W = width();
    sheen.style.transform = `translateZ(${(W * 0.06 + 0.5).toFixed(2)}px) translate(${(ey * W * 0.012).toFixed(1)}px, ${(-ex * W * 0.012).toFixed(1)}px)`;
    sheen.style.opacity = (0.55 + 0.45 * Math.max(-1, Math.min(1, (-ey - ex) / 14))).toFixed(2);
    shadow.style.transform = `translate(${(W * 0.08 - ey * W * 0.006).toFixed(1)}px, ${(W * 0.12 + ex * W * 0.006 + S.dy * 0.5).toFixed(1)}px)`;
  }

  function applyHubs(): void {
    const tps = reelTurnsPerSecond(T);
    hubs.forEach((h, i) => {
      if (!h.anim) h.spin.style.transform = `rotate(${(i === 0 ? T.angleL : T.angleR).toFixed(4)}rad)`;
      const b = smoothstep(1.3, 3.4, i === 0 ? tps.left : tps.right);
      const q = Math.round(b * 50) / 50;
      if (q !== h.lastBlur) {
        h.lastBlur = q;
        h.blur.style.opacity = String(q);
        h.sharp.style.opacity = String(1 - q);
      }
    });
  }

  // ---- rest: the compositor runs the float and the steady reels ---------------------------
  function enterRest(now: number): void {
    if (resting) return;
    resting = true;
    settleTransport(T);
    restT0 = now;
    restP0 = T.p;
    if (T.playing) {
      hubs.forEach((h, i) => {
        const r = packRadius(i === 0 ? 1 - T.p : T.p);
        const omega = reelOmega(V_PLAY, r);
        const a0 = i === 0 ? T.angleL : T.angleR;
        const dir = Math.sign(omega) || -1;
        h.angle0 = a0;
        h.omega0 = omega;
        h.anim = h.spin.animate(
          [{ transform: `rotate(${(a0 * DEG).toFixed(3)}deg)` }, { transform: `rotate(${(a0 * DEG + dir * 360).toFixed(3)}deg)` }],
          { duration: ((2 * Math.PI) / Math.abs(omega)) * 1000, iterations: Infinity, easing: "linear" }
        );
      });
      restTimer = window.setInterval(restTick, 2000);
    }
    if (debug) debug.mode = "rest";
  }

  function restP(now: number): number {
    return T.playing ? restP0 + V_PLAY * ((now - restT0) / 1000) : T.p;
  }

  function restTick(): void {
    const now = performance.now();
    const p = restP(now);
    if (p >= 1) {
      leaveRest(now);
      start();
      return;
    }
    T.p = p;
    paintPacks();
    hubs.forEach((h, i) => {
      if (!h.anim) return;
      const omega = reelOmega(V_PLAY, packRadius(i === 0 ? 1 - p : p));
      h.anim.updatePlaybackRate(omega / h.omega0);
    });
    if (debug) debug.p = T.p;
  }

  function leaveRest(now: number): void {
    if (!resting) return;
    resting = false;
    window.clearInterval(restTimer);
    restTimer = 0;
    T.p = Math.min(1, restP(now));
    hubs.forEach((h, i) => {
      if (!h.anim) return;
      const ms = Number(h.anim.currentTime ?? 0);
      const a = h.angle0 + h.omega0 * (ms / 1000);
      if (i === 0) T.angleL = a;
      else T.angleR = a;
      h.anim.cancel();
      h.anim = null;
    });
    applyHubs();
    if (debug) debug.mode = "loop";
  }

  // ---- the loop ---------------------------------------------------------------------------
  function running(): boolean {
    return !disposed && visible && !document.hidden && level < 3 && !reducedMotion;
  }

  function start(): void {
    if (!running()) return;
    if (resting) leaveRest(performance.now());
    if (frame) return;
    last = 0;
    frame = window.requestAnimationFrame(tick);
  }

  function stop(): void {
    if (frame) window.cancelAnimationFrame(frame);
    frame = 0;
  }

  function pointerTarget(): { x: number; y: number } {
    if (!place) return { x: REST_TILT.x, y: REST_TILT.y };
    // Layer coordinates of the pointer now (the page may have scrolled under a still pointer).
    const d = driftNow();
    const px = pointer.cx + window.scrollX - pageLeft - d.x;
    const py = pointer.cy + window.scrollY - pageTop - d.y;
    return tiltTarget(px - place.cx, py - place.cy, place.width, pointer.present);
  }

  function tick(now: number): void {
    frame = 0;
    if (!running()) return;
    if (level >= 2 && last && now - last < CHEAP_FRAME_MS - 1.5) {
      frame = window.requestAnimationFrame(tick);
      return;
    }
    const t0 = debug ? performance.now() : 0;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
    last = now;
    const event = stepTransport(T, dt, now);
    if (event === "end") kickTilt(S, "end");
    if (event === "start") kickTilt(S, "play");
    const target = pointerTarget();
    stepTilt(S, target, dt);
    const v = Math.abs(tapeSpeed(T));
    const shake = v > 0.05 ? Math.min(1, v / 0.9) * 0.45 * (Math.random() - 0.5) : 0;
    applyTilt(shake);
    applyHubs();
    paintPacks(v > V_PLAY * 3);
    if (debug) {
      debug.frames++;
      debug.workMs += performance.now() - t0;
      debug.p = T.p;
      debug.playing = T.playing;
      debug.speed = tapeSpeed(T);
    }
    const popping = now - popAt < POP_MS + 40;
    if (!popping && transportSettled(T) && tiltSettled(S, target) && T.ended === null) {
      paintPacks(true);
      enterRest(now);
      return;
    }
    frame = window.requestAnimationFrame(tick);
  }

  /** The cassette was clicked: the browser opens the album (a real link); we pop it over the page. */
  function onLinkClick(): void {
    if (!running()) return; // reduced motion / frozen: just open
    leaveRest(performance.now());
    popAt = performance.now();
    // The reels spin up fast for a moment (a burst of fast-forward).
    scrollWind(T, 260, 50);
    kickTilt(S, "play");
    start();
  }

  function toggle(): void {
    leaveRest(performance.now());
    const playing = togglePlay(T);
    kickTilt(S, playing ? "play" : "pause");
    start();
  }

  // ---- input --------------------------------------------------------------------------------
  function onPointerMove(e: PointerEvent): void {
    if (e.pointerType === "touch") return; // fingers: touch events (they scroll)
    pointer = { cx: e.clientX, cy: e.clientY, present: true };
    start();
  }

  function onPointerOut(e: PointerEvent): void {
    if (e.relatedTarget !== null || e.pointerType === "touch") return; // left the window
    pointer = { ...pointer, present: false };
    start();
  }

  function onTouch(e: TouchEvent): void {
    const t = e.touches[0];
    if (e.type === "touchstart") lastTouch = performance.now();
    window.clearTimeout(touchOff);
    if (t) pointer = { cx: t.clientX, cy: t.clientY, present: true };
    touchOff = window.setTimeout(() => {
      pointer = { ...pointer, present: false };
      start();
    }, 900);
    start();
  }

  function inHero(clientX: number, clientY: number): boolean {
    const x = clientX + window.scrollX - pageLeft;
    const y = clientY + window.scrollY - pageTop;
    return x >= 0 && y >= 0 && x <= layer.clientWidth && y <= layer.clientHeight;
  }

  function tap(clientX: number, clientY: number, target: EventTarget | null): void {
    if (!running()) return;
    // A click meant for a control stays the control's.
    if (target instanceof Element && target.closest(INTERACTIVE)) return;
    if (!inHero(clientX, clientY)) return;
    toggle();
  }

  function onPointerDown(e: PointerEvent): void {
    if (e.pointerType === "touch" || e.button !== 0) return;
    tap(e.clientX, e.clientY, e.target);
  }

  function onClick(e: MouseEvent): void {
    // A tap (a scroll gesture fires no click).
    if (performance.now() - lastTouch > 700) return;
    tap(e.clientX, e.clientY, e.target);
  }

  function onScroll(): void {
    const y = window.scrollY;
    const now = performance.now();
    const dy = y - lastScrollY;
    const dt = now - lastScrollT;
    lastScrollY = y;
    lastScrollT = now;
    if (!running() || dy === 0) return;
    scrollWind(T, dy, Math.min(dt, 120));
    start();
  }

  // ---- lifecycle ------------------------------------------------------------------------------
  function setFloat(playing: boolean): void {
    for (const a of floatAnims) {
      if (playing) a.play();
      else a.pause();
    }
  }

  function freeze(): void {
    leaveRest(performance.now());
    stop();
    setFloat(false);
  }

  function thaw(): void {
    if (!running()) return;
    setFloat(true);
    start();
  }

  const io = new IntersectionObserver((entries) => {
    visible = entries.some((e) => e.isIntersecting);
    if (visible) thaw();
    else freeze();
  });
  io.observe(section);

  const ro = new ResizeObserver(() => measure());
  ro.observe(section);

  const governor = new MutationObserver(() => {
    const next = quality(article);
    if (next === level) return;
    const repaint = (next >= 2) !== (level >= 2);
    level = next;
    if (level >= 3) {
      freeze();
      return;
    }
    if (repaint) {
      builtKey = "";
      build();
    }
    thaw();
  });
  if (article) governor.observe(article, { attributes: true, attributeFilter: ["data-fx-quality"] });
  governor.observe(document.documentElement, { attributes: true, attributeFilter: ["data-fx-quality"] });

  function onVisibility(): void {
    if (document.hidden) freeze();
    else thaw();
  }

  // The hero's content streams in after first paint: measure again as it lands.
  const remeasure = [600, 1800, 4000].map((ms) => window.setTimeout(measure, ms));
  const imgs = Array.from(section.querySelectorAll<HTMLImageElement>("[data-testid='hero-logo'] img, img[data-hero-backdrop]"));
  imgs.forEach((img) => img.addEventListener("load", measure));

  link.addEventListener("click", onLinkClick);
  measure();
  if (reducedMotion) {
    // One composed still: resting attitude, the float's mid pose, reels stopped.
    const f = floatPose(FLOAT_PERIOD_S * 0.3);
    floatEl.style.transform = `translate3d(${f.x}px, ${f.y}px, 0) rotateZ(${params.roll + f.roll}deg) rotateX(${f.pitch}deg) rotateY(${f.yaw}deg)`;
    shadowFloat.style.transform = `translate(${f.x * 0.8}px, ${f.y * 0.8}px) rotate(${params.roll + f.roll}deg)`;
  } else {
    const amp = isPhone() ? 0.6 : 1;
    const timing: KeyframeAnimationOptions = { duration: FLOAT_PERIOD_S * 1000, iterations: Infinity, easing: "linear" };
    floatAnims = [floatEl.animate(floatKeyframes(params.roll, amp, false), timing), shadowFloat.animate(floatKeyframes(params.roll, amp, true), timing)];
    if (!running()) setFloat(false);
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerout", onPointerOut, { passive: true });
    window.addEventListener("pointerdown", onPointerDown, { passive: true });
    window.addEventListener("click", onClick, { passive: true });
    window.addEventListener("touchstart", onTouch, { passive: true });
    window.addEventListener("touchmove", onTouch, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("visibilitychange", onVisibility);
    start();
  }

  return () => {
    disposed = true;
    leaveRest(performance.now());
    stop();
    floatAnims.forEach((a) => a.cancel());
    window.clearTimeout(touchOff);
    remeasure.forEach((t) => window.clearTimeout(t));
    io.disconnect();
    ro.disconnect();
    governor.disconnect();
    imgs.forEach((img) => img.removeEventListener("load", measure));
    window.removeEventListener("pointermove", onPointerMove);
    window.removeEventListener("pointerout", onPointerOut);
    window.removeEventListener("pointerdown", onPointerDown);
    window.removeEventListener("click", onClick);
    window.removeEventListener("touchstart", onTouch);
    window.removeEventListener("touchmove", onTouch);
    window.removeEventListener("scroll", onScroll);
    document.removeEventListener("visibilitychange", onVisibility);
    link.removeEventListener("click", onLinkClick);
    drift.remove();
    if (debug) delete (window as unknown as { __mixtape?: MixtapeDebug }).__mixtape;
  };
}
