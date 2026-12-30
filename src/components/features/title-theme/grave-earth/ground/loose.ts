/**
 * What flies and rolls over a ground: the same bodies the ground is baked of, each with its own way, turn and shadow.
 * Drawn into a picture of its own (`uLoose`, premultiplied), which the material lays over itself.
 */
import { between, type Rect, type Rng } from "../../kit";
import { aside, give, programOf, type OwnGl } from "./own-gl";

export interface Fling {
  n: number;
  x: number;
  y: number;
  wide: number;
  tall?: number;
  /** Radius from, to; most are small. */
  r: readonly [number, number];
  /** Css px/s along the ground, to where (radians, -PI / 2 = up) and how far to both sides. */
  speed: number;
  angle: number;
  spread: number;
  /** Css px/s towards us. */
  out: number;
  tone: readonly [number, number];
  kind?: number;
  life?: number;
}
interface Piece { x: number; y: number; z: number; vx: number; vy: number; vz: number; r: number; turn: number; spin: number; seed: number; tone: number; kind: number; age: number; life: number }

export interface LooseWorld {
  /** Css px/s2: down the picture, and back onto the ground. */
  fall: number;
  back: number;
  /** Share of its speed a piece loses in a second, in the air and on the ground. */
  drag: number;
  rub: number;
  /** GLSL `vec3 looseColor(float tone,float seed)`, linear, and the light: towards it (right, down, to us), its colour, the shade's colour. */
  glsl: string;
  sun: readonly [number, number, number];
  light: readonly [number, number, number];
  shade: readonly [number, number, number];
}

const MOST = 700;
const FADE = 0.7;
const STRIDE = 8;
const HEAD = `#version 300 es
precision highp float; precision highp int; uniform int uZero;
#define ZERO uZero
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
`;
const VERTEX = `${HEAD}
layout(location=0) in vec4 aAt; layout(location=1) in vec4 aIs; uniform vec4 uAt;
out vec2 vQ; flat out vec4 vIs; flat out vec3 vR;
void main(){
  vec2 q=(vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.-1.)*1.1,cs=vec2(cos(aAt.w),sin(aAt.w)),o=q*aAt.z;
  vec2 p=aAt.xy+vec2(cs.x*o.x-cs.y*o.y,cs.y*o.x+cs.x*o.y);
  vQ=q; vIs=aIs; vR=vec3(aAt.z,cs); vec2 c=(p-uAt.xy)/uAt.zw*2.-1.; gl_Position=vec4(c.x,-c.y,0.,1.);
}`;
const fragment = (body: string, w: LooseWorld) => `${HEAD}${body}
${w.glsl}
uniform vec3 uSun,uLight,uShade; uniform float uPx;
in vec2 vQ; flat in vec4 vIs; flat in vec3 vR; out vec4 outColor;
void main(){
  float h=body(vQ,vIs.x,vIs.y),e=max(.06,.6/vR.x);
  float a=clamp(h*vR.x*uPx*.9,0.,1.)*vIs.w;
  if(a<=0.) discard;
  vec2 s=vec2(body(vQ+vec2(e,0.),vIs.x,vIs.y)-h,body(vQ+vec2(0.,e),vIs.x,vIs.y)-h)/e;
  s=vec2(vR.y*s.x-vR.z*s.y,vR.z*s.x+vR.y*s.y);
  vec3 n=normalize(vec3(-s,.9));
  vec3 c=looseColor(vIs.z,vIs.x)*(uShade*(.7-.3*n.y)+uLight*max(0.,dot(n,uSun))*1.25);
  c=mix(12.92*c,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c));
  outColor=vec4(clamp(c,0.,1.)*a,a);
}`;

/** In the material: the loose bodies there, linear, premultiplied; and how much shadow they throw. */
export const LOOSE_GLSL = `
uniform sampler2D uLoose; uniform vec4 uLooseAt;
vec4 looseAt(vec2 p){vec2 u=(p-uLooseAt.xy)/uLooseAt.zw;u.y=1.-u.y;vec4 t=textureLod(uLoose,u,0.);vec3 c=t.rgb/max(t.a,.004);return vec4(mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(.04045,c))*t.a,t.a);}
float looseShade(vec2 p,vec2 to){return max(looseAt(p+to*6.).a*.8,max(looseAt(p+to*15.).a*.55,looseAt(p+to*27.).a*.3));}
`;

export class Loose {
  list: Piece[] = [];
  private program: WebGLProgram | null;
  private texture: WebGLTexture | null = null;
  private target: WebGLFramebuffer | null = null;
  private buffer: WebGLBuffer | null = null;
  private vao: WebGLVertexArrayObject | null = null;
  private data = new Float32Array(MOST * STRIDE);
  private clean = false;
  private size: readonly [number, number] = [1, 1];
  private static last = new WeakMap<WebGL2RenderingContext, () => void>();

