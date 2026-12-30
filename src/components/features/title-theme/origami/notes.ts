/** Banknotes of no bank: our own engraving, painted once, bent in strips and let fall by CSS (nothing runs on the main thread). */
import { PAINTED_ONCE, createRng } from "../kit";

export interface NoteLane {
  /** Left edge, px. */
  x: number;
  /** Width, px (half as high). */
  w: number;
  /** Seconds for the whole fall, and how far into it it starts (0..1). */
  fall: number;
  start: number;
  sway: number;
  spin: number;
  dim: number;
}

/** Pure: where notes may fall. `from`..`to` is the free strip between the prop and the cast; one far note falls behind the prop, one along the right edge. */
export function noteLanes(count: number, from: number, to: number, width: number, phone: boolean): NoteLane[] {
  const rng = createRng(1903);
  const room = to - from;
  const out: NoteLane[] = [];
  // Little room (a small window): only the far note behind the prop and the one at the right edge.
  const picks = Array.from({ length: count }, (_, i) => i).filter((i) => phone || room > 120 || i === 1 || i === 3);
  for (const i of picks) {
    const near = [0.95, 0.62, 1.15, 0.5, 0.78, 0.6][i] ?? 0.7;
    const w = (phone ? 42 : 92) * near;
    const share = [0.62, -0.7, 0.1, 0.92, 0.95, 0.4][i] ?? rng();
    const edge = i === 3;
    out.push({
      x: edge ? width - w * (1.15 + 0.9 * i * 0.2) : from + (share < 0 ? share * 190 : (room - w) * share),
      w,
      fall: (phone ? 13 : 17) / (0.72 + 0.28 * near) + rng() * 3,
      start: (i * 0.618 + 0.13) % 1,
      sway: w * (0.34 + 0.25 * rng()),
      spin: 6.5 + 4 * rng(),
      dim: 0.4 + 0.42 * near * (phone ? 0.8 : 1),
    });
  }
  return out;
}

const W = 256;
const H = 128;

