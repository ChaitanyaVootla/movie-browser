/** Points of light: dust, fireflies, spores, stars, orbs. */

import { createNoise, curl, signal } from "../noise";
import { bokeh, glow, makeCanvas, softened } from "../sprites";
import type { Env, KindSpec, Rgb3 } from "../types";
import { WHITE, drawAt, drawRot, master, mix, rand, rgba, smooth, wrapX, zoneX, zoneY } from "../util";

// ---------------------------------------------------------------- dust

/**
 * Dust in a shaft of light: motes are visible only where the light falls
 * on them (intensity follows a cone from the top right), wander on a
 * Brownian walk plus a slow convection, and glint as they turn. The shaft
 * itself is a faint, striated volume baked once per size.
 */
export const dust: KindSpec = {
  blend: "screen",
  exit: "draft",
  density: 16,
  min: 30,
  max: 220,
  parallax: 0.5,
  zDist: (r) => r ** 1.3,
  create(c) {
    const col = mix([255, 238, 212], c.accent, 0.1);
    const sprites = [glow(col, 16, 3.5, 0.6), glow(col, 32, 4.5, 0.4), bokeh(col, 64, 0.45, 0.52, 0.24)];
    const n = createNoise(3);
    const s = { ox: 0, oy: 0, dx: 0, dy: 1, nx: 1, ny: 0, w0: 50, spread: 0.2, len: 600 };
    let shaft: HTMLCanvasElement | null = null;
    const intensity = (x: number, y: number) => {
      const rx = x - s.ox;
      const ry = y - s.oy;
      const along = rx * s.dx + ry * s.dy;
      if (along < 0) return 0;
      const q = (rx * s.nx + ry * s.ny) / (s.w0 + along * s.spread);
      return Math.exp(-q * q * 2.2) * smooth(-40, 160, along) * (1 - 0.5 * smooth(0, s.len, along));
    };
    const place = (env: Env, x0: number, y0: number, x1: number, y1: number, w0: number) => {
      s.ox = x0;
      s.oy = y0;
      const L = Math.hypot(x1 - x0, y1 - y0);
      s.dx = (x1 - x0) / L;
      s.dy = (y1 - y0) / L;
      s.nx = -s.dy;
      s.ny = s.dx;
      s.len = L;
      s.w0 = w0;
      s.spread = 0.2;
      // The faint volume, at quarter resolution (it is all soft gradients).
      const q = 4;
      const cw = Math.ceil(env.w / q);
      const ch = Math.ceil(env.h / q);
      shaft = makeCanvas(cw, ch, (g) => {
        const img = g.createImageData(cw, ch);
        for (let y = 0; y < ch; y++) {
          for (let x = 0; x < cw; x++) {
            const px = x * q;
            const py = y * q;
            const I = intensity(px, py);
            if (I < 0.003) continue;
            const rx = px - s.ox;
            const ry = py - s.oy;
            const across = (rx * s.nx + ry * s.ny) / (s.w0 + Math.max(0, rx * s.dx + ry * s.dy) * s.spread);
            const rays = 0.6 + 0.4 * (0.5 + 0.5 * n.n2(across * 3.2, 0.5));
            const k = (y * cw + x) * 4;
            img.data[k] = col[0];
            img.data[k + 1] = col[1];
            img.data[k + 2] = col[2];
            img.data[k + 3] = Math.round(I * rays * 255 * 0.13);
          }
        }
        g.putImageData(img, 0, 0);
      });
    };
    return {
      resize(env) {
        const { w, h } = env;
        // The shaft falls through the space around the title (stage), or
        // across the picture (full).
        if (env.zone === "stage" && env.desktop) place(env, w * 0.5, -h * 0.2, w * 0.16, h * 1.1, w * 0.06);
        else if (env.desktop) place(env, w * 0.8, -h * 0.2, w * 0.46, h * 1.1, w * 0.06);
        else place(env, w * 0.92, env.bandTop - h * 0.15, w * 0.2, h, w * 0.14);
      },
      before(g, env) {
        if (shaft) {
          g.globalAlpha = (0.75 + 0.25 * signal(n, env.t * 0.08, 9)) * master.alpha;
          g.drawImage(shaft, 0, 0, env.w, env.h);
        }
      },
      spawn(p, env) {
        for (let i = 0; i < 14; i++) {
          p.x = rand(0, env.w);
          p.y = rand(0, env.h);
          if (intensity(p.x, p.y) > rand(0.08, 0.9)) break;
        }
        const z = p.z;
        p.sprite = z > 0.92 ? 2 : z > 0.4 ? 1 : 0;
        p.size = p.sprite === 2 ? 14 + (z - 0.92) * 180 : p.sprite === 1 ? (2 + z * 3) * 2.6 : (1.2 + z * 2.4) * 2.4;
        p.phase = rand(0, 100);
        p.vx = rand(-4, 4);
        p.vy = rand(-4, 4);
        p.state = 0;
      },
      step(p, env) {
        const dt = env.dt;
        // Ornstein-Uhlenbeck walk: random kicks, gently damped.
        p.vx += (-0.7 * p.vx + (Math.random() - 0.5) * 70) * dt;
        p.vy += (-0.7 * p.vy + (Math.random() - 0.5) * 70) * dt;
        const f = curl(n, p.x * 0.002, p.y * 0.002, env.t * 0.03);
        const k = 0.45 + p.z;
        p.x += (p.vx + f.x * 5) * k * dt;
        p.y += (p.vy + f.y * 5 + 1.2) * k * dt;
        p.alpha = intensity(p.x, p.y);
        if (p.alpha < 0.02) p.state += dt;
        return p.state < 1.2 && p.y < env.h + 20 && p.y > -40;
      },
      draw(g, p, env) {
        const turn = 0.6 + 0.4 * Math.max(0, n.n2(env.t * 0.9 + p.phase, p.phase));
        const sparkle = n.n2(env.t * 2.3 + p.phase * 3, 7) > 0.72 ? 1.6 : 1;
        const depth = p.sprite === 2 ? 0.4 : 0.65 + 0.45 * p.z;
        drawAt(g, sprites[p.sprite], p.x, p.y, p.size, Math.pow(p.alpha, 0.8) * turn * sparkle * depth);
      },
    };
  },
};

