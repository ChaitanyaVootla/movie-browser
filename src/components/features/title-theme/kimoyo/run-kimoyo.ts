import { besideLogo, clamp, createRng, normalize3, runProp, sizeGlCanvas, type Rect } from "../kit";
import { bakeGrains, gallop } from "./cat";
import { createBeadsGl, ITEM_FLOATS, type BeadsGl } from "./beads-gl";
import { MARKS, paintMarks } from "./marks";
import type { KimoyoParams } from "./params";
import { ASPECT, beadsOf, boundsOf, COUNT, createRing, nearest, nudge, stepRing, type Bead, type Ring } from "./ring";

interface Scene {
  /** The bracelet at rest. */
  rect: Rect;
  /** The canvas: the bracelet and the air the cat runs through. */
  view: Rect;
  /** The cat's hips at the click, and its size. */
  cat: { x: number; y: number; size: number };
}
/** Seconds after the click: the sand starts to fall, and all of it is gone. */
const FALL = 2.75;
const GONE = 4.5;
const GRAINS = 6400;
/** The bead that answers a click on the ring at large: upper right, nearest the open air. */
const PRIME = 1;
/** The beads that breathe at rest, and where each is in its breath. */
const WAKING: readonly (readonly [bead: number, phase: number])[] = [[1, 0], [6, 2.3], [10, 4.1]];
const BREATH_MS = 6800;
/** Rest is redrawn this often: slow enough to cost nothing, fine enough for a slow breath. */
const REST_MS = 125;

