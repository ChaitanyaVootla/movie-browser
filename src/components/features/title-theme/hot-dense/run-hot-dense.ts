import {
  clamp,
  createGlProp,
  devQuery,
  faceKeepOut,
  heroLogoElement,
  loadReadableCopy,
  measureBackdrop,
  relRect,
  runProp,
  sizeGlCanvas,
  smoothstep,
  styleWriter,
  unionRect,
  type GlProp,
  type Rect,
  type UniformValue,
} from "../kit";
import { ATOM_FRAGMENT } from "./atom.glsl";
import { FACES } from "./cast";
import { measureVeil } from "./hero-veil";
import { placeHotDense, type HotDenseScene } from "./layout";
import type { HotDenseParams } from "./params";
import { createPlay } from "./play";
import { ringBases } from "./rings";
import { createRoom, type Room, type Veil } from "./room";
import { atRest, scripted, type UniverseState } from "./timeline";

export interface HotDenseParts {
  layer: HTMLElement;
  room: HTMLCanvasElement;
  atom: HTMLCanvasElement;
  params: HotDenseParams;
}
/** Half the atom's canvas, in ring radii: room for the glare to die out. */
const HALF = 1.62;
/** Turns per second of the three electrons at rest. */
const PACE = [0.34, 0.41, 0.3] as const;
const REST_FRAME_S = 0.03;
/** How far a hand can drag the point, in ring radii. */
const LEASH = 0.62;
/** After the first small bang it only shivers now and then, and not for ever. */
const SHIVER_EVERY_S = 17;
const SHIVERS = 4;