// ---------------------------------------------------------------- fireflies

/**
 * Fireflies wander on an evolving curl field with inertia, and flash like
 * the real thing: a quick rise, a short hold, a slower decay, then a long
 * dark gap at each insect's own rhythm. A soft halo, a hot pin-point core,
 * and the nearest ones are out-of-focus discs.
 */
export const fireflies: KindSpec = {
  blend: "screen",
  exit: "rise",
  density: 4.2,
  min: 10,
  max: 40,
  zDist: (r) => r ** 1.2,
  create(c) {
    const col = mix([206, 255, 120], c.accent, 0.12);
    const halo = glow(col, 96, 3.2, 0.1, 0.9);
    const core = glow(mix(col, WHITE, 0.5), 24, 5, 0.8);
    const near = bokeh(col, 96, 0.5, 0.58, 0.24);
    const n = createNoise(43);
    return {
      spawn(p, env) {
        p.x = zoneX(env, 0, 0.6);
        p.y = zoneY(env, env.desktop ? 0.3 : 0.1, 0.97);
        p.life = rand(2.5, 5.5);
        p.phase = rand(0, 100);
      },
      step(p, env) {
        const dt = env.dt;
        const f = curl(n, p.x * 0.005, p.y * 0.005, env.t * 0.09 + p.phase * 0.01);
        const sp = 10 + p.z * 18;
        let ty = f.y * sp * 0.7;
        if (p.y < env.bandTop + (env.h - env.bandTop) * 0.2) ty += 14;
        if (p.y > env.h * 0.97) ty -= 14;
        const ease = Math.min(1, dt * 1.2);
        p.vx += (f.x * sp - p.vx) * ease;
        p.vy += (ty - p.vy) * ease;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        wrapX(p, env.w, 30);
        const k = ((env.t + p.phase) % p.life) / p.life;
        p.alpha = k < 0.08 ? (k / 0.08) ** 2 : k < 0.2 ? 1 : Math.max(0.06, Math.exp(-(k - 0.2) * 8));
        return true;
      },
      draw(g, p) {
        const f = p.alpha;
        if (p.z > 0.9) {
          drawAt(g, near, p.x, p.y, 26 + (p.z - 0.9) * 260, f * 0.3);
          return;
        }
        drawAt(g, halo, p.x, p.y, 38 + p.z * 70, f * 0.7 * (0.55 + 0.45 * p.z));
        drawAt(g, core, p.x, p.y, 7 + p.z * 9, f);
      },
    };
  },
};

// ---------------------------------------------------------------- spores

