/** Corn rows: the shaders. The sky goes on from the still's own; stalks are meshes that lean; the letters stand between two rows. */
import { LENS, TALL } from "./layout";

const f = (v: number) => v.toFixed(4);
const COMMON = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform vec2 uSize; uniform vec4 uInk, uStillAt; uniform vec4 uLand; // horizon, end, top, title row
uniform vec4 uRidge; // the hill: y left, y right, from x, to x
uniform float uTime, uRed, uPx, uPhone, uHigh, uShove;
uniform sampler2D uRoom, uStill, uLogo, uRelief;
`;
const COLOR = `
out vec4 outColor;
float boxAway(vec2 p){vec2 d=max(max(uInk.xy-p,p-uInk.xy-uInk.zw),0.);return length(d);}
/** How much of the layer covers the picture here: nothing on the people, nothing past the field's end. */
float cover(vec2 p,float people){
  float a=smoothstep(0.,15.,people)*(1.-smoothstep(uLand.y-46.,uLand.y+30.,p.x));
  return a*smoothstep(uLand.z,uLand.z+54.,p.y);
}
float foot_(vec2 p){return smoothstep(0.,uPhone>.5?56.:84.,uSize.y-p.y);}
float dusk(vec2 p,float text){
  // The texts stand in one dark lane between two rows.
  return foot_(p)*mix(.06,1.,pow(smoothstep(4.,mix(uPhone>.5?46.:98.,34.,smoothstep(uInk.y+uInk.w+16.,uInk.y+uInk.w-4.,p.y)),text),1.35));
}
vec3 screen(vec3 v){v=max(v,0.);v=mix(12.92*v,1.055*pow(v,vec3(1./2.4))-.055,step(.0031308,v));return clamp(v,0.,1.);}
`;

export const SCREEN_VERT = `#version 300 es
void main(){vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));gl_Position=vec4(p*2.-1.,.9999,1.);}`;

/** The evening behind the field. */
export const SKY_FRAG = `${COMMON}${COLOR}
void main(){
  vec2 p=vec2(gl_FragCoord.x,uHigh-gl_FragCoord.y)/uPx;
  vec2 room=textureLod(uRoom,p/uSize,0.).rg;
  vec2 u=(p-uStillAt.xy)/uStillAt.zw;
  // Left of the still its own clouds go on, mirrored to and fro and drawn out wide.
  float m=.05,over=max(0.,m-u.x),W=float(textureSize(uStill,0).x),lod=log2(max(1.,W/uStillAt.z));
  float w=mod(over*.42,.46); w=w>.23?.46-w:w;
  float g=mod(over*.93,.42); g=g>.21?.42-g:g;
  vec2 v=vec2(over>0.?m+w:u.x,u.y+.03*over*sin(u.x*5.));
  vec3 c=textureLod(uStill,clamp(v,vec2(.002),vec2(.998)),lod).rgb;
  // Drawn out it is soft; the poster's scratches lie over it again at their own size.
  vec2 fine=vec2(m+g,clamp(v.y+.02*sin(over*3.),.002,.998));
  vec3 grit=(textureLod(uStill,fine,lod).rgb+.004)/(textureLod(uStill,fine,lod+3.2).rgb+.004);
  c*=mix(vec3(1.),clamp(grit,.55,1.7),smoothstep(0.,.06,over)*.75);
  float left=1.-smoothstep(-40.,uLand.y-30.,p.x);
  c*=mix(1.,.62,left);
  c*=mix(1.,.55,smoothstep(70.,0.,boxAway(p)));
  // Under the tops there is only dark between the stalks.
  float hill=mix(uRidge.x,uRidge.y,smoothstep(uRidge.z,uRidge.w,p.x));
  // Stem behind stem, going into the dark.
  float deepen=smoothstep(uLand.x-120.,uSize.y,p.y),st=mix(texture(uRelief,vec2(p.x*.0105+p.y*.0006,p.y*.0004)).r,texture(uRelief,vec2(p.x*.0043-p.y*.0004,.37+p.y*.0002)).r,deepen);
  vec3 earth=mix(vec3(.0085,.0095,.007),vec3(.034,.038,.026),smoothstep(.5,.78,st));
  c=mix(c,earth,smoothstep(hill+6.,hill+26.,p.y));
  float a=cover(p,room.y);
  c*=mix(1.,dusk(p,room.x),smoothstep(hill,hill+30.,p.y));
  float n=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5);
  outColor=vec4((screen(c)+(n-.5)/255.)*a,a);
}`;

export const STALK_VERT = `${COMMON}
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNorm; layout(location=2) in vec4 aPart;
layout(location=3) in vec4 aAt; layout(location=4) in vec4 aKind; layout(location=5) in vec4 aMove;
out vec3 vN; out vec4 vPart; out vec2 vP; out float vHigh; flat out vec4 vKind; flat out vec2 vRow;
void main(){
  float k=aAt.z,c=cos(aAt.w),s=sin(aAt.w);
  vec3 p=vec3(aPos.x*c-aPos.z*s,aPos.y*aKind.x,aPos.x*s+aPos.z*c),n=vec3(aNorm.x*c-aNorm.z*s,aNorm.y,aNorm.x*s+aNorm.z*c);
  float t=clamp(p.y/(${f(TALL)}*aKind.x),0.,1.);
  // Broken: the upper part folds over to its side and hangs there with all its leaves.
  float over=p.y-(aPos.y>0.?${f(TALL)}*aKind.x*mix(.6,.74,fract(aKind.z*13.)):99.),snap=aMove.w*1.95*smoothstep(0.,.14,over);
  if(over>0.){float cs=cos(snap),sn=sin(snap);p.xy=vec2(p.x*cs+over*sn,p.y-over+over*cs-p.x*sn);n.xy=vec2(n.x*cs+n.y*sn,n.y*cs-n.x*sn);}
  vec2 lean=aMove.xy; float a=length(lean); vec2 way=a>1e-4?lean/a:vec2(0.);
  float bend=a*(.3+.62*t),h=p.y;
  p.xz+=way*h*sin(bend); p.y=h*cos(bend);
  n=normalize(n+vec3(way.x,0.,way.y)*n.y*bend-vec3(0.,1.,0.)*dot(way,n.xz)*bend);
  // What hangs out comes later than the stem, and flaps.
  float flap=aMove.z,wave=sin(uTime*19.+aKind.z*40.+aPos.y*11.+aPart.x*3.);
  p.y+=aPart.w*flap*(.2*wave-.12); p.xz-=way*aPart.w*flap*.22;
  float near=1./(1.-clamp(p.z*k/${f(LENS)},-.7,.6));
  vec2 at=vec2(aAt.x+p.x*k*near,uLand.x+(aAt.y-p.y*k-uLand.x)*near);
  // Grass-thin far leaves keep a pixel of width.
  vN=n; vPart=aPart; vP=at; vHigh=t; vKind=aKind; vRow=vec2(k,a+flap*.35+abs(aMove.w)*.5);
  vec2 q=at/uSize*2.-1.;
  gl_Position=vec4(q.x,-q.y,1.-2.*clamp(log(k*near/5.)/5.,0.,1.),1.);
}`;

export const STALK_FRAG = `${COMMON}
in vec3 vN; in vec4 vPart; in vec2 vP; in float vHigh; flat in vec4 vKind; flat in vec2 vRow;
${COLOR}
void main(){
  vec2 room=textureLod(uRoom,vP/uSize,0.).rg;
  float cov=cover(vP,room.y);
  if(cov<.03) discard;
  float k=vRow.x,close=smoothstep(45.,130.,k),u=vPart.x,v=vPart.y;
  vec3 n=normalize(vN); if(n.z<0.) n=-n;
  float leaf=step(vPart.z,.5),stem=step(.5,vPart.z)*step(vPart.z,1.5),silk=step(1.5,vPart.z)*step(vPart.z,2.5),ear=step(2.5,vPart.z);
  vec4 rel=texture(uRelief,vec2(u*.55+vKind.z*7.,v*.09+vKind.z*3.+vHigh));
  float dry=smoothstep(.62,1.05,vKind.y*.75+u*u*.35+(1.-vHigh)*.35+(rel.r-.5)*.5);
  vec3 base=mix(vec3(.088,.112,.074),vec3(.2,.178,.125),dry);
  float rib=smoothstep(.13,.03,abs(v)),veins=.5+.5*sin(v*46.);
  base*=1.+close*((veins-.5)*.24-.12*abs(v))+(rel.r-.5)*.6*close;
  base=mix(base,vec3(.32,.33,.23),rib*.55*close);
  base=mix(base,mix(vec3(.13,.14,.075),vec3(.2,.17,.1),dry)*(.8+.4*rel.r),stem);
  base=mix(base,vec3(.27,.225,.15),silk);
  base=mix(base,mix(vec3(.13,.145,.085)*(1.-.35*(.5+.5*sin(v*25.))),vec3(.1,.05,.025),smoothstep(.82,.97,u)),ear);
  // Light: the last of the day from above, its red on the edges, and from the right the farmer's cold lantern.
  float sky=.42+.58*n.y,key=max(0.,dot(n,vec3(-.35,.72,.6))),thin=leaf*(1.-n.z)*.6+leaf*.35;
  float deep=mix(.12,1.,smoothstep(mix(.5,.24,close),1.,vHigh)*mix(1.,.72+.28*fract(vKind.z*9.),close));
  vec3 cream=vec3(.95,.95,.82);
  vec3 c=base*(vec3(.42,.52,.52)*1.15*max(.15,sky)+vec3(.95,.86,.72)*key*2.15+vec3(.95,.86,.72)*thin*.75*smoothstep(.4,1.,vHigh))*deep;
  vec3 half_=normalize(vec3(-.35,.72,.6)+vec3(0.,0.,1.));
  c+=leaf*cream*pow(max(0.,dot(n,half_)),26.)*.3*deep*(.5+.5*veins);
  float edge=pow(1.-n.z,1.35),east=mix(.35,1.,clamp(vP.x/uLand.y,0.,1.));
  c+=vec3(.62,.2,.13)*edge*max(0.,dot(n,vec3(-.62,.78,0.)))*(1.05-.6*silk)*deep;
  c+=vec3(.42,.62,.68)*(edge*max(0.,dot(n,vec3(.93,.37,0.)))*(1.15-.6*silk)+silk*.05)*east*mix(.3,1.,deep);
  // Bent over they show their pale undersides: that is how one sees where it runs.
  float down=smoothstep(.12,.7,vRow.y),hush=smoothstep(4.,uPhone>.5?44.:70.,room.x);
  c+=base*cream*mix(8.5,2.3,smoothstep(22.,85.,k))*(1.-.22*uRed)*down*mix(.2,1.,deep)*mix(.12,1.,hush)*(leaf+silk+stem*.25);
  // Far rows stand in the haze of the evening.
  vec3 haze=vec3(.02,.021,.0175);
  c=mix(c,haze,(1.-smoothstep(12.,75.,k))*.66*(1.-.85*down));
  // The lamps at the farm: only light, low from behind, on the edges of leaves and heads.
  float side=max(0.,dot(n.xy,vec2(.88,.47))),lamp=(1.-n.z)*side*mix(.3,1.,smoothstep(14.,70.,k))*mix(.55,1.,clamp(vP.x/uLand.y,0.,1.))*(1.+.9*down);
  c=c*mix(1.,mix(.58,.95,down)-.45*smoothstep(0.,.5,side),uRed)+uRed*vec3(1.,.022,.01)*lamp*1.5*mix(.3,1.,deep);
  if(k<uLand.w*1.02) c*=mix(mix(.5,.85,down),1.,smoothstep(-2.,34.,boxAway(vP)));
  float d=dusk(vP,room.x); c*=mix(d,max(d,mix(.13,.42,hush)*foot_(vP)),down);
  outColor=vec4(screen(c)*cov,cov);
}`;

export const LOGO_VERT = `${COMMON}
out vec2 vU;
void main(){vec2 q=vec2(float(gl_VertexID&1),float(gl_VertexID>>1));vU=q;vec2 at=(uInk.xy+q*uInk.zw+uShove*vec2(sin(uTime*47.),.6*sin(uTime*61.+q.x*3.)))/uSize*2.-1.;gl_Position=vec4(at.x,-at.y,0.,1.);}`;
export const LOGO_FRAG = `${COMMON}
in vec2 vU; ${COLOR}
void main(){
  vec4 t=texture(uLogo,vU);
  float foot=mix(1.,.62,smoothstep(.7,1.04,vU.y));
  vec3 c=t.rgb*foot;
  outColor=vec4(screen(c/max(t.a,1e-3))*t.a,t.a);
}`;

export const CHAFF_VERT = `${COMMON}
layout(location=0) in vec4 aAt; layout(location=1) in vec4 aLook;
out vec2 vQ; out vec2 vP; flat out vec4 vL;
void main(){vec2 q=vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.-1.;float c=cos(aAt.w),s=sin(aAt.w);
  vec2 o=q*vec2(1.,mix(.12+.2*abs(sin(aAt.w*1.7)),.8,aLook.z))*aAt.z;vP=aAt.xy+vec2(o.x*c-o.y*s,o.x*s+o.y*c);vQ=q;vL=aLook;
  vec2 at=vP/uSize*2.-1.;gl_Position=vec4(at.x,-at.y,1.-2.*clamp(log(aLook.y/5.)/5.,0.,1.),1.);}`;
export const CHAFF_FRAG = `${COMMON}
in vec2 vQ; in vec2 vP; flat in vec4 vL; ${COLOR}
void main(){
  vec2 room=textureLod(uRoom,vP/uSize,0.).rg;
  float r=length(vQ),cov=cover(vP,room.y),d=dusk(vP,room.x);
  float shred=smoothstep(1.,.75,abs(vQ.y)+vQ.x*vQ.x*.75);
  float cloud=smoothstep(0.,.9,1.-r+(texture(uRelief,vQ*.2+vL.w).r-.5)*2.4)*smoothstep(1.,.3,r)*.27;
  float a=mix(shred,cloud,vL.z)*vL.x*cov;
  vec3 c=mix(vec3(.25,.235,.16)*(.7+.5*vQ.y),vec3(.2,.19,.145)*(.8-.4*vQ.y),vL.z);
  c=(c*1.6+uRed*vec3(.1,.006,.003))*max(d,.26*foot_(vP));
  outColor=vec4(screen(c)*a,a);
}`;
