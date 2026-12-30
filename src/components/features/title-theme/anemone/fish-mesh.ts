/**
 * A young Clark's anemonefish (Amphiprion clarkii), our own model of the living animal: a deep oval body, a small
 * blunt snout, one long dorsal fin, paddle-like pectorals. Space: nose at x = 0.5, tail edge at -0.5, y UP, z = its left side. Pure.
 */
import { surface, type Mesh } from "./meshes";

type Row = readonly [x: number, top: number, bottom: number, half: number];
/** Outline from the nose to the tail root: back, belly, half thickness. */
const OUTLINE: readonly Row[] = [
  [0.5, 0.0, -0.012, 0.0],
  [0.492, 0.026, -0.036, 0.022],
  [0.47, 0.054, -0.064, 0.042],
  [0.43, 0.09, -0.096, 0.063],
  [0.37, 0.133, -0.13, 0.083],
  [0.29, 0.176, -0.163, 0.099],
  [0.19, 0.208, -0.189, 0.108],
  [0.08, 0.22, -0.2, 0.106],
  [-0.03, 0.206, -0.19, 0.093],
  [-0.12, 0.17, -0.158, 0.073],
  [-0.19, 0.122, -0.115, 0.052],
  [-0.24, 0.088, -0.083, 0.036],
  [-0.28, 0.074, -0.07, 0.025],
  [-0.32, 0.076, -0.072, 0.014],
];

/** The outline at x, smooth between its rows. */
export function outlineAt(x: number): { top: number; bottom: number; half: number } {
  const rows = OUTLINE;
  const q = Math.max(rows[rows.length - 1][0], Math.min(rows[0][0], x));
  let i = 0;
  while (i < rows.length - 2 && q < rows[i + 1][0]) i++;
  const [a, b] = [rows[i], rows[i + 1]];
  const [p, n] = [rows[Math.max(0, i - 1)], rows[Math.min(rows.length - 1, i + 2)]];
  const h = b[0] - a[0];
  const u = (q - a[0]) / h;
  const f = (k: 1 | 2 | 3): number => {
    const ma = i === 0 ? (b[k] - a[k]) / h : (b[k] - p[k]) / (b[0] - p[0]);
    const mb = (n[k] - a[k]) / (n[0] - a[0]);
    const [u2, u3] = [u * u, u * u * u];
    return (2 * u3 - 3 * u2 + 1) * a[k] + (u3 - 2 * u2 + u) * h * ma + (3 * u2 - 2 * u3) * b[k] + (u3 - u2) * h * mb;
  };
  return { top: f(1), bottom: f(2), half: Math.max(0, f(3)) };
}

/** Body: position + normal. */
export function bodyMesh(rows = 44, cols = 28): Mesh {
  return surface(rows, cols, (r, c) => {
    // More rows where the snout curves.
    const x = 0.5 - 0.82 * (0.35 * r + 0.65 * r * r);
    const o = outlineAt(x);
    const a = -c * Math.PI * 2;
    const [co, si] = [Math.cos(a), Math.sin(a)];
    const mid = (o.top + o.bottom) / 2;
    const tall = (o.top - o.bottom) / 2;
    // Flat flanks, a narrow back.
    const z = Math.sign(co) * Math.abs(co) ** 0.82 * o.half * (1 - 0.16 * Math.max(0, si));
    return [x, mid + si * tall, z];
  });
}

export const EYE = { x: 0.372, y: 0.038, r: 0.043 } as const;

/** One eye: a shallow dome on the side of the head; position + normal. */
export function eyeMesh(side: 1 | -1): Mesh {
  const z = outlineAt(EYE.x).half * 0.86;
  return surface(8, 20, (r, c) => {
    const p = 0.02 + r * Math.PI * 0.48;
    const a = c * Math.PI * 2 * side;
    return [EYE.x + Math.sin(p) * Math.cos(a) * EYE.r, EYE.y + Math.sin(p) * Math.sin(a) * EYE.r, side * (z + Math.cos(p) * EYE.r * 0.5)];
  });
}

/** Which way a fin moves in the shader. */
export const FIN = { fixed: 0, tail: 1, pelvic: 2, pectoral: 3 } as const;
/** Floats per fin point: position, along the base 0..1, outwards 0..1, kind, side (-1 / 0 / 1), rays. */
export const FIN_FLOATS = 8;

