/**
 * Balloon sprites, drawn once per balloon in code (no studio art): a latex
 * party balloon, a little uneven, slightly egg-shaped with a pinched neck and
 * a tied nub. Soft, not glossy: light comes through the latex (a brighter,
 * more saturated core), the sun of the still catches its edge like the big
 * bunch in the picture, a broad soft highlight sits upper left, a faint
 * sky-blue rim on the right picks up the still's sky, and a soft shadow under it darkens whatever balloon is behind.
 */

export interface BalloonSprite {
  canvas: HTMLCanvasElement;
  /** The balloon's centre in sprite CSS px. */
  cx: number;
  cy: number;
  /** Sprite size in CSS px. */
  w: number;
  h: number;
}

function hexRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function mix(c: [number, number, number], to: [number, number, number], k: number): string {
  return `rgb(${Math.round(c[0] + (to[0] - c[0]) * k)} ${Math.round(c[1] + (to[1] - c[1]) * k)} ${Math.round(c[2] + (to[2] - c[2]) * k)})`;
}

function rgba(c: [number, number, number], a: number): string {
  return `rgb(${c[0]} ${c[1]} ${c[2]} / ${a})`;
}

/**
 * The balloon outline, centred at (0, 0), radius r wide and 1.16 r tall, with
 * its neck at the bottom. `wob` gives each balloon its own small unevenness.
 */
