import { PAINTED_ONCE, clamp, clearOf, createGlProp, createRng, faceCircles, ledgeLevel, normalize3, randomSeed, rotation, runProp, sizeCanvas, sizeGlCanvas, styleWriter, type FaceSpot, type GlProp, type LogoLedge, type Rect } from "../kit";
import { arcOf, createUmbrella, REST_LEAN, shelter, snap, stepUmbrella } from "./motion";
import type { UmbrellaParams } from "./params";
import { FOOT, fromFoot, ribPoint, TOP } from "./shape";
import { UMBRELLA_FRAGMENT } from "./umbrella.glsl";
import { fling, paintDrops, paintDry, paintPuddle, paintRain, paintSplash, stepDrops, type Drop } from "./water";

interface Scene {
  unit: number;
  /** Side of the square GL canvas. */
  side: number;
  /** Where the crook stands. */
  x: number;
  y: number;
  /** Where the prop's rain falls. */
  rain: Rect;
  /** Box of the flung drops. */
  spray: Rect;
}
export interface UmbrellaParts {
  layer: HTMLElement;
  canopy: HTMLCanvasElement;
  puddle: HTMLCanvasElement;
  spray: HTMLCanvasElement;
  /** Masked box with the falling sheets inside (moved by CSS). */
  rain: HTMLElement;
  /** Turns with the umbrella about its foot; holds the splash pictures. */
  rig: HTMLElement;
  /** One wrapper per dripping rib tip. */
  drips: HTMLElement[];
  params: UmbrellaParams;
}
const ZOOM = 0.7;
const PITCH = -0.1;
const TALL = TOP - FOOT;
const WIDE = 2.1;
/** The seven in the still. */
const FACES: readonly FaceSpot[] = [
  [0.383, 0.21, 0.045],
  [0.475, 0.14, 0.045],
  [0.55, 0.23, 0.045],
  [0.635, 0.33, 0.045],
  [0.728, 0.13, 0.05],
  [0.85, 0.17, 0.05],
  [0.955, 0.28, 0.05],
];
/** Height of one sheet of rain, px (the CSS animation moves by exactly this). */
const TILE = 480;
/** Rib tips that drip: sideways place on the hem (share of its radius). */
const TIPS = [-0.98, -0.62, 0.05, 0.66, 0.99];

