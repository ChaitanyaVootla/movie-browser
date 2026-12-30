/** Small loose things of such a prop: snow, dust, sparks, chips (pure), and how they are drawn. */
import { between, type Rng } from "../kit";
import { FRAG, VERT, type Store } from "./gl";

export interface Shower {
  n: number;
  x: number;
  y: number;
  wide: number;
  high?: number;
  /** Px/s and its direction (-PI / 2 = up) with a spread to both sides. */
  speed: number;
  angle: number;
  spread: number;
  size: readonly [number, number];
  /** Linear colour, and how much of it covers. */
  color: readonly [number, number, number];
  much: number;
  life: number;
  gravity: number;
  drag: number;
  /** 0 a hard chip .. 1 a soft cloud. */
  soft: number;
}

interface Speck {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  age: number;
  life: number;
  of: Shower;
}

export const MOST_SPECKS = 420;

export class Specks {
  list: Speck[] = [];
  constructor(private readonly rng: Rng) {}

  throw(s: Shower): void {
    const { rng } = this;
    for (let i = 0; i < s.n; i++) {
      const a = s.angle + (rng() + rng() - 1) * s.spread;
      const v = s.speed * between(rng, 0.3, 1.15);
      this.list.push({ x: s.x + (rng() - 0.5) * s.wide, y: s.y + (rng() - 0.5) * (s.high ?? 0), vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: s.size[0] + (s.size[1] - s.size[0]) * rng() ** 2, age: -rng() * 0.08, life: s.life * between(rng, 0.6, 1.3), of: s });
    }
    if (this.list.length > MOST_SPECKS) this.list.splice(0, this.list.length - MOST_SPECKS);
  }
  step(dt: number): boolean {
    for (const b of this.list) {
      b.age += dt;
      const slow = Math.exp(-dt * b.of.drag);
      b.vx *= slow;
      b.vy = b.vy * slow + b.of.gravity * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
    }
    this.list = this.list.filter((b) => b.age < b.life);
    return this.list.length > 0;
  }
}

export const SPECK_VERT = `${VERT}
layout(location=0) in vec4 aAt; layout(location=1) in vec4 aColor;
out vec2 vQ; flat out vec4 vColor; flat out float vSoft;
void main(){vec2 q=vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.-1.;vQ=q;vColor=aColor;vSoft=aAt.w;
  gl_Position=screen(vec3(aAt.xy+q*(aAt.z+.8),0.),0.);}`;
export const SPECK_FRAG = `${FRAG}
in vec2 vQ; flat in vec4 vColor; flat in float vSoft;
void main(){float r=length(vQ);float a=mix(smoothstep(1.,.62,r),exp(-r*r*4.)*smoothstep(1.,.5,r),vSoft);outColor=show(vColor.rgb,a*vColor.a);}`;

const EACH = 8;
export function speckDrawer(store: Store): (list: Specks["list"]) => void {
  const { gl } = store;
  const data = new Float32Array(MOST_SPECKS * EACH);
  let buffer: WebGLBuffer | null = null;
  const array = store.array((attribute) => {
    buffer = store.buffer(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
    attribute(0, 4, EACH, 0, 1);
    attribute(1, 4, EACH, 4, 1);
  });
  return (list) => {
    if (!list.length) return;
    list.forEach((b, i) => data.set([b.x, b.y, b.r * (1 + b.of.soft * Math.max(0, b.age / b.life)), b.of.soft, ...b.of.color, b.age < 0 ? 0 : b.of.much * Math.min(1, (1 - b.age / b.life) * 2.2)], i * EACH));
    gl.disable(gl.DEPTH_TEST);
    gl.bindVertexArray(array);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, list.length * EACH);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, list.length);
  };
}