/** A spore with fine hairs, like a seed head or a fungal spore. */
function fuzzy(col: Rgb3): HTMLCanvasElement {
  return makeCanvas(48, 48, (g) => {
    g.translate(24, 24);
    g.strokeStyle = rgba(col, 0.32);
    g.lineWidth = 0.8;
    const hairs = 9;
    for (let i = 0; i < hairs; i++) {
      const a = (i / hairs) * Math.PI * 2 + Math.random() * 0.4;
      const r = 9 + Math.random() * 9;
      g.beginPath();
      g.moveTo(Math.cos(a) * 3, Math.sin(a) * 3);
      g.quadraticCurveTo(Math.cos(a + 0.3) * r * 0.6, Math.sin(a + 0.3) * r * 0.6, Math.cos(a + 0.15) * r, Math.sin(a + 0.15) * r);
      g.stroke();
    }
    const core = g.createRadialGradient(0, 0, 0, 0, 0, 7);
    core.addColorStop(0, rgba(mix(col, WHITE, 0.6), 1));
    core.addColorStop(0.4, rgba(col, 0.7));
    core.addColorStop(1, rgba(col, 0));
    g.fillStyle = core;
    g.fillRect(-8, -8, 16, 16);
  });
}

/**
 * Drifting spores: tiny bioluminescent specks and hairy seed heads rising
 * on a slow curl flow, breathing in brightness; near ones are soft discs.
 */
export const spores: KindSpec = {
  blend: "screen",
  exit: "draft",
  density: 10,
  min: 18,
  max: 120,
  zDist: (r) => r ** 1.6,
  create(c) {
    const cols: Rgb3[] = [mix(c.secondary, WHITE, 0.35), mix(c.accent, WHITE, 0.45), [214, 236, 200]];
    const dots = cols.map((col) => glow(col, 24, 4.5, 0.5));
    const hairy = cols.map((col) => fuzzy(col));
    const near = bokeh(cols[0], 96, 0.35, 0.42, 0.28);
    const n = createNoise(53);
    return {
      spawn(p, env, initial) {
        p.x = zoneX(env, 20);
        p.y = initial ? zoneY(env) : env.h + rand(5, 30);
        p.vy = -(3 + p.z * 9);
        p.sprite = Math.random() < 0.6 ? 0 : Math.random() < 0.6 ? 1 : 2;
        p.state = p.z > 0.5 && Math.random() < 0.5 ? 1 : 0;
        p.rot = rand(0, 6.3);
        p.vr = rand(-0.4, 0.4);
        p.phase = rand(0, 100);
        p.size = p.z > 0.92 ? 22 + (p.z - 0.92) * 300 : p.state ? 16 + p.z * 18 : (1.8 + p.z * 3.4) * 2.6;
      },
      step(p, env) {
        const f = curl(n, p.x * 0.003, p.y * 0.003, env.t * 0.05);
        const amp = 6 + p.z * 14;
        p.x += f.x * amp * env.dt;
        p.y += (p.vy + f.y * amp) * env.dt;
        p.rot += p.vr * env.dt;
        wrapX(p, env.w, 30);
        return p.y > -40;
      },
      draw(g, p, env) {
        const pulse = 0.55 + 0.45 * signal(n, env.t * 0.35 + p.phase, 3);
        if (p.z > 0.92) drawAt(g, near, p.x, p.y, p.size, 0.13 * pulse);
        else if (p.state) drawRot(g, env.dpr, hairy[p.sprite], p.x, p.y, p.size, p.size, p.rot, (0.45 + 0.5 * p.z) * pulse);
        else drawAt(g, dots[p.sprite], p.x, p.y, p.size, (0.45 + 0.55 * p.z) * pulse);
      },
    };
  },
};

// ---------------------------------------------------------------- stars

/** A bright star with faint diffraction spikes. */
function spiky(col: Rgb3): HTMLCanvasElement {
  const core = glow(col, 24, 5, 0.8);
  return makeCanvas(48, 48, (g) => {
    for (const [w, h] of [
      [48, 1.2],
      [1.2, 48],
    ]) {
      const grad = w > h ? g.createLinearGradient(0, 0, 48, 0) : g.createLinearGradient(0, 0, 0, 48);
      grad.addColorStop(0, rgba(col, 0));
      grad.addColorStop(0.5, rgba(mix(col, WHITE, 0.5), 0.55));
      grad.addColorStop(1, rgba(col, 0));
      g.fillStyle = grad;
      g.fillRect((48 - w) / 2, (48 - h) / 2, w, h);
    }
    g.drawImage(core, 12, 12);
  });
}