export function runUmbrella({ layer, canopy, puddle, spray, rain, rig, drips, params }: UmbrellaParts): () => void {
  const rng = createRng(randomSeed());
  return runProp<Scene>(layer, (api) => {
    const u = createUmbrella();
    const drops: Drop[] = [];
    const moveCanopy = styleWriter(canopy, "transform");
    const moveRig = styleWriter(rig, "transform");
    const showRig = styleWriter(rig, "opacity");
    const moveDrips = drips.map((d) => styleWriter(d, "transform"));
    const showDrips = drips.map((d) => styleWriter(d, "opacity"));
    const splashes = Array.from(rig.querySelectorAll("canvas"));
    const sheets = Array.from(rain.children).filter((e): e is HTMLElement => e instanceof HTMLElement);
    let gl: GlProp | null = null;
    let ctx: CanvasRenderingContext2D | null = null;
    let drawn = "";
    let nextGust = performance.now() + 2600;

    const pose = (s: Scene, fine: boolean) => {
      const lean = u.lean.x;
      const mid = fromFoot(0, 0, lean, s.unit);
      moveCanopy(`translate3d(${(s.x + mid.x - s.side / 2).toFixed(1)}px,${(s.y + mid.y - s.side / 2).toFixed(1)}px,0)`);
      moveRig(`translate3d(${s.x.toFixed(1)}px,${s.y.toFixed(1)}px,0) rotate(${lean.toFixed(4)}rad)`);
      const open = clamp(1 - u.shut.x * 5, 0, 1);
      showRig(open.toFixed(2));
      const hem = ribPoint(1, u.shut.x);
      TIPS.forEach((t, i) => {
        const p = fromFoot(hem.r * t, hem.y - 0.02, lean, s.unit);
        moveDrips[i]?.(`translate3d(${(s.x + p.x).toFixed(1)}px,${(s.y + p.y).toFixed(1)}px,0)`);
        showDrips[i]?.(open.toFixed(2));
      });
      const uniforms = { uRot: rotation(u.spin, PITCH, -lean), uArc: arcOf(u.shut.x), uShut: clamp(u.shut.x, 0, 1), uFine: fine ? 1 : 0 };
      const key = JSON.stringify(uniforms, (_, v: unknown) => (typeof v === "number" ? Math.round(v * 500) : v));
      if (key === drawn || !gl) return;
      drawn = key;
      gl.draw(uniforms);
    };
    const paintSpray = (s: Scene) => {
      if (!ctx) return;
      ctx.clearRect(0, 0, s.spray.width, s.spray.height);
      ctx.save();
      ctx.translate(-s.spray.left, -s.spray.top);
      paintDrops(ctx, drops);
      ctx.restore();
    };
    const box = (s: Scene): Rect => {
      const top = fromFoot(0, (TOP + FOOT) / 2, u.lean.x, s.unit);
      const w = s.unit * WIDE;
      return { left: s.x + top.x * 1.3 - w / 2, top: s.y - s.unit * TALL * Math.cos(u.lean.x), width: w, height: s.unit * TALL };
    };

    const placeAt = (l: LogoLedge, origin: DOMRect, k: number): Scene | null => {
      const ink = l.ink;
      if (!ink) return null;
      const floor = ink.top + ink.height;
      const head = l.phone ? 0 : Math.max(0, 64 - origin.top);
      const tall = l.phone ? 88 * params.size : k * clamp(Math.min(l.height * 0.37 * params.size, floor - head - 8), 110, 270);
      const unit = tall / TALL;
      // Its cloth reaches over the last letters, its foot stands clear of them.
      let x = ink.left + ink.width + unit * (l.phone ? 1.12 : 1.1);
      let y = floor;
      const limit = l.width - 8 - unit * 1.05;
      if (x > limit) {
        x = limit;
        if (x < ink.left + ink.width + unit * 0.12) y = ledgeLevel(l.tops, ink, x - unit * 0.15, x + unit * 0.3) ?? ink.top;
      }
      return {
        unit,
        side: Math.round((2 / ZOOM) * unit),
        x,
        y,
        rain: { left: 0, top: 0, width: l.phone ? l.width : Math.min(l.width * 0.66, x + unit * 4), height: l.height },
        spray: { left: x - unit * 3, top: Math.max(0, y - unit * 3.2), width: unit * 6, height: Math.min(y, unit * 3.2) + 8 },
      };
    };

    return {
      id: "umbrella",
      place: (l, section, origin) => {
        const faces = faceCircles(section, origin, FACES);
        // A little smaller to stay off them; where they stand right beside the title there is no room for it.
        for (const k of [1, 0.9, 0.8, 0.7]) {
          const s = placeAt(l, origin, k);
          if (!s || clearOf({ left: s.x - (s.unit * WIDE) / 2, top: s.y - s.unit * TALL, width: s.unit * WIDE, height: s.unit * TALL * 0.5 }, faces)) return s;
        }
        return null;
      },
      paint: (s, dpr) => {
        sizeGlCanvas(canopy, s.side, s.side, dpr);
        gl ??= createGlProp(canopy, UMBRELLA_FRAGMENT, {
          uKeyDir: normalize3([0.42, 0.86, 0.3]), // the low cold sun is behind them, high on the right
          uKey: [0.92, 0.98, 1.08],
          uFill: [0.07, 0.085, 0.105],
          uRim: [0.34, 0.42, 0.52],
          uZoom: ZOOM,
          uExposure: 1.15,
        });
        puddle.getContext("2d", PAINTED_ONCE);
        const p = sizeCanvas(puddle, s.unit * 2.7, s.unit * 0.3, dpr);
        puddle.style.transform = `translate(${s.x - s.unit * 1.35}px,${s.y - s.unit * 0.16}px)`;
        if (p) paintPuddle(p.ctx, s.unit * 2.7, s.unit * 0.3, createRng(7));
        // Splash pictures: three moments, shown in turn by CSS.
        const [w, h] = [s.unit * 2.6, s.unit * 1.3];
        const base = -FOOT + 1.05;
        splashes.forEach((c, i) => {
          c.getContext("2d", PAINTED_ONCE);
          const z = sizeCanvas(c, w, h, dpr);
          c.style.left = `${-w / 2}px`;
          c.style.top = `${-base * s.unit}px`;
          if (z) paintSplash(z.ctx, (v) => {
            const q = ribPoint(Math.abs(v), 0);
            return { x: w / 2 + Math.sign(v) * q.r * s.unit, y: (base + FOOT - q.y) * s.unit };
          }, s.unit, createRng(31 + i));
        });
        Object.assign(rain.style, { left: `${s.rain.left}px`, top: `${s.rain.top}px`, width: `${s.rain.width}px`, height: `${s.rain.height}px` });
        const sheet = document.createElement("canvas");
        sheet.getContext("2d", PAINTED_ONCE); // read back below
        const mask = sizeCanvas(sheet, s.rain.width, s.rain.height, 1);
        if (mask) {
          const crown = fromFoot(0, 0.7, REST_LEAN, s.unit).y;
          const hem = ribPoint(1, 0);
          const [a, b] = [fromFoot(-hem.r, hem.y, REST_LEAN, s.unit), fromFoot(hem.r, hem.y, REST_LEAN, s.unit)];
          const oy = s.y - s.rain.top;
          paintDry(mask.ctx, s.rain.width, s.rain.height, s.x + a.x + 3, s.x + b.x - 3, oy + crown, oy + Math.max(a.y, b.y));
          rain.style.maskImage = `url(${sheet.toDataURL()})`;
        }
        sheets.forEach((el, i) => {
          const c = document.createElement("canvas");
          const [w, h] = i ? [310, TILE] : [430, TILE];
          c.getContext("2d", PAINTED_ONCE); // read back below
          const z = sizeCanvas(c, w, h, Math.min(dpr, 1.5));
          if (z) paintRain(z.ctx, w, h, createRng(75 + i), i ? 96 : 62, i > 0);
          el.style.backgroundImage = `url(${c.toDataURL()})`;
          el.style.backgroundSize = `${w}px ${h}px`;
        });
        drips.forEach((d, i) => d.style.setProperty("--fall", `${(s.unit * (1.02 + 0.06 * i)).toFixed(0)}px`));
        const z = sizeCanvas(spray, s.spray.width, s.spray.height, Math.min(dpr, 1.5));
        ctx = z?.ctx ?? null;
        spray.style.transform = `translate(${s.spray.left}px,${s.spray.top}px)`;
        drawn = "";
        pose(s, true);
        paintSpray(s);
      },
      still: (s) => pose(s, true),
      frame: (now, dt) => {
        const s = api.scene();
        if (!s) return false;
        const p = api.pointer();
        const tall = s.unit * TALL;
        const near = p ? clamp(1.7 - Math.hypot(p.x - s.x, p.y - (s.y - tall * 0.4)) / (tall * 0.85), 0, 1) : 0;
        shelter(u, p ? p.x - s.x : 0, near, tall);
        if (now > nextGust) {
          nextGust = now + params.gust * (600 + 800 * rng());
          if (near === 0) u.lean.v += (rng() < 0.7 ? 1 : -1) * (0.1 + 0.16 * rng());
        }
        const moving = stepUmbrella(u, dt);
        const had = drops.length > 0;
        // Water leaves the hem along the turn: hard on the burst, then thinning with the spin.
        const n = u.burst ? 90 : u.spinV > 3 ? Math.round(u.spinV * 0.32) : 0;
        if (n) {
          const hem = ribPoint(1, u.shut.x);
          fling(drops, rng, (a) => {
            const q = fromFoot(hem.r * Math.cos(a), hem.y, u.lean.x, s.unit);
            return { x: s.x + q.x, y: s.y + q.y + Math.sin(a) * s.unit * 0.1, dx: Math.cos(a) * 0.9 - Math.sin(a) * 0.5, dy: -0.25 + 0.16 * Math.sin(a) };
          }, s.unit, n);
        }
        stepDrops(drops, dt, s.y);
        if (had || drops.length) paintSpray(s);
        const busy = moving || drops.length > 0;
        pose(s, !moving);
        if (busy) return true;
        api.wakeIn(Math.max(30, nextGust - now + 10));
        return false;
      },
      box: () => {
        const s = api.scene();
        return s && box(s);
      },
      onPointer: (p) => {
        const s = api.scene();
        return !!s && (Math.hypot(p.x - s.x, p.y - s.y + s.unit) < s.unit * TALL * 1.6 || u.target !== REST_LEAN);
      },
      onClick: (x, y) => {
        const s = api.scene();
        if (!s) return false;
        const b = box(s);
        if (x < b.left - 8 || x > b.left + b.width + 8 || y < b.top - 8 || y > b.top + b.height + 8) return false;
        return snap(u);
      },
      onScroll: (dy) => {
        u.lean.v += clamp(dy * 0.004, -0.35, 0.35);
      },
      force: {
        snap: () => {
          if (snap(u)) api.wake();
        },
      },
      dispose: () => gl?.dispose(),
    };
  });
}
