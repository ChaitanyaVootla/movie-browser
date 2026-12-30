/** Draws a room, one mesh and loose bits on a WebGL2 canvas. The mesh is first drawn as the light sees it: that gives its shadows. */
import { endWithHero } from "../canvas";
import type { Rect } from "../geometry";
import { whenLinked } from "../link";
import { sizeGlCanvas } from "../run-prop";
import { bakeRoom, STEEP, TILE } from "../surface/bake";
import type { SurfaceScene } from "../surface";
import { CORNER } from "./mesh";

const MAP = 1024;
const MOST_BITS = 260;
export const BIT = 10;
export const MOST_BONES = 6;
const UNITS = { uRelief: 0, uRoom: 1, uLogo: 2, uStill: 3, uShade: 4 } as const;

const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform vec4 uInk,uStillAt,uShadeAt; // left, top, width, height (css px)
uniform vec2 uSize; uniform vec3 uEye,uSun; // the eye: x, y, how far away; towards the light: right, down, to us
uniform float uPx,uHigh,uTime,uPhone; uniform int uZero;
uniform sampler2D uRelief,uRoom,uLogo,uStill,uShade;
#define ZERO uZero
float par(float a){return a*a;}
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
vec4 relief(vec2 p,float size){vec4 t=texture(uRelief,p/size);return vec4((t.r*2.-1.)/1.3,(t.gb*2.-1.)*${(STEEP * TILE).toFixed(2)}/size,t.a);}
vec3 still(vec2 p,float blur){return textureLod(uStill,(p-uStillAt.xy)/uStillAt.zw,log2(max(1.,blur*float(textureSize(uStill,0).x)/uStillAt.z))).rgb;}
vec4 logoAt(vec2 p,float blur){vec2 u=(p-uInk.xy)/uInk.zw;vec2 q=step(vec2(0.),u)*step(u,vec2(1.));return textureLod(uLogo,u,log2(max(1.,blur*float(textureSize(uLogo,0).x)/uInk.z)))*q.x*q.y;}
vec2 mapAt(vec3 p){vec2 q=p.xy-uSun.xy/uSun.z*p.z;q=(q-uShadeAt.xy)/uShadeAt.zw;return vec2(q.x,1.-q.y);}
/** What stands between the light and a place on the wall: softer the farther away it is. */
float shadeOn(vec2 p){
  vec2 u=mapAt(vec3(p,0.)); vec2 far=textureLod(uShade,u,4.).rg;
  float high=far.g/max(far.r,.02)*800.,lod=clamp(log2(max(1.,high*.16)),1.,4.5),s=0.;
  float r=exp2(lod)/${MAP.toFixed(1)}*.8;
  for(int i=ZERO;i<6;i++){float a=float(i)*1.0472+.4;s+=textureLod(uShade,u+vec2(cos(a),sin(a))*r,lod).r;}
  return s/6.;
}
/** 1 in the light, 0 when another part of the mesh stands before it. */
float litAt(vec3 p){
  vec2 u=mapAt(p); float s=0.;
  for(int i=ZERO;i<4;i++){vec2 o=vec2(float(i&1)-.5,float(i>>1)-.5)*3.2/${MAP.toFixed(1)};float h=textureLod(uShade,u+o,0.).g*800.;s+=smoothstep(16.,7.,h-p.z);}
  return s*.25;
}
vec3 screen(vec3 v){v=max(v,0.);v=mix(12.92*v,1.055*pow(v,vec3(1./2.4))-.055,step(.0031308,v));return min(v,1.);}
`;

const SCREEN_VERT = `#version 300 es
void main(){vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));gl_Position=vec4(p*2.-1.,.9999,1.);}`;

const PLACE = `
vec4 place(vec3 w){float k=(uEye.z-w.z)/uEye.z;vec2 q=uEye.xy*k+(w.xy-uEye.xy);q=q/uSize*2.-k;return vec4(q.x,-q.y,-w.z/900.*k,k);}`;

const meshVert = `${HEAD}${PLACE}
layout(location=0) in vec3 aAt; layout(location=1) in vec3 aN; layout(location=2) in vec2 aLook; layout(location=3) in vec3 aUv;
uniform mat4 uBone[${MOST_BONES}]; uniform float uFlat;
out vec3 vAt; out vec3 vN; out vec2 vLook; out vec2 vUv;
void main(){
  mat4 b=uBone[int(aUv.z+.5)]; vec4 w=b*vec4(aAt,1.);
  vAt=w.xyz; vN=mat3(b)*aN; vLook=aLook; vUv=aUv.xy;
  if(uFlat>.5){vec2 q=mapAt(w.xyz)*2.-1.;gl_Position=vec4(q,-w.z/900.,1.);}
  else gl_Position=place(w.xyz);
}`;

const SHADE_FRAG = `${HEAD}
in vec3 vAt; in vec3 vN; in vec2 vLook; in vec2 vUv; out vec4 outColor;
void main(){outColor=vec4(1.,clamp(vAt.z/800.,0.,1.),0.,1.);}`;

const BIT_VERT = `${HEAD}${PLACE}
layout(location=0) in vec4 aAt; layout(location=1) in vec3 aTurn; layout(location=2) in vec3 aLook;
out vec2 vQ; flat out vec3 vLook; flat out vec3 vN;
void main(){
  vec2 q=vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.-1.; vQ=q; vLook=aLook;
  vec3 c=cos(aTurn),s=sin(aTurn);
  vec3 x=vec3(c.z*c.y,s.z*c.y,-s.y),y=vec3(-s.z*c.x+c.z*s.y*s.x,c.z*c.x+s.z*s.y*s.x,c.y*s.x);
  vN=cross(x,y);
  gl_Position=place(aAt.xyz+(x*q.x+y*q.y)*aAt.w);
}`;

export type Values = Readonly<Record<string, number | readonly number[]>>;

export interface StageSpec {
  id: string;
  /** GLSL `vec4 room(vec2 p)`: linear colour and cover of what lies behind the mesh. */
  room: string;
  /** GLSL `vec4 skin(vec3 at, vec3 n, vec2 look, vec2 uv)`: linear colour of the mesh. */
  skin: string;
  /** GLSL `vec4 bit(vec2 q, vec3 look, vec3 n)`: linear colour, premultiplied, of a loose bit; look = kind, tint, how much. */
  bit: string;
  uniforms: Readonly<Record<string, "float" | "vec2" | "vec3" | "vec4">>;
  sun: readonly [number, number, number];
}

export interface Picture {
  points: Float32Array<ArrayBuffer>;
  /** The corners changed since the last picture. */
  fresh: boolean;
  bones: readonly number[];
  shade: Rect;
  values: Values;
  bits: Float32Array<ArrayBuffer>;
  bitCount: number;
  time: number;
}

export interface MeshStage {
  resize(s: SurfaceScene, dpr: number): void;
  pictures(p: { still: ImageBitmap; logo: ImageBitmap; relief: Uint8Array<ArrayBuffer> }): void;
  draw(p: Picture): boolean;
  dispose(): void;
}

export function createMeshStage(canvas: HTMLCanvasElement, spec: StageSpec, order: Uint16Array<ArrayBuffer>, corners: number, ready: () => void): MeshStage {
  let scene: SurfaceScene | null = null;
  let pics: Parameters<MeshStage["pictures"]>[0] | null = null;
  let px = 1;
  const stale = { scene: true, pictures: true, mesh: true };
  let paint: ((p: Picture) => boolean) | null = null;
  const own = Object.entries(spec.uniforms).map(([n, t]) => `uniform ${t} ${n};`).join("\n");
  const roomFrag = `${HEAD}${own}\nout vec4 outColor;\n${spec.room}\nvoid main(){vec2 p=vec2(gl_FragCoord.x,uHigh-gl_FragCoord.y)/uPx;vec4 c=room(p);c.a=clamp(c.a,0.,1.);outColor=vec4((screen(c.rgb)+(hash(gl_FragCoord.xy)-.5)/255.)*c.a,c.a);}`;
  const skinFrag = `${HEAD}${own}\nin vec3 vAt; in vec3 vN; in vec2 vLook; in vec2 vUv; out vec4 outColor;\n${spec.skin}\nvoid main(){vec3 n=normalize(vN);vec4 c=skin(vAt,n,vLook,vUv);outColor=vec4(screen(c.rgb)*c.a,c.a);}`;
  const bitFrag = `${HEAD}${own}\nin vec2 vQ; flat in vec3 vLook; flat in vec3 vN; out vec4 outColor;\n${spec.bit}\nvoid main(){vec4 c=bit(vQ,vLook,vN);if(c.a<.004&&c.r+c.g+c.b<.004)discard;outColor=c;}`;
  const programs = [[meshVert, SHADE_FRAG], [SCREEN_VERT, roomFrag], [meshVert, skinFrag], [BIT_VERT, bitFrag]] as const;
  const stop = whenLinked(canvas, { alpha: true, premultipliedAlpha: true, antialias: true, depth: true, powerPreference: "low-power" }, programs, spec.id, (gl, ...linked) => {
    const [shadeIn, roomIn, skinIn, bitIn] = linked;
    const known = new Map<string, WebGLUniformLocation | null>();
    const at = (p: WebGLProgram, name: string) => {
      const key = `${linked.indexOf(p)} ${name}`;
      if (!known.has(key)) known.set(key, gl.getUniformLocation(p, name));
      return known.get(key) ?? null;
    };
    const [body, loose, plain] = [gl.createVertexArray(), gl.createVertexArray(), gl.createVertexArray()];
    const [pointBuffer, orderBuffer, bitBuffer] = [gl.createBuffer(), gl.createBuffer(), gl.createBuffer()];
    const attribute = (i: number, n: number, stride: number, offset: number, each: number) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride * 4, offset * 4);
      gl.vertexAttribDivisor(i, each);
    };
    gl.bindVertexArray(body);
    gl.bindBuffer(gl.ARRAY_BUFFER, pointBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, corners * CORNER * 4, gl.DYNAMIC_DRAW);
    attribute(0, 3, CORNER, 0, 0);
    attribute(1, 3, CORNER, 3, 0);
    attribute(2, 2, CORNER, 6, 0);
    attribute(3, 3, CORNER, 8, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, orderBuffer);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, order, gl.STATIC_DRAW);
    gl.bindVertexArray(loose);
    gl.bindBuffer(gl.ARRAY_BUFFER, bitBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, MOST_BITS * BIT * 4, gl.DYNAMIC_DRAW);
    attribute(0, 4, BIT, 0, 1);
    attribute(1, 3, BIT, 4, 1);
    attribute(2, 3, BIT, 7, 1);
    gl.bindVertexArray(null);

    const textures = Object.values(UNITS).map(() => gl.createTexture());
    const pick = (unit: number, least: number, wrap: number) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, textures[unit]);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, least], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, wrap], [gl.TEXTURE_WRAP_T, wrap]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    };
    pick(UNITS.uShade, gl.LINEAR_MIPMAP_LINEAR, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, MAP, MAP, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    const [frame, depth] = [gl.createFramebuffer(), gl.createRenderbuffer()];
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, textures[UNITS.uShade], 0);
    gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, MAP, MAP);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    for (const p of linked) {
      gl.useProgram(p);
      for (const [name, unit] of Object.entries(UNITS)) gl.uniform1i(at(p, name), unit);
      gl.uniform1i(at(p, "uZero"), 0);
    }
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    Object.assign(stale, { scene: true, pictures: true, mesh: true });

    const load = (s: SurfaceScene, p: NonNullable<typeof pics>) => {
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      if (stale.pictures) {
        pick(UNITS.uRelief, gl.LINEAR_MIPMAP_LINEAR, gl.REPEAT);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, TILE, TILE, 0, gl.RGBA, gl.UNSIGNED_BYTE, p.relief);
        gl.generateMipmap(gl.TEXTURE_2D);
        for (const [unit, image] of [[UNITS.uStill, p.still], [UNITS.uLogo, p.logo]] as const) {
          pick(unit, gl.LINEAR_MIPMAP_LINEAR, gl.CLAMP_TO_EDGE);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, image);
          gl.generateMipmap(gl.TEXTURE_2D);
        }
      }
      if (stale.scene) {
        const room = bakeRoom(s.width, s.height, s.texts, s.people);
        pick(UNITS.uRoom, gl.LINEAR, gl.CLAMP_TO_EDGE);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG16F, room.w, room.h, 0, gl.RG, gl.FLOAT, room.data);
      }
      stale.scene = stale.pictures = false;
    };

    paint = (f) => {
      if (!scene || !pics) return false;
      const s = scene;
      load(s, pics);
      if (f.fresh || stale.mesh) {
        gl.bindBuffer(gl.ARRAY_BUFFER, pointBuffer);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, f.points);
        stale.mesh = false;
      }
      const begin = (p: WebGLProgram) => {
        gl.useProgram(p);
        gl.uniform4f(at(p, "uInk"), s.ink.left, s.ink.top, s.ink.width, s.ink.height);
        gl.uniform4f(at(p, "uStillAt"), s.still.left, s.still.top, s.still.width, s.still.height);
        gl.uniform4f(at(p, "uShadeAt"), f.shade.left, f.shade.top, f.shade.width, f.shade.height);
        gl.uniform2f(at(p, "uSize"), s.width, s.height);
        gl.uniform3f(at(p, "uEye"), s.width * 0.42, s.height * 0.42, 1500);
        gl.uniform3fv(at(p, "uSun"), spec.sun);
        gl.uniform1f(at(p, "uPx"), px);
        gl.uniform1f(at(p, "uHigh"), canvas.height);
        gl.uniform1f(at(p, "uTime"), f.time);
        gl.uniform1f(at(p, "uPhone"), s.phone ? 1 : 0);
        for (const [name, type] of Object.entries(spec.uniforms)) {
          const v = f.values[name];
          if (v === undefined) continue;
          const list = typeof v === "number" ? [v] : v;
          if (type === "float") gl.uniform1fv(at(p, name), list);
          else if (type === "vec2") gl.uniform2fv(at(p, name), list);
          else if (type === "vec3") gl.uniform3fv(at(p, name), list);
          else gl.uniform4fv(at(p, name), list);
        }
      };
      const mesh = (p: WebGLProgram, flat: number) => {
        begin(p);
        gl.uniform1f(at(p, "uFlat"), flat);
        gl.uniformMatrix4fv(at(p, "uBone[0]"), false, f.bones);
        gl.bindVertexArray(body);
        gl.drawElements(gl.TRIANGLES, order.length, gl.UNSIGNED_SHORT, 0);
      };
      gl.activeTexture(gl.TEXTURE0 + UNITS.uShade);
      gl.bindTexture(gl.TEXTURE_2D, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
      gl.viewport(0, 0, MAP, MAP);
      gl.disable(gl.BLEND);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.depthMask(true);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      mesh(shadeIn, 1);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.bindTexture(gl.TEXTURE_2D, textures[UNITS.uShade]);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      begin(roomIn);
      gl.depthMask(false);
      gl.bindVertexArray(plain);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.depthMask(true);
      gl.enable(gl.BLEND);
      mesh(skinIn, 0);
      if (f.bitCount) {
        begin(bitIn);
        gl.depthMask(false);
        gl.bindVertexArray(loose);
        gl.bindBuffer(gl.ARRAY_BUFFER, bitBuffer);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, f.bits, 0, Math.min(MOST_BITS, f.bitCount) * BIT);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Math.min(MOST_BITS, f.bitCount));
        gl.depthMask(true);
      }
      gl.bindVertexArray(null);
      return true;
    };
    ready();
    return () => {
      paint = null;
      [pointBuffer, orderBuffer, bitBuffer].forEach((b) => gl.deleteBuffer(b));
      [body, loose, plain].forEach((a) => gl.deleteVertexArray(a));
      textures.forEach((t) => gl.deleteTexture(t));
      gl.deleteFramebuffer(frame);
      gl.deleteRenderbuffer(depth);
    };
  });
  return {
    resize(s, dpr) {
      scene = s;
      px = sizeGlCanvas(canvas, s.width, s.height, dpr, 2_300_000);
      endWithHero(canvas, s.height);
      stale.scene = true;
    },
    pictures(p) {
      pics = p;
      stale.pictures = true;
    },
    draw: (p) => paint?.(p) ?? false,
    dispose: stop,
  };
}