  constructor(private own: OwnGl | null, private area: Rect, private rng: Rng, private world: LooseWorld, body: string, unit: number, name: string) {
    this.program = null;
    if (!own) return;
    const { gl } = own;
    Loose.last.get(gl)?.();
    aside(own, () => {
      this.program = programOf(gl, VERTEX, fragment(body, world), `${name} loose`);
      const ratio = own.ratio(area.width);
      this.size = [Math.max(1, Math.round(area.width * ratio)), Math.max(1, Math.round(area.height * ratio))];
      const texture = (this.texture = gl.createTexture());
      if (!this.program || !texture) return;
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, ...this.size);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      this.target = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.target);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
      this.vao = gl.createVertexArray();
      this.buffer = gl.createBuffer();
      gl.bindVertexArray(this.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
      gl.bufferData(gl.ARRAY_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW);
      [0, 1].forEach((i) => {
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, 4, gl.FLOAT, false, STRIDE * 4, i * 16);
        gl.vertexAttribDivisor(i, 1);
      });
      give(own, "uLoose", unit, texture);
      gl.uniform4f(gl.getUniformLocation(own.program, "uLooseAt"), area.left, area.top, area.width, area.height);
    });
    Loose.last.set(gl, () => {
      gl.deleteTexture(this.texture);
      gl.deleteFramebuffer(this.target);
      gl.deleteBuffer(this.buffer);
      gl.deleteVertexArray(this.vao);
      gl.deleteProgram(this.program);
      this.program = null;
    });
  }

  fling(f: Fling): void {
    const { rng } = this;
    for (let i = 0; i < f.n; i++) {
      const small = rng() ** 2.4;
      const angle = f.angle + (rng() + rng() - 1) * f.spread;
      const v = f.speed * between(rng, 0.25, 1.15) * (1.2 - 0.6 * small);
      this.list.push({
        x: f.x + (rng() + rng() - 1) * f.wide, y: f.y + (rng() + rng() - 1) * (f.tall ?? f.wide), z: 1,
        vx: Math.cos(angle) * v, vy: Math.sin(angle) * v, vz: f.out * between(rng, 0.3, 1.2),
        r: f.r[0] + (f.r[1] - f.r[0]) * small, turn: rng() * 6.3, spin: between(rng, -7, 7), seed: rng(), tone: between(rng, f.tone[0], f.tone[1]), kind: f.kind ?? 0,
        age: 0, life: (f.life ?? 3) * between(rng, 0.6, 1.3),
      });
    }
    if (this.list.length > MOST) this.list.splice(0, this.list.length - MOST);
  }

  /** True while one is there. */
  step(dt: number): boolean {
    const { fall, back, drag, rub } = this.world;
    const low = this.area.top + this.area.height + 30;
    for (const p of this.list) {
      p.age += dt;
      const slow = Math.exp(-dt * (p.z > 0.5 ? drag : rub));
      p.vx *= slow;
      p.vy = p.vy * slow + fall * dt;
      p.vz -= back * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.turn += p.spin * dt;
      if (p.z < 0) {
        p.z = 0;
        p.vz *= p.vz < -60 ? -0.3 : 0;
        p.spin *= 0.92;
      }
    }
    this.list = this.list.filter((p) => p.age < p.life && p.y < low);
    return this.list.length > 0;
  }

  /** Before the surface is drawn. */
  draw(): void {
    const { own, program, list, data } = this;
    if (!own || !program || (this.clean && !list.length)) return;
    this.clean = !list.length;
    const { gl } = own;
    list.forEach((p, i) => data.set([p.x, p.y, p.r * (1 + p.z / 340), p.turn, p.seed, p.kind, p.tone, Math.min(1, (p.life - p.age) / FADE)], i * STRIDE));
    aside(own, () => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.target);
      gl.viewport(0, 0, ...this.size);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      if (!list.length) return;
      gl.useProgram(program);
      const at = (n: string) => gl.getUniformLocation(program, n);
      gl.uniform4f(at("uAt"), this.area.left, this.area.top, this.area.width, this.area.height);
      gl.uniform1f(at("uPx"), own.ratio(this.area.width));
      gl.uniform3fv(at("uSun"), this.world.sun);
      gl.uniform3fv(at("uLight"), this.world.light);
      gl.uniform3fv(at("uShade"), this.world.shade);
      gl.bindVertexArray(this.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, list.length * STRIDE);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, list.length);
    });
  }
}
