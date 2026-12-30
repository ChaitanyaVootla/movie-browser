/** How the silk looks: hair-thin, only seen where it catches the light, with the picture upside down in every drop of dew. */
import { clamp, lerp, PAINTED_ONCE, type Point } from "../kit";
import type { Strand } from "./net";
import { strandHealth } from "./net";
import { orbFade, type Orb } from "./orb";

/** The bright glass of the picture, hero px, and how far it reaches. */
export interface Glow {
  x: number;
  y: number;
  reach: number;
}
const LEVELS = 7;
const SILK = "255,240,216";

const nearGlow = (g: Glow, x: number, y: number) => 1 / (1 + ((x - g.x) ** 2 + (y - g.y) ** 2) / (g.reach * g.reach));
const wave = (v: number) => 0.5 + 0.5 * Math.sin(v);
/** A thread shines where it lies across the light; along it lies a slow uneven sparkle. */
function shine(g: Glow, ax: number, ay: number, bx: number, by: number, seed: number): number {
  const [mx, my] = [(ax + bx) / 2, (ay + by) / 2];
  const [dx, dy] = [bx - ax, by - ay];
  const [lx, ly] = [g.x - mx, g.y - my];
  const across = Math.abs(dx * ly - dy * lx) / (Math.hypot(dx, dy) * Math.hypot(lx, ly) + 1e-6);
  const spark = wave(mx * 0.061 + my * 0.083 + seed) * wave(mx * 0.017 - my * 0.029 + seed * 2.3);
  return clamp((0.2 + 0.5 * across ** 4 + 0.75 * spark * spark) * (0.45 + 0.8 * nearGlow(g, mx, my)), 0, 1);
}
/** Lines of one brightness are drawn together: a few strokes a frame, not hundreds. */
interface Batch {
  add: (ax: number, ay: number, bx: number, by: number, light: number) => void;
  flush: (ctx: CanvasRenderingContext2D, width: number, alpha: number) => void;
}
function createBatch(): Batch {
  const lines: number[][] = Array.from({ length: LEVELS }, () => []);
  return {
    add: (ax, ay, bx, by, light) => {
      const i = Math.round(clamp(light, 0, 1) * (LEVELS - 1));
      lines[i].push(ax, ay, bx, by);
    },
    flush: (ctx, width, alpha) => {
      ctx.lineCap = "round";
      ctx.lineWidth = width;
      lines.forEach((l, i) => {
        if (!l.length) return;
        ctx.strokeStyle = `rgba(${SILK},${((0.1 + (0.86 * i) / (LEVELS - 1)) * alpha).toFixed(3)})`;
        ctx.beginPath();
        for (let k = 0; k < l.length; k += 4) {
          ctx.moveTo(l[k], l[k + 1]);
          ctx.lineTo(l[k + 2], l[k + 3]);
        }
        ctx.stroke();
        l.length = 0;
      });
    },
  };
}
const batch = createBatch();

/** The line it hangs from: `slack` px of sag to one side; it sings with `ring` px when it was just pulled tight. */
export function drawLine(ctx: CanvasRenderingContext2D, g: Glow, a: Point, b: Point, slack: number, ring: number, clock: number, width: number, alpha = 1): void {
  const n = Math.max(6, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 11));
  const long = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  const [nx, ny] = [-(b.y - a.y) / long, (b.x - a.x) / long];
  let [px, py] = [a.x, a.y];
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    const off = Math.sin(Math.PI * t) * (ring * Math.sin(clock * 95) + 0.4 * slack) + Math.sin(Math.PI * 2 * t) * ring * 0.4 * Math.sin(clock * 141);
    const x = lerp(a.x, b.x, t) + nx * off;
    const y = lerp(a.y, b.y, t) + ny * off + Math.sin(Math.PI * t) * slack;
    batch.add(px, py, x, y, 0.14 + shine(g, px, py, x, y, 1.7));
    [px, py] = [x, y];
  }
  batch.flush(ctx, width, alpha);
}

