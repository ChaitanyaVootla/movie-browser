/** What is where in the photo (/y9AuabF1SXnn3xZ0tAJLLhv33Uj.jpg), in shares of the picture. Another still needs its own numbers. */
import type { V2 } from "./skeleton";

/** Him: cowl, neck, shoulders and the dark part of the chest. What flies behind him is hidden by this. */
export const BODY: readonly V2[] = [
  [0.372, 0.092], [0.391, 0.096], [0.434, 0.135], [0.475, 0.084], [0.443, 0.016], [0.472, 0.02], [0.501, 0.045], [0.54, 0.095],
  [0.562, 0.142], [0.588, 0.18], [0.606, 0.24], [0.622, 0.285], [0.64, 0.3], [0.665, 0.331], [0.705, 0.315], [0.72, 0.321], [0.776, 0.318], [0.8, 0.33],
  [0.819, 0.362], [0.832, 0.412], [0.851, 0.458], [0.865, 0.52], [0.873, 0.58], [0.867, 0.64], [0.867, 0.7],
  [0.5, 0.7], [0.488, 0.64], [0.503, 0.6], [0.513, 0.565], [0.523, 0.531], [0.49, 0.489], [0.462, 0.45], [0.444, 0.403], [0.428, 0.36], [0.414, 0.302], [0.412, 0.25], [0.391, 0.16],
];
/** Between these heights his body thins out into bats: solid above, open below. */
export const BODY_ENDS: V2 = [0.56, 0.68];

/** The cape as one piece, from under the shoulders down to the picture's edge. */
export const CAPE: readonly V2[] = [
  [0.545, 0.56], [0.6, 0.47], [0.68, 0.425], [0.78, 0.405], [0.832, 0.414], [0.851, 0.458], [0.865, 0.52], [0.873, 0.58], [0.869, 0.66], [0.874, 0.76], [0.886, 0.87], [0.9, 1.02],
  [0.42, 1.02], [0.43, 0.9], [0.436, 0.82], [0.446, 0.76], [0.461, 0.7], [0.482, 0.65], [0.502, 0.603], [0.513, 0.565],
];
/** Eye, cheek and mouth: x, y, half width, half height. Nothing ever flies over this. */
export const FACE = [0.488, 0.445, 0.085, 0.135] as const;

/** The brightest cloud, behind his shoulder: there they gather. And his face with some sky in front of it. */
export const SKY: V2 = [0.77, 0.185];
export const GAP: V2 = [0.468, 0.42];

export interface PaintedBat {
  /** Where it is, and half its wingspan (shares of the picture's width). */
  u: number;
  v: number;
  span: number;
  /** Where its nose points. */
  nose: V2;
  /** Drawn loosely round it: what is black in here is this bat. */
  round: readonly V2[];
}
/** Bats of the photo that can leave it: each takes off from its own place, and what is behind it shows there until it is back. */
export const PAINTED: readonly PaintedBat[] = [
  // The one with both wings open, mid-breast.
  { u: 0.6576, v: 0.7812, span: 0.068, nose: [-0.05, -1], round: [[0.5762, 0.7407], [0.6185, 0.7176], [0.6445, 0.7176], [0.6706, 0.7245], [0.7015, 0.6933], [0.7057, 0.7118], [0.6852, 0.7697], [0.6722, 0.8345], [0.651, 0.8345], [0.6152, 0.7986], [0.5762, 0.7697]] },
  // Left of it, falling away.
  { u: 0.4883, v: 0.8333, span: 0.058, nose: [-0.88, 0.46], round: [[0.4681, 0.7222], [0.4857, 0.7222], [0.4987, 0.7928], [0.5104, 0.8247], [0.5052, 0.8519], [0.5312, 0.9028], [0.5326, 0.9225], [0.5143, 0.9097], [0.4642, 0.8472], [0.4661, 0.816]] },
  // Its right-hand neighbour, wing to wing.
  { u: 0.7275, v: 0.7494, span: 0.042, nose: [0.02, -1], round: [[0.7064, 0.7002], [0.7227, 0.6858], [0.7363, 0.6858], [0.765, 0.7002], [0.7617, 0.7292], [0.7363, 0.7593], [0.7381, 0.802], [0.7181, 0.802], [0.7113, 0.7436], [0.7031, 0.7205]] },
  // A small one.
  { u: 0.5225, v: 0.8189, span: 0.028, nose: [-0.9, 0.3], round: [[0.5085, 0.7627], [0.5345, 0.7963], [0.5378, 0.8576], [0.5273, 0.888], [0.5045, 0.878], [0.5059, 0.8287]] },
  // The big one under the shoulder.
  { u: 0.5648, v: 0.8131, span: 0.08, nose: [0.3, -0.95], round: [[0.5137, 0.6933], [0.5312, 0.6979], [0.5599, 0.7512], [0.5736, 0.7477], [0.5918, 0.7685], [0.5872, 0.7928], [0.6315, 0.8056], [0.6712, 0.8472], [0.6673, 0.8576], [0.599, 0.8692], [0.5729, 0.853], [0.5599, 0.8924], [0.5332, 0.8866], [0.543, 0.816], [0.5234, 0.7581]] },
  // Low on the left, out in the light.
  { u: 0.4661, v: 0.9028, span: 0.068, nose: [0.45, -0.9], round: [[0.4095, 0.8252], [0.4329, 0.8345], [0.4655, 0.8727], [0.4844, 0.8657], [0.4857, 0.9016], [0.541, 0.9259], [0.5378, 0.9479], [0.498, 0.9572], [0.4557, 0.9688], [0.4453, 0.9502], [0.4258, 0.8681]] },
];

/** Whether a point lies in a shape. */
export function insideShape(points: readonly V2[], u: number, v: number): boolean {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const a = points[i];
    const b = points[j];
    if (a[1] > v !== b[1] > v && u < ((b[0] - a[0]) * (v - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside;
  }
  return inside;
}
