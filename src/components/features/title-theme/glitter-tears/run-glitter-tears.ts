import { clamp, createRng, heroLogoElement, letterTops, loadReadableCopy, randomSeed, readAlpha, runProp, sizeGlCanvas, smoothstep, stepSpring, type Rect, type Spring } from "../kit";
import { burst, createField, DROP_FLAKES, DROPS, shed, SPARE, stepField, weep, wipe, type Field } from "./field";
import { layFlakes, makeFlake, type Flake } from "./flakes";
import { createGlitterGl, type GlitterGl } from "./glitter-gl";
import { paintHaze, placeHaze } from "./haze";
import type { GlitterTearsParams } from "./params";
import { chooseTracks, type Letters, type Track } from "./trace";

interface Scene {
  /** The letters, and the canvas round them (layer space). */
  ink: Rect;
  stage: Rect;
  /** Scale of flakes and tears. */
  size: number;
  logo: HTMLImageElement;
  phone: boolean;
}
export interface GlitterTearsParts {
  layer: HTMLElement;
  glitter: HTMLCanvasElement;
  haze: readonly HTMLCanvasElement[];
  params: GlitterTearsParams;
}
/** Picture pixels read per css pixel of the logo. */
const READ = 2;

/** How thick the gel lies, as a picture the size of the stage. */
function paintGel(s: Scene, tracks: readonly Track[], tops: Float32Array): HTMLCanvasElement {
  const k = 1.5, c = document.createElement("canvas");
  c.width = Math.round(s.stage.width * k);
  c.height = Math.round(s.stage.height * k);
  const g = c.getContext("2d");
  if (!g) return c;
  g.fillStyle = "#000";
  g.fillRect(0, 0, c.width, c.height);
  g.setTransform(k, 0, 0, k, (s.ink.left - s.stage.left) * k, (s.ink.top - s.stage.top) * k);
  g.globalCompositeOperation = "lighter";
  g.lineCap = "round";
  g.filter = `blur(${0.7 * k * s.size}px)`;
  for (const { points, half } of tracks) {
    for (const [w, a] of [[1.9, 0.24], [1.1, 0.28], [0.5, 0.25]]) {
      g.strokeStyle = `rgba(255,255,255,${a})`;
      g.lineWidth = half * w;
      g.beginPath();
      points.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
      g.stroke();
    }
    const end = points[points.length - 1];
    g.fillStyle = "rgba(255,255,255,.5)";
    for (const r of [1.5, 0.95]) {
      g.beginPath();
      g.ellipse(end.x, end.y - half * 0.5, half * r * 0.9, half * r * 1.35, 0, 0, 7);
      g.fill();
    }
  }
  g.fillStyle = "rgba(255,255,255,.2)";
  for (let x = 0; x < tops.length; x++) if (Number.isFinite(tops[x])) g.fillRect(x / READ, tops[x] / READ - 2 * s.size, 1.2 / READ, 5 * s.size);
  return c;
}