/** A small star of silk where a thread is stuck to the glass. */
export function drawDisc(ctx: CanvasRenderingContext2D, p: Point, r: number, seed: number, grown: number, alpha: number): void {
  if (grown <= 0 || alpha <= 0) return;
  ctx.lineWidth = 0.8;
  ctx.strokeStyle = `rgba(${SILK},${(0.5 * alpha).toFixed(3)})`;
  ctx.beginPath();
  for (let i = 0; i < 11; i++) {
    const a = seed + i * 0.571 + 0.3 * Math.sin(seed * 7 + i * 2.1);
    const l = r * grown * (0.55 + 0.45 * wave(seed * 3 + i * 1.7));
    const bend = 0.35 * Math.sin(seed + i * 3.1);
    ctx.moveTo(p.x, p.y);
    ctx.quadraticCurveTo(p.x + Math.cos(a) * l * 0.6, p.y + Math.sin(a) * l * 0.6, p.x + Math.cos(a + bend) * l, p.y + Math.sin(a + bend) * l);
  }
  ctx.stroke();
  ctx.fillStyle = `rgba(${SILK},${(0.75 * alpha).toFixed(3)})`;
  ctx.beginPath();
  ctx.arc(p.x, p.y, Math.max(0.9, r * 0.13), 0, 7);
  ctx.fill();
}

export function drawStrand(ctx: CanvasRenderingContext2D, g: Glow, s: Strand, disc: number, width: number): void {
  const health = strandHealth(s);
  const { knots, threads } = s.net;
  const out = clamp(s.age / s.fly, 0, 1) * threads.length;
  const worn = clamp((s.age - s.life + 3.5) / 3.5, 0, 1);
  threads.forEach((t, i) => {
    if (t.cut || i > out) return;
    const [a, b] = [knots[t.a], knots[t.b]];
    const part = Math.min(1, out - i);
    const [x, y] = [lerp(a.x, b.x, part), lerp(a.y, b.y, part)];
    batch.add(a.x, a.y, x, y, 0.16 + shine(g, a.x, a.y, x, y, s.seed));
    // Worn out, single fibres stand off from it.
    if (worn > 0 && s.discs && (i * 7 + Math.floor(s.seed * 10)) % 3 === 0) {
      const l = 7 * worn;
      batch.add(a.x, a.y, a.x + l * Math.cos(i * 2.4 + s.seed), a.y + l * Math.sin(i * 2.4 + s.seed), 0.3);
    }
  });
  batch.flush(ctx, width * (1 - 0.25 * worn), health);
  if (!s.discs) return;
  drawDisc(ctx, knots[0], disc, s.seed, 1, health);
  drawDisc(ctx, knots[knots.length - 1], disc, s.seed + 2, clamp((s.age - s.fly * 0.8) / 0.08, 0, 1), health);
}

/** Drops of dew, painted once: the bright glass below, the dark above, as a drop turns the world over. */
export interface DewArt {
  drop: HTMLCanvasElement;
  spark: HTMLCanvasElement;
}
const DROP = 24;
export function paintDew(): DewArt | null {
  const sheet = (size: number, paint: (c: CanvasRenderingContext2D) => void): HTMLCanvasElement | null => {
    const el = document.createElement("canvas");
    el.width = el.height = size;
    const c = el.getContext("2d", PAINTED_ONCE);
    if (!c) return null;
    paint(c);
    return el;
  };
  const m = DROP / 2;
  const drop = sheet(DROP, (c) => {
    const body = c.createLinearGradient(0, 1, 0, DROP - 1);
    body.addColorStop(0, "rgba(24,16,12,.75)");
    body.addColorStop(0.45, "rgba(120,78,40,.5)");
    body.addColorStop(0.72, "rgba(255,206,128,.85)");
    body.addColorStop(1, "rgba(255,248,226,1)");
    c.fillStyle = body;
    c.beginPath();
    c.arc(m, m, m - 1.5, 0, 7);
    c.fill();
    c.strokeStyle = "rgba(255,236,204,.55)";
    c.lineWidth = 1.6;
    c.stroke();
    const glint = c.createRadialGradient(m + 3.4, m - 4, 0, m + 3.4, m - 4, 4.6);
    glint.addColorStop(0, "rgba(255,255,255,1)");
    glint.addColorStop(0.4, "rgba(255,255,255,.75)");
    glint.addColorStop(1, "rgba(255,255,255,0)");
    c.fillStyle = glint;
    c.fillRect(0, 0, DROP, DROP);
  });
  const spark = sheet(64, (c) => {
    const halo = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    halo.addColorStop(0, "rgba(255,246,222,.95)");
    halo.addColorStop(0.09, "rgba(255,232,184,.55)");
    halo.addColorStop(0.3, "rgba(255,206,130,.13)");
    halo.addColorStop(1, "rgba(255,190,110,0)");
    c.fillStyle = halo;
    c.fillRect(0, 0, 64, 64);
  });
  return drop && spark ? { drop, spark } : null;
}

