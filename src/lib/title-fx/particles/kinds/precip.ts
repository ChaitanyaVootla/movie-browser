/** Things that fall or blow through the frame: snow, rain, ash, sand. */

import { createNoise, curl, signal } from "../noise";
import { bokeh, cloudTexture, glow, lazy, makeCanvas, softened, streak } from "../sprites";
import type { Env, KindSpec, P, Rgb3 } from "../types";
import { clamp, drawAt, drawRot, master, mix, rand, random, rgba, smooth, WHITE, wrapX, zoneX } from "../util";
import { hazeField } from "./haze";
import { backlight, rainColor, rainSlant, rainSpawnSpan } from "../look";

// ---------------------------------------------------------------- snow

/**
 * Depth of field does the work: far flakes are tiny sharp points, mid flakes
 * soft glows, and the few nearest are large out-of-focus discs. All drift
 * on a slow curl-noise flow plus a gusting breeze, never in lockstep.
 */
export const snow: KindSpec = {
  blend: "screen",
  fps: 30,
  exit: "lighten",
  pairDensity: 0.75,
  density: 22,
  min: 40,
  max: 240,
  zDist: (r) => r ** 1.5,
  create(c) {
    const tint = mix(WHITE, mix(c.secondary, [205, 222, 255], 0.5), 0.12);
    const sprites = [glow(tint, 16, 3.2, 0.6), glow(tint, 32, 3.6, 0.45), bokeh(tint, 96, 0.5, 0.58, 0.3)];
    const n = createNoise(7);
    let wind = 0;
    return {
      update(env) {
        // a fast scroll leans the snowfall
        wind = 4 + 26 * (signal(n, env.t * 0.05, 3.1) - 0.3) + clamp(env.scrollVel * 0.05, -50, 50);
      },
      spawn(p, env, initial) {
        const z = p.z;
        p.x = rand(-40, env.w + 40);
        p.y = initial ? rand(-20, env.h) : rand(-80, -20);
        p.phase = rand(0, 100);
        if (z > 0.93) {
          p.sprite = 2;
          p.size = 18 + ((z - 0.93) / 0.07) * 22;
          p.alpha = rand(0.14, 0.24);
          p.vy = 70 + rand(0, 20);
        } else if (z > 0.45) {
          p.sprite = 1;
          p.size = (3 + (z - 0.45) * 9) * 2.6;
          p.alpha = 0.5 + z * 0.35;
          p.vy = 22 + z * 40;
        } else {
          p.sprite = 0;
          p.size = (1.5 + z * 3) * 2.4;
          p.alpha = 0.4 + z * 0.6;
          p.vy = 10 + z * 26;
        }
      },
      step(p, env) {
        const amp = 5 + p.z * 20;
        const f = curl(n, p.x * 0.0032 + p.phase, p.y * 0.0032, env.t * 0.06);
        p.x += (wind * (0.35 + 0.9 * p.z) + f.x * amp) * env.dt;
        p.y += (p.vy + f.y * amp * 0.5) * env.dt;
        wrapX(p, env.w, 60);
        return p.y < env.h + 60;
      },
      draw(g, p, env) {
        const glint = p.sprite === 1 ? 0.85 + 0.15 * Math.sin(env.t * 1.3 + p.phase) : 1;
        drawAt(g, sprites[p.sprite], p.x, p.y, p.size, p.alpha * glint);
      },
    };
  },
};

// ---------------------------------------------------------------- rain

interface Splash {
  on: boolean;
  x: number;
  y: number;
  age: number;
  s: number;
  d: Float32Array; // 3 droplets: x, y, vx, vy
}

/**
 * Storm rain: motion-blurred streaks whose length, width and focus follow
 * depth, a wind angle that swings with gusts, splashes where near drops
 * land, and low mist banks that thicken in the gusts.
 *
 * A look's `wind` is the slant (degrees off vertical, signed; unset = today's
 * 6-17 degrees to the right), `color` really tints the streaks (warm rain is
 * backlit: bright near the light, dim away from it), and `mist: false` drops
 * the mist banks.
 */
