/** Wet moss: the shaders. Css px, y down, z towards us; light is linear, colours leave premultiplied. */
import { CELL } from "./grove";

const COMMON = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform vec2 uSize, uCells; uniform vec4 uInk, uStillAt; uniform vec2 uLand; // the moss ends here on the right; above this the page's picture is alone
uniform float uAir, uSun, uPx, uPhone, uHigh, uBough;
uniform sampler2D uRoom, uStill, uLogo, uRelief, uGrid;
`;
const PLACE = `
vec4 at_(vec3 p){vec2 q=p.xy/uSize*2.-1.;return vec4(q.x,-q.y,1.-2.*clamp((p.z+120.)/640.,0.,1.),1.);}
vec4 grid_(vec2 p){return textureLod(uGrid,(p/${CELL.toFixed(1)}+.5)/uCells,0.);}
`;
const COLOR = `
out vec4 outColor;
const vec3 L=vec3(-.27,-.82,.5);
float boxAway(vec2 p){vec2 d=max(max(uInk.xy-p,p-uInk.xy-uInk.zw),0.);return length(d);}
float cover(vec2 p,float people){return smoothstep(0.,15.,people)*(1.-smoothstep(uLand.x-60.,uLand.x+26.,p.x));}
float foot_(vec2 p){return smoothstep(0.,uPhone>.5?80.:104.,uSize.y-p.y);}
float dusk(vec2 p,float text){return foot_(p)*mix(.09,1.,smoothstep(6.,uPhone>.5?70.:120.,text));}
vec3 screen(vec3 v){v=max(v,0.);v=mix(12.92*v,1.055*pow(v,vec3(1./2.4))-.055,step(.0031308,v));return clamp(v,0.,1.);}
`;

export const SCREEN_VERT = `#version 300 es
void main(){vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));gl_Position=vec4(p*2.-1.,.9999,1.);}`;

/** Their rocks go on out of focus, in mist; the still itself gets the cold of the forest, the two of them do not. */
export const AIR_FRAG = `${COMMON}${COLOR}
void main(){
  vec2 p=vec2(gl_FragCoord.x,uHigh-gl_FragCoord.y)/uPx;
  vec4 g=texture(uGrid,(p/${CELL.toFixed(1)}+.5)/uCells);
  g*=1.-smoothstep(uLand.x,uLand.x+30.,p.x);
  vec2 room=textureLod(uRoom,p/uSize,0.).rg;
  vec2 u=(p-uStillAt.xy)/uStillAt.zw;
  float W=float(textureSize(uStill,0).x),lod=log2(max(1.,W/uStillAt.z));
  float far=smoothstep(.17,-.09,u.x),x=abs(u.x);
  x=mod(x,.48); x=x>.24?.48-x:x;
  vec2 v=vec2(u.x>.24?u.x:x,u.y);
  if(uPhone>.5) v=vec2(.02+.22*abs(fract(u.x*1.3)*2.-1.),.25+.4*fract(u.y*.7)),far=1.;
  vec3 c=textureLod(uStill,clamp(v,vec2(.002),vec2(.998)),lod+far*4.2).rgb;
  float grey=dot(c,vec3(.3,.6,.1));
  c=mix(vec3(grey),c,.86)*vec3(.7,.97,.93);
  float left=1.-smoothstep(uLand.x-240.,uLand.x+20.,p.x);
  c*=mix(.86,.46,left);
  // Mist: thick low down and far left; a hand sweeps it away for a while.
  vec2 m=p/520.+g.xy*.05;
  float n1=texture(uRelief,m*vec2(.55,.9)+vec2(uAir*.006,0.)).r,n2=texture(uRelief,m*vec2(1.3,2.1)-vec2(uAir*.011,.3)).r;
  float bank=uInk.y+uInk.w,fog=(.35+.9*n1*.7+.5*(n2-.5))*exp(-pow((p.y-bank+70.)/(uInk.w*.95),2.));
  fog=clamp(fog*mix(.32,.95,far)*left*(1.-.75*g.z)*mix(.62,1.,smoothstep(0.,60.,boxAway(p))),0.,.9);
  vec3 mist=mix(vec3(.062,.115,.112),vec3(.34,.33,.2),uSun*.8);
  c=mix(c,mist,fog);
  c*=mix(1.,.6,smoothstep(80.,0.,boxAway(p))*left);
  // Under the bank it is dark.
  float under=smoothstep(bank+34.,bank+90.,p.y)*(1.-smoothstep(uLand.x-150.,uLand.x-20.,p.x));
  c=mix(c,vec3(.006,.011,.007),under);
  c*=mix(1.,dusk(p,room.x),left);
  float who=smoothstep(0.,26.,room.y);
  float a=who*mix(.86*(1.-smoothstep(uSize.y-190.,uSize.y-40.,p.y)),1.,left);
  if(uPhone>.5) a=who*smoothstep(uLand.y,uLand.y+70.,p.y);
  // The sun: beams through the mist from above the bough, and their light on the wet rocks.
  vec2 d=p-vec2(-.12*uSize.x,-.62*uSize.y); float turn=atan(d.y,d.x);
  float ray=texture(uRelief,vec2(turn*.62,.21+uAir*.0035)).r*.6+texture(uRelief,vec2(turn*1.7+.4,.63-uAir*.005)).r*.4;
  float beam=smoothstep(.43,.66,ray)*exp(-pow(length(d)/(.86*uSize.x),2.))*1.15*smoothstep(uSize.y+40.,uSize.y*.45,p.y);
  vec3 own=textureLod(uStill,clamp(u,vec2(.002),vec2(.998)),lod).rgb*smoothstep(-.01,.24,u.x);
  float calm=mix(.25,1.,smoothstep(0.,90.,room.x))*mix(.36,1.,smoothstep(0.,90.,boxAway(p)));
  vec3 add=uSun*(beam*vec3(.5,.45,.25)*calm*smoothstep(-20.,150.,room.y)+own*(.35+own*2.6)*vec3(1.5,1.22,.42)*(1.-left*.6)*(.5+beam)*mix(.35,1.,smoothstep(0.,90.,room.y))*smoothstep(0.,8.,room.y))*(uPhone>.5?smoothstep(uSize.y*.62,uSize.y*.3,p.y):foot_(p));
  float n=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5);
  vec3 all=screen(c+add/max(a,.35));
  outColor=vec4((all+(n-.5)/255.)*a+screen(add)*(1.-a)*.8,a);
}`;

const SHADE = `
vec3 mossLight(vec3 col,vec3 n,float open,float high,vec2 p,float wet,float seed){
  float key=max(0.,dot(n,L)),sky=.5-.5*n.y;
  vec3 c=col*(vec3(.4,.62,.6)*sky*(.35+.65*sky)+vec3(1.3,1.4,1.12)*key*(.35+key)*2.5)*mix(.15,1.,open)*mix(.26,1.,high);
  float gl=pow(max(0.,dot(n,normalize(L+vec3(0.,0.,1.)))),34.);
  c+=vec3(.5,.62,.6)*gl*(.1+2.2*wet)*(.35+.65*seed)*open*high;
  // Sun goes through the thin leaves.
  c+=uSun*col*vec3(4.6,3.7,1.3)*open*high*(.35+.65*key)*(.7+.5*seed);
  return c;
}`;

export const SPRIG_VERT = `${COMMON}${PLACE}
layout(location=0) in vec3 aPos; layout(location=1) in vec2 aLeaf;
layout(location=2) in vec4 aAt; layout(location=3) in vec4 aUp; layout(location=4) in vec4 aHow;
out vec3 vN; out vec4 vS; out vec3 vK; out vec2 vP; flat out float vDown;
void main(){
  vec4 g=grid_(aAt.xy); vDown=clamp(length(g.xy)*.75+g.z*.55,0.,1.);
  float slim=step(aHow.w,.9),len=aAt.w*(1.-.42*min(1.,g.z)*(1.-slim));
  vec3 lump=textureLod(uRelief,aAt.xy/vec2(118.,96.),1.).rgb-.5;
  vec3 up=normalize(aUp.xyz+vec3(g.xy*mix(1.7,1.1,slim),-.2*g.z)+(1.-slim)*vec3(lump.r*1.3,lump.g*.9,0.));
  vec3 t=normalize(cross(abs(up.z)<.92?vec3(0.,0.,1.):vec3(1.,0.,0.),up)),b=cross(up,t);
  float a=aHow.z*6.28,c=cos(a),s=sin(a);
  vec3 q=vec3(aPos.x*c-aPos.z*s,aPos.y,aPos.x*s+aPos.z*c);
  vec3 side=(t*q.x+b*q.z)*aHow.w*(1.+.8*g.z);
  vec3 p=aAt.xyz+len*(up*q.y+side);
  p.y+=uBough*aHow.y; p.x+=slim*uBough*.12*q.y*(aHow.z-.3);
  vN=normalize(mix(up,vec3(up.x,-.35,.8),slim)+normalize(side+up*.05)*.5); vS=vec4(aHow.x,aUp.w,aHow.z,g.w); vK=vec3(aLeaf.x*.6+aPos.y*.45,aLeaf.y,aAt.z+slim*1000.); vP=p.xy;
  gl_Position=at_(p);
}`;
export const SPRIG_FRAG = `${COMMON}
in vec3 vN; in vec4 vS; in vec3 vK; in vec2 vP; flat in float vDown; ${COLOR}${SHADE}
void main(){
  vec2 room=textureLod(uRoom,vP/uSize,0.).rg;
  float a=cover(vP,room.y); if(a<.03) discard;
  vec3 n=normalize(vN); if(n.z<0.) n.z=-n.z;
  float high=smoothstep(.1,.95,vK.x);
  vec3 col=mix(vec3(.05,.096,.024),vec3(.205,.235,.034),vS.y*.85+.15*vS.z);
  col=mix(col,vec3(.17,.21,.13)*(.6+.6*vS.z),vK.z>900.?1.:0.);
  col=mix(vec3(.03,.034,.012),col,high)*mix(1.,.8,vS.w);
  // Laid over it shows its pale side, and the water in it shines.
  col=mix(col,vec3(.27,.36,.19)*(.55+.75*vS.z),vDown*.8*high);
  col*=1.-.22*abs(vK.y);
  vec3 c=mossLight(col,n,vS.x,high,vP,vS.w,vS.z);
  // The rows at the back stand in the mist.
  c=mix(c,mix(vec3(.05,.095,.09),vec3(.24,.25,.13),uSun*.7),.3*(1.-smoothstep(50.,150.,vK.z))*step(uInk.y+uInk.w*.8,vP.y));
  float d=dusk(vP,room.x);
  d=mix(d,max(d,.95*foot_(vP)*smoothstep(8.,44.,room.x)),vDown);
  outColor=vec4(screen(c*d)*a,a);
}`;

export const BALL_VERT = `${COMMON}${PLACE}
layout(location=0) in vec3 aPos; layout(location=1) in vec4 aAt; layout(location=2) in vec4 aHow;
out vec3 vN; out vec2 vP;
void main(){
  vec4 g=grid_(aAt.xy+aPos.xy*aAt.w);
  vec3 p=aAt.xyz+aPos*vec3(1.,.9,1.)*(aAt.w*(1.-.1*g.z)); p.y+=uBough*aHow.x;
  vN=aPos; vP=p.xy; gl_Position=at_(p);
}`;
export const BALL_FRAG = `${COMMON}
in vec3 vN; in vec2 vP; ${COLOR}
void main(){
  vec2 room=textureLod(uRoom,vP/uSize,0.).rg;
  float a=cover(vP,room.y); if(a<.03) discard;
  float r=texture(uRelief,vP/90.).r;
  vec3 c=vec3(.011,.023,.007)*(.4+.9*max(0.,dot(normalize(vN),L)))*(.4+1.2*r)*(1.+1.6*uSun);
  outColor=vec4(screen(c*dusk(vP,room.x))*a,a);
}`;

export const WOOD_VERT = `${COMMON}${PLACE}
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNorm; layout(location=2) in vec3 aOn;
out vec3 vN; out vec3 vOn; out vec2 vP;
void main(){vec3 p=aPos;p.y+=uBough*aOn.z;vN=aNorm;vOn=aOn;vP=p.xy;gl_Position=at_(p);}`;
export const WOOD_FRAG = `${COMMON}
in vec3 vN; in vec3 vOn; in vec2 vP; ${COLOR}
void main(){
  vec2 room=textureLod(uRoom,vP/uSize,0.).rg;
  float a=cover(vP,room.y); if(a<.03) discard;
  vec2 q=vec2(vOn.x/210.,vOn.y*.55);
  float r=texture(uRelief,q).r,r2=texture(uRelief,q*vec2(2.7,3.4)+.3).r,crack=smoothstep(.36,.52,r*.6+r2*.4);
  vec3 n=normalize(vN+vec3(r2-.5,r-.5,0.)*1.1);
  float key=max(0.,dot(n,L)),sky=.5-.5*n.y;
  vec3 bark=mix(vec3(.012,.013,.011),mix(vec3(.052,.05,.043),vec3(.085,.098,.08),r2),crack);
  vec3 c=bark*(vec3(.5,.66,.66)*(.25+sky)+vec3(1.1,1.2,1.1)*key);
  c+=vec3(.42,.55,.55)*pow(max(0.,dot(n,normalize(L+vec3(0.,0.,1.)))),22.)*.32*crack;
  c+=uSun*bark*vec3(2.6,2.1,1.)*(key+.2);
  outColor=vec4(screen(c*dusk(vP,room.x))*a,a);
}`;

export const FROND_VERT = `${COMMON}${PLACE}
layout(location=0) in vec4 aPos; layout(location=1) in vec4 aAt; layout(location=2) in vec4 aHow;
out vec3 vN; out vec4 vS; out vec2 vP;
void main(){
  vec4 g=grid_(aAt.xy-vec2(0.,aAt.z*.4));
  float t=aPos.x,a=aAt.w+g.x*.7*t+sign(aAt.w)*aHow.x*t*t*1.15;
  vec2 way=vec2(sin(a),-cos(a)),out_=vec2(cos(a),sin(a));
  // The arch: rises, then hangs over.
  vec2 on=vec2(sin(aAt.w+sign(aAt.w)*aHow.x*t*.55),-cos(aAt.w+sign(aAt.w)*aHow.x*t*.55))*t;
  float fold=abs(aPos.y);
  vec3 p=vec3(aAt.xy+(on+out_*aPos.y*.82+way*0.)*aAt.z,210.+30.*t-fold*34.);
  p.y+=(fold*.32+g.z*t*.2)*aAt.z;
  vN=normalize(vec3(out_*aPos.z*.55+way*.2,.7)-vec3(0.,.45,0.)); vS=vec4(t,aPos.z,aPos.w,aHow.y); vP=p.xy;
  gl_Position=at_(p);
}`;
export const FROND_FRAG = `${COMMON}
in vec3 vN; in vec4 vS; in vec2 vP; ${COLOR}${SHADE}
void main(){
  vec2 room=textureLod(uRoom,vP/uSize,0.).rg;
  float a=cover(vP,room.y); if(a<.03) discard;
  vec3 col=mix(vec3(.045,.12,.04),vec3(.13,.215,.05),vS.w*.6+.4*vS.z);
  col=mix(vec3(.05,.04,.015),col,abs(vS.y))*(.75+.4*vS.x);
  vec3 c=mossLight(col,normalize(vN),.95,mix(.55,1.,vS.x),vP,.35,vS.w);
  outColor=vec4(screen(c*dusk(vP,room.x))*a,a);
}`;

export const LOGO_VERT = `${COMMON}
out vec2 vU;
void main(){vec2 q=vec2(float(gl_VertexID&1),float(gl_VertexID>>1));vU=q;vec2 at=(uInk.xy+q*uInk.zw)/uSize*2.-1.;gl_Position=vec4(at.x,-at.y,0.,1.);}`;
export const LOGO_FRAG = `${COMMON}
in vec2 vU; ${COLOR}
void main(){
  vec4 t=texture(uLogo,vU,-.7);
  float r=texture(uRelief,vU*vec2(1.7,.7)).r;
  vec3 c=t.rgb*mix(vec3(.86,.95,.95),vec3(1.,.97,.86),uSun)*(.9+.14*r);
  outColor=vec4(c,t.a);
}`;

/** Drops, beads and what splashes: one little lens each. */
export const DROP_VERT = `${COMMON}${PLACE}
layout(location=0) in vec4 aAt; layout(location=1) in vec4 aLook;
out vec2 vQ; out vec2 vP; flat out vec4 vL;
void main(){
  vec2 q=vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.-1.;
  vec2 p=aAt.xy+q*aAt.zw; vQ=q; vP=p; vL=aLook;
  gl_Position=at_(vec3(p,300.));
}`;
export const DROP_FRAG = `${COMMON}
in vec2 vQ; in vec2 vP; flat in vec4 vL; ${COLOR}
void main(){
  vec2 room=textureLod(uRoom,vP/uSize,0.).rg;
  float slim=mix(1.,mix(.3,1.,smoothstep(-1.,.25,vQ.y)),vL.y);
  vec2 q=vec2(vQ.x/slim,vQ.y);
  float r=length(q),a=smoothstep(1.,.8,r)*vL.x*smoothstep(0.,12.,room.y)*mix(.3,1.,smoothstep(0.,26.,room.x));
  // The forest stands on its head in it: bright below, dark above.
  vec2 u=vec2(.13-q.x*.11,.34-q.y*.3);
  vec3 c=textureLod(uStill,u,4.).rgb*vec3(.9,1.25,1.2)*(.5+1.5*smoothstep(-.4,.9,q.y));
  c+=vec3(.55,.78,.76)*smoothstep(.45,.95,q.y)*smoothstep(1.,.75,r)*.8;
  c*=mix(1.,.3,smoothstep(.6,1.,r)*(1.-smoothstep(0.,.8,q.y)));
  c+=vec3(1.5)*smoothstep(.3,.08,length(q-vec2(-.32,-.3)));
  c+=vec3(.24,.34,.33)*(1.-vL.z);
  c+=uSun*vec3(1.5,1.3,.8)*(.35+smoothstep(-.2,.9,q.y));
  outColor=vec4(screen(c)*a,a*mix(.4,.94,vL.z));
}`;

/** Dew: a thousand small lights that only wake in the sun. */
export const DEW_VERT = `${COMMON}${PLACE}
layout(location=0) in vec4 aAt; layout(location=1) in vec4 aHow;
out vec2 vQ; out vec2 vP; flat out vec4 vC;
void main(){
  vec2 q=vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.-1.;
  vec3 at=aAt.xyz; float on=1.;
  if(aHow.z>.5){
    // In the still only what is green carries dew.
    at=vec3(uStillAt.xy+aAt.xy*uStillAt.zw,320.);
    vec3 s=textureLod(uStill,aAt.xy,2.).rgb; on=smoothstep(.1,.26,(min(s.r,s.g)-s.b)/(s.r+s.g+.01))*smoothstep(.01,.04,s.g);
  } else { vec4 g=grid_(at.xy); at.xy+=g.xy*5.; at.y+=uBough*aHow.y; on=1.-.8*g.z; }
  float seed=aHow.x,tw=pow(.5+.5*sin(uAir*(1.6+3.4*fract(seed*7.31))+seed*61.),7.);
  float calm=aHow.z>.5?0.:.3*aAt.w*step(.45,aAt.w);
  float lit=on*(calm+uSun*(.2+2.1*tw)*(.4+.6*aAt.w));
  float size=mix(1.7+1.1*aAt.w,3.4+13.*tw*(.3+.7*aAt.w),uSun)*(lit>.01?1.:0.);
  vec3 hue=.5+.5*cos(6.28*(fract(seed*3.7)+uAir*.12)+vec3(0.,2.1,4.2));
  vC=vec4(mix(vec3(.85,1.,1.),mix(vec3(1.,.96,.85),hue*1.5,.38),uSun)*lit,uSun);
  vQ=q; vP=at.xy; gl_Position=at_(vec3(at.xy+q*size,at.z+14.));
}`;
export const DEW_FRAG = `${COMMON}
in vec2 vQ; in vec2 vP; flat in vec4 vC; ${COLOR}
void main(){
  vec2 room=textureLod(uRoom,vP/uSize,0.).rg;
  float r=length(vQ),core=exp(-r*r*mix(5.,26.,vC.w)),star=exp(-abs(vQ.x)*22.)*(1.-abs(vQ.y))+exp(-abs(vQ.y)*22.)*(1.-abs(vQ.x));
  float a=(core+star*.75*vC.w*max(0.,1.-r))*smoothstep(4.,18.,room.y)*smoothstep(4.,46.,room.x)*mix(.5,1.,smoothstep(0.,30.,uSize.y-vP.y));
  outColor=vec4(vC.rgb*a,0.);
}`;
