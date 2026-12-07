/** Heat and haze: embers, smoke, lanterns (fog lives in ./fog.ts). */

import { createNoise, curl, signal } from "../noise";
import { cloudTexture, glow, lazy, makeCanvas, puffTexture, softened, streak } from "../sprites";
import type { KindSpec, Rgb3 } from "../types";
import { WHITE, clamp, drawAt, drawRot, mix, rand, rgba, smooth, wrapX, zoneX } from "../util";
import { hazeField } from "./haze";

// ---------------------------------------------------------------- embers

/**
 * Embers: sparks and slow glowing embers ride curl-noise updrafts that curl
 * and twist, flicker on fast noise, cool through white, yellow, orange and
 * red as they age, lose lift, shrink and die. Fast sparks are drawn
 * stretched along their velocity (motion blur). Some arrive in small
 * bursts, like a log cracking.
 */
export const embers: KindSpec = {
  blend: "screen",
  res: 0.85,
  exit: "sweep",
  density: 12,
  min: 22,
  max: 120,
  warm: 4,
  zDist: (r) => r ** 1.2,
  create(c) {
    const temps: Rgb3[] = [
      [255, 236, 190],
      [255, 196, 104],
      [255, 146, 58],
      [228, 86, 34],
      [140, 40, 22],
    ];
    // A hot core inside a wide, faint halo: the halo is what reads as heat.
    const sprites = temps.map((t, i) =>
      makeCanvas(64, 64, (g) => {
        g.drawImage(glow(mix(t, c.accent, 0.12), 64, 2.6, 0, 0.34 - i * 0.04), 0, 0);
        g.drawImage(glow(t, 64, 16 - i * 1.5, 0.85 - i * 0.18), 0, 0);
      })
    );
    const n = createNoise(17);
    // Sparks in motion: a thin hot streak (the shutter smear) with a glowing head.
    const trails = temps.map((t) => streak(t, 8, 64, 0.3, 0.85));
    let burst = 0;
    let burstX = 0;
    return {
      spawn(p, env, initial) {
        const spark = Math.random() < 0.6;
        p.state = spark ? 1 : 0;
        if (!initial && burst > 0) {
          burst--;
          p.x = burstX + rand(-30, 30);
        } else {
          p.x = zoneX(env, 0, 0.6);
          burstX = p.x;
          if (Math.random() < 0.05) burst = 3 + Math.floor(Math.random() * 4);
        }
        p.life = spark ? rand(1.4, 3.2) : rand(3.5, 7.5);
        p.age = initial ? rand(0, p.life * 0.8) : 0;
        p.y = initial ? rand(env.h * 0.2, env.h + 20) : env.h + rand(4, 30);
        p.vy = -(spark ? 70 + p.z * 140 : 24 + p.z * 48);
        p.a = p.vy;
        p.vx = rand(-18, 18);
        p.size = spark ? 1.1 + p.z * 2 : 2 + p.z * 3.6;
        p.phase = rand(0, 100);
      },
      step(p, env) {
        const dt = env.dt;
        p.age += dt;
        const k = p.age / p.life;
        const f = curl(n, p.x * 0.0035, p.y * 0.0035, env.t * 0.12 + p.state * 3);
        const amp = (p.state ? 46 : 30) + p.z * 40;
        const ease = Math.min(1, dt * 3);
        p.vx += (f.x * amp - p.vx) * ease;
        // Buoyancy fades as the ember cools.
        p.a += (p.vy * (1 - 0.5 * k) + f.y * amp * 0.6 - p.a) * ease;
        p.x += p.vx * dt;
        p.y += p.a * dt;
        return p.age < p.life && p.y > -40;
      },
      draw(g, p, env) {
        const k = clamp(p.age / p.life, 0, 1);
        const img = sprites[Math.min(4, Math.floor(k * 4.6))];
        const flick = 0.68 + 0.32 * n.n2(env.t * 9 + p.phase, p.phase * 3);
        const fade = Math.min(1, k / 0.06) * (1 - smooth(0.72, 1, k));
        const alpha = fade * flick * (0.55 + 0.45 * p.z);
        const size = p.size * (1 - 0.4 * k) * 8;
        const sp = Math.hypot(p.vx, p.a);
        if (p.state && sp > 50) {
          const len = p.size * 3 + sp * 0.09;
          const ang = Math.atan2(p.vx, p.a);
          const ti = Math.min(4, Math.floor(k * 4.6));
          drawRot(g, env.dpr, trails[ti], p.x - Math.sin(ang) * len * 0.35, p.y - Math.cos(ang) * len * 0.35, p.size * 2.2, len, -ang, alpha);
          drawAt(g, img, p.x, p.y, size * 0.6, alpha);
        } else {
          drawAt(g, img, p.x, p.y, size, alpha);
        }
      },
    };
  },
};

