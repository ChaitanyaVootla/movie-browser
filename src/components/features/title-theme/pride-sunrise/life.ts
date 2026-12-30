/** Draws the birds and the herd over the lit land, behind the two lions. */
import { BEAST, BEASTS, BIRD, BIRDS } from "./flock";
import type { SunriseScene } from "./layout";
import { CELL, FEET, FRAMES, KINDS } from "./sprites";
import type { Stage } from "./stage";

/** The lions stand in front of everything here. */
const FRONT = `uniform vec4 uPic;uniform float uDpr;uniform vec2 uRes;uniform sampler2D sLions;
float free(){vec2 p=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)/uDpr;vec2 l=(p-uPic.xy)/uPic.zw;return l.x>.29&&l.x<.63?1.-texture(sLions,l).a:1.;}`;

const BIRD_VERT = `#version 300 es
precision highp float;
layout(location=0) in vec4 aA;layout(location=1) in vec4 aB;
uniform vec2 uRes;uniform float uDpr;
out vec2 vP;flat out vec4 vNear;flat out vec4 vFar;flat out vec3 vLook;flat out vec2 vHead;
void main(){
 vec2 c=vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.-1.;
 float s=aA.z;vec2 h=vec2(cos(aB.x),sin(aB.x));
 // Two joints a wing: the hand comes after the arm and folds in on the way up.
 float a=aA.w,b=a-.55+.5*aB.z;float g=sign(h.x);
 // Seen from a little below: the near wing comes down towards us, the far one goes up behind the back. Tips sweep back.
 vec2 e1=vec2(.13*g,.24*cos(a)-.42*sin(a)),t1=e1+vec2(-.36*g,.34*cos(b)-.56*sin(b)*(1.-.2*aB.z));
 vec2 e2=vec2(.10*g,-.17*cos(a)-.42*sin(a)),t2=e2+vec2(-.30*g,-.22*cos(b)-.54*sin(b)*(1.-.2*aB.z));
 vNear=vec4(e1,t1);vFar=vec4(e2,t2);vHead=h;vLook=vec3(aB.y,aB.w,s);
 vP=c*1.25;vec2 px=aA.xy+c*1.25*s;gl_Position=vec4(px*uDpr/uRes*vec2(2.,-2.)+vec2(-1.,1.),0,1);}`;
const BIRD_FRAG = `#version 300 es
precision highp float;
in vec2 vP;flat in vec4 vNear;flat in vec4 vFar;flat in vec3 vLook;flat in vec2 vHead;out vec4 outColor;
uniform vec3 uDark;uniform vec3 uGold;
${FRONT}
float limb(vec2 p,vec2 a,vec2 b,float r0,float r1){vec2 d=b-a;float t=clamp(dot(p-a,d)/max(dot(d,d),1e-5),0.,1.);return length(p-a-d*t)-mix(r0,r1,t);}
void main(){
 vec2 h=vHead;float d=limb(vP,h*.13,-h*.17,.068,.034);
 d=min(d,limb(vP,-h*.17,-h*.33,.034,.046));d=min(d,limb(vP,h*.13,h*.27,.045,.030));d=min(d,limb(vP,h*.27,h*.36,.024,.004));
 d=min(d,limb(vP,h*.05,vNear.xy,.080,.058));d=min(d,limb(vP,vNear.xy,vNear.zw,.058,.003));
 d=min(d,limb(vP,h*.05,vFar.xy,.066,.048));d=min(d,limb(vP,vFar.xy,vFar.zw,.048,.003));
 float w=1.1/(vLook.z*uDpr);float a=smoothstep(w,-w,d-w*.25)*vLook.y*free();
 vec3 c=mix(uDark,uGold,vLook.x*.7);
 outColor=vec4(c,1.)*a;}`;