export const rain: KindSpec = {
  blend: "screen",
  // 30 fps: the streaks are motion-blurred, so it reads like film rain.
  fps: 30,
  exit: "lighten",
  pairDensity: 0.8,
  density: 30,
  min: 70,
  max: 300,
  parallax: 0.6,
  zDist: (r) => r ** 1.25,
  wind: "slant",
  create(c, _env0, look) {
    const col: Rgb3 = rainColor(look.color, c);
    const lit = look.color === "warm";
    const windDeg = look.wind;
    const sharp = streak(col, 6, 128, 0.34, 0.9);
    const soft = softened(streak(col, 18, 128, 0.3, 0.88), 2.5);
    const mistCol = mix(col, [150, 165, 190], 0.3);
    const mist = [91, 97, 103].map((seed) =>
      lazy(() => cloudTexture({ w: 192, h: 60, color: mistCol, seed, scale: 1.6, stretch: 2.4, threshold: 0.15, softness: 0.7, warp: 0.35, light: 0.15, bank: true, octaves: 3 }))
    );
    const sheets = mist.map((img, i) => ({ img, x: rand(0, 1), depth: 0.4 + i * 0.3 }));
    const n = createNoise(13);
    const splashes: Splash[] = Array.from({ length: 28 }, () => ({ on: false, x: 0, y: 0, age: 0, s: 1, d: new Float32Array(12) }));
    let gust = 0;
    let ang = 0.14;
    let speedK = 1;
    const splashAt = (x: number, y: number, env: Env) => {
      const s = splashes.find((q) => !q.on);
      if (!s) return;
      s.on = true;
      s.x = x;
      s.y = y;
      s.age = 0;
      s.s = 0.45 + smooth(0.6, 1, y / env.h) * 0.75;
      for (let i = 0; i < 3; i++) {
        s.d[i * 4] = x;
        s.d[i * 4 + 1] = y;
        s.d[i * 4 + 2] = rand(-55, 55) * s.s;
        s.d[i * 4 + 3] = -rand(70, 150) * s.s;
      }
    };
    return {
      update(env) {
        gust = smooth(0.35, 0.85, signal(n, env.t * 0.11, 7.7));
        // gusts swing the angle; a fast scroll slants it further
        ang = rainSlant(windDeg, gust) + clamp(env.scrollVel * 0.00025, -0.22, 0.22);
        speedK = 1 + 0.25 * gust;
      },
      before(g, env) {
        const { w, h } = env;
        // With fog or smoke on the same stage, they are the mist; a look can turn it off.
        if (!look.mist || env.companion === "fog" || env.companion === "smoke") return;
        for (const s of sheets) {
          s.x += ((30 + 90 * gust) * s.depth * env.dt) / w;
          if (s.x > 1.3) s.x -= 1.9;
          const sw = w * (0.75 + s.depth * 0.5);
          drawRot(g, env.dpr, s.img.get(), s.x * w, h * (0.68 + s.depth * 0.18), sw, sw * 0.3, 0, (0.05 + 0.08 * gust) * (0.6 + s.depth * 0.5));
        }
      },
      spawn(p, env, initial) {
        const z = p.z;
        p.sprite = z > 0.9 ? 1 : 0;
        p.size = p.sprite ? 100 + (z - 0.9) * 500 : 16 + z * 60; // streak length
        p.b = p.sprite ? 9 + (z - 0.9) * 30 : 2.2 + z * 3.2; // sprite width
        p.alpha = p.sprite ? rand(0.06, 0.1) : 0.07 + z * 0.17;
        p.vy = 850 + z * 950;
        const [x0, x1] = rainSpawnSpan(windDeg, env.w, env.h);
        p.x = rand(x0, x1);
        p.y = initial ? rand(-p.size, env.h) : rand(-160, -20);
        // A share of the near drops land on the "ground" and splash.
        p.a = z > 0.45 && z < 0.9 && random() < 0.45 ? rand(env.h * 0.72, env.h * 0.99) : env.h * 3;
      },
      step(p, env) {
        const sp = p.vy * speedK * env.dt;
        p.x += Math.sin(ang) * sp;
        p.y += Math.cos(ang) * sp;
        if (p.y > p.a) {
          if (!env.desktop || p.x > env.w * 0.3) splashAt(p.x, p.a, env);
          return false;
        }
        return p.y - p.size < env.h + 10;
      },
      draw(g, p, env) {
        const len = p.size * (0.85 + 0.3 * speedK);
        const a = lit ? p.alpha * backlight(p.x, p.y, env.w, env.h, env.desktop) : p.alpha;
        drawRot(g, env.dpr, p.sprite ? soft : sharp, p.x - Math.sin(ang) * len * 0.4, p.y - Math.cos(ang) * len * 0.4, p.b, len, -ang, a);
      },
      after(g, env) {
        g.strokeStyle = rgba(mix(col, WHITE, 0.3), 1);
        g.fillStyle = rgba(mix(col, WHITE, 0.4), 1);
        g.lineWidth = 0.8;
        const life = 0.3;
        for (const s of splashes) {
          if (!s.on) continue;
          s.age += env.dt;
          const k = s.age / life;
          if (k >= 1) {
            s.on = false;
            continue;
          }
          const r = (1.5 + 9 * Math.sqrt(k)) * s.s;
          g.globalAlpha = 0.3 * (1 - k) * s.s * master.alpha;
          g.beginPath();
          g.ellipse(s.x, s.y, r, r * 0.24, 0, 0, Math.PI * 2);
          g.stroke();
          for (let i = 0; i < 3; i++) {
            const o = i * 4;
            s.d[o + 3] += 900 * env.dt;
            s.d[o] += s.d[o + 2] * env.dt;
            s.d[o + 1] += s.d[o + 3] * env.dt;
            if (s.d[o + 1] <= s.y) g.fillRect(s.d[o], s.d[o + 1], 1.2 * s.s, 1.6 * s.s);
          }
        }
      },
    };
  },
};

