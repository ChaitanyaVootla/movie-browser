/**
 * "rain-glass" is rendered by the WebGL water layer (title-fx.tsx routes it
 * to water/lazy-water.tsx). This canvas fallback only keeps the kind table
 * complete; it is the original beaded-drop version, unchanged.
 */

import { makeCanvas } from "../sprites";
import type { KindSpec } from "../types";
import { drawRot, lifeFade, rand } from "../util";

function dropSprite(): HTMLCanvasElement {
  return makeCanvas(32, 32, (g) => {
    const r = 15;
    const c = 16;
    const body = g.createRadialGradient(c, c + 2, 0, c, c, r);
    body.addColorStop(0, "rgba(0,0,0,0.25)");
    body.addColorStop(0.7, "rgba(20,25,35,0.15)");
    body.addColorStop(0.92, "rgba(230,240,255,0.55)");
    body.addColorStop(1, "rgba(230,240,255,0)");
    g.fillStyle = body;
    g.beginPath();
    g.arc(c, c, r, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "rgba(255,255,255,0.85)";
    g.beginPath();
    g.arc(c - r * 0.35, c - r * 0.4, r * 0.18, 0, Math.PI * 2);
    g.fill();
  });
}

export const rainGlass: KindSpec = {
  blend: "normal",
  density: 16,
  min: 20,
  max: 220,
  scroll: "lag",
  create() {
    const drop = dropSprite();
    return {
      spawn(p, env) {
        p.x = rand(0, env.w);
        p.y = rand(-10, env.h);
        p.size = Math.random() < 0.85 ? rand(3, 7) : rand(8, 14);
        p.vy = 0;
        p.state = 0; // 0 = beaded, 1 = sliding
        p.age = 0;
        p.life = rand(6, 18);
        p.phase = rand(0, 10);
        p.alpha = 0;
      },
      step(p, env) {
        p.age += env.dt;
        if (p.state === 0 && p.size > 7 && Math.random() < env.dt * 0.08) p.state = 1;
        if (p.state === 1) {
          p.vy = Math.min(220, p.vy + 140 * env.dt);
          p.y += p.vy * env.dt;
          p.x += Math.sin(env.t * 6 + p.phase) * 8 * env.dt;
        }
        p.alpha = 0.9 * lifeFade(p, 0.08);
        return p.age < p.life && p.y < env.h + 20;
      },
      draw(g, p, env) {
        if (p.state === 1) {
          g.globalAlpha = 0.18 * p.alpha;
          g.strokeStyle = "rgba(205,218,238,1)";
          g.lineWidth = p.size * 0.35;
          g.beginPath();
          g.moveTo(p.x, p.y);
          g.lineTo(p.x, p.y - Math.min(140, p.vy * 0.5));
          g.stroke();
        }
        drawRot(g, env.dpr, drop, p.x, p.y, p.size * 2, p.size * 2, 0, p.alpha, 1, p.state === 1 ? 1.25 : 1);
      },
    };
  },
};
