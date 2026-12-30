/** What stands before and after a prop's own `vec4 material(Surface s)`, and the shader of the loose bits. */
import { STEEP, TILE } from "./bake";

export const SCREEN_VERTEX = `#version 300 es
void main(){vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));gl_Position=vec4(p*2.-1.,0.,1.);}`;

const SHARED = `
precision highp float; precision highp int; precision highp sampler2D;
uniform vec4 uView;            // canvas: left and top on the layer (css px), device px per css px, its height in device px
uniform vec2 uSize;            // the layer, css px
uniform vec3 uSun, uLight;     // towards the light (right, down, to us); its colour, linear, strongest part 1
uniform float uTime, uPhone;   // seconds; 1 on a phone
uniform sampler2D uRoom, uRelief;
`;

const HEAD = `#version 300 es
${SHARED}
uniform vec4 uInk;             // the title's box: left, top, width, height (css px)
uniform vec4 uStillAt, uMarks; // the whole still; what of the field is not level: left, top, right, bottom (css px)
uniform vec4 uHand;            // pointer: x, y (css px), speed 0..1, 1 while a stroke is drawn
uniform vec3 uCutAt;           // pad, size of the cut in ink widths
uniform vec2 uFieldAt;         // css px a cell, 1 when anything is not level
uniform int uZero;
uniform sampler2D uCut, uStill, uField, uLogo;
out vec4 outColor;
/** Always 0; the compiler does not know. Begin every loop with it, or Windows unrolls them all. */
#define ZERO uZero

struct Surface {
  vec2 p;        // css px from the hero's top left
  float ink;     // css px to the letters, negative inside
  float text;    // css px to the nearest text or button under the title
  float people;  // css px to the people, negative on them
  float press;   // what the hand left: css px, below 0 pressed in, above 0 heaped up
  vec2 slope;    // slope of that
  float fresh;   // 1 just touched .. 0
  vec2 stroke;   // which way it was stroked, up to 1 long
};

float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
/** Smooth noise 0..1; p in cells. */
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
/** The baked relief, one tile \`size\` css px wide: x height (-1..1), yz its slope when it is 1 css px high, w plates (0 in the cracks between them). */
vec4 relief(vec2 p,float size){vec4 t=texture(uRelief,p/size);return vec4((t.r*2.-1.)/1.3,(t.gb*2.-1.)*${(STEEP * TILE).toFixed(2)}/size,t.a);}
/** Css px to the letters, negative inside, at any point. */
float inkAt(vec2 p){vec2 u=((p-uInk.xy)/uInk.z+uCutAt.x)/uCutAt.yz;return textureLod(uCut,u,0.).r*uInk.z+length(p-clamp(p,uInk.xy-uCutAt.x*uInk.z,uInk.xy+uInk.zw+uCutAt.x*uInk.z));}
/** The page's own logo there, linear, premultiplied. */
vec4 logoAt(vec2 p){vec2 u=(p-uInk.xy)/uInk.zw;vec2 in01=step(vec2(0),u)*step(u,vec2(1));return texture(uLogo,u)*in01.x*in01.y;}
/** The still as the hero shows it, linear; \`blur\` in css px. */
vec3 still(vec2 p,float blur){return textureLod(uStill,(p-uStillAt.xy)/uStillAt.zw,log2(max(1.,blur*float(textureSize(uStill,0).x)/uStillAt.z))).rgb;}
/** From a slope (css px per css px) to a normal towards us. */
vec3 normalOf(vec2 slope){return normalize(vec3(-slope,1.));}
/** The still's light on a surface: \`gloss\` 0 dry clay .. 1 wet. All linear. */
vec3 lit(vec3 color,vec3 n,float gloss){
  float sun=max(0.,dot(n,uSun)),flat_=uSun.z;
  vec3 light=mix(vec3(1),uLight,.6);
  vec3 h=normalize(uSun+vec3(0,0,1));
  float shine=pow(max(0.,dot(n,h)),mix(8.,140.,gloss))*mix(.02,1.1,gloss);
  return color*(.34*mix(vec3(1),vec3(.82,.92,1.12),.5)+.8*light*sun/flat_)+light*shine;
}
/** 1 inside a shape (its distance is negative), with one device px of soft edge. */
float inside(float d){return clamp(.5-d*uView.z,0.,1.);}

vec4 fieldTap(vec2 g){vec2 n=vec2(textureSize(uField,0)),i=floor(g),f=g-i,k=1.-f;
  vec2 w0=k*k*k/6.,w3=f*f*f/6.,w1=(4.-6.*f*f+3.*f*f*f)/6.,g0=w0+w1,g1=1.-g0;
  vec2 a=(i-.5+w1/g0)/n,b=(i+1.5+w3/g1)/n;
  return mix(mix(textureLod(uField,b,0.),textureLod(uField,vec2(a.x,b.y),0.),g0.x),mix(textureLod(uField,vec2(b.x,a.y),0.),textureLod(uField,a,0.),g0.x),g0.y);}
/** The field at any point: height, freshness, direction. */
vec4 fieldAt(vec2 p){return fieldTap(p/uFieldAt.x-.5);}
`;

