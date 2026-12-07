/** Things that tumble in 3D or wobble as they move: petals, leaves, confetti, bubbles. */

import { createNoise, curl, signal } from "../noise";
import { makeCanvas, softened } from "../sprites";
import type { KindSpec, Rgb3 } from "../types";
import { WHITE, drawRot, mix, rand, rgba, wrapX, zoneX } from "../util";

/** Turns cos(angle) into a horizontal scale that never collapses to a line. */
const foreshorten = (c: number, min = 0.1) => (Math.abs(c) < min ? (c < 0 ? -min : min) : c);

// ---------------------------------------------------------------- petals

function petal(color: Rgb3, back: boolean): HTMLCanvasElement {
  return makeCanvas(64, 64, (g) => {
    g.translate(32, 32);
    const path = () => {
      g.beginPath();
      g.moveTo(0, 22);
      g.bezierCurveTo(-18, 12, -21, -13, -8, -21);
      g.quadraticCurveTo(-3, -23, 0, -16);
      g.quadraticCurveTo(3, -23, 8, -21);
      g.bezierCurveTo(21, -13, 18, 12, 0, 22);
      g.closePath();
    };
    // Subtle: the back face is only a touch paler and cooler, the base a touch deeper.
    const base = back ? mix(color, [214, 196, 206], 0.3) : color;
    const grad = g.createLinearGradient(0, 22, 0, -22);
    grad.addColorStop(0, rgba(mix(base, [214, 96, 140], 0.22), 0.95));
    grad.addColorStop(0.4, rgba(base, 0.94));
    grad.addColorStop(1, rgba(mix(base, WHITE, back ? 0.25 : 0.4), 0.94));
    path();
    g.fillStyle = grad;
    g.fill();
    g.save();
    g.clip();
    g.strokeStyle = rgba(mix(base, [150, 40, 80], 0.5), 0.1);
    g.lineWidth = 0.8;
    for (const x of [-11, -5, 0, 5, 11]) {
      g.beginPath();
      g.moveTo(0, 21);
      g.quadraticCurveTo(x * 0.6, 4, x, -17);
      g.stroke();
    }
    g.restore();
    if (!back) {
      path();
      g.strokeStyle = "rgba(255,255,255,0.14)";
      g.lineWidth = 1;
      g.stroke();
    }
  });
}

/**
 * Petals tumble about their long axis (front and paler back faces swap),
 * glide sideways when flat and drop when edge-on, ride a gusting breeze
 * plus curl turbulence. Depth of field: far petals small, sharp and dim,
 * the nearest large, soft and faint, and never squashed into a sliver
 * (a blurred sliver reads as a smear).
 */
export const petals: KindSpec = {
  blend: "normal",
  exit: "sweep",
  density: 5.5,
  min: 10,
  max: 56,
  zDist: (r) => r ** 1.3,
  create(c) {
    const cols: Rgb3[] = [[255, 192, 212], [255, 222, 232], mix(c.accent, [255, 200, 220], 0.6)];
    const faces = cols.flatMap((col) => [petal(col, false), petal(col, true)]);
    const blurred = [softened(faces[0], 5), softened(faces[1], 5)];
    const n = createNoise(67);
    let wind = 0;
    return {
      update(env) {
        wind = 10 + 40 * signal(n, env.t * 0.06, 4.4);
      },
      spawn(p, env, initial) {
        const z = p.z;
        // the breeze blows left to right: start around the title, drift onto the picture
        p.x = zoneX(env, env.w * 0.12, 0.45);
        p.y = initial ? rand(-20, env.h) : rand(-50, -15);
        p.size = z > 0.9 ? 40 + (z - 0.9) * 220 : 10 + z * 26;
        p.vy = 20 + z * 36;
        p.rot = rand(0, 6.3);
        p.vr = rand(-0.9, 0.9);
        p.a = rand(0, 6.3);
        p.b = rand(1.4, 3.6) * (Math.random() < 0.5 ? -1 : 1);
        p.sprite = Math.floor(Math.random() * cols.length);
        p.phase = rand(0, 100);
        p.alpha = z > 0.9 ? 0.42 : 0.45 + z * 0.5;
      },
      step(p, env) {
        const dt = env.dt;
        const flat = Math.abs(Math.cos(p.a));
        const f = curl(n, p.x * 0.003 + p.phase, p.y * 0.003, env.t * 0.08);
        const amp = 8 + p.z * 20;
        p.x += (wind * (0.4 + 0.8 * p.z) + Math.sin(2 * p.a) * (12 + p.z * 16) + f.x * amp) * dt;
        p.y += (p.vy * (0.5 + 0.8 * (1 - flat)) + f.y * amp * 0.4) * dt;
        p.a += p.b * dt;
        p.rot += p.vr * dt;
        return p.y < env.h + 40 && p.x < env.w + 60;
      },
      draw(g, p, env) {
        const cs = Math.cos(p.a);
        const back = cs < 0 ? 1 : 0;
        const near = p.z > 0.9;
        const img = near ? blurred[back] : faces[p.sprite * 2 + back];
        const a = p.alpha * (0.55 + 0.45 * Math.abs(cs));
        drawRot(g, env.dpr, img, p.x, p.y, p.size, p.size, p.rot, a, foreshorten(cs, near ? 0.5 : 0.24));
      },
    };
  },
};