/**
 * A starfield with real structure: few bright stars and many faint ones
 * (power law), star colors from blue-white to amber, faint diffraction
 * spikes on the brightest, scintillation on the faint, a slow parallax
 * drift by depth, and a rare shooting star with a tapered trail.
 */
export const stars: KindSpec = {
  blend: "screen",
  exit: "rise",
  density: 24,
  min: 50,
  max: 300,
  parallax: 0.35,
  zDist: (r) => r ** 2.4,
  create(c) {
    const cols: Rgb3[] = [[170, 196, 255], [214, 226, 255], [255, 255, 255], [255, 242, 218], [255, 214, 170], mix(c.secondary, WHITE, 0.4)];
    const weights = [0.12, 0.25, 0.32, 0.18, 0.08, 0.05];
    const dots = cols.map((col) => glow(col, 16, 4.5, 0.6));
    const bright = cols.map((col) => spiky(col));
    const trail = makeCanvas(256, 8, (g) => {
      const grad = g.createLinearGradient(0, 0, 256, 0);
      grad.addColorStop(0, "rgba(255,255,255,0)");
      grad.addColorStop(0.75, "rgba(220,232,255,0.35)");
      grad.addColorStop(1, "rgba(255,255,255,1)");
      g.fillStyle = grad;
      g.fillRect(0, 2.5, 256, 3);
      g.globalCompositeOperation = "destination-in";
      const v = g.createLinearGradient(0, 0, 0, 8);
      v.addColorStop(0, "rgba(0,0,0,0)");
      v.addColorStop(0.5, "rgba(0,0,0,1)");
      v.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = v;
      g.fillRect(0, 0, 256, 8);
    });
    const head = glow(WHITE, 24, 5, 0.9);
    const n = createNoise(59);
    const pickColor = () => {
      let r = Math.random();
      for (let i = 0; i < weights.length; i++) {
        r -= weights[i];
        if (r <= 0) return i;
      }
      return 2;
    };
    let next = 0;
    const shot = { on: false, x: 0, y: 0, vx: 0, vy: 0, age: 0, life: 1 };
    return {
      spawn(p, env) {
        p.x = zoneX(env, 6, 0.64);
        p.y = zoneY(env);
        const b = Math.random() ** 5;
        p.b = b;
        p.state = b > 0.72 ? 1 : 0;
        p.sprite = pickColor();
        p.size = p.state ? 11 + b * 12 : (0.8 + b * 2.2 + p.z * 0.9) * 2.6;
        p.alpha = 0.22 + 0.6 * b + 0.15 * p.z;
        p.phase = rand(0, 100);
      },
      step(p, env) {
        p.x -= (1 + p.z * 7) * env.dt;
        wrapX(p, env.w, 6);
        if (p.y < -6) p.y += env.h + 12;
        else if (p.y > env.h + 6) p.y -= env.h + 12;
        return true;
      },
      draw(g, p, env) {
        const tw = 1 - 0.45 * (1 - p.b) * (0.5 + 0.5 * n.n2(env.t * (1.5 + (p.phase % 2)), p.phase));
        drawAt(g, p.state ? bright[p.sprite] : dots[p.sprite], p.x, p.y, p.size, p.alpha * tw);
      },
      after(g, env) {
        const { w, h, t } = env;
        if (next === 0) next = t + rand(4, 9);
        if (!shot.on && t > next) {
          shot.on = true;
          shot.x = env.zone === "stage" && env.desktop ? rand(w * 0.15, w * 0.55) : rand(w * 0.1, w * 0.95);
          shot.y = env.bandTop + rand(0, (h - env.bandTop) * 0.35);
          const dir = Math.random() < 0.7 ? -1 : 1;
          shot.vx = dir * rand(520, 820);
          shot.vy = rand(130, 260);
          shot.age = 0;
          shot.life = rand(0.7, 1.1);
          next = t + rand(12, 26);
        }
        if (!shot.on) return;
        shot.age += env.dt;
        const k = shot.age / shot.life;
        if (k >= 1) {
          shot.on = false;
          return;
        }
        shot.x += shot.vx * env.dt;
        shot.y += shot.vy * env.dt;
        const sp = Math.hypot(shot.vx, shot.vy);
        const len = Math.min(240, shot.age * sp * 0.7);
        const a = Math.sin(Math.PI * k) * 0.85;
        const ang = Math.atan2(shot.vy, shot.vx);
        drawRot(g, env.dpr, trail, shot.x - (Math.cos(ang) * len) / 2, shot.y - (Math.sin(ang) * len) / 2, len, 3, ang, a);
        drawAt(g, head, shot.x, shot.y, 9, a);
      },
    };
  },
};