export function balloonPath(ctx: CanvasRenderingContext2D | Path2D, r: number, wob: readonly number[]): void {
  const n = 64;
  const rv = r * 1.16;
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * Math.PI * 2;
    const ct = Math.cos(t);
    // Wider above the middle, tapering into a pinched neck at the bottom.
    let x = Math.sin(t) * r * (1 + 0.06 * ct);
    let y = -ct * rv;
    const dn = (t - Math.PI) / 0.42;
    x *= 1 - 0.55 * Math.exp(-dn * dn);
    if (ct < 0) y *= 1 + 0.05 * -ct;
    const u = 1 + wob[0] * Math.sin(2 * t + wob[1]) + wob[2] * Math.sin(3 * t + wob[3]);
    x *= u;
    y *= u;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

/** Paints one balloon. `shade` 0..1 darkens it (a balloon at the back of the bunch). */
export function paintBalloon(hex: string, r: number, dpr: number, shade: number, wob: readonly number[]): BalloonSprite | null {
  const pad = Math.ceil(r * 0.55);
  const w = Math.ceil(r * 2 + pad * 2);
  const h = Math.ceil(r * 2.9 + pad * 2);
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(w * dpr);
  canvas.height = Math.ceil(h * dpr);
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const cx = w / 2;
  const cy = pad + r * 1.2;
  ctx.setTransform(dpr, 0, 0, dpr, dpr * cx, dpr * cy);
  const base = hexRgb(hex);
  const dark: [number, number, number] = [base[0] * 0.42, base[1] * 0.4, base[2] * 0.46];
  const white: [number, number, number] = [255, 250, 244];
  const rv = r * 1.16;

  // Soft shadow under it: falls on the balloon behind (and nothing else, it is faint).
  ctx.save();
  ctx.filter = `blur(${Math.max(1, r * 0.16)}px)`;
  ctx.fillStyle = "rgb(8 10 20 / 0.32)";
  ctx.beginPath();
  ctx.ellipse(r * 0.1, r * 0.16, r * 0.98, rv * 0.98, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const body = new Path2D();
  balloonPath(body, r, wob);

  // Body: light through the latex, brighter and more saturated low and right of centre.
  const g = ctx.createRadialGradient(r * 0.12, r * 0.15, r * 0.05, 0, 0, r * 1.25);
  g.addColorStop(0, mix(base, white, 0.18));
  g.addColorStop(0.45, mix(base, white, 0.02));
  g.addColorStop(0.8, mix(base, dark, 0.26));
  g.addColorStop(1, mix(base, dark, 0.52));
  ctx.globalAlpha = 0.92;
  ctx.fillStyle = g;
  ctx.fill(body);
  ctx.globalAlpha = 1;

  ctx.save();
  ctx.clip(body);
  // The neck: thicker latex, darker.
  const neck = ctx.createLinearGradient(0, rv * 0.55, 0, rv * 1.1);
  neck.addColorStop(0, rgba(dark.map(Math.round) as [number, number, number], 0));
  neck.addColorStop(1, rgba(dark.map(Math.round) as [number, number, number], 0.55));
  ctx.fillStyle = neck;
  ctx.fillRect(-r, rv * 0.5, r * 2, rv * 0.7);
  // The still's sun shines through the thin latex: a pale, saturated edge, strongest low and left.
  const lit = ctx.createLinearGradient(-r * 0.8, rv * 0.8, r * 0.8, -rv * 0.8);
  const pale = mix(base, white, 0.5).slice(4, -1);
  lit.addColorStop(0, `rgb(${pale} / 0.55)`);
  lit.addColorStop(0.5, `rgb(${pale} / 0.18)`);
  lit.addColorStop(1, `rgb(${pale} / 0.28)`);
  ctx.strokeStyle = lit;
  ctx.lineWidth = r * 0.13;
  ctx.stroke(body);
  // Sky rim on the right (the still is lit by a blue sky).
  const rim = ctx.createRadialGradient(-r * 0.25, -r * 0.1, r * 0.95, -r * 0.1, 0, r * 1.25);
  rim.addColorStop(0, "rgb(170 215 255 / 0)");
  rim.addColorStop(1, "rgb(170 215 255 / 0.32)");
  ctx.fillStyle = rim;
  ctx.fillRect(-r * 1.3, -rv * 1.3, r * 2.6, rv * 2.6);
  // Broad soft highlight upper left (latex is satin, not glass).
  ctx.save();
  ctx.translate(-r * 0.4, -rv * 0.45);
  ctx.rotate(-0.6);
  ctx.scale(0.62, 1);
  const hl = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 0.5);
  hl.addColorStop(0, "rgb(255 255 255 / 0.5)");
  hl.addColorStop(0.45, "rgb(255 255 255 / 0.2)");
  hl.addColorStop(1, "rgb(255 255 255 / 0)");
  ctx.fillStyle = hl;
  ctx.fillRect(-r, -r, r * 2, r * 2);
  ctx.restore();
  // A faint second reflection lower right, where the latex is stretched thin.
  const h2 = ctx.createRadialGradient(r * 0.42, rv * 0.42, 0, r * 0.42, rv * 0.42, r * 0.32);
  h2.addColorStop(0, "rgb(255 255 255 / 0.12)");
  h2.addColorStop(1, "rgb(255 255 255 / 0)");
  ctx.fillStyle = h2;
  ctx.fillRect(0, 0, r, rv);
  // Depth: balloons at the back of the bunch sit in the others' shade.
  if (shade > 0) {
    ctx.fillStyle = `rgb(6 8 18 / ${Math.min(0.5, shade).toFixed(3)})`;
    ctx.fillRect(-r * 1.3, -rv * 1.3, r * 2.6, rv * 2.6);
  }
  ctx.restore();

  // Edge: the darker, thicker latex at the silhouette.
  ctx.lineWidth = Math.max(0.5, r * 0.03);
  ctx.strokeStyle = rgba(dark.map(Math.round) as [number, number, number], 0.3);
  ctx.stroke(body);

  // The tied nub under the neck.
  const ny = rv * 1.06;
  ctx.fillStyle = mix(base, dark, 0.45);
  ctx.beginPath();
  ctx.moveTo(-r * 0.07, ny - r * 0.04);
  ctx.quadraticCurveTo(-r * 0.14, ny + r * 0.1, -r * 0.08, ny + r * 0.14);
  ctx.lineTo(r * 0.08, ny + r * 0.14);
  ctx.quadraticCurveTo(r * 0.14, ny + r * 0.1, r * 0.07, ny - r * 0.04);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = mix(base, white, 0.2);
  ctx.fillRect(-r * 0.05, ny + r * 0.03, r * 0.04, r * 0.03);
  return { canvas, cx, cy, w, h };
}
