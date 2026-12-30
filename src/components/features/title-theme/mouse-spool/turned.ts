/** The lamp with its bulb, turned on a lathe about y, and the ball a crumb is made from. Pure meshes. */

/** Position 3, normal 3, then (kind, share round, share along, spare). */
export const TURNED_SIZES = [3, 3, 4] as const;
export const MATTER = { bread: 0, enamel: 3, inside: 4, glass: 5, brass: 6, cable: 7 } as const;
export interface TurnedMesh {
  data: Float32Array;
  index: Uint16Array;
}
/** (along the axis, radius, matter). Two points in the same place make a sharp edge. */
export type Profile = readonly (readonly [along: number, radius: number, matter: number])[];

const { enamel, inside, glass, brass, cable } = MATTER;
/** A plain corridor lamp: a shallow enamel shade on a cable, a bare bulb under it. Hangs from (0, 0); y goes down. */
export const LAMP: Profile = [
  [-60, 0.55, cable], [7, 0.55, cable],
  [7, 2.6, brass], [7.6, 3.4, brass], [13, 3.6, brass], [14.4, 4.4, brass],
  [14.4, 4.4, enamel], [15.4, 8, enamel], [18, 17, enamel], [22.4, 29.5, enamel], [25, 33.6, enamel], [26.4, 34.4, enamel],
  [26.4, 34.4, inside], [25.7, 33.4, inside], [23.2, 28.6, inside], [19.4, 16.6, inside], [17.4, 7.6, inside], [17.2, 5, inside],
  [17.2, 5, brass], [23.6, 4.7, brass], [24.4, 4.2, brass],
  [24.4, 4.2, glass], [26.8, 4.9, glass], [30.2, 7.6, glass], [34, 9.7, glass], [38, 10.1, glass], [41.8, 8.5, glass], [44.4, 5.2, glass], [45.5, 0.01, glass],
];

export function turn(profile: Profile, around: number): TurnedMesh {
  const data: number[] = [];
  const index: number[] = [];
  const put = (a: number, x: number, y: number): [number, number, number] => [x, -a, y];
  const n = profile.length;
  const edge = (i: number) => {
    const [a, b] = [profile[i], profile[i + 1]];
    if (!a || !b || a[2] !== b[2]) return null;
    const [da, dr] = [b[0] - a[0], b[1] - a[1]];
    const l = Math.hypot(da, dr);
    return l < 1e-6 ? null : ([-dr / l, da / l] as const);
  };
  let long = 0;
  for (let i = 0; i < n; i++) {
    const [a, r, matter] = profile[i];
    const [before, after] = [edge(i - 1), edge(i)];
    const na = (before?.[0] ?? 0) + (after?.[0] ?? 0);
    const nr = (before?.[1] ?? 0) + (after?.[1] ?? 0);
    const l = Math.hypot(na, nr) || 1;
    if (i) long += Math.hypot(a - profile[i - 1][0], r - profile[i - 1][1]);
    for (let j = 0; j <= around; j++) {
      const t = (j / around) * Math.PI * 2;
      const [c, s] = [Math.cos(t), Math.sin(t)];
      data.push(...put(a, r * c, r * s), ...put(na / l, (nr / l) * c, (nr / l) * s), matter, j / around, long, 0);
    }
    if (after)
      for (let j = 0; j < around; j++) {
        const o = i * (around + 1) + j;
        index.push(o, o + 1, o + around + 2, o, o + around + 2, o + around + 1);
      }
  }
  return { data: Float32Array.from(data), index: Uint16Array.from(index) };
}
/** A ball of radius 1; the shader makes the crumb of it. */
export const BALL: Profile = Array.from({ length: 21 }, (_, i) => [-Math.cos((i / 20) * Math.PI), Math.max(1e-3, Math.sin((i / 20) * Math.PI)), MATTER.bread] as const);