export function runGlitterTears({ layer, glitter: canvas, haze, params }: GlitterTearsParts): () => void {
  const rng = createRng(randomSeed());
  return runProp<Scene>(layer, (api) => {
    let gl: GlitterGl | null = null;
    let field: Field | null = null;
    let copy: HTMLImageElement | null = null;
    let asked = "";
    let laidFor = "";
    let dpr = 1;
    let gone = false;
    let begun = false;
    let nextTear = 0;
    let last: { x: number; y: number } | null = null;
    // The light: hers until the visitor brings one.
    const lx: Spring = { x: 0, v: 0 }, ly: Spring = { x: 0, v: 0 }, near: Spring = { x: 0, v: 0 };
    let want = { x: 0, y: 0, near: 0 };

    const rest = (s: Scene) => ({ x: s.ink.left - s.stage.left + s.ink.width * 0.78, y: s.ink.top - s.stage.top - 46 * s.size, near: 0 });
    const lay = (s: Scene) => {
      const key = `${s.ink.width}x${s.ink.height}@${dpr}:${copy?.src}`;
      if (!gl || !copy || key === laidFor) return;
      const w = Math.round(s.ink.width * READ), h = Math.round(s.ink.height * READ);
      const alpha = readAlpha(copy, w, h);
      if (!alpha) return;
      const again = laidFor !== "";
      laidFor = key;
      const own = createRng(85552);
      const letters: Letters = { alpha, w, h, scale: READ };
      const tops = letterTops(alpha, w, h, { depth: 4 });
      const tracks = chooseTracks(letters, tops, { count: params.tears, apart: 21 * s.size, size: s.size, floor: s.stage.top + s.stage.height - s.ink.top - 3 }, own);
      const flakes: Flake[] = layFlakes({ size: s.size, width: s.ink.width, tops, letters, tracks }, own);
      const dropsAt = flakes.length;
      for (let i = 0; i < DROPS * DROP_FLAKES; i++) {
        const a = own() * 6.283, r = Math.sqrt(own());
        flakes.push({ ...makeFlake(own, s.size, Math.cos(a) * r * 3.3 * s.size, Math.sin(a) * r * 4.4 * s.size - 1.5 * s.size), track: -2 });
      }
      const spareAt = flakes.length;
      for (let i = 0; i < SPARE; i++) flakes.push({ ...makeFlake(own, s.size * 1.1), track: -2 });
      field = createField(flakes, tracks, dropsAt, spareAt, s.size, s.stage.top + s.stage.height - s.ink.top);
      gl.lay({ width: s.stage.width, height: s.stage.height, dpr, x: s.ink.left - s.stage.left, y: s.ink.top - s.stage.top, flakes, gel: paintGel(s, tracks, tops), size: s.size });
      want = rest(s);
      if (!again) {
        lx.x = want.x;
        ly.x = want.y;
        if (!api.reducedMotion) shed(field);
      }
    };
    const draw = () => {
      const s = api.scene();
      if (!s || !gl || !field) return;
      const ox = s.ink.left - s.stage.left, oy = s.ink.top - s.stage.top, f = field;
      const drops = f.drops.filter((d) => d.on).map((d) => {
        const p = f.tracks[d.track].points[Math.round(d.s)];
        return { x: ox + p.x, y: oy + p.y + d.y, r: 3.6 * s.size * smoothstep(0, 9, d.s) * (d.fall > 0.9 ? 1 - smoothstep(6 * s.size, 26 * s.size, d.y) : 1 + 0.25 * smoothstep(0, 0.9, d.fall)) };
      });
      const { x, y, t } = f.burst;
      gl.draw({ light: [lx.x, ly.x, 74 - 26 * near.x], near: near.x, drops, hole: [ox + x, oy + y, s.ink.height * 1.5, smoothstep(0, 0.25, t) * (1 - smoothstep(2.4, 4.4, t))], live: f.live, changed: f.changed });
    };
    /** Layer space to the letters' own. */
    const onInk = (x: number, y: number) => {
      const s = api.scene();
      return s ? { x: x - s.ink.left, y: y - s.ink.top, s } : null;
    };

    return {
      id: "glitter-tears",
      place: (ledge, section) => {
        const el = heroLogoElement(section), ink = ledge.ink;
        if (!ink || !(el instanceof HTMLImageElement)) return null;
        const size = clamp(ink.width / 500, 0.62, 1.2) * params.size;
        // The tears hang into the gap over the tagline and never reach it.
        const left = Math.max(0, ink.left - 150 * size), top = Math.max(0, ink.top - 150 * size);
        const right = Math.min(ledge.width, ink.left + ink.width + 190 * size), bottom = Math.min(ledge.height, ink.top + ink.height + (ledge.phone ? 9 : 24));
        const stage = { left, top, width: Math.round(right - left), height: Math.round(bottom - top) };
        return { ink, stage, size, logo: el, phone: ledge.phone };
      },
      paint: (s, at) => {
        dpr = sizeGlCanvas(canvas, s.stage.width, s.stage.height, at, 1_300_000);
        canvas.style.left = `${s.stage.left}px`;
        canvas.style.top = `${s.stage.top}px`;
        if (!gl) paintHaze(haze);
        placeHaze(haze, s.ink, s.phone);
        gl ??= createGlitterGl(canvas);
        const src = s.logo.currentSrc || s.logo.src;
        if (src && src !== asked) {
          asked = src;
          void loadReadableCopy(s.logo, "glitter").then((c) => {
            const now = api.scene();
            if (gone || asked !== src || !c || !now) return;
            copy = c;
            lay(now);
            draw();
            api.wake();
          });
        }
        lay(s);
        draw();
      },
      still: draw,
      frame: (now, dt) => {
        const f = field;
        if (!f || !gl?.ready) {
          api.wakeIn(250);
          return false;
        }
        if (!begun) {
          begun = true;
          nextTear = now + 5200;
        }
        if (now > nextTear && f.astray < f.dropsAt * 0.2) {
          nextTear = now + params.every * (600 + 800 * rng());
          weep(f, Math.floor(rng() * f.tracks.length));
        }
        stepSpring(lx, want.x, dt, 2.6, 1);
        stepSpring(ly, want.y, dt, 2.6, 1);
        stepSpring(near, want.near, dt, 1.8, 1);
        const lightMoves = Math.abs(lx.x - want.x) + Math.abs(ly.x - want.y) > 0.4 || Math.abs(near.x - want.near) > 0.004;
        const moving = stepField(f, dt);
        draw();
        if (moving || lightMoves) return true;
        api.wakeIn(Math.max(100, nextTear - now));
        return false;
      },
      box: () => api.scene()?.ink ?? null,
      onPointer: (p) => {
        const at = onInk(p.x, p.y);
        if (!at || !field) return false;
        const { s, x, y } = at, reach = 130 * s.size;
        const d = Math.hypot(Math.max(-x, 0, x - s.ink.width), Math.max(-y, 0, y - s.ink.height)) / reach;
        const was = want.near;
        if (d >= 1) {
          want = rest(s);
          last = null;
          return was > 0;
        }
        want = { x: p.x - s.stage.left, y: p.y - s.stage.top, near: 1 - d * 0.7 };
        if (last && Math.hypot(p.vx, p.vy) > 60) wipe(field, last.x, last.y, x, y, 11 * s.size, rng);
        last = { x, y };
        return true;
      },
      onClick: (x, y) => {
        const at = onInk(x, y);
        if (!at || !field) return false;
        const { s } = at, pad = 14;
        if (at.x < -pad || at.y < -pad || at.x > s.ink.width + pad || at.y > s.ink.height + pad) return false;
        if (field.burst.t < 2.6) return true;
        burst(field, at.x, at.y, s.ink.height * 1.35, rng);
        return true;
      },
      onScroll: (dy) => {
        const f = field;
        if (!f || Math.abs(dy) < 4) return false;
        // A jolt lets a tear go.
        if (rng() < 0.35) weep(f, Math.floor(rng() * f.tracks.length));
        return true;
      },
      dispose: () => {
        gone = true;
        gl?.dispose();
      },
    };
  });
}
