/**
 * The runner as a camera at 1/60 s sees him: a leaning red figure, limbs exposed several times,
 * the whole of him smeared back the way he came. Painted once, runs to the right.
 */

export const BODY = {
  /** The sprite, px, and his hip in it (shares). */
  width: 640,
  height: 300,
  hipX: 0.69,
  hipY: 0.52,
  /** His height, px. */
  tall: 250,
};
/** Where the lightning leaves him: x, y from the hip in body heights (feet, fists, waist, shoulder, ear). */
export const ANCHORS: readonly (readonly [number, number])[] = [
  [-0.38, 0.27],
  [0.24, 0.24],
  [-0.05, -0.1],
  [0.44, -0.2],
  [0.0, 0.0],
  [0.12, -0.27],
  [0.31, -0.35],
];

type V = readonly [number, number];
interface Pose {
  kneeA: V;
  ankleA: V;
  toeA: V;
  kneeB: V;
  ankleB: V;
  toeB: V;
  elbowA: V;
  fistA: V;
  elbowB: V;
  fistB: V;
}
/** Three moments of the stride. */
const POSES: readonly Pose[] = [
  { kneeA: [0.24, 0.045], ankleA: [0.26, 0.265], toeA: [0.33, 0.26], kneeB: [-0.13, 0.19], ankleB: [-0.365, 0.26], toeB: [-0.4, 0.33], elbowA: [-0.01, -0.21], fistA: [-0.09, -0.08], elbowB: [0.33, -0.12], fistB: [0.45, -0.21] },
  { kneeA: [0.2, 0.12], ankleA: [0.19, 0.34], toeA: [0.26, 0.345], kneeB: [-0.05, 0.22], ankleB: [-0.28, 0.19], toeB: [-0.34, 0.25], elbowA: [0.03, -0.15], fistA: [0.02, 0.0], elbowB: [0.3, -0.08], fistB: [0.41, -0.13] },
  { kneeA: [0.09, 0.2], ankleA: [0.0, 0.4], toeA: [0.06, 0.42], kneeB: [0.12, 0.19], ankleB: [-0.1, 0.14], toeB: [-0.15, 0.2], elbowA: [0.12, -0.08], fistA: [0.2, 0.01], elbowB: [0.17, -0.08], fistB: [0.26, -0.01] },
];

const SUIT = ["#0a0205", "#3d060b", "#8e1712"] as const;
const BOOT = ["#160904", "#4a2b0d", "#b0772b"] as const;

function limb(c: CanvasRenderingContext2D, a: V, ra: number, b: V, rb: number, tone: readonly [string, string, string]): void {
  const angle = Math.atan2(b[1] - a[1], b[0] - a[0]);
  const [nx, ny] = [-Math.sin(angle), Math.cos(angle)];
  // Lit from behind and above, by his own lightning.
  const up = ny * -0.75 + nx * -0.6 > 0 ? 1 : -1;
  const r = Math.max(ra, rb);
  const [mx, my] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const g = c.createLinearGradient(mx - nx * r * up, my - ny * r * up, mx + nx * r * up, my + ny * r * up);
  g.addColorStop(0, tone[0]);
  g.addColorStop(0.42, tone[1]);
  g.addColorStop(0.78, tone[2]);
  g.addColorStop(0.9, "#e8713a");
  g.addColorStop(1, "#ffd9a0");
  c.fillStyle = g;
  c.beginPath();
  c.arc(a[0], a[1], ra, angle + Math.PI / 2, angle - Math.PI / 2);
  c.arc(b[0], b[1], rb, angle - Math.PI / 2, angle + Math.PI / 2);
  c.closePath();
  c.fill();
}

const HIP: V = [0, 0];
const CHEST: V = [0.19, -0.21];
const SHOULDER: V = [0.2, -0.25];