// ---------------------------------------------------------------- leaves

type LeafShape = (g: CanvasRenderingContext2D) => void;

const LEAF_SHAPES: LeafShape[] = [
  // ovate (birch, elm) with a fine serrated edge
  (g) => {
    g.beginPath();
    const steps = 40;
    for (let i = 0; i <= steps; i++) {
      const t = (i / steps) * Math.PI * 2;
      const y = -Math.cos(t) * 24;
      const wid = Math.sin(t) * 14 * (1 - 0.25 * (y / 24)) * (1 + 0.05 * Math.sin(t * 18));
      if (i === 0) g.moveTo(wid, y);
      else g.lineTo(wid, y);
    }
    g.closePath();
  },
  // maple
  (g) => {
    const half: [number, number][] = [
      [0, -27], [5, -15], [12, -21], [11, -9], [23, -12], [18, -2], [25, 3], [13, 6], [9, 14], [2, 9], [1, 22],
    ];
    g.beginPath();
    half.forEach(([x, y], i) => (i === 0 ? g.moveTo(x, y) : g.lineTo(x, y)));
    for (let i = half.length - 1; i >= 0; i--) g.lineTo(-half[i][0], half[i][1]);
    g.closePath();
  },
  // oak: lobed oval
  (g) => {
    g.beginPath();
    const steps = 60;
    for (let i = 0; i <= steps; i++) {
      const t = (i / steps) * Math.PI * 2;
      const lobes = 1 + 0.16 * Math.abs(Math.sin(t * 3.5));
      const x = Math.sin(t) * 12 * lobes;
      const y = -Math.cos(t) * 25;
      if (i === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.closePath();
  },
];

function leaf(shape: LeafShape, color: Rgb3, back: boolean): HTMLCanvasElement {
  return makeCanvas(64, 64, (g) => {
    g.translate(32, 32);
    const base = back ? mix(color, [196, 174, 132], 0.32) : color;
    shape(g);
    const grad = g.createRadialGradient(-4, -6, 2, 0, 0, 28);
    grad.addColorStop(0, rgba(mix(base, WHITE, 0.12), 1));
    grad.addColorStop(0.7, rgba(base, 1));
    grad.addColorStop(1, rgba(mix(base, [50, 22, 8], 0.45), 1));
    g.fillStyle = grad;
    g.fill();
    g.save();
    g.clip();
    // blotches: no autumn leaf is one flat color
    for (let i = 0; i < 6; i++) {
      g.fillStyle = rgba(i % 2 ? [90, 40, 10] : [230, 170, 60], 0.12);
      g.beginPath();
      g.arc(rand(-12, 12), rand(-20, 20), rand(3, 7), 0, Math.PI * 2);
      g.fill();
    }
    g.strokeStyle = back ? rgba(mix(base, WHITE, 0.35), 0.55) : rgba(mix(base, [40, 18, 6], 0.55), 0.5);
    g.lineWidth = 1.2;
    g.beginPath();
    g.moveTo(0, 24);
    g.lineTo(0, -22);
    g.stroke();
    g.lineWidth = 0.7;
    for (let y = -14; y <= 12; y += 7) {
      g.beginPath();
      g.moveTo(0, y + 5);
      g.quadraticCurveTo(-6, y + 2, -13, y - 3);
      g.moveTo(0, y + 5);
      g.quadraticCurveTo(6, y + 2, 13, y - 3);
      g.stroke();
    }
    g.restore();
    // stem
    g.strokeStyle = rgba(mix(base, [60, 30, 10], 0.6), 0.9);
    g.lineWidth = 1.4;
    g.beginPath();
    g.moveTo(0, 21);
    g.lineTo(0.5, 29);
    g.stroke();
  });
}

/**
 * Autumn leaves fall like real ones: a pendulum swing (fastest through the
 * middle, hanging at the ends) with the leaf tilting into each swing, a
 * slow 3D roll that shows the paler underside, and a breeze on top.
 */
export const leaves: KindSpec = {
  blend: "normal",
  exit: "sweep",
  density: 2.6,
  min: 7,
  max: 30,
  zDist: (r) => r ** 1.3,
  create() {
    const cols: Rgb3[] = [
      [212, 104, 34],
      [178, 52, 30],
      [224, 162, 48],
      [150, 84, 38],
      [196, 74, 28],
      [168, 132, 44],
    ];
    const faces = cols.flatMap((col, i) => {
      const shape = LEAF_SHAPES[i % LEAF_SHAPES.length];
      return [leaf(shape, col, false), leaf(shape, col, true)];
    });
    const blurred = [softened(faces[0], 3), softened(faces[3], 3)];
    const n = createNoise(71);
    let wind = 0;
    return {
      update(env) {
        wind = 6 + 30 * signal(n, env.t * 0.05, 6.6);
      },
      spawn(p, env, initial) {
        const z = p.z;
        p.x = zoneX(env, env.w * 0.15, 0.45);
        p.y = initial ? rand(-20, env.h) : rand(-60, -20);
        p.size = z > 0.9 ? 60 + (z - 0.9) * 300 : 20 + z * 28;
        p.vy = 26 + z * 40;
        p.a = rand(0, 6.3); // swing phase
        p.b = rand(1.3, 2.4); // swing speed
        p.vx = 22 + z * 30; // swing amplitude
        p.rot = rand(-0.6, 0.6);
        p.vr = rand(-0.25, 0.25);
        p.age = rand(0, 6.3); // roll angle (no life fade for leaves)
        p.life = rand(0.4, 1.4) * (Math.random() < 0.5 ? -1 : 1); // roll speed
        p.sprite = Math.floor(Math.random() * cols.length);
        p.alpha = z > 0.9 ? 0.75 : 0.62 + z * 0.36;
      },
      step(p, env) {
        const dt = env.dt;
        p.a += p.b * dt;
        const cs = Math.cos(p.a);
        p.x += (wind * (0.4 + 0.8 * p.z) + p.vx * cs) * dt;
        p.y += p.vy * (0.3 + 0.95 * Math.abs(cs)) * dt;
        p.rot += p.vr * dt;
        p.age += p.life * dt;
        return p.y < env.h + 50 && p.x < env.w + 70;
      },
      draw(g, p, env) {
        const roll = Math.cos(p.age);
        const back = roll < 0 ? 1 : 0;
        const img = p.z > 0.9 ? blurred[back] : faces[p.sprite * 2 + back];
        const tilt = p.rot + 0.55 * Math.cos(p.a);
        drawRot(g, env.dpr, img, p.x, p.y, p.size, p.size, tilt, p.alpha * (0.75 + 0.25 * Math.abs(roll)), foreshorten(roll, 0.16));
      },
    };
  },
};

// ---------------------------------------------------------------- confetti

function confettiPiece(col: Rgb3, square: boolean, metal: boolean, light: number): HTMLCanvasElement {
  return makeCanvas(32, 32, (g) => {
    const w = square ? 14 : 10;
    const h = square ? 14 : 22;
    const x = (32 - w) / 2;
    const y = (32 - h) / 2;
    const grad = g.createLinearGradient(x, y, x + w, y + h);
    if (metal) {
      // foil: a specular band that brightens as the piece turns to the light
      grad.addColorStop(0, rgba(mix(col, WHITE, 0.1 + 0.2 * light), 1));
      grad.addColorStop(0.45, rgba(mix(col, WHITE, 0.35 + 0.5 * light), 1));
      grad.addColorStop(0.6, rgba(mix(col, WHITE, 0.15 + 0.3 * light), 1));
      grad.addColorStop(1, rgba(col, 1));
    } else {
      grad.addColorStop(0, rgba(mix(col, WHITE, 0.15 + 0.25 * light), 1));
      grad.addColorStop(1, rgba(mix(col, WHITE, 0.1 * light), 1));
    }
    g.fillStyle = grad;
    g.beginPath();
    g.roundRect(x, y, w, h, 1.5);
    g.fill();
  });
}

/**
 * Confetti: pastel paper and metallic foil that flips end over end (the
 * face brightens as it turns to the light and only dims a little on the
 * turn: never dark), spins, flutters side to side and falls at a
 * near-terminal speed.
 */
export const confetti: KindSpec = {
  blend: "normal",
  exit: "sweep",
  density: 5,
  min: 10,
  max: 60,
  create(c) {
    const pastel = (col: Rgb3) => mix(col, WHITE, 0.3);
    const cols: { col: Rgb3; metal: boolean }[] = [
      { col: pastel(c.accent), metal: false },
      { col: pastel(c.secondary), metal: false },
      { col: [226, 184, 92], metal: true }, // gold foil
      { col: [196, 202, 214], metal: true }, // silver foil
      { col: [255, 176, 208], metal: false },
      { col: [156, 212, 255], metal: false },
      { col: [168, 236, 204], metal: false },
    ];
    // three faces per color: turned away (only slightly dimmer), square on, catching the light
    const sprites = cols.flatMap(({ col, metal }, i) =>
      [0, 0.5, 1].map((light) => confettiPiece(light === 0 ? mix(col, [120, 120, 132], 0.14) : col, i % 2 === 1, metal, light))
    );
    const n = createNoise(73);
    let wind = 0;
    return {
      update(env) {
        wind = 18 * (signal(n, env.t * 0.07, 8.8) - 0.5);
      },
      spawn(p, env, initial) {
        const z = p.z;
        p.x = zoneX(env, 10);
        p.y = initial ? rand(-20, env.h) : rand(-40, -12);
        p.size = 16 + z * 18;
        p.vy = 42 + z * 58;
        p.rot = rand(0, 6.3);
        p.vr = rand(-3, 3);
        p.a = rand(0, 6.3);
        p.b = rand(5, 10) * (Math.random() < 0.5 ? -1 : 1);
        p.phase = rand(0, 6.3);
        p.sprite = Math.floor(Math.random() * cols.length);
        p.alpha = 0.7 + z * 0.28;
      },
      step(p, env) {
        const dt = env.dt;
        p.phase += 2.4 * dt;
        p.a += p.b * dt;
        p.rot += p.vr * dt;
        p.x += (wind + Math.sin(p.phase) * 32) * dt;
        p.y += p.vy * (0.75 + 0.35 * Math.abs(Math.sin(p.a))) * dt;
        wrapX(p, env.w, 20);
        return p.y < env.h + 24;
      },
      draw(g, p, env) {
        const cs = Math.cos(p.a);
        const shade = cs > 0.55 ? 2 : cs < -0.4 ? 0 : 1;
        const a = p.alpha * (0.6 + 0.4 * Math.abs(cs));
        drawRot(g, env.dpr, sprites[p.sprite * 3 + shade], p.x, p.y, p.size, p.size, p.rot, a, 1, foreshorten(cs, 0.3));
      },
    };
  },
};

// ---------------------------------------------------------------- bubbles

function bubble(col: Rgb3): HTMLCanvasElement {
  const raw = makeCanvas(96, 96, (g) => {
    const c = 48;
    const r = 44;
    // A soft fresnel rim: the film is clear face-on and bright only at grazing angles.
    const body = g.createRadialGradient(c, c, 0, c, c, r);
    body.addColorStop(0, rgba(col, 0));
    body.addColorStop(0.62, rgba(col, 0.03));
    body.addColorStop(0.82, rgba(mix(col, WHITE, 0.2), 0.1));
    body.addColorStop(0.93, rgba(mix(col, WHITE, 0.45), 0.26));
    body.addColorStop(0.985, rgba(mix(col, WHITE, 0.5), 0.16));
    body.addColorStop(1, rgba(col, 0));
    g.fillStyle = body;
    g.fillRect(0, 0, 96, 96);
    g.globalCompositeOperation = "lighter";
    // thin-film iridescence, faint
    g.lineWidth = 4;
    const film: [number, number, Rgb3][] = [
      [-0.2, 0.45, [110, 220, 255]],
      [0.6, 1.15, [255, 130, 220]],
      [1.3, 1.8, [255, 220, 130]],
    ];
    for (const [a0, a1, hue] of film) {
      g.strokeStyle = rgba(hue, 0.11);
      g.beginPath();
      g.arc(c, c, r * 0.9, a0 * Math.PI, a1 * Math.PI);
      g.stroke();
    }
    // the reflected window: a soft curved patch, not an outline
    g.save();
    g.translate(c - r * 0.34, c - r * 0.4);
    g.rotate(-0.7);
    g.scale(1, 0.45);
    const win = g.createRadialGradient(0, 0, 0, 0, 0, r * 0.32);
    win.addColorStop(0, "rgba(255,255,255,0.55)");
    win.addColorStop(0.5, "rgba(255,255,255,0.2)");
    win.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = win;
    g.fillRect(-r, -r, r * 2, r * 2);
    g.restore();
    // light focused through the bubble onto its far side
    g.save();
    g.translate(c + r * 0.36, c + r * 0.5);
    g.rotate(-0.7);
    g.scale(1, 0.32);
    const caustic = g.createRadialGradient(0, 0, 0, 0, 0, r * 0.4);
    caustic.addColorStop(0, rgba(mix(col, WHITE, 0.6), 0.32));
    caustic.addColorStop(1, rgba(col, 0));
    g.fillStyle = caustic;
    g.fillRect(-r, -r, r * 2, r * 2);
    g.restore();
    g.fillStyle = "rgba(255,255,255,0.7)";
    g.beginPath();
    g.arc(c - r * 0.42, c - r * 0.46, 2, 0, Math.PI * 2);
    g.fill();
  });
  return softened(raw, 0.8);
}

/**
 * Rising bubbles: a bright fresnel rim with thin-film color, a crescent
 * highlight and a reflected glint; they zigzag as real bubbles do (faster
 * for small ones), wobble in shape, and some rise in streams from a few
 * drifting sources. The nearest are blurred.
 */
export const bubbles: KindSpec = {
  blend: "screen",
  res: 0.85,
  exit: "rise",
  density: 5,
  min: 12,
  max: 70,
  zDist: (r) => r ** 1.5,
  create(c) {
    const col = mix(c.secondary, [170, 225, 255], 0.6);
    const sharp = bubble(col);
    const soft = softened(sharp, 4);
    const n = createNoise(79);
    let sources = [0.12, 0.3, 0.48];
    return {
      spawn(p, env, initial) {
        const z = p.z;
        p.size = z > 0.9 ? 30 + (z - 0.9) * 200 : 3 + z * 22;
        sources = env.zone === "stage" && env.desktop ? [0.12, 0.3, 0.48] : [0.2, 0.5, 0.8];
        const stream = Math.random() < 0.45 && p.size < 14;
        const sx = sources[Math.floor(Math.random() * sources.length)];
        const drift = (signal(n, env.t * 0.03, sx * 10) - 0.5) * 0.12;
        p.x = stream ? (sx + drift) * env.w + rand(-6, 6) : zoneX(env, 10);
        p.y = initial ? rand(0, env.h) : env.h + rand(5, 40);
        p.vy = -(26 + p.size * 2.2);
        p.b = 3 + 4 * (1 - z); // zigzag speed
        p.vx = 2 + p.size * 0.35; // zigzag amplitude
        p.phase = rand(0, 6.3);
        p.alpha = z > 0.9 ? 0.4 : 0.5 + z * 0.45;
      },
      step(p, env) {
        const dt = env.dt;
        p.phase += p.b * dt;
        const f = curl(n, p.x * 0.004, p.y * 0.004, env.t * 0.06);
        p.x += (Math.cos(p.phase) * p.vx * p.b * 0.5 + f.x * 8) * dt;
        p.y += p.vy * dt;
        return p.y > -p.size;
      },
      draw(g, p, env) {
        const wob = 1 + 0.07 * Math.sin(p.phase * 1.7);
        drawRot(g, env.dpr, p.z > 0.9 ? soft : sharp, p.x, p.y, p.size, p.size, 0, p.alpha, wob, 1 / wob);
      },
    };
  },
};
