/** An ordinary acorn as a turned body (pure): the point at y = -1, the stalk at y = 1.2. */
/** Place, normal, what it is: 0 nut, 1 cup, 2 stalk. */
export const NUT_EACH = 7;
const NUT = [[0.0, -1.0], [0.035, -0.96], [0.07, -0.9], [0.2, -0.85], [0.36, -0.74], [0.5, -0.56], [0.58, -0.34], [0.61, -0.1], [0.6, 0.14], [0.56, 0.3]] as const;
const CUP = [[0.57, 0.12], [0.655, 0.1], [0.7, 0.17], [0.71, 0.3], [0.67, 0.47], [0.56, 0.64], [0.4, 0.76], [0.2, 0.83], [0.09, 0.85]] as const;
const STALK = [[0.1, 0.8], [0.075, 0.92], [0.07, 1.06], [0.1, 1.17], [0.085, 1.21], [0.0, 1.21]] as const;

export function acorn(around = 40): { data: Float32Array; list: Uint16Array } {
  const data: number[] = [];
  const list: number[] = [];
  [NUT, CUP, STALK].forEach((line, what) => {
    const o = data.length / NUT_EACH;
    line.forEach(([r, y], j) => {
      const [a, b] = [line[Math.max(0, j - 1)], line[Math.min(line.length - 1, j + 1)]];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const [nr, ny] = [(b[1] - a[1]) / l, -(b[0] - a[0]) / l];
      for (let i = 0; i <= around; i++) {
        const t = (i / around) * Math.PI * 2;
        data.push(Math.cos(t) * r, y, Math.sin(t) * r, Math.cos(t) * nr, ny, Math.sin(t) * nr, what);
      }
    });
    for (let j = 0; j < line.length - 1; j++) for (let i = 0; i < around; i++) {
      const k = o + j * (around + 1) + i;
      list.push(k, k + 1, k + around + 2, k, k + around + 2, k + around + 1);
    }
  });
  return { data: new Float32Array(data), list: new Uint16Array(list) };
}