const TAIL = `
void main(){
  Surface s;
  s.p=vec2(gl_FragCoord.x,uView.w-gl_FragCoord.y)/uView.z+uView.xy;
  s.ink=inkAt(s.p);
  vec2 room=textureLod(uRoom,s.p/uSize,0.).rg;
  s.text=room.x; s.people=room.y;
  s.press=0.; s.slope=vec2(0); s.fresh=0.; s.stroke=vec2(0);
  if(uFieldAt.y>.5&&s.p.x>uMarks.x&&s.p.y>uMarks.y&&s.p.x<uMarks.z&&s.p.y<uMarks.w){
    vec4 f=fieldAt(s.p);
    s.press=f.x; s.fresh=f.y; s.stroke=f.zw;
    s.slope=vec2(fieldAt(s.p+vec2(1.5,0)).x-f.x,fieldAt(s.p+vec2(0,1.5)).x-f.x)/1.5;
  }
  vec4 c=material(s);
  c.a=clamp(c.a,0.,1.);
  vec3 v=max(c.rgb,0.);
  v=mix(12.92*v,1.055*pow(v,vec3(1./2.4))-.055,step(.0031308,v));
  v=min(v,1.)+(hash(gl_FragCoord.xy)-.5)/255.;
  outColor=vec4(clamp(v,0.,1.)*c.a,c.a);
}`;

/** The whole fragment shader for a material; \`uniforms\`: name -> type. */
export function surfaceFragment(material: string, uniforms: Readonly<Record<string, string>>): string {
  const own = Object.entries(uniforms).map(([name, type]) => {
    const [kind, many] = type.split("[");
    return `uniform ${kind} ${name}${many ? `[${many}` : ""};`;
  });
  return `${HEAD}${own.join("\n")}\n${material}\n${TAIL}`;
}

/** One bit = one instance: aAt x, y, radius, turn; aColor rgb, how much of it; aKind kind, seed, stretch. */
export const BITS_VERTEX = `#version 300 es
precision highp float;
layout(location=0) in vec4 aAt; layout(location=1) in vec4 aColor; layout(location=2) in vec3 aKind;
uniform vec4 uView; uniform vec2 uCanvas;
out vec2 vQ; out vec2 vP; flat out vec4 vColor; flat out vec3 vKind; flat out vec2 vTurn;
void main(){
  vec2 q=vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.-1.;
  vec2 cs=vec2(cos(aAt.w),sin(aAt.w));
  float grow=1.+1.5/(aAt.z*uView.z);
  vec2 o=q*grow*vec2(aAt.z*aKind.z,aAt.z);
  vP=aAt.xy+vec2(cs.x*o.x-cs.y*o.y,cs.y*o.x+cs.x*o.y);
  vQ=q*grow; vColor=aColor; vKind=aKind; vTurn=cs;
  vec2 c=(vP-uView.xy)*uView.z/uCanvas*2.-1.;
  gl_Position=vec4(c.x,-c.y,0.,1.);
}`;

export const BITS_FRAGMENT = `#version 300 es
${SHARED}
in vec2 vQ; in vec2 vP; flat in vec4 vColor; flat in vec3 vKind; flat in vec2 vTurn;
out vec4 outColor;
void main(){
  float r=length(vQ),aa=fwidth(r)+1e-4;
  vec4 frayed=texture(uRelief,vQ*.16+vKind.y*7.),fine=texture(uRelief,vP/150.+vKind.y*3.);
  vec2 room=textureLod(uRoom,vP/uSize,0.).rg;
  vec3 c=vColor.rgb; float a;
  vec3 n=normalize(vec3(vTurn.x*vQ.x-vTurn.y*vQ.y,vTurn.y*vQ.x+vTurn.x*vQ.y,.75));
  float sun=max(0.,dot(n,uSun));
  if(vKind.x<.5){
    // A crumb: a few flat broken sides.
    float w=atan(vQ.y,vQ.x),k=6.2832/(5.+floor(vKind.y*3.)),side=(floor(w/k+vKind.y)+.5-vKind.y)*k;
    float d=r*cos(w-side)/.84;
    a=clamp((1.-d)/(aa*1.6)+.5,0.,1.)*step(r,1.3);
    c*=.42+.95*sun+(fine.r-.5)*.5;
  } else if(vKind.x<1.5){
    a=clamp((1.-r)/aa+.5,0.,1.);
    c=c*(.35+.75*max(0.,dot(vec3(-n.xy,n.z),uSun)))+uLight*smoothstep(.93,1.,dot(n,normalize(uSun+vec3(0,0,1))))*.9;
  } else if(vKind.x<2.5){
    float core=smoothstep(.42,.12,r),glow=exp(-r*r*5.)*smoothstep(1.,.7,r);
    outColor=vec4((c*glow*.55+mix(c,vec3(1),.75)*core)*vColor.a,core*vColor.a*.6)*smoothstep(-2.,10.,room.y);
    return;
  } else {
    // A cloud: thin at the edge, torn by two sizes of the same relief.
    float thick=.72-r+(frayed.r-.5)*2.3+(fine.r-.5)*1.5;
    a=smoothstep(-.15,1.3,thick)*smoothstep(1.,.45,r)*.6*mix(.25,1.,smoothstep(0.,16.,room.x));
    c*=.75+.35*dot(normalize(vec3(vQ,.8)),uSun);
  }
  a*=vColor.a*smoothstep(-2.,10.,room.y);
  outColor=vec4(clamp(c,0.,1.)*a,a);
}`;