interface Fin {
  kind: number;
  side: -1 | 0 | 1;
  rays: number;
  /** Point at u along its base, v outwards. */
  at: (u: number, v: number) => readonly [number, number, number];
}
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (t: number) => t * t * (3 - 2 * t);

const dorsal: Fin = {
  kind: FIN.fixed,
  side: 0,
  rays: 15,
  at: (u, v) => {
    const x = mix(0.265, -0.205, u);
    const spiny = 0.062 * Math.min(1, u * 5) * (1 - 0.35 * ease(Math.min(1, u / 0.55)));
    const soft = 0.125 * Math.sin(Math.min(1, Math.max(0, (u - 0.42) / 0.58)) ** 0.8 * Math.PI) ** 0.7;
    const h = Math.max(spiny * (1 - ease(Math.max(0, u - 0.5) * 2)), soft);
    return [x - v * (0.035 + 0.1 * u * u), outlineAt(x).top - 0.014 + h * v * (1 - 0.12 * u), 0];
  },
};
const anal: Fin = {
  kind: FIN.fixed,
  side: 0,
  rays: 9,
  at: (u, v) => {
    const x = mix(0.015, -0.215, u);
    const h = 0.12 * Math.sin(Math.min(1, 0.12 + u * 0.88) * Math.PI) ** 0.65;
    return [x - v * (0.03 + 0.09 * u), outlineAt(x).bottom + 0.014 - h * v, 0];
  },
};
const tail: Fin = {
  kind: FIN.tail,
  side: 0,
  rays: 10,
  at: (u, v) => {
    const k = u * 2 - 1;
    // A broad fan with soft corners, a touch hollow in the middle.
    const reach = 0.205 - 0.022 * (1 - k * k) - 0.05 * Math.abs(k) ** 6;
    return [mix(-0.292, -0.292 - reach, v), -k * mix(0.07, 0.142, v ** 0.8) * (1 - 0.06 * v * Math.abs(k) ** 5), 0];
  },
};
const pelvic = (side: 1 | -1): Fin => ({
  kind: FIN.pelvic,
  side,
  rays: 5,
  at: (u, v) => {
    const a = mix(-2.25, -1.62, u);
    const l = 0.15 * (0.72 + 0.28 * Math.sin(u * Math.PI)) * v;
    return [mix(0.15, 0.2, u) + Math.cos(a) * l, -0.168 + Math.sin(a) * l, side * (0.034 + 0.055 * v)];
  },
});
const pectoral = (side: 1 | -1): Fin => ({
  kind: FIN.pectoral,
  side,
  rays: 8,
  at: (u, v) => {
    // Its own frame: the root at the origin, the paddle pointing back; the shader hangs it on the flank and rows it.
    const a = mix(0.72, -0.95, u);
    const l = 0.175 * (0.8 + 0.2 * Math.sin(u * Math.PI)) * v;
    return [-Math.cos(a) * l, mix(0.026, -0.026, u) + Math.sin(a) * l, 0];
  },
});

function finMesh(fins: readonly Fin[]): Mesh {
  const [rows, cols] = [30, 7];
  const data: number[] = [];
  const index: number[] = [];
  for (const f of fins) {
    const from = data.length / FIN_FLOATS;
    for (let r = 0; r <= rows; r++) {
      for (let c = 0; c <= cols; c++) {
        const p = f.at(r / rows, c / cols);
        data.push(p[0], p[1], p[2], r / rows, c / cols, f.kind, f.side, f.rays);
      }
    }
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const a = from + r * (cols + 1) + c;
        index.push(a, a + cols + 1, a + 1, a + 1, a + cols + 1, a + cols + 2);
      }
    }
  }
  return { data: new Float32Array(data), index: new Uint16Array(index) };
}

/** The fins on the middle line and under the belly; the pectorals apart, as the near one is drawn last. */
export const midFins = (): Mesh => finMesh([dorsal, anal, tail, pelvic(-1), pelvic(1)]);
export const pectoralFin = (side: 1 | -1): Mesh => finMesh([pectoral(side)]);
/** Where a pectoral hangs on the flank. */
export const SHOULDER = { x: 0.185, y: -0.045 } as const;
