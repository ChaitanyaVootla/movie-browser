/** What moves the water besides its own small ripples: the slow swell and the rings. The same sums run in the shader (`WAVES`) and here, under the lamps. */

export interface Ring {
  /** World place: px on the near line, and px away from the camera. */
  x: number;
  z: number;
  age: number;
  /** Steepness of its first wave. */
  force: number;
}
export const MOST_RINGS = 20;
export const RING_LIFE = 3.6;

/** Steepness of a ring at `r` from its middle, outwards. `unit` = a lamp's radius. */
export function ringSlope(r: number, age: number, force: number, unit: number): number {
  const x = r - unit * 2.5 * age;
  const wide = unit * (x > 0 ? 0.2 : 0.42 + 0.34 * age);
  const e = x / wide;
  if (e > 2.6 || e < -2.6) return 0;
  const size = (force * Math.exp(-1.05 * age) * Math.min(1, (RING_LIFE - age) * 1.6)) / Math.sqrt(1 + r / (1.3 * unit));
  return size * Math.exp(-e * e) * Math.sin((x / unit) * (13 - 1.7 * age));
}

/** Three long waves, in lamp radii: direction x, z, turning speed, height. */
export const SWELL = [
  [0.21, 0.34, 0.62, 0.034],
  [-0.4, 0.27, 0.85, 0.021],
  [0.12, -0.71, 1.12, 0.012],
] as const;

export interface Heave {
  sx: number;
  sz: number;
  up: number;
}

/** Tilt and height of the water under a lamp. */
export function heaveAt(x: number, z: number, time: number, unit: number, rough: number, rings: readonly Ring[], out: Heave): Heave {
  out.sx = out.sz = out.up = 0;
  for (const [kx, kz, turn, tall] of SWELL) {
    const a = (kx * x + kz * z) / unit + time * turn;
    const c = Math.cos(a) * tall * rough;
    out.sx += c * kx;
    out.sz += c * kz;
    out.up += Math.sin(a) * tall * unit * rough;
  }
  for (const ring of rings) {
    const dx = x - ring.x;
    const dz = z - ring.z;
    const r = Math.hypot(dx, dz) || 1;
    const s = ringSlope(r, ring.age, ring.force, unit);
    if (!s) continue;
    out.sx += (s * dx) / r;
    out.sz += (s * dz) / r;
    out.up += s * unit * 0.16;
  }
  return out;
}

export function addRing(rings: Ring[], x: number, z: number, force: number, delay = 0): void {
  if (rings.length >= MOST_RINGS) {
    // The one that shows least makes room.
    let k = 0;
    let least = Infinity;
    rings.forEach((r, i) => {
      const left = r.age < 0 ? r.force : r.force * Math.exp(-1.6 * r.age);
      if (left < least) [least, k] = [left, i];
    });
    if (least > force) return;
    rings.splice(k, 1);
  }
  rings.push({ x, z, age: -delay, force });
}

export function stepRings(rings: Ring[], dt: number): void {
  for (let i = rings.length - 1; i >= 0; i--) if ((rings[i].age += dt) > RING_LIFE) rings.splice(i, 1);
}

const f = (n: number) => n.toFixed(4);
export const WAVES = `
uniform vec4 uRings[${MOST_RINGS}];
uniform int uRingCount;
vec2 swell(vec2 p,float t){
  vec2 s=vec2(0);float a;
${SWELL.map(([kx, kz, turn, tall]) => `  a=dot(p,vec2(${f(kx)},${f(kz)}))+t*${f(turn)};s+=cos(a)*${f(tall)}*vec2(${f(kx)},${f(kz)});`).join("\n")}
  return s;
}
vec2 rings(vec2 P,float unit,float foot){
  vec2 s=vec2(0);
  for(int i=0;i<uRingCount;i++){
    vec4 g=uRings[i];if(g.z<=0.)continue;
    vec2 d=P-g.xy;float r=length(d)+.01,x=r-unit*2.5*g.z,e=x/(unit*(x>0.?.2:.42+.34*g.z));
    if(abs(e)>2.6)continue;
    float k=(13.-1.7*g.z)/unit,size=g.w*exp(-1.05*g.z)*min(1.,(${f(RING_LIFE)}-g.z)*1.6)/sqrt(1.+r/(1.3*unit));
    s+=d/r*size*exp(-e*e)*sin(x*k)*exp(-k*k*foot*foot*.06);
  }
  return s;
}`;