// ---------------------------------------------------------------- smoke

/**
 * Smoke: a few slow emitters below the frame release noise-textured puffs
 * that ride an evolving curl field. Turbulence grows with height and the
 * puffs widen and thin as they rise, so consecutive puffs merge into
 * curling ribbons that break apart, over a faint layered haze. Sources sit
 * on the picture side and everything fades out toward the logo.
 */
export const smoke: KindSpec = {
  blend: "normal",
  res: 0.6,
  fps: 30,
  density: 13,
  min: 34,
  max: 120,
  scroll: "lag",
  warm: 16,
  exit: "rise",
  pairDensity: 0.8,
  create(c, env0) {
    // With rain on the stage it is steam off wet streets: whiter, quicker, lower.
    const steam = env0.companion === "rain";
    const col = mix(mix([198, 202, 212], c.secondary, 0.15), WHITE, steam ? 0.3 : 0);
    const puffs = [5, 11, 19].map((s) => lazy(() => puffTexture(col, s, 80)));
    const haze = hazeField(
      [71, 77].map((seed) =>
        lazy(() => cloudTexture({ w: 160, h: 48, color: col, seed, scale: 2.2, stretch: 2.4, threshold: 0.2, softness: 0.65, warp: 0.5, light: 0.2, octaves: 4 }))
      ),
      [
        { count: 2, width: 0.36, aspect: 0.24, speed: 5, alpha: 0.05, yMin: 0.2, yMax: 0.45 },
        { count: 3, width: 0.2, aspect: 0.22, speed: 9, alpha: 0.05, yMin: 0.15, yMax: 0.6 },
      ]
    );
    const n = createNoise(29);
    const bases = !env0.desktop
      ? [0.25, 0.7]
      : env0.zone === "stage"
        ? steam
          ? [0.06, 0.2, 0.34, 0.48, 0.62]
          : [0.1, 0.28, 0.46]
        : [0.62, 0.78, 0.93];
    const emitters = bases.map((base) => ({ base, x: 0 }));
    let next = 0;
    return {
      update(env) {
        emitters.forEach((e, i) => {
          e.x = (e.base + (signal(n, env.t * 0.03, i * 9.1) - 0.5) * 0.16) * env.w;
        });
      },
      before(g, env) {
        // as the hero scrolls out the haze thins and lifts away
        haze.draw(g, env, 1, 1, env.lag * 0.2 - env.exit * 120);
      },
      spawn(p, env, initial) {
        const e = emitters[next++ % emitters.length];
        p.x = e.x + rand(-10, 10);
        p.y = env.artH + rand(0, 24);
        p.life = steam ? rand(5, 8) : rand(9, 14);
        p.age = initial ? -rand(0, 14) : 0;
        p.size = rand(10, 18);
        p.b = rand(110, 200) * (0.7 + 0.5 * p.z);
        p.vy = -(steam ? rand(46, 66) : rand(34, 50));
        if (steam) p.b *= 0.75;
        if (!env.desktop) p.b *= 0.6;
        p.vx = rand(-4, 4);
        p.rot = rand(0, 6.3);
        p.sprite = Math.floor(Math.random() * puffs.length);
        p.phase = rand(0, 100);
      },
      step(p, env) {
        p.age += env.dt;
        if (p.age < 0) return true;
        const k = p.age / p.life;
        const f = curl(n, p.x * 0.0045, p.y * 0.0045, env.t * 0.08);
        const amp = 6 + 42 * k;
        p.x += (p.vx + f.x * amp) * env.dt;
        p.y += (p.vy * (1 - 0.55 * k) + f.y * amp * 0.5) * env.dt;
        p.rot += (0.05 + f.x * 0.12) * env.dt;
        return p.age < p.life;
      },
      draw(g, p, env) {
        if (p.age < 0) return;
        const k = p.age / p.life;
        const size = p.size + (p.b - p.size) * (1 - (1 - k) * (1 - k));
        const alpha = (steam ? 0.2 : 0.24 + 0.08 * p.z) * Math.min(1, k / 0.08) * Math.pow(1 - k, 1.1);
        drawRot(g, env.dpr, puffs[p.sprite].get(), p.x, p.y + env.lag * (0.3 + 0.5 * p.z), size, size * (1.45 - 0.4 * k), p.rot, alpha);
      },
    };
  },
};