const HERD_VERT = `#version 300 es
precision highp float;
layout(location=0) in vec3 aA;layout(location=1) in vec2 aB;
uniform vec2 uRes;uniform float uDpr;uniform float uHy;
out vec2 vU;flat out vec4 vCell;out float vOver;
void main(){
 vec2 c=vec2(float(gl_VertexID&1),float(gl_VertexID>>1));
 float s=aA.y*${(CELL / FEET).toFixed(4)};float f=floor(fract(aA.z)*${FRAMES}.);
 // They come up over the crest of the plain, and go down behind it.
 vec2 px=vec2(aA.x+(c.x-.5)*s,uHy+1.5-aA.y*aB.y+c.y*s);
 vU=c;vCell=vec4(f,aB.x,0.,s);vOver=uHy+1.8-px.y;
 gl_Position=vec4(px*uDpr/uRes*vec2(2.,-2.)+vec2(-1.,1.),0,1);}`;
const HERD_FRAG = `#version 300 es
precision highp float;
in vec2 vU;flat in vec4 vCell;in float vOver;out vec4 outColor;
uniform sampler2D sHerd;uniform sampler2D sNoise;uniform float uTime;uniform vec3 uDark;uniform vec3 uGold;uniform float uHeat;
${FRONT}
float at(vec2 u,float l){u=clamp(u,.01,.99);return textureLod(sHerd,(vCell.xy+u)/vec2(${FRAMES}.,${KINDS}.),l).a;}
void main(){
 // They swim in the hot air, most of all their feet.
 float low=vU.y*vU.y;float w=(texture(sNoise,vec2(.3+vCell.x*.01,gl_FragCoord.y/uDpr*.011-uTime*.12)).r-.5)*uHeat/vCell.w;
 vec2 u=vU+vec2(w*(.35+1.5*low),0.);float l=max(0.,log2(${CELL}./(vCell.w*uDpr)));
 float a=at(u,l);float wide=at(u,l+2.2);
 float rim=clamp(1.-wide,0.,1.);
 vec3 c=uDark+uGold*rim*rim*.55;
 a*=clamp(vOver*uDpr,0.,1.)*(1.-.42*smoothstep(14.,0.,vOver))*free();
 outColor=vec4(c,1.)*a;}`;

export interface Life {
  /** Draws one of each where nobody sees it: the first bird must not wait for its program. */
  warm: () => void;
  place: (scene: SunriseScene, dpr: number, width: number, height: number) => void;
  draw: (o: { birds: Float32Array; birdCount: number; herd: Float32Array; herdCount: number; time: number; heat: number; dark: readonly number[]; gold: readonly number[] }) => void;
}

export function createLife(stage: Stage, lions: WebGLTexture | null, noise: WebGLTexture | null, atlas: HTMLCanvasElement | null): Life {
  const { gl } = stage;
  const birds = stage.pass(BIRD_VERT, BIRD_FRAG);
  const herd = stage.pass(HERD_VERT, HERD_FRAG);
  const animals = atlas && stage.picture(atlas);
  const birdRoom = stage.strip([4, 4], BIRDS * BIRD);
  const herdRoom = stage.strip([3, 2], BEASTS * BEAST);
  let fixed: Record<string, number | readonly number[]> = {};
  let moved = true;
  return {
    warm: () => {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      birds.use({ uRes: [1, 1], uDpr: 1 });
      birdRoom.draw(new Float32Array(BIRD).fill(-9), 1);
      herd.use({ uRes: [1, 1], uDpr: 1 });
      herdRoom.draw(new Float32Array(BEAST).fill(-9), 1);
    },
    place: (s, dpr, width, height) => {
      fixed = { uRes: [width, height], uDpr: dpr, uPic: [s.pic.left, s.pic.top, s.pic.width, s.pic.height], uHy: s.horizon, sLions: 0, sNoise: 3, sHerd: 4 };
      moved = true;
    },
    draw: (o) => {
      if (!o.birdCount && !o.herdCount) return;
      if (moved) {
        birds.use(fixed);
        herd.use(fixed);
        moved = false;
      }
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      stage.bind(0, lions);
      stage.bind(3, noise);
      if (o.herdCount && animals) {
        stage.bind(4, animals);
        herd.use({ uTime: o.time, uHeat: o.heat, uDark: o.dark, uGold: o.gold });
        herdRoom.draw(o.herd, o.herdCount);
      }
      if (o.birdCount) {
        birds.use({ uDark: o.dark, uGold: o.gold });
        birdRoom.draw(o.birds, o.birdCount);
      }
    },
  };
}