/** The engraving: a lathe border, two rosettes and a paper bird in an oval, worn and folded once. */
export function paintNote(): HTMLCanvasElement | null {
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d", PAINTED_ONCE);
  if (!ctx) return null;
  const rng = createRng(50);
  const paper = ctx.createLinearGradient(0, 0, W, H);
  paper.addColorStop(0, "#b3a883");
  paper.addColorStop(0.5, "#cbbf98");
  paper.addColorStop(1, "#998e6c");
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, W, H);
  const ink = (a: number, warm = false) => (warm ? `rgba(120,44,24,${a})` : `rgba(22,44,34,${a})`);
  ctx.lineWidth = 0.7;
  // Lathe border: two waves out of step all the way round.
  for (const [amp, shift] of [[4.5, 0], [4.5, Math.PI], [2.4, Math.PI / 2]] as const) {
    ctx.strokeStyle = ink(0.62);
    ctx.beginPath();
    for (let i = 0; i <= 900; i++) {
      const s = (i / 900) * 2 * (W + H - 40);
      const a = Math.sin(s * 0.42 + shift) * amp;
      const [bw, bh] = [W - 20, H - 20];
      const [x, y] = s < bw ? [10 + s, 10 + a] : s < bw + bh ? [W - 10 + a, 10 + s - bw] : s < 2 * bw + bh ? [W - 10 - (s - bw - bh), H - 10 + a] : [10 + a, H - 10 - (s - 2 * bw - bh)];
      if (i) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    }
    ctx.stroke();
  }
  const rosette = (cx: number, cy: number, r: number, k: number, warm: boolean) => {
    for (let ring = 0; ring < 4; ring++) {
      ctx.strokeStyle = ink(0.5, warm);
      ctx.beginPath();
      for (let i = 0; i <= 420; i++) {
        const a = (i / 420) * Math.PI * 2;
        const q = r * (0.42 + 0.17 * ring) * (1 + 0.2 * Math.cos(a * k + ring * 0.8));
        if (i) ctx.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q);
        else ctx.moveTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q);
      }
      ctx.stroke();
    }
  };
  rosette(48, H / 2, 32, 12, true);
  rosette(W - 48, H / 2, 32, 9, false);
  rosette(W - 48, H / 2, 17, 7, true);
  // Fine lines in the ground, as engravers fill a field.
  ctx.strokeStyle = ink(0.2);
  for (let y = 22; y < H - 20; y += 2.4) {
    ctx.beginPath();
    for (let x = 84; x <= W - 84; x += 3) ctx.lineTo(x, y + Math.sin(x * 0.09 + y * 0.12) * 1.8);
    ctx.stroke();
  }
  ctx.fillStyle = "rgba(196,184,148,0.92)";
  ctx.strokeStyle = ink(0.85);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(W / 2, H / 2, 31, 41, 0, 0, 7);
  ctx.fill();
  ctx.stroke();
  // The bird, hatched facet by facet.
  const facet = (p: readonly (readonly [number, number])[], angle: number, step: number) => {
    ctx.save();
    ctx.beginPath();
    p.forEach(([x, y], i) => (i ? ctx.lineTo(W / 2 + x, H / 2 + y) : ctx.moveTo(W / 2 + x, H / 2 + y)));
    ctx.closePath();
    ctx.lineWidth = 0.9;
    ctx.strokeStyle = ink(0.9);
    ctx.stroke();
    ctx.clip();
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    for (let d = -60; d < 60; d += step) {
      const [c, s] = [Math.cos(angle), Math.sin(angle)];
      ctx.moveTo(W / 2 - s * d - c * 60, H / 2 + c * d - s * 60);
      ctx.lineTo(W / 2 - s * d + c * 60, H / 2 + c * d + s * 60);
    }
    ctx.stroke();
    ctx.restore();
  };
  facet([[-8, 6], [2, -30], [9, 8]], 1.2, 2.2);
  facet([[-8, 6], [9, 8], [1, 18]], 0.2, 1.4);
  facet([[7, 6], [20, -14], [11, 9]], 0.9, 1.7);
  facet([[20, -14], [27, -8], [19, -10]], 0.1, 1.2);
  facet([[-7, 5], [-24, -16], [-10, 11]], 2.2, 1.7);
  // Handled: blotches, one hard fold, soft dirty edges.
  for (let i = 0; i < 34; i++) {
    const [x, y, r] = [rng() * W, rng() * H, 8 + 26 * rng()];
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(30,20,8,${(0.05 + 0.1 * rng()).toFixed(3)})`);
    g.addColorStop(1, "rgba(30,20,8,0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  ctx.fillStyle = "rgba(20,12,4,0.3)";
  ctx.fillRect(W * 0.497, 0, 1.6, H);
  ctx.fillStyle = "rgba(225,215,180,0.2)";
  ctx.fillRect(W * 0.504, 0, 1.4, H);
  return canvas;
}

const STRIPS = 6;

/** Builds the falling notes in `host`: each a chain of strips hinged on the last, so it keeps a bend while it turns. Returns the remover. */
export function hangNotes(host: HTMLElement, lanes: readonly NoteLane[], height: number, picture: string): () => void {
  const made: HTMLElement[] = [];
  for (const [i, l] of lanes.entries()) {
    const div = (part: string, parent: HTMLElement) => {
      const e = document.createElement("div");
      e.dataset.part = part;
      parent.append(e);
      return e;
    };
    const fall = div("fall", host);
    const h = l.w / 2;
    const vars: Record<string, string> = {
      left: `${l.x.toFixed(1)}px`,
      width: `${l.w.toFixed(1)}px`,
      height: `${h.toFixed(1)}px`,
      opacity: l.dim.toFixed(2),
      "--from": `${(-l.w * 1.2).toFixed(0)}px`,
      "--to": `${(height + l.w * 0.6).toFixed(0)}px`,
      "--fall": `${l.fall.toFixed(2)}s`,
      "--wait": `${(-l.fall * l.start).toFixed(2)}s`,
      "--sway": `${l.sway.toFixed(1)}px`,
      "--spin": `${l.spin.toFixed(2)}s`,
      "--lead": `${(-i * 1.37).toFixed(2)}s`,
      "--way": i % 2 ? "-1" : "1",
    };
    for (const [k, v] of Object.entries(vars)) fall.style.setProperty(k, v);
    let parent = div("tumble", div("sway", fall));
    const w = l.w / STRIPS;
    for (let k = 0; k < STRIPS; k++) {
      const s = div("strip", parent);
      s.style.cssText = `width:${(w + 0.4).toFixed(2)}px;height:${h.toFixed(1)}px;left:${k ? w.toFixed(2) : 0}px;background-image:linear-gradient(rgba(12,4,4,${(0.12 + 0.1 * Math.abs(k - 1.5)).toFixed(2)}) 0 0),url(${picture});background-size:100% 100%,${l.w.toFixed(1)}px ${h.toFixed(1)}px;background-position:0 0,${(-k * w).toFixed(2)}px 0;transform:rotateY(${k ? 13 - 5 * (k % 2) + i * 2 : -30}deg)`;
      parent = s;
    }
    made.push(fall);
  }
  return () => made.forEach((e) => e.remove());
}
