import { clamp, createRng, randomSeed, rectContains, runProp, sizeCanvas, styleWriter, type Rect } from "../kit";
import { textRowBoxes } from "../wheat/layout";
import { bakeBird, drawWing, pose, type Bird } from "./draw";
import type { WingParams } from "./params";
import { paintDown, plumageJobs } from "./plumage";
import { createWings, ruffle, stepWings, unfold } from "./wing";

/** The picture hangs from the right edge and its first head begins this far from it, px. */
const HEAD_FROM_RIGHT = 640;
/** Middle to an open wing's tip, folded wing units. */
const REACH = 2.28;
/** Each wing has its own canvas; this far past the middle, wing units: the folded quills cross there. */
const CROSS = 0.62;

interface Scene {
  /** px per wing unit. */
  unit: number;
  /** Between the shoulders. */
  x: number;
  y: number;
  /** What both wings can cover. */
  area: { width: number; height: number };
  /** How far a click opens them: less on a phone, where the picture's faces are just above. */
  wide: number;
  /** The folded wings. */
  body: Rect;
  logo: Rect;
  rows: Rect[];
  /** Where a head begins: the wing fades out before it, as if it went on behind. */
  faces: number;
}
export interface WingParts {
  layer: HTMLElement;
  /** Holds both wings and dims them where there is text. */
  dim: HTMLElement;
  wings: [HTMLCanvasElement, HTMLCanvasElement];
  down: HTMLCanvasElement[];
  params: WingParams;
}
interface Curl {
  x: number;
  y: number;
  vy: number;
  phase: number;
  age: number;
  life: number;
}
/** Dim behind the letters and nearly gone behind the text: painted once, used as a CSS mask. */
function paintMask(s: Scene): string {
  const c = document.createElement("canvas");
  const z = sizeCanvas(c, s.area.width, s.area.height, 0.5);
  if (!z) return "";
  const { ctx } = z;
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, s.area.width, s.area.height);
  ctx.globalCompositeOperation = "destination-out";
  const soft = (r: Rect, alpha: number, blur: number) => {
    // A blurred box: drawn far away, only its shadow lands here.
    ctx.shadowColor = `rgba(0,0,0,${alpha})`;
    ctx.shadowBlur = blur;
    ctx.shadowOffsetX = 4000 * z.size.dpr;
    ctx.fillRect(r.left - 4000, r.top, r.width, r.height);
  };
  soft({ left: s.logo.left, top: s.logo.top + s.logo.height * 0.16, width: s.logo.width, height: s.logo.height * 0.84 }, 0.56, 18);
  for (const r of s.rows) soft({ left: r.left - 8, top: r.top - 6, width: r.width + 16, height: r.height + 12 }, 0.9, 10);
  if (s.faces <= s.area.width + 1) {
    ctx.shadowColor = "transparent";
    const g = ctx.createLinearGradient(s.faces - 70, 0, s.faces - 4, 0);
    g.addColorStop(0, "rgba(0,0,0,0)");
    g.addColorStop(1, "#000");
    ctx.fillStyle = g;
    ctx.fillRect(s.faces - 70, 0, 80, s.area.height);
  }
  return c.toDataURL();
}

const rightFrom = (s: Scene) => Math.max(0, Math.round(s.x - s.unit * CROSS));