function legs(c: CanvasRenderingContext2D, p: Pose): void {
  for (const [knee, ankle, toe] of [[p.kneeB, p.ankleB, p.toeB], [p.kneeA, p.ankleA, p.toeA]] as const) {
    limb(c, HIP, 0.066, knee, 0.044, SUIT);
    limb(c, knee, 0.043, ankle, 0.024, SUIT);
    const mid: V = [knee[0] * 0.45 + ankle[0] * 0.55, knee[1] * 0.45 + ankle[1] * 0.55];
    limb(c, mid, 0.035, ankle, 0.026, BOOT);
    limb(c, ankle, 0.026, toe, 0.017, BOOT);
  }
}
function arm(c: CanvasRenderingContext2D, elbow: V, fist: V): void {
  limb(c, SHOULDER, 0.043, elbow, 0.03, SUIT);
  limb(c, elbow, 0.031, fist, 0.021, SUIT);
  limb(c, fist, 0.029, [fist[0] + 0.012, fist[1] - 0.006], 0.026, SUIT);
}
function trunk(c: CanvasRenderingContext2D): void {
  limb(c, HIP, 0.07, CHEST, 0.092, SUIT);
  limb(c, CHEST, 0.06, [0.28, -0.295], 0.042, SUIT);
  // The cowl, tipped into the wind.
  c.save();
  c.translate(0.326, -0.345);
  c.rotate(0.5);
  const g = c.createLinearGradient(-0.05, -0.07, 0.05, 0.05);
  g.addColorStop(0, "#ffd9a0");
  g.addColorStop(0.16, "#c8401f");
  g.addColorStop(0.45, "#6d0f10");
  g.addColorStop(1, "#1c0408");
  c.fillStyle = g;
  c.beginPath();
  c.ellipse(0, 0, 0.056, 0.073, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = "#7a4a36";
  c.beginPath();
  c.ellipse(0.034, 0.03, 0.018, 0.03, 0.1, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = "#ffdf80";
  c.lineWidth = 0.011;
  c.beginPath();
  c.moveTo(-0.02, 0.022);
  c.lineTo(-0.004, -0.004);
  c.lineTo(-0.016, -0.006);
  c.lineTo(0.0, -0.05);
  c.stroke();
  c.restore();
}

function sheet(paint: (c: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = BODY.width;
  canvas.height = BODY.height;
  const c = canvas.getContext("2d");
  if (c) paint(c);
  return canvas;
}

/** The picture averaged over the last `reach` px of travel (doubling: smooth, no steps). */
function smear(src: HTMLCanvasElement, reach: number): HTMLCanvasElement {
  let now = src;
  for (let d = 1; d < reach; d *= 2) {
    const from = now;
    now = sheet((c) => {
      c.globalAlpha = 1;
      c.drawImage(from, 0, 0);
      c.globalAlpha = 0.5;
      c.globalCompositeOperation = "destination-out";
      c.fillRect(0, 0, BODY.width, BODY.height);
      c.globalCompositeOperation = "lighter";
      c.drawImage(from, -Math.min(d, reach - d), 0);
    });
  }
  return now;
}

export function paintBody(): HTMLCanvasElement {
  const inBody = (c: CanvasRenderingContext2D, draw: () => void) => {
    c.save();
    c.translate(BODY.width * BODY.hipX, BODY.height * BODY.hipY);
    c.scale(BODY.tall, BODY.tall);
    draw();
    c.restore();
  };
  const poses = POSES.map((p) =>
    sheet((c) =>
      inBody(c, () => {
        arm(c, p.elbowB, p.fistB);
        legs(c, p);
        trunk(c);
        arm(c, p.elbowA, p.fistA);
      })
    )
  );
  const core = sheet((c) => inBody(c, () => trunk(c)));
  const stride = sheet((c) => {
    for (const [i, alpha] of [[2, 0.22], [1, 0.36], [0, 0.95]] as const) {
      c.globalAlpha = alpha;
      c.drawImage(poses[i], 0, 0);
    }
  });
  // The brightest edges burn the longest streaks.
  const burn = sheet((c) =>
    inBody(c, () => {
      for (const [x, y] of ANCHORS) {
        for (let i = 0; i < 5; i++) {
          c.fillStyle = i % 2 ? "rgb(255 96 40 / 0.9)" : "rgb(255 205 110 / 0.9)";
          c.fillRect(x - 0.03, y + (i - 2) * 0.017, 0.07, 0.0045 + 0.002 * (i % 3));
        }
      }
    })
  );
  return sheet((c) => {
    c.globalCompositeOperation = "lighter";
    for (const [layer, reach, alpha] of [[stride, 250, 0.75], [burn, 200, 1.4], [stride, 90, 0.7], [burn, 90, 0.9]] as const) {
      c.globalAlpha = Math.min(1, alpha);
      c.drawImage(smear(layer, reach), 0, 0);
    }
    c.globalCompositeOperation = "source-over";
    c.globalAlpha = 0.8;
    c.drawImage(smear(stride, 22), 6, 0);
    c.globalAlpha = 0.92;
    c.drawImage(smear(poses[0], 15), 4, 0);
    c.globalAlpha = 0.6;
    c.drawImage(smear(core, 8), 3, 0);
  });
}