// ---------------------------------------------------------------- orbs

/**
 * A lens bokeh disc: a hollow, faintly filled center, a brighter rim, a soft
 * edge (how an out-of-focus point light renders through a real lens).
 */
function bokehDisc(col: Rgb3, size: number): HTMLCanvasElement {
  return makeCanvas(size, size, (g) => {
    const r = size / 2;
    const grad = g.createRadialGradient(r, r, 0, r, r, r);
    const rim = mix(col, WHITE, 0.15);
    grad.addColorStop(0, rgba(mix(col, WHITE, 0.1), 0.3));
    grad.addColorStop(0.6, rgba(col, 0.36));
    grad.addColorStop(0.84, rgba(rim, 0.52));
    grad.addColorStop(0.92, rgba(rim, 0.62));
    grad.addColorStop(0.97, rgba(col, 0.28));
    grad.addColorStop(1, rgba(col, 0));
    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);
  });
}

/**
 * Glowing orbs as real depth of field, added light (not paint): far ones
 * are small, sharp glowing points; mid ones are lens bokeh discs with a
 * bright rim and a hollow center; the nearest few are large, very soft and
 * faint. They rise slowly on a curl flow, breathe, keep to the picture side
 * and stay clear of the top edge.
 */
export const orbs: KindSpec = {
  blend: "screen",
  exit: "rise",
  density: 4.6,
  min: 10,
  max: 40,
  zDist: (r) => r ** 1.3,
  create(c) {
    const cols: Rgb3[] = [c.accent, c.secondary, [255, 214, 120], [130, 180, 255], mix(c.accent, c.secondary, 0.5)];
    const points = cols.map((col) => glow(col, 32, 4.5, 0.7));
    const discs = cols.map((col) => bokehDisc(col, 96));
    const soft = discs.map((d) => softened(d, 4));
    const n = createNoise(61);
    return {
      before(g) {
        // Overlapping lights add up, as they do in a lens.
        g.globalCompositeOperation = "lighter";
      },
      spawn(p, env, initial) {
        const z = p.z;
        p.x = zoneX(env, 20, 0.6);
        const top = z > 0.85 ? 0.38 : z > 0.4 ? 0.22 : 0.12;
        p.y = initial ? rand(env.artH * top, env.artH * 0.96) : env.artH + rand(20, 80);
        p.state = z > 0.85 ? 2 : z > 0.4 ? 1 : 0;
        p.size = p.state === 2 ? 56 + (z - 0.85) * 260 : p.state === 1 ? 16 + (z - 0.4) * 64 : (2 + z * 6) * 3;
        p.vy = -(3 + z * 7);
        p.sprite = Math.floor(Math.random() * cols.length);
        p.phase = rand(0, 100);
        p.alpha = p.state === 2 ? rand(0.12, 0.2) : p.state === 1 ? 0.28 + z * 0.3 : 0.5 + z * 0.4;
      },
      step(p, env) {
        const f = curl(n, p.x * 0.002, p.y * 0.002, env.t * 0.03 + p.phase);
        p.x += f.x * (4 + p.z * 8) * env.dt;
        p.y += (p.vy + f.y * (3 + p.z * 5)) * env.dt;
        wrapX(p, env.w, p.size);
        // big ones leave before they reach the top edge
        return p.y > env.artH * (p.state === 2 ? 0.32 : p.state === 1 ? 0.15 : 0.05);
      },
      draw(g, p, env) {
        const breathe = 0.78 + 0.22 * Math.sin(env.t * 0.6 + p.phase);
        const rise = smooth(env.artH * (p.state === 2 ? 0.32 : 0.12), env.artH * (p.state === 2 ? 0.5 : 0.3), p.y);
        const rim = Math.min(1, (env.artH + 40 - p.y) / 120);
        const img = p.state === 2 ? soft[p.sprite] : p.state === 1 ? discs[p.sprite] : points[p.sprite];
        drawAt(g, img, p.x, p.y, p.size, p.alpha * breathe * rise * rim);
      },
    };
  },
};
