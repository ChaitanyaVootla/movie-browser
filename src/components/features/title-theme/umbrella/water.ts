/** Water round the umbrella: painted sheets moved by CSS (rain, splashes, drips) and the wheel of drops it flings. */
export interface Drop {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  age: number;
  life: number;
}

/** One sheet of rain that tiles top to bottom. */
export function paintRain(ctx: CanvasRenderingContext2D, w: number, h: number, rng: () => number, n: number, far: boolean): void {
  ctx.lineCap = "round";
  for (let i = 0; i < n; i++) {
    const x = rng() * w;
    const y = rng() * h;
    const len = (far ? 11 : 21) * (0.6 + rng() * 0.9);
    const a = (far ? 0.17 : 0.34) * (0.5 + rng() * 0.6);
    for (const oy of [0, -h]) {
      const g = ctx.createLinearGradient(x, y + oy, x, y + oy + len);
      g.addColorStop(0, "rgba(190,208,226,0)");
      g.addColorStop(1, `rgba(206,222,238,${a})`);
      ctx.strokeStyle = g;
      ctx.lineWidth = far ? 0.8 : 1.15;
      ctx.beginPath();
      ctx.moveTo(x, y + oy);
      ctx.lineTo(x, y + oy + len);
      ctx.stroke();
    }
  }
}

/** Where it rains: over the title's side of the hero, thinning into the picture, none in the dry room under the cloth (left..right, crown, hem in px). */
export function paintDry(ctx: CanvasRenderingContext2D, w: number, h: number, left: number, right: number, crown: number, hem: number): void {
  const g = ctx.createLinearGradient(0, 0, w, 0);
  g.addColorStop(0, "#000");
  g.addColorStop(0.62, "#000");
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = "destination-out";
  ctx.beginPath();
  ctx.moveTo(left, h);
  ctx.lineTo(left, hem);
  ctx.quadraticCurveTo(left + (right - left) * 0.12, crown, (left + right) / 2, crown - 2);
  ctx.quadraticCurveTo(right - (right - left) * 0.12, crown, right, hem);
  ctx.lineTo(right, h);
  ctx.fill();
  ctx.globalCompositeOperation = "destination-in";
  const v = ctx.createLinearGradient(0, 0, 0, h);
  v.addColorStop(0, "#000");
  v.addColorStop(0.55, "#000");
  v.addColorStop(1, "rgba(0,0,0,0.25)");
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, w, h);
}

/** Rain breaking on the cloth: broken crowns of fine drops and a breath of mist along the arc `at(u)`, u -1..1. */
export function paintSplash(ctx: CanvasRenderingContext2D, at: (u: number) => { x: number; y: number }, unit: number, rng: () => number): void {
  for (let i = 0; i < 13; i++) {
    const p = at(-0.96 + 1.92 * rng());
    const k = 0.5 + rng();
    for (let j = 0; j < 7; j++) {
      const a = -Math.PI * (0.08 + 0.84 * rng());
      const d = unit * 0.075 * k * (0.35 + rng());
      ctx.fillStyle = `rgba(214,228,242,${0.22 + 0.5 * rng()})`;
      ctx.beginPath();
      ctx.arc(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d * 0.85, unit * (0.003 + 0.006 * rng()), 0, 7);
      ctx.fill();
    }
    const m = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, unit * 0.12 * k);
    m.addColorStop(0, "rgba(186,204,222,0.15)");
    m.addColorStop(1, "rgba(186,204,222,0)");
    ctx.fillStyle = m;
    ctx.fillRect(p.x - unit * 0.2, p.y - unit * 0.2, unit * 0.4, unit * 0.4);
  }
}

/** The wet ground it stands on: a thin puddle, wet to the edge of the cloth, dark and dry inside. */
export function paintPuddle(ctx: CanvasRenderingContext2D, w: number, h: number, rng: () => number): void {
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.scale(1, h / w);
  const ring = ctx.createRadialGradient(0, 0, 0, 0, 0, w / 2);
  ring.addColorStop(0, "rgba(4,8,14,0.6)");
  ring.addColorStop(0.36, "rgba(8,14,22,0.34)");
  ring.addColorStop(0.7, "rgba(120,142,166,0.1)");
  ring.addColorStop(1, "rgba(110,134,160,0)");
  ctx.fillStyle = ring;
  ctx.beginPath();
  ctx.arc(0, 0, w / 2, 0, 7);
  ctx.fill();
  ctx.restore();
  for (let i = 0; i < 8; i++) {
    const a = rng() * Math.PI * 2;
    const r = 0.33 + rng() * 0.13;
    ctx.strokeStyle = `rgba(196,214,232,${0.04 + rng() * 0.09})`;
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.ellipse(w / 2 + Math.cos(a) * w * r, h / 2 + Math.sin(a) * h * r, w * (0.012 + rng() * 0.03), h * (0.02 + rng() * 0.05), 0, 0, 7);
    ctx.stroke();
  }
}

/** The wheel: drops leave the hem along its turn. `rim(i)` gives a hem point and its outward direction. */
export function fling(drops: Drop[], rng: () => number, rim: (a: number) => { x: number; y: number; dx: number; dy: number }, unit: number, n: number): void {
  for (let i = 0; i < n && drops.length < 260; i++) {
    const p = rim(rng() * Math.PI * 2);
    const v = unit * (1.9 + 3.1 * rng());
    drops.push({ x: p.x, y: p.y, vx: p.dx * v + (rng() - 0.5) * unit * 0.5, vy: p.dy * v - unit * (0.5 + 1.5 * rng()), r: unit * (0.0028 + 0.0075 * rng() ** 3), age: 0, life: 0.55 + 0.6 * rng() });
  }
}
export function stepDrops(drops: Drop[], dt: number, floor: number): void {
  for (let i = drops.length - 1; i >= 0; i--) {
    const d = drops[i];
    d.age += dt;
    d.vy += 1100 * dt;
    d.vx *= Math.exp(-dt * 1.1);
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    if (d.age > d.life || d.y > floor + 6) drops.splice(i, 1);
  }
}
/** Drops drawn as the short streaks a shutter sees. */
export function paintDrops(ctx: CanvasRenderingContext2D, drops: Drop[]): void {
  ctx.lineCap = "round";
  ctx.strokeStyle = "rgb(212,228,244)";
  for (const d of drops) {
    ctx.globalAlpha = 0.72 * (1 - (d.age / d.life) ** 2);
    ctx.lineWidth = d.r * 2;
    ctx.beginPath();
    ctx.moveTo(d.x, d.y);
    ctx.lineTo(d.x - d.vx * 0.024, d.y - d.vy * 0.024);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}