// ---------------------------------------------------------------- lanterns

/**
 * A paper sky lantern lit from inside: a rounded paper body (dome crown,
 * gently tapering sides, an open bottom on a bamboo ring), brightest just
 * above the flame and falling off toward the crown and the edges the way
 * light through paper does, with faint frame ribs and a glowing mouth.
 */
function lanternBody(warm: Rgb3): HTMLCanvasElement {
  const W = 96;
  const H = 128;
  const raw = makeCanvas(W, H, (g) => {
    const cx = W / 2;
    const top = 10;
    const bot = 108;
    const path = () => {
      g.beginPath();
      g.moveTo(cx, top);
      g.bezierCurveTo(cx + 30, top, cx + 40, top + 18, cx + 39, top + 40);
      g.bezierCurveTo(cx + 38, top + 66, cx + 31, bot - 14, cx + 27, bot);
      g.ellipse(cx, bot, 27, 6, 0, 0, Math.PI, false);
      g.bezierCurveTo(cx - 31, bot - 14, cx - 38, top + 66, cx - 39, top + 40);
      g.bezierCurveTo(cx - 40, top + 18, cx - 30, top, cx, top);
      g.closePath();
    };
    path();
    // light through paper: hot just above the flame, cooling to the crown
    const glowIn = g.createRadialGradient(cx, bot - 10, 2, cx, bot - 26, 96);
    glowIn.addColorStop(0, rgba([255, 250, 228], 1));
    glowIn.addColorStop(0.22, rgba(mix(warm, WHITE, 0.6), 1));
    glowIn.addColorStop(0.55, rgba(warm, 1));
    glowIn.addColorStop(0.85, rgba(mix(warm, [168, 58, 26], 0.55), 1));
    glowIn.addColorStop(1, rgba([128, 42, 20], 1));
    g.fillStyle = glowIn;
    g.fill();
    g.save();
    g.clip();
    // the round form: paper turning away at the sides is dimmer
    const side = g.createLinearGradient(cx - 40, 0, cx + 40, 0);
    side.addColorStop(0, "rgba(70,20,8,0.5)");
    side.addColorStop(0.28, "rgba(70,20,8,0)");
    side.addColorStop(0.72, "rgba(70,20,8,0)");
    side.addColorStop(1, "rgba(70,20,8,0.55)");
    g.fillStyle = side;
    g.fillRect(0, 0, W, H);
    // frame ribs, following the curve
    g.strokeStyle = "rgba(110,40,14,0.16)";
    g.lineWidth = 1.2;
    for (const k of [-0.62, -0.22, 0.22, 0.62]) {
      g.beginPath();
      g.moveTo(cx + k * 22, top + 4);
      g.quadraticCurveTo(cx + k * 44, top + 52, cx + k * 27, bot);
      g.stroke();
    }
    g.restore();
    // the bamboo ring and the glowing mouth under it
    g.strokeStyle = "rgba(96,36,14,0.85)";
    g.lineWidth = 2;
    g.beginPath();
    g.ellipse(cx, bot, 27, 6, 0, 0, Math.PI * 2);
    g.stroke();
    const mouth = g.createRadialGradient(cx, bot + 1, 0, cx, bot + 1, 20);
    mouth.addColorStop(0, "rgba(255,246,214,0.95)");
    mouth.addColorStop(0.4, "rgba(255,210,130,0.5)");
    mouth.addColorStop(1, "rgba(255,170,80,0)");
    g.fillStyle = mouth;
    g.beginPath();
    g.ellipse(cx, bot + 1, 24, 6, 0, 0, Math.PI * 2);
    g.fill();
  });
  return softened(raw, 0.6);
}