export function drawOrb(ctx: CanvasRenderingContext2D, g: Glow, o: Orb, art: DewArt | null, disc: number, size: number): void {
  const fade = orbFade(o);
  if (fade <= 0) return;
  const { knots, threads } = o.net;
  const line = (kinds: readonly string[], width: number, alpha: number) => {
    for (const t of o.threads) {
      const th = threads[t.thread];
      if (!kinds.includes(t.kind) || th.cut || o.age < t.born) continue;
      const [a, b] = [knots[th.a], knots[th.b]];
      const grown = clamp((o.age - t.born) / t.takes, 0, 1);
      const light = shine(g, a.x, a.y, b.x, b.y, t.thread * 0.37);
      if (t.kind === "late") batch.add(a.x, a.y, b.x, b.y, light * grown);
      else batch.add(a.x, a.y, lerp(a.x, b.x, grown), lerp(a.y, b.y, grown), light);
    }
    batch.flush(ctx, width, alpha * fade);
  };
  line(["spiral", "late"], 0.8 * size, 0.72);
  line(["spoke"], 0.9 * size, 0.85);
  line(["mooring", "frame"], 1.15 * size, 1);
  for (const t of o.threads) if (t.kind === "mooring" && !threads[t.thread].cut) drawDisc(ctx, knots[threads[t.thread].a], disc, t.thread, clamp((o.age - t.born) / 0.1, 0, 1), fade);
  if (!art || o.age < o.spun) return;
  ctx.globalAlpha = fade;
  // The light comes over the web once when the dew has settled, from the bright side.
  const sweep = (o.age - o.spun - 1.6) / 1.5;
  for (const b of o.beads) {
    const grown = clamp((o.age - b.born) / 0.6, 0, 1);
    if (b.gone || grown <= 0 || threads[b.thread].cut) continue;
    const [p, q] = [knots[threads[b.thread].a], knots[threads[b.thread].b]];
    const [x, y] = [lerp(p.x, q.x, b.t), lerp(p.y, q.y, b.t)];
    const r = b.size * size * (0.4 + 0.6 * grown);
    ctx.drawImage(art.drop, x - r, y - r + r * 0.35, r * 2, r * 2);
    const near = nearGlow(g, x, y);
    const lit = sweep > 0 && sweep < 1 ? Math.max(0, 1 - Math.abs((x - g.x) / (o.radius * 2.6) + 1.15 - sweep * 2.1) * 4) : 0;
    const glint = (b.size > 1.75 ? 0.5 * near + 0.18 : 0) + lit * clamp(b.size - 0.5, 0, 1);
    if (glint < 0.04) continue;
    ctx.globalAlpha = fade * Math.min(1, glint);
    const h = 5.5 * r;
    ctx.drawImage(art.spark, x - h, y - h, h * 2, h * 2);
    ctx.globalAlpha = fade;
  }
  for (const d of o.drips) {
    const r = d.size * size;
    ctx.globalAlpha = fade * (1 - d.age / 0.55);
    ctx.drawImage(art.drop, d.x - r * 0.8, d.y - r * 1.3, r * 1.6, r * 2.6);
  }
  ctx.globalAlpha = 1;
}