// ---------------------------------------------------------------- ash

function ashFlake(base: Rgb3, seed: number, ember: boolean): HTMLCanvasElement {
  let s = seed;
  const r01 = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  return makeCanvas(64, 64, (g) => {
    g.translate(32, 32);
    const pts = 10 + Math.floor(r01() * 5);
    const R = 17;
    const ell = 0.6 + r01() * 0.3;
    g.beginPath();
    for (let i = 0; i < pts; i++) {
      const a = (i / pts) * Math.PI * 2;
      const r = R * (0.5 + r01() * 0.5);
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r * ell;
      if (i === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.closePath();
    const grad = g.createLinearGradient(-R, -R, R, R);
    grad.addColorStop(0, rgba(mix(base, WHITE, 0.18), 0.95));
    grad.addColorStop(1, rgba(mix(base, [20, 18, 16], 0.3), 0.95));
    g.fillStyle = ember ? rgba([84, 80, 78], 0.95) : grad;
    g.fill();
    g.save();
    g.clip();
    // Mottling: burned paper is never flat.
    for (let i = 0; i < 22; i++) {
      g.fillStyle = rgba(r01() < 0.5 ? [30, 26, 24] : WHITE, 0.08 + r01() * 0.12);
      g.beginPath();
      g.arc((r01() - 0.5) * 2 * R, (r01() - 0.5) * 2 * R * ell, 1 + r01() * 3, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
    if (ember) {
      g.strokeStyle = rgba([226, 132, 84], 0.45);
      g.lineWidth = 1.6;
      g.stroke();
    }
  });
}

/**
 * Falling ash: torn grey flakes that tumble (front and edge-on), drift on a
 * lazy curl flow, a near few out of focus. Grey only, so it suits
 * black-and-white films; a rare flake keeps a faint smouldering edge.
 */
export const ash: KindSpec = {
  blend: "normal",
  exit: "sweep",
  density: 14,
  min: 20,
  max: 160,
  zDist: (r) => r ** 1.4,
  create() {
    const tones: Rgb3[] = [
      [198, 194, 190],
      [168, 164, 160],
      [138, 133, 130],
      [182, 178, 176],
    ];
    const flakes = tones.map((t, i) => ashFlake(t, 101 + i * 37, false));
    const blurred = flakes.map((f) => softened(f, 3));
    const embers = [ashFlake([70, 60, 55], 911, true), ashFlake([70, 60, 55], 977, true)];
    const heat = glow([255, 120, 40], 48, 3.5, 0.2);
    const n = createNoise(23);
    let wind = 0;
    return {
      update(env) {
        wind = 4 + 18 * (signal(n, env.t * 0.05, 1.3) - 0.3);
      },
      spawn(p, env, initial) {
        const z = p.z;
        p.x = zoneX(env, 30, 0.62);
        p.y = initial ? rand(-20, env.h) : rand(-50, -15);
        // Grey by default; a smouldering edge is rare (1 in 80) and faint.
        p.state = random() < 0.0125 && z < 0.9 ? 1 : 0;
        p.sprite = Math.floor(random() * (p.state ? 2 : 4));
        p.size = z > 0.9 ? 34 + (z - 0.9) * 260 : 6 + z * 16;
        p.vy = 8 + z * 24;
        p.rot = rand(0, 6.3);
        p.vr = rand(-0.8, 0.8);
        p.a = rand(0, 6.3);
        p.b = rand(0.8, 2.4) * (random() < 0.5 ? -1 : 1);
        p.phase = rand(0, 100);
        p.alpha = z > 0.9 ? 0.55 : 0.35 + z * 0.5;
      },
      step(p, env) {
        const amp = 6 + p.z * 18;
        const f = curl(n, p.x * 0.003 + p.phase, p.y * 0.003, env.t * 0.05);
        const flat = Math.abs(Math.cos(p.a));
        p.x += (wind * (0.4 + 0.8 * p.z) + f.x * amp) * env.dt;
        p.y += (p.vy * (0.55 + 0.7 * (1 - flat)) + f.y * amp * 0.4) * env.dt;
        p.rot += p.vr * env.dt;
        p.a += p.b * env.dt;
        wrapX(p, env.w, 40);
        return p.y < env.h + 40;
      },
      draw(g, p, env) {
        const c = Math.cos(p.a);
        const sx = Math.abs(c) < 0.12 ? (c < 0 ? -0.12 : 0.12) : c;
        const shade = 0.7 + 0.3 * Math.abs(c);
        const img = p.state ? embers[p.sprite] : p.z > 0.9 ? blurred[p.sprite] : flakes[p.sprite];
        drawRot(g, env.dpr, img, p.x, p.y, p.size, p.size, p.rot, p.alpha * shade, sx);
        if (p.state) {
          const flick = 0.5 + 0.5 * n.n2(env.t * 3 + p.phase, p.phase);
          g.globalCompositeOperation = "lighter";
          drawAt(g, heat, p.x, p.y, p.size * 2, 0.1 * flick);
          g.globalCompositeOperation = "source-over";
        }
      },
    };
  },
};

// ---------------------------------------------------------------- sand

/**
 * Blowing sand: fine grains (the fast near ones motion-blurred into short
 * streaks) driven by a gust envelope, over layered dust haze (three scales
 * of faint sheets) that thickens when the wind picks up.
 */
export const sand: KindSpec = {
  blend: "normal",
  exit: "sweep",
  pairDensity: 0.8,
  density: 40,
  min: 90,
  max: 340,
  parallax: 0.5,
  zDist: (r) => r ** 1.3,
  create(c, env0, look) {
    const col = mix([236, 206, 160], c.secondary, 0.1);
    const grain = glow(mix(col, WHITE, 0.2), 8, 3, 0.3);
    const trail = softened(streak(mix(col, WHITE, 0.15), 6, 96, 0.4, 0.9), 1);
    const n = createNoise(31);
    const hazeCol = mix(col, [200, 160, 110], 0.25);
    const haze = hazeField(
      [41, 48, 55].map((seed) =>
        lazy(() => cloudTexture({ w: 160, h: 44, color: hazeCol, seed, scale: 2.2, stretch: 3, threshold: 0.2, softness: 0.65, warp: 0.45, light: 0.2, octaves: 4 }))
      ),
      [
        { count: 2, width: 0.42, aspect: 0.22, speed: 70, alpha: 0.1, yMin: 0.45, yMax: 0.9 },
        { count: 3, width: 0.26, aspect: 0.2, speed: 130, alpha: 0.1, yMin: 0.35, yMax: 0.95 },
        { count: 5, width: 0.14, aspect: 0.16, speed: 220, alpha: 0.09, yMin: 0.25, yMax: 0.98 },
      ]
    );
    let gust = 0.5;
    let width = env0.w;
    return {
      resize(env) {
        width = env.w;
      },
      update(env) {
        gust = 0.3 + 1.0 * smooth(0.2, 0.85, signal(n, env.t * 0.09, 5.5));
      },
      before(g, env) {
        if (!look.mist) return;
        haze.draw(g, env, gust, 0.6 + 0.9 * gust);
      },
      spawn(p, env, initial) {
        const z = p.z;
        p.x = initial ? rand(0, width) : rand(-80, -5);
        p.y = env.h * (0.06 + 0.94 * Math.sqrt(random()));
        p.vx = 140 + z * 520;
        p.size = (0.8 + z * 1.6) * 2.4;
        p.phase = rand(0, 100);
        p.alpha = 0.16 + z * 0.45;
      },
      step(p: P, env) {
        const f = curl(n, p.x * 0.004, p.y * 0.004 + p.phase, env.t * 0.2);
        const amp = 10 + p.z * 25;
        p.x += (p.vx * (0.35 + 0.8 * gust) + f.x * amp) * env.dt;
        p.y += (5 + f.y * amp) * env.dt;
        return p.x < env.w + 80 && p.y < env.h + 20;
      },
      draw(g, p, env) {
        const a = p.alpha * (0.55 + 0.45 * gust);
        if (p.z > 0.9 && gust > 0.7) {
          // only the nearest, fastest grains blur into faint streaks
          const len = clamp(p.vx * gust * 0.05, 10, 60) * (0.6 + 0.4 * Math.sin(p.phase));
          drawRot(g, env.dpr, trail, p.x - len * 0.4, p.y, 3, len, -Math.PI / 2, a * 0.35);
        } else {
          drawAt(g, grain, p.x, p.y, p.size, a);
        }
      },
    };
  },
};
