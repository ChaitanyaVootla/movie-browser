/**
 * The flux capacitor's light, redrawn each frame into a canvas that is
 * SCREENED over the hero (so it only ever brightens: the tubes over the
 * painted box, the spill over the logo's top edge and the picture). Travelling
 * pulses (a hot head with a comet tail, never a blink of the whole tube), the
 * hub's glow, the glass's reflection, and the firing bloom.
 */

import type { FluxGeometry, Pt } from "./art";
import { tubeLight, type Chase } from "./chase";

type Ctx = CanvasRenderingContext2D;

/** Samples along each tube for the light gradient. */
const SAMPLES = 17;
const CORE = "255,246,220";
const WARM = "255,196,110";

export interface LightOptions {
  /** Governor level 2: skip the glows. */
  cheap: boolean;
  /** The canvas's device pixel ratio (shadow blur is not scaled by the transform). */
  dpr: number;
  /** Where the logo's nearest top edge is, in box space (gets a little extra warmth), if any. */
  toward?: Pt | null;
}

function lerpPt(a: Pt, b: Pt, t: number): Pt {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

/** Clears and redraws the light. `ctx` is already transformed to box space. */
export function paintLight(ctx: Ctx, g: FluxGeometry, c: Chase, pad: number, opt: LightOptions): void {
  const { S, W, win, hub } = g;
  ctx.clearRect(-pad, -pad, W + pad * 2, S + pad * 2);

  // The light along a tube (the three run in step, so one row serves all three).
  let sum = 0;
  const row: number[] = [];
  for (let k = 0; k < SAMPLES; k++) {
    const v = tubeLight(c.pulses, k / (SAMPLES - 1), c.level);
    row.push(v);
    sum += v;
  }
  const lit = Math.max(...row) >= 0.01;
  const energy = Math.min(1.4, sum / (SAMPLES * 1.4) + c.hub * 0.45);
  const bloom = c.bloom;

  ctx.globalCompositeOperation = "lighter";

  // Spill on everything round the box (the logo's top edge included).
  const spillA = 0.17 * energy + 0.06 * c.level;
  if (spillA > 0.004) {
    const R = S * 1.0;
    const spill = ctx.createRadialGradient(hub.x, hub.y, S * 0.1, hub.x, hub.y, R);
    spill.addColorStop(0, `rgba(${WARM},${(spillA * 1.6).toFixed(3)})`);
    spill.addColorStop(0.45, `rgba(${WARM},${(spillA * 0.7).toFixed(3)})`);
    spill.addColorStop(1, `rgba(${WARM},0)`);
    ctx.fillStyle = spill;
    ctx.fillRect(hub.x - R, hub.y - R, R * 2, R * 2);
  }
  // And a little more where the logo's top edge is, so each pulse warms the letters.
  if (opt.toward && spillA > 0.004) {
    const { x, y } = opt.toward;
    const R = S * 0.46;
    const kiss = ctx.createRadialGradient(x, y, 0, x, y, R);
    kiss.addColorStop(0, `rgba(${WARM},${(spillA * 0.75).toFixed(3)})`);
    kiss.addColorStop(1, `rgba(${WARM},0)`);
    ctx.fillStyle = kiss;
    ctx.fillRect(x - R, y - R, R * 2, R * 2);
  }

  ctx.save();
  ctx.beginPath();
  ctx.rect(win.x0, win.y0, win.x1 - win.x0, win.y1 - win.y0);
  ctx.clip();
  // The back panel catching the glow.
  const panelA = 0.14 * energy;
  if (panelA > 0.004) {
    const pr = ctx.createRadialGradient(hub.x, hub.y, 0, hub.x, hub.y, S * 0.5);
    pr.addColorStop(0, `rgba(${WARM},${panelA.toFixed(3)})`);
    pr.addColorStop(1, `rgba(${WARM},0)`);
    ctx.fillStyle = pr;
    ctx.fillRect(win.x0, win.y0, win.x1 - win.x0, win.y1 - win.y0);
  }

  // The tubes: the hot core, shaded along the tube by the pulses, with a soft glow round it.
  ctx.lineCap = "round";
  if (!opt.cheap) {
    ctx.shadowColor = `rgba(${WARM},0.95)`;
    ctx.shadowBlur = S * 0.11 * opt.dpr;
  }
  for (const t of lit ? g.tubes : []) {
    const core = ctx.createLinearGradient(t.from.x, t.from.y, t.to.x, t.to.y);
    for (let k = 0; k < SAMPLES; k++) {
      const v = row[k] ?? 0;
      core.addColorStop(k / (SAMPLES - 1), `rgba(${CORE},${Math.min(1, v * 1.25).toFixed(3)})`);
    }
    ctx.beginPath();
    ctx.moveTo(t.from.x, t.from.y);
    ctx.lineTo(t.to.x, t.to.y);
    ctx.strokeStyle = core;
    ctx.lineWidth = g.tubeW * 0.8;
    ctx.stroke();
  }
  ctx.shadowBlur = 0;
  ctx.shadowColor = "transparent";

  // A glow round each pulse's head.
  if (!opt.cheap) {
    for (const p of c.pulses) {
      if (p.p < 0 || p.p > 1) continue;
      const a = Math.min(0.75, 0.45 * p.strength);
      for (const t of g.tubes) {
        const h = lerpPt(t.from, t.to, p.p);
        const r = S * (p.strength > 1 ? 0.26 : 0.19);
        const hg = ctx.createRadialGradient(h.x, h.y, 0, h.x, h.y, r);
        hg.addColorStop(0, `rgba(${WARM},${a.toFixed(3)})`);
        hg.addColorStop(1, `rgba(${WARM},0)`);
        ctx.fillStyle = hg;
        ctx.fillRect(h.x - r, h.y - r, r * 2, r * 2);
      }
    }
  }

  // The hub, as the three arrive.
  const hubA = Math.min(1, c.hub);
  if (hubA > 0.01) {
    const r = S * (0.1 + 0.08 * Math.min(1.6, c.hub));
    const hg = ctx.createRadialGradient(hub.x, hub.y, 0, hub.x, hub.y, r);
    hg.addColorStop(0, `rgba(${CORE},${hubA.toFixed(3)})`);
    hg.addColorStop(0.35, `rgba(${WARM},${(hubA * 0.6).toFixed(3)})`);
    hg.addColorStop(1, `rgba(${WARM},0)`);
    ctx.fillStyle = hg;
    ctx.fillRect(hub.x - r, hub.y - r, r * 2, r * 2);
  }

  // The glass shows a faint reflection of the light.
  const reflA = 0.05 * energy;
  if (reflA > 0.004) {
    ctx.strokeStyle = `rgba(255,236,200,${reflA.toFixed(3)})`;
    ctx.lineWidth = S * 0.05;
    const ww = win.x1 - win.x0;
    ctx.beginPath();
    ctx.moveTo(win.x0 + ww * 0.55, win.y0 - S * 0.02);
    ctx.lineTo(win.x0 + ww * 0.15, win.y1 + S * 0.02);
    ctx.stroke();
  }
  ctx.restore();

  // The firing: one white bloom from the hub, contained to the box and round it.
  if (bloom > 0.001) {
    const R = S * (0.55 + 0.45 * bloom);
    const bg = ctx.createRadialGradient(hub.x, hub.y, 0, hub.x, hub.y, R);
    bg.addColorStop(0, `rgba(255,255,255,${bloom.toFixed(3)})`);
    bg.addColorStop(0.3, `rgba(255,250,236,${(bloom * 0.8).toFixed(3)})`);
    bg.addColorStop(0.65, `rgba(${WARM},${(bloom * 0.3).toFixed(3)})`);
    bg.addColorStop(1, `rgba(${WARM},0)`);
    ctx.fillStyle = bg;
    ctx.fillRect(hub.x - R, hub.y - R, R * 2, R * 2);
  }
  ctx.globalCompositeOperation = "source-over";
}