export function runWings({ layer, dim, wings, down, params }: WingParts): () => void {
  const rng = createRng(randomSeed());
  return runProp<Scene>(layer, (api) => {
    const w = createWings(createRng(666));
    const moveDown = down.map((d) => styleWriter(d, "transform"));
    const showDown = down.map((d) => styleWriter(d, "opacity"));
    const curls: (Curl | null)[] = down.map(() => null);
    const pens: [CanvasRenderingContext2D | null, CanvasRenderingContext2D | null] = [null, null];
    let bird: Bird | null = null;
    let ratio = 1;
    let painted = "";
    let growing = 0;
    let nextShrug = performance.now() + 9000;
    let dropped = false;
    let settled = true;
    let lifted: [boolean, boolean] = [false, false];

    const drawSide = (s: Scene, side: 0 | 1) => {
      const ctx = pens[side];
      if (!ctx || !bird) return;
      ctx.clearRect(0, 0, s.area.width, s.area.height);
      drawWing(ctx, bird, side, { x: s.x - (side ? rightFrom(s) : 0), y: s.y, unit: s.unit }, ratio);
    };
    const draw = (s: Scene) => {
      if (bird) pose(w, bird);
      drawSide(s, 0);
      drawSide(s, 1);
    };
    /** Paints the plumage in short slices, then shows the wings. */
    const grow = (unit: number, dpr: number) => {
      const mine = ++growing;
      const { lit, jobs } = plumageJobs(unit, dpr, createRng(1667));
      const next = () => {
        if (mine !== growing) return;
        const job = jobs.shift();
        if (job) {
          job();
          setTimeout(next, 0);
          return;
        }
        bird = bakeBird(w, lit, unit, dpr);
        const s = api.scene();
        if (s) draw(s);
        dim.style.opacity = "1";
      };
      setTimeout(next, 0);
    };
    const shed = (s: Scene) => {
      curls.forEach((_, i) => {
        const side = i % 2 ? 1 : -1;
        curls[i] = { x: Math.min(s.x + side * s.unit * (0.5 + 1.3 * rng()), s.faces - s.unit * 0.4), y: s.y - s.unit * (0.5 + 0.7 * rng()) * s.wide ** 2, vy: -s.unit * (0.12 + 0.2 * rng()) * s.wide ** 2, phase: rng() * 7, age: -0.25 * rng() * i, life: 3.4 + rng() * 1.6 };
      });
    };
    const stepCurls = (s: Scene, dt: number): boolean => {
      let alive = false;
      curls.forEach((c, i) => {
        if (!c) return;
        c.age += dt;
        if (c.age > c.life) {
          curls[i] = null;
          showDown[i]("0");
          return;
        }
        alive = true;
        if (c.age < 0) return;
        c.vy += (s.unit * 0.27 - c.vy) * (1 - Math.exp(-dt * 1.6));
        const sway = Math.sin(c.age * 1.9 + c.phase);
        c.y += (c.vy - Math.abs(sway) * s.unit * 0.07) * dt;
        const x = c.x + sway * s.unit * 0.16;
        moveDown[i](`translate3d(${x.toFixed(1)}px,${c.y.toFixed(1)}px,0) rotate(${(sway * 0.7 + c.phase).toFixed(3)}rad)`);
        showDown[i]((Math.min(1, c.age * 4) * Math.min(1, (c.life - c.age) / 1.1) * 0.85).toFixed(2));
      });
      return alive;
    };

    return {
      id: "devil-wings",
      place: (l, section, origin) => {
        const ink = l.ink;
        if (!ink) return null;
        const head = l.phone ? 0 : Math.max(0, 64 - origin.top);
        const x = ink.left + ink.width / 2;
        const y = ink.top + ink.height * 0.36;
        const faces = l.phone ? l.width * 2 : Math.max(l.width - HEAD_FROM_RIGHT, ink.left + 80);
        const unit = (l.phone ? clamp(ink.width * 0.36, 60, 92) : clamp(Math.min(ink.width * 0.45, (y - head) / 0.76, l.height * 0.42, Math.max(150, (faces - 20 - x) / REACH)), 90, 230)) * params.size;
        const top = y - unit * 0.88;
        const rows = textRowBoxes(layer, section, origin).filter((r) => r.top > ink.top + ink.height * 0.7);
        return {
          unit,
          x,
          y,
          wide: l.phone ? 0.7 : 1,
          area: { width: Math.round(Math.min(l.width, faces, x + unit * 2.85)), height: Math.round(Math.min(l.height, y + unit * 1.6)) },
          body: { left: x - unit * 1.25, top, width: unit * 2.5, height: unit * 1.7 },
          logo: ink,
          rows,
          faces,
        };
      },
      paint: (s, dpr) => {
        const key = `${Math.round(s.unit)}@${dpr}`;
        if (key !== painted) {
          painted = key;
          grow(s.unit, dpr);
          down.forEach((d, i) => {
            const size = s.unit * (0.13 + 0.03 * (i % 3));
            const z = sizeCanvas(d, size, size, dpr);
            if (z) paintDown(z.ctx, size, createRng(40 + i));
          });
        }
        const from = rightFrom(s);
        [Math.min(s.area.width, Math.round(s.x + s.unit * CROSS)), s.area.width - from].forEach((width, i) => {
          const z = sizeCanvas(wings[i], Math.max(1, width), s.area.height, dpr);
          pens[i] = z?.ctx ?? null;
          ratio = z?.size.dpr ?? 1;
        });
        wings[1].style.left = `${from}px`;
        dim.style.width = `${s.area.width}px`;
        dim.style.height = `${s.area.height}px`;
        dim.style.maskImage = `url(${paintMask(s)})`;
        draw(s);
      },
      still: (s) => draw(s),
      frame: (now, dt) => {
        const s = api.scene();
        if (!s) return false;
        if (now > nextShrug) {
          nextShrug = now + params.shrug * (650 + 700 * rng());
          // They settle themselves: a ripple from one shoulder to the tip.
          const side = w.sides[rng() < 0.5 ? 0 : 1];
          if (w.t < 0) for (const f of side) ruffle(f, (0.25 + 0.5 * rng()) * (0.5 + f.at * 0.4));
        }
        const moving = stepWings(w, dt, s.wide);
        if (w.t > 0.42 && !dropped) {
          dropped = true;
          shed(s);
        } else if (w.t < 0) dropped = false;
        const falling = stepCurls(s, dt);
        if (w.arms || !settled) draw(s);
        else for (const side of [0, 1] as const) if (w.ruffled[side] || lifted[side]) drawSide(s, side);
        lifted = [...w.ruffled];
        // One last clean frame once all is still.
        settled = !w.arms;
        if (moving || falling || lifted[0] || lifted[1]) return true;
        api.wakeIn(Math.max(30, nextShrug - now + 10));
        return false;
      },
      box: () => api.scene()?.body ?? null,
      onPointer: (p) => {
        const s = api.scene();
        if (!s) return false;
        const speed = Math.hypot(p.vx, p.vy);
        const reach = s.unit * 0.42;
        let touched = false;
        if (!bird) return false;
        for (const side of bird.cells) for (const c of side) {
          const { f } = c;
          const [far, k] = [f.length * c.seen * 0.55, s.unit * bird.scale];
          const [x, y] = [s.x + (c.x + c.dir * Math.cos(c.angle) * far) * k, s.y - (c.y + Math.sin(c.angle) * far) * k];
          const near = 1 - Math.hypot(x - p.x, y - p.y) / reach;
          if (near <= 0) continue;
          touched = true;
          // Swept along with the hand, small feathers more than quills.
          const along = clamp((p.vx * c.dir - p.vy * 0.4) / 700, -1, 1);
          ruffle(f, near * (along * 0.9 + (rng() - 0.35) * 0.5) * clamp(speed / 350, 0.12, 1) * (f.kind === "primary" ? 0.45 : f.kind === "small" ? 1.5 : 0.9));
        }
        return touched;
      },
      onClick: (x, y) => {
        const s = api.scene();
        if (!s || !rectContains(s.body, x, y)) return false;
        return unfold(w);
      },
      onScroll: (dy) => {
        for (const side of w.sides) for (const f of side) ruffle(f, clamp(dy * 0.006, -0.4, 0.4) * (0.4 + rng()));
      },
      clickAt: () => {
        const s = api.scene();
        return s && { x: s.x + s.unit * 0.7, y: s.y - s.unit * 0.75 };
      },
      dispose: () => {
        growing++;
      },
      force: {
        unfold: () => {
          if (unfold(w)) api.wake();
        },
      },
    };
  });
}