/**
 * Sky lanterns rise slowly and sway; the flame inside flickers on noise,
 * breathing the paper and a wide warm halo that adds light to the scene.
 * Depth of field: most are far, small and crisp; the nearest one or two
 * are large and out of focus. They rise on the picture side.
 */
export const lanterns: KindSpec = {
  blend: "screen",
  res: 0.75,
  fps: 30,
  exit: "rise",
  density: 1.6,
  min: 6,
  max: 18,
  zDist: (r) => r ** 1.8,
  create(c) {
    const warmA: Rgb3 = [255, 156, 60];
    const warmB = mix(warmA, c.accent, 0.25);
    const bodies = [lanternBody(warmA), lanternBody(warmB)];
    const blurred = bodies.map((b) => softened(b, 4));
    const halos = [glow(warmA, 128, 2.8, 0.2, 0.9), glow(warmB, 128, 2.8, 0.2, 0.9)];
    const n = createNoise(37);
    return {
      spawn(p, env, initial) {
        const z = p.z;
        p.size = z > 0.94 ? 60 + (z - 0.94) * 400 : 12 + z * 40; // body width
        p.x = zoneX(env, 20, 0.6);
        p.y = initial ? rand(env.artH * 0.15, env.artH + 40) : env.artH + rand(40, 120);
        p.vy = -(5 + z * 13);
        p.sprite = Math.random() < 0.7 ? 0 : 1;
        p.phase = rand(0, 100);
        p.vx = 0;
      },
      step(p, env) {
        const wind = (signal(n, env.t * 0.04 + p.phase, 2) - 0.5) * 14;
        p.vx += (wind - p.vx) * Math.min(1, env.dt);
        p.x += p.vx * env.dt;
        p.y += p.vy * env.dt;
        wrapX(p, env.w, 60);
        return p.y > -p.size * 2;
      },
      draw(g, p, env) {
        const fl = 0.8 + 0.2 * n.n2(env.t * 5 + p.phase, p.phase);
        const near = p.z > 0.94;
        const life = smooth(-p.size, env.artH * 0.32, p.y) * (0.45 + 0.55 * p.z) * (near ? 0.6 : 1);
        g.globalCompositeOperation = "lighter";
        drawAt(g, halos[p.sprite], p.x, p.y + p.size * 0.3, p.size * 4.2, 0.34 * fl * life);
        g.globalCompositeOperation = "source-over";
        const tilt = p.vx * 0.012 + Math.sin(env.t * 0.6 + p.phase) * 0.04;
        drawRot(g, env.dpr, near ? blurred[p.sprite] : bodies[p.sprite], p.x, p.y, p.size * 1.2, p.size * 1.6, tilt, (0.82 + 0.18 * fl) * life);
      },
    };
  },
};