export function runKimoyo(layer: HTMLElement, canvas: HTMLCanvasElement, params: KimoyoParams): () => void {
  return runProp<Scene>(layer, (api) => {
    const fixed = createRng(616);
    const beads = Array.from({ length: COUNT }, (_, i) => ({ glow: 0, roll: (fixed() - 0.5) * 0.8, lean: (fixed() - 0.5) * 0.3, mark: (i * 3 + 1) % MARKS, dice: fixed() }));
    const items = new Float32Array((COUNT * 3 + 2) * ITEM_FLOATS);
    let ring: Ring | null = null;
    let at: Bead[] = [];
    let order: number[] = [];
    let gl: BeadsGl | null = null;
    let show = -1; // seconds since the click
    let from = PRIME;
    let px = 1;
    let saved = 0;
    let resting = false;
    const breath = (i: number, now: number): number => {
      const w = WAKING.find(([b]) => b === i);
      return w ? params.breath * (0.2 + 0.13 * Math.sin((now / BREATH_MS) * Math.PI * 2 + w[1])) : 0;
    };

    const draw = (s: Scene) => {
      if (!gl?.ready || !ring) return;
      let n = 0;
      const put = (x: number, y: number, r: number, kind: number, a = 0, b = 0, c = 0, d = 0, glow = 0, light = 1, dice = 0, gold = 0) => {
        const o = n++ * ITEM_FLOATS;
        items[o] = (x - s.view.left) * px;
        items[o + 1] = (y - s.view.top) * px;
        items[o + 2] = r * px;
        items[o + 3] = kind;
        items[o + 4] = a;
        items[o + 5] = b;
        items[o + 6] = c;
        items[o + 7] = d;
        items[o + 8] = glow;
        items[o + 9] = light;
        items[o + 10] = dice;
        items[o + 11] = gold;
      };
      // It lies on a dark ground the sky just reaches.
      put(s.rect.left + s.rect.width * 0.5, s.rect.top + s.rect.height * 0.66, s.rect.width * 0.74, 4, 0, 0, 0, 0, 0.13);
      for (const b of at) put(b.x - b.r * 0.35, b.y + b.r * 0.72, b.r * 1.5, 3, 0, 0, 0, 0, 0.62);
      let lamp = 0;
      for (const i of order) if (beads[i].glow > beads[lamp].glow) lamp = i;
      for (const i of order) {
        const b = beads[i];
        put(at[i].x, at[i].y, at[i].r, 0, at[i].cord, b.roll, at[i].dip + b.lean, b.mark, b.glow, 0.78 + 0.34 * at[i].near, b.dice, clamp(1 - (at[i].x - s.rect.left) / (s.rect.width * 0.55), 0, 1));
      }
      for (const i of order) if (beads[i].glow > 0.02) put(at[i].x, at[i].y, at[i].r * 3.6, 1, 0, 0, 0, 0, beads[i].glow * 0.42);
      const running = show >= 0 && show < GONE;
      const src = at[from];
      const hips = { x: s.cat.x + show * s.cat.size * 0.13, y: s.cat.y };
      if (running) {
        const to = { x: hips.x + s.cat.size * 0.35, y: hips.y + s.cat.size * 0.1 };
        const reach = Math.hypot(to.x - src.x, to.y - src.y) * 0.75;
        const angle = Math.atan2(to.y - src.y, to.x - src.x);
        const power = clamp(show * 2.2, 0, 1) * clamp((FALL + 0.5 - show) * 1.8, 0, 1);
        put(src.x + Math.cos(angle) * reach, src.y + Math.sin(angle) * reach, reach, 2, angle, 0, 0, 0, power * 0.34);
      }
      gl.draw(
        items,
        n,
        [(at[lamp].x - s.view.left) * px, (at[lamp].y - s.view.top) * px, 0, beads[lamp].glow],
        running
          ? {
              t: show,
              end: FALL,
              from: [(src.x - s.view.left) * px, (src.y - s.view.top) * px],
              at: [(hips.x - s.view.left) * px, (hips.y - s.view.top) * px, s.cat.size * px, px],
              pose: gallop(show * 11.5),
            }
          : null
      );
    };
    const still = (s: Scene) => {
      beads.forEach((b, i) => (b.glow = i === PRIME ? 0.7 : WAKING.some(([w]) => w === i) ? 0.26 : 0));
      draw(s);
    };
    const arrived = () => {
      canvas.style.opacity = "1";
      const s = api.scene();
      if (!s) return;
      if (api.reducedMotion) still(s);
      else {
        draw(s);
        api.wake();
      }
    };
    const start = (i: number): boolean => {
      if (show >= 0 && show < GONE - 0.7) return false;
      show = 0;
      from = i;
      if (ring) nudge(ring, 0.35, 0.8);
      return true;
    };

    return {
      id: "kimoyo",
      place: (ledge) => {
        const ink = ledge.ink;
        const spot = besideLogo(ledge, { aspect: ASPECT, share: 0.3 * params.size, phonePx: 66 * params.size, gap: 0.05 });
        if (!spot) return null;
        const rect = { ...spot.rect };
        // On a phone the title leaves a strip at its right: stand there, on the same baseline.
        if (spot.mode === "on-logo" && ink) {
          rect.left = Math.min(ink.left + ink.width + 5, ledge.width - rect.width - 8);
          rect.top = ink.top + ink.height - rect.height;
        }
        const size = rect.height * (ledge.phone ? 0.98 : 0.62);
        const right = rect.left + rect.width;
        const cat = ledge.phone
          ? { x: Math.min(right - size * 1.2, ledge.width - size * 1.75), y: rect.top - size * 0.85, size }
          : { x: right - size * 0.1, y: Math.max(size * 0.5, rect.top - size * 0.2), size };
        const left = Math.round(Math.max(0, Math.min(rect.left - rect.height * 0.4, cat.x - size)));
        const top = Math.round(Math.max(0, cat.y - size * 0.8));
        return {
          rect,
          cat,
          view: { left, top, width: Math.min(ledge.width, Math.round(cat.x + size * 2.3)) - left, height: Math.min(ledge.height, Math.round(rect.top + rect.height * 1.5)) - top },
        };
      },
      paint: (s, dpr) => {
        sizeGlCanvas(canvas, s.view.width, s.view.height, dpr);
        px = canvas.width / s.view.width;
        canvas.style.left = `${s.view.left}px`;
        canvas.style.top = `${s.view.top}px`;
        ring = createRing(s.rect.left, s.rect.top + s.rect.height, s.rect.height);
        at = beadsOf(ring);
        order = at.map((_, i) => i).sort((i, j) => at[i].z - at[j].z);
        const marks = gl ? null : paintMarks();
        if (marks)
          gl = createBeadsGl(
            canvas,
            marks,
            bakeGrains(GRAINS, createRng(5)),
            {
              keyDir: normalize3([0.42, 0.74, 0.52]), // the blue sky, upper right in the still
              key: [0.78, 1.05, 1.4],
              fill: [0.07, 0.11, 0.2],
              rim: [0.1, 0.42, 0.95],
              glow: [0.3, 0.24, 1.0],
            },
            arrived
          );
      },
      still,
      frame: (now, passed) => {
        const s = api.scene();
        if (!s || !ring || !gl?.ready) return false;
        // The breath and a glow that fades at half the rate, the sand at full.
        saved = resting ? REST_MS / 1000 : saved + passed;
        if (saved < (show >= 0 ? 0.012 : 0.03)) return true;
        const since = saved; // glows ease over all of it, the spring takes a step it can bear
        const dt = Math.min(saved, 0.05);
        saved = 0;
        const p = api.pointer();
        const near = p ? nearest(at, p.x, p.y) : null;
        const lit = near && near.d < s.rect.height * 0.42 ? near.i : -1;
        if (p && near && lit >= 0) nudge(ring, (-clamp(p.vx, -700, 700) / 700) * dt * 3, (clamp(p.vy, -700, 700) / 700) * dt * 2);
        const speed = stepRing(ring, dt);
        at = beadsOf(ring);
        if (show >= 0) show += dt;
        if (show > GONE) show = -1;
        let glowing = 0;
        beads.forEach((b, i) => {
          const showing = i === from && show >= 0 ? clamp(show * 6, 0, 1) * clamp((FALL + 0.7 - show) * 2, 0, 1) * 1.25 : 0;
          const to = Math.max(i === lit ? 1 : 0, showing, breath(i, now));
          b.glow += (to - b.glow) * (1 - Math.exp(-since * (to > b.glow ? 11 : 2.6)));
          if (to === 0 && b.glow < 0.012) b.glow = 0;
          glowing = Math.max(glowing, Math.abs(to - b.glow));
        });
        draw(s);
        resting = !(speed > 0.012 || glowing > 0.08 || show >= 0);
        if (resting && params.breath > 0) api.wakeIn(REST_MS);
        return !resting;
      },
      box: () => (ring ? boundsOf(at) : null),
      clickAt: () => at[PRIME] ?? null,
      onPointer: (p) => {
        const s = api.scene();
        return !!s && (nearest(at, p.x, p.y).d < s.rect.height * 0.5 || beads.some((b) => b.glow > 0.4));
      },
      onClick: (x, y) => {
        const s = api.scene();
        if (!s || !gl?.ready) return false;
        const hit = nearest(at, x, y);
        // Inside the ring counts too: the nearest bead answers.
        return hit.d < Math.max(at[hit.i].r * 2.2, 20) && start(hit.i);
      },
      onScroll: (dy) => {
        if (ring) nudge(ring, dy * 0.0016, clamp(-dy * 0.005, -0.5, 0.5));
      },
      force: { cat: () => start(PRIME) && api.wake() },
      dispose: () => gl?.dispose(),
    };
  });
}
