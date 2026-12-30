/**
 * Loose ground, worked out once on the graphics card: thousands of single bodies (clods, stones, roots, twigs) lie in and on
 * each other, the highest one shows. One RGBA8 picture of the whole ground, nothing repeats:
 * r height (0..`high` css px), gb slope (-3..3), a what it is and how light (the prop's own scale).
 */
import type { Rect } from "../../kit";
import { aside, give, programOf, type OwnGl } from "./own-gl";

/** One body: x, y, radius (css px), turn; seed, kind, how far its foot is lifted (css px), height as a share of the radius; tone, stretch. */
export type Body = readonly [x: number, y: number, r: number, turn: number, seed: number, kind: number, lift: number, tall: number, tone: number, stretch: number];
const STRIDE = 10;

export interface GroundRecipe {
  /** Highest height that is kept, css px. */
  high: number;
  /** GLSL: `float body(vec2 q, float seed, float kind)`: height at q (-1..1) in radii, 0 or less = nothing there. `float base(vec2 p)`: the ground under all, css px. */
  glsl: string;
  bodies: Float32Array<ArrayBuffer>;
}

export function packBodies(list: readonly Body[]): Float32Array<ArrayBuffer> {
  const out = new Float32Array(list.length * STRIDE);
  list.forEach((b, i) => out.set(b, i * STRIDE));
  return out;
}

const HEAD = `#version 300 es
precision highp float; precision highp int;
uniform vec4 uAt; uniform float uHigh; uniform int uZero;
#define ZERO uZero
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
`;

const BASE_VERTEX = `#version 300 es
void main(){vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));gl_Position=vec4(p*2.-1.,0.,1.);}`;
const packed = `vec4 packed_(float h,vec2 s,float a){gl_FragDepth=1.-clamp(h/uHigh,0.,.999);return vec4(clamp(h/uHigh,0.,1.),clamp(s/6.+.5,0.,1.),a);}`;

const baseFragment = (own: string) => `${HEAD}${own}
uniform vec2 uPx; out vec4 outColor;
${packed}
void main(){
  vec2 p=uAt.xy+gl_FragCoord.xy/uPx*uAt.zw;
  float h=base(p),x=base(p+vec2(.7,0.)),y=base(p+vec2(0.,.7));
  outColor=packed_(h,vec2(x-h,y-h)/.7,.35+.1*noise(p*.21));
}`;

const bodyVertex = (own: string) => `${HEAD}${own}
layout(location=0) in vec4 aAt; layout(location=1) in vec4 aIs; layout(location=2) in vec2 aMore;
out vec2 vQ; flat out vec4 vIs; flat out vec4 vR;
void main(){
  vec2 q=(vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.-1.)*1.12;
  vec2 cs=vec2(cos(aAt.w),sin(aAt.w)),o=q*aAt.z*vec2(aMore.y,1.);
  vec2 p=aAt.xy+vec2(cs.x*o.x-cs.y*o.y,cs.y*o.x+cs.x*o.y);
  vQ=q; vIs=vec4(aIs.x,aIs.y,base(aAt.xy)+aIs.z,aIs.w*aAt.z); vR=vec4(aAt.z,aMore.x,cs);
  // The picture's first row is the ground's top row.
  gl_Position=vec4((p-uAt.xy)/uAt.zw*2.-1.,0.,1.);
}`;

const bodyFragment = (own: string) => `${HEAD}${own}
in vec2 vQ; flat in vec4 vIs; flat in vec4 vR; out vec4 outColor;
${packed}
void main(){
  float h=body(vQ,vIs.x,vIs.y);
  if(h<=0.) discard;
  float e=max(.05,.6/vR.x);
  vec2 s=vec2(body(vQ+vec2(e,0.),vIs.x,vIs.y)-h,body(vQ+vec2(0.,e),vIs.x,vIs.y)-h)/e*vIs.w/vR.x;
  s=vec2(vR.z*s.x-vR.w*s.y,vR.w*s.x+vR.z*s.y);
  outColor=packed_(vIs.z+h*vIs.w,s,vR.y);
}`;

export const GROUND_GLSL = (high: number) => `
uniform sampler2D uGround; uniform vec4 uGroundAt;
/** The baked ground: x height (css px), yz slope, w what it is. */
vec4 ground(vec2 p){vec4 t=textureLod(uGround,(p-uGroundAt.xy)/uGroundAt.zw,0.);return vec4(t.r*${high.toFixed(1)},(t.gb-.5)*6.,t.a);}
/** Its height only, softer by \`lod\`. */
float groundHeight(vec2 p,float lod){return textureLod(uGround,(p-uGroundAt.xy)/uGroundAt.zw,lod).r*${high.toFixed(1)};}
`;

const kept = new WeakMap<WebGL2RenderingContext, WebGLTexture>();

/** Bakes and hands the picture to the material (`uGround` on `unit`). False when this graphics card cannot. The last one of this context is thrown away. */
export function bakeGround(own: OwnGl, area: Rect, recipe: GroundRecipe, unit: number, name: string): boolean {
  const { gl } = own;
  return aside(own, () => {
    const old = kept.get(gl);
    if (old) gl.deleteTexture(old);
    kept.delete(gl);
    const first = programOf(gl, BASE_VERTEX, baseFragment(recipe.glsl), `${name} base`);
    const many = first && programOf(gl, bodyVertex(recipe.glsl), bodyFragment(recipe.glsl), `${name} bodies`);
    const texture = gl.createTexture();
    if (!first || !many || !texture) return false;
    const ratio = Math.min(own.ratio(area.width), 2);
    const [w, h] = [Math.max(1, Math.round(area.width * ratio)), Math.max(1, Math.round(area.height * ratio))];
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texStorage2D(gl.TEXTURE_2D, 6, gl.RGBA8, w, h);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT);
    const target = gl.createFramebuffer();
    const deep = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, deep);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, target);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, deep);
    gl.viewport(0, 0, w, h);
    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.clearDepth(1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const set = (p: WebGLProgram) => {
      gl.useProgram(p);
      gl.uniform4f(gl.getUniformLocation(p, "uAt"), area.left, area.top, area.width, area.height);
      gl.uniform1f(gl.getUniformLocation(p, "uHigh"), recipe.high);
      gl.uniform2f(gl.getUniformLocation(p, "uPx"), w, h);
    };
    const plain = gl.createVertexArray();
    gl.bindVertexArray(plain);
    set(first);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, recipe.bodies, gl.STATIC_DRAW);
    [4, 4, 2].forEach((n, i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, n, gl.FLOAT, false, STRIDE * 4, i * 16);
      gl.vertexAttribDivisor(i, 1);
    });
    set(many);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, recipe.bodies.length / STRIDE);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.deleteBuffer(buffer);
    gl.deleteVertexArray(plain);
    gl.deleteFramebuffer(target);
    gl.deleteRenderbuffer(deep);
    gl.deleteProgram(first);
    gl.deleteProgram(many);
    kept.set(gl, texture);
    give(own, "uGround", unit, texture);
    gl.uniform4f(gl.getUniformLocation(own.program, "uGroundAt"), area.left, area.top, area.width, area.height);
    return true;
  });
}