export function runHotDense({ layer, room: roomCanvas, atom, params }: HotDenseParts): () => void {
  return runProp<HotDenseScene>(layer, (api) => {
    const play = createPlay();
    const phase = [0.6, 2.9, 4.6];
    const dimRoom = styleWriter(roomCanvas, "opacity");
    const moveAtom = styleWriter(atom, "transform");
    const autoOff = devQuery()?.get("auto") === "off";
    let gl: GlProp | null = null;
    let room: Room | null = null;
    let section: HTMLElement | null = null;
    let veil: Veil | null = null;
    let disposed = false;
    let clock = 0;
    let owed = 0;
    let dprUsed = 1;
    let touched = false;
    /** When it next does something by itself; 0 = never. */
    let nextAlone = 0;
    let alone = 0;
    /** 0..1: how near the pointer is, smoothed; and the way to it. */
    let near = 0;
    let to = { x: 0, y: 0 };
    /** Where the point is, from its place at rest, px; and its speed. */
    const off = { x: 0, y: 0, vx: 0, vy: 0 };
    let hand: { x: number; y: number } | null = null;
    let shown = "";
    let atomFixed: Record<string, UniformValue> = {};

    const inReach = (x: number, y: number) => {
      const s = api.scene();
      return !!s && Math.hypot(x - s.x - off.x, y - s.y - off.y) < Math.max(s.a * 1.12, 40);
    };
    const paintAtom = (u: UniverseState) => {
      const flutter = Math.sin(clock * 7.3) * 0.5 + Math.sin(clock * 12.7 + 1) * 0.3;
      const strain = Math.max(near * 0.7, u.pull) * (1 + 0.35 * flutter);
      const bases = ringBases(clock, clamp(to.y * near * 0.42, -0.5, 0.5), clamp(-to.x * near * 0.42, -0.5, 0.5));
      gl?.draw({
        ...atomFixed,
        uTime: clock,
        uCore: u.core * (1 + 0.14 * strain),
        uDot: u.dot,
        uHot: 1 + 0.5 * strain,
        uWhite: u.since >= 0 ? 1 - u.orbit : 0,
        uOrbit: u.orbit * (1 + 0.03 * strain * flutter),
        uPull: [to.x * near, to.y * near],
        uPhase: phase,
        uU: bases.u,
        uV: bases.v,
        uTail: 5.2 - 2.6 * clamp(near * 0.6 + u.rush * 0.16, 0, 1),
      });
      if (!play.busy) dimRoom((0.88 + 0.035 * flutter + 0.08 * near).toFixed(3));
    };
    const paintRoom = (s: HotDenseScene, u: UniverseState) => {
      const p = api.pointer();
      // A held universe trembles.
      const shake = u.pull * u.pull * s.a * 0.022;
      const x = s.x + off.x + Math.sin(clock * 47) * shake;
      const y = s.y + off.y + Math.cos(clock * 41) * shake;
      room?.draw(u, { x, y, clock, gazeX: p ? clamp((p.x / s.width) * -2 + 1, -1, 1) : 0, gazeY: p ? clamp((p.y / s.height) * -2 + 1, -1, 1) : 0 });
      moveAtom(`translate3d(${(x - s.x).toFixed(1)}px, ${(y - s.y).toFixed(1)}px, 0)`);
    };
    const fetchPictures = (sec: HTMLElement) => {
      const logoEl = heroLogoElement(sec);
      const backdrop = measureBackdrop(sec, layer.getBoundingClientRect());
      const key = `${backdrop?.img.currentSrc}|${logoEl instanceof HTMLImageElement ? logoEl.currentSrc : ""}`;
      if (key === shown || !backdrop) return;
      shown = key;
      void Promise.all([loadReadableCopy(backdrop.img, "hot-dense"), logoEl instanceof HTMLImageElement ? loadReadableCopy(logoEl, "hot-dense") : null]).then(([still, logo]) => {
        const s = api.scene();
        if (disposed || !room || !s || !veil) return;
        room.pictures(still, logo);
        room.place(s, dprUsed, veil);
        paintRoom(s, atRest());
        api.wake();
      });
    };
    /** A spring back to its place, or after the hand that holds it. */
    const follow = (s: HotDenseScene, dt: number) => {
      let goalX = 0;
      let goalY = 0;
      if (hand && play.held) {
        const x = hand.x - s.x;
        const y = hand.y - s.y;
        const far = Math.hypot(x, y);
        const k = far > 1 ? (LEASH * s.a * Math.tanh(far / (LEASH * s.a))) / far : 0;
        goalX = x * k;
        goalY = y * k;
      }
      const h = Math.min(dt, 0.034);
      off.vx += ((goalX - off.x) * 130 - off.vx * 15) * h;
      off.vy += ((goalY - off.y) * 130 - off.vy * 15) * h;
      off.x += off.vx * h;
      off.y += off.vy * h;
      if (Math.abs(off.x) + Math.abs(off.y) < 0.05 && Math.abs(off.vx) + Math.abs(off.vy) < 0.5) off.x = off.y = off.vx = off.vy = 0;
    };

    return {
      id: "hot-dense",
      maxDpr: 2,
      place: (ledge, sec, origin) => {
        section = sec;
        const b = measureBackdrop(sec, origin);
        const texts = Array.from(sec.querySelectorAll<HTMLElement>("blockquote, [data-testid='ratings-bar'], [data-title-cta], button"))
          .map((el) => el.getBoundingClientRect())
          .filter((r) => r.width > 2 && r.height > 2)
          .map((r) => relRect(r, origin));
        veil = measureVeil(sec, b?.rect ?? null, ledge.phone);
        return placeHotDense({
          width: ledge.width,
          height: ledge.height,
          phone: ledge.phone,
          size: params.size,
          logo: ledge.ink,
          still: b?.rect ?? null,
          text: unionRect(texts),
          faces: b ? FACES.map(([u, v, r]) => faceKeepOut(b, u, v, (r * b.rect.width) / Math.max(ledge.width, 600), ledge.width)) : [],
        });
      },
      paint: (s, dpr) => {
        const side = Math.round(s.a * HALF * 2);
        const used = sizeGlCanvas(atom, side, side, Math.min(2, window.devicePixelRatio || 1));
        atom.style.left = `${Math.round(s.x - side / 2)}px`;
        atom.style.top = `${Math.round(s.y - side / 2)}px`;
        dprUsed = sizeGlCanvas(roomCanvas, s.width, s.height, dpr, 1_500_000);
        gl ??= createGlProp(atom, ATOM_FRAGMENT);
        atomFixed = { uHalf: HALF, uRc: 0.185, uPx: 1 / (s.a * used) };
        room ??= createRoom(roomCanvas, s.phone, () => {
          const at = api.scene();
          if (at) paintRoom(at, atRest());
          if (params.auto > 0 && !autoOff && !touched && !api.reducedMotion) nextAlone = performance.now() + params.auto * 1000;
        });
        if (veil) room?.place(s, dprUsed, veil);
        if (section) fetchPictures(section);
        paintAtom(atRest());
        paintRoom(s, atRest());
      },
      still: (s) => {
        clock = 2.4;
        paintAtom(atRest());
        paintRoom(s, atRest());
      },
      frame: (now, step) => {
        const s = api.scene();
        if (!s) return false;
        // At rest it runs at half speed: nothing at all is worked out for the frames between.
        // (`data-hot-t` freezes a moment for reviews, in development only.)
        const review = process.env.NODE_ENV !== "production" ? document.documentElement.dataset : null;
        owed += step;
        if (!play.busy && near < 0.02 && owed < REST_FRAME_S && !review?.hotT) return true;
        const dt = owed;
        owed = 0;
        if (nextAlone && now > nextAlone && !touched) {
          if (alone === 0) play.invite();
          else play.shiver();
          nextAlone = ++alone > SHIVERS ? 0 : now + SHIVER_EVERY_S * 1000;
        }
        let u = play.step(dt);
        if (review?.hotT) u = scripted(Number(review.hotT), Number(review.hotP ?? 1), review.hotC === "1");
        const busy = u.pull > 0 || u.since >= 0;
        const p = api.pointer();
        const gap = p ? Math.hypot(p.x - s.x - off.x, p.y - s.y - off.y) / s.a : 9;
        const want = p && u.since < 0 ? 1 - smoothstep(0.7, 2.3, gap) : 0;
        near += (want - near) * Math.min(1, dt * 6);
        if (p) to = { x: clamp((p.x - s.x) / s.a, -1, 1), y: clamp((p.y - s.y) / s.a, -1, 1) };
        follow(s, dt);
        clock += dt * (1 + near * 0.6);
        for (let i = 0; i < 3; i++) phase[i] = (phase[i] + dt * PACE[i] * 6.2832 * (1 + near * 0.9 + u.rush)) % 6.2832;
        paintAtom(u);
        if (busy) dimRoom("1");
        paintRoom(s, u);
        return true;
      },
      box: () => {
        const s = api.scene();
        return s && boxOf(s);
      },
      clickAt: () => {
        const s = api.scene();
        return s && { x: s.x, y: s.y };
      },
      cursor: (x, y) => (inReach(x, y) ? "pointer" : null),
      onPress: (x, y) => {
        if (!inReach(x, y)) return false;
        touched = true;
        hand = { x, y };
        return play.press();
      },
      onDrag: (p) => {
        hand = { x: p.x, y: p.y };
      },
      onRelease: () => {
        hand = null;
        play.release();
      },
      onClick: (x, y) => {
        if (!inReach(x, y)) return false;
        touched = true;
        return play.tap();
      },
      onScroll: (dy) => {
        near = Math.min(1, near + Math.abs(dy) * 0.004);
        if (alone === 0) nextAlone = 0;
      },
      force: { bang: () => void play.tap(), press: () => void play.press(), release: () => void play.release(), invite: () => play.invite(), shiver: () => play.shiver() },
      dispose: () => {
        disposed = true;
        gl?.dispose();
        room?.dispose();
      },
    };
  });
}
const boxOf = (s: HotDenseScene): Rect => ({ left: s.x - s.a, top: s.y - s.a, width: s.a * 2, height: s.a * 2 });
