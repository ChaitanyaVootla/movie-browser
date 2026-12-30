/**
 * The wall, worked out once a size: its height, its slopes and its paint. The photograph's own wood goes on to the
 * left (each run of boards the mirror of the next, joined where two planks meet), and on it lie what a hundred years
 * of oil paint do: brush marks, cracks, flakes gone down to grey wood, dust in the mouldings. One output a pass.
 */
import { SPLIT } from "./layout";

export const FULL_VERT = `#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}`;

export const HEAD = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
out vec4 o;
uniform vec2 uSize;
uniform float uDpr;
uniform vec4 uPic;
uniform float uCloses;
vec2 here(){return vec2(gl_FragCoord.x,uSize.y*uDpr-gl_FragCoord.y)/uDpr;}
vec2 onSheet(vec2 p){return vec2(p.x/uSize.x,1.-p.y/uSize.y);}
`;

const table = (k: 0 | 1) => SPLIT.map((s) => s[k].toFixed(4)).join(",");
/** The ragged edge of the split: how far a spot lies inside the opening, px (negative = on wood). */
export const OPENING = `
const float EL[${SPLIT.length}]=float[](${table(0)});
const float ER[${SPLIT.length}]=float[](${table(1)});
float h1(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float inOpening(vec2 p){
  vec2 q=(p-uPic.xy)/uPic.zw;
  float f=clamp(q.y,0.,1.)*${(SPLIT.length - 1).toFixed(1)};
  int i=min(int(f),${SPLIT.length - 2});
  float k=f-float(i),a=mix(EL[i],EL[i+1],k),b=mix(ER[i],ER[i+1],k);
  float d=min(q.x-a,b-q.x)*uPic.z;
  // Where it ends the wood is torn, not sawn.
  float torn=uCloses+(vn(vec2(q.x*150.,1.))-.5)*.05+(vn(vec2(q.x*23.,4.))-.5)*.08;
  return min(d,(torn-q.y)*uPic.w);
}`;

const WOOD = `
const float T=.305;
float fold(float u){float t=mod(u,2.*T);return t<T?t:2.*T-t;}
/** x: place across the boards; y: height on the picture; z: how much of our own age lies on it; w: 1 right of the split. */
vec4 woodAt(vec2 p){
  vec2 q=(p-uPic.xy)/uPic.zw;
  float v=abs(1.-mod(q.y+1.,2.));
  // Under the split the edge is ragged: whole wood begins above its lowest splinters.
  bool shut=q.y>uCloses-(q.x>.335&&q.x<.69?.075:0.);
  if(q.x>.66&&(!shut||q.x>.69))return vec4(q.x,v,mix(.12,.6,smoothstep(uCloses-.1,uCloses+.5,q.y)),1.);
  float m=q.x<0.||(shut&&q.x>T)?fold(q.x):q.x;
  // The picture's own boards go on down past the split and only grow old on the way.
  float ours=shut&&q.x>T?1.:max(1.-smoothstep(.0,.27,q.x),smoothstep(uCloses-.22,uCloses+.22,q.y));
  return vec4(m,v,ours,0.);
}
/** Which run of boards. The first of ours is the picture's own wood: age may change at a joint only. */
float runOf(vec2 p){float r=floor(((p.x-uPic.x)/uPic.z)/T);return r==-1.?0.:r;}
`;

export const HEIGHT_RANGE = 26;
export const HEIGHT_FRAG = `${HEAD}${OPENING}${WOOD}
uniform sampler2D uPhoto;
float K;
vec2 h2(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float fbm(vec2 p){return vn(p)*.55+vn(p*2.1+7.)*.3+vn(p*4.3+3.)*.15;}
/** Paint islands: distance to the nearest crack in px, and what is this island's own. */
vec3 islands(vec2 p,vec2 cell){
  vec2 x=p/cell,n=floor(x),f=fract(x),mg=vec2(0),mr=vec2(0);
  float md=9.;
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
    vec2 g=vec2(i,j),r=g+h2(n+g)*.86+.07-f;float d=dot(r,r);
    if(d<md){md=d;mr=r;mg=g;}
  }
  float e=9.;
  for(int j=-2;j<=2;j++)for(int i=-2;i<=2;i++){
    vec2 g=mg+vec2(i,j),r=g+h2(n+g)*.86+.07-f,w=r-mr;
    if(dot(w,w)<1e-5)continue;
    vec2 u=normalize(w);
    e=min(e,dot(.5*(mr+r),u)/length(u/cell));
  }
  return vec3(e,h1(n+mg+.5),h1(n+mg+9.5));
}
/** Which island a spot is on: only its own numbers. */
float ownOf(vec2 p,vec2 cell,float k){
  vec2 x=p/cell,n=floor(x),f=fract(x),mg=vec2(0);
  float md=9.;
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
    vec2 g=vec2(i,j),r=g+h2(n+g)*.86+.07-f;float d=dot(r,r);
    if(d<md){md=d;mg=g;}
  }
  return h1(n+mg+k);
}
float pit(float m,float a,float b,float deep){float w=.0016;return -deep*smoothstep(a-w,a+w,m)*(1.-smoothstep(b-w,b+w,m));}
float bead(float m,float a,float b,float high){float t=(m-(a+b)*.5)/((b-a)*.5);return high*sqrt(max(0.,1.-t*t));}
float profile(float m){
  float h=pit(m,.134,.147,6.)+bead(m,.148,.171,4.2)+pit(m,.171,.179,4.6)+bead(m,.179,.199,3.6)+pit(m,.199,.205,4.)+bead(m,.205,.218,2.6)+pit(m,.218,.229,6.);
  h+=pit(m,.311,.317,3.);
  // The boards are not flat either: worn round towards their edges.
  h-=1.5*smoothstep(.018,0.,abs(m-.1255))+1.5*smoothstep(.016,0.,abs(m-.2365));
  return h;
}
void main(){
  vec2 p=here();
  K=uPic.z/960.;
  float s=max(K,.62);
  vec4 w=woodAt(p);
  vec2 q=(p-uPic.xy)/uPic.zw;
  float run=runOf(p);
  float h=(w.w>.5?0.:profile(w.x))*K;
  // Two planks meet where the run of boards turns.
  bool turned=(q.x<-.01||q.y>uCloses)&&w.w<.5;
  if(turned)h-=5.*K*smoothstep(.0052,.0026,abs(w.x-T))+5.*K*smoothstep(.0052,.0026,abs(abs(q.x)-2.*T));
  vec2 a=p/s;
  vec2 bent=a+vec2(vn(a*vec2(.05,.03))-.5,vn(a*vec2(.04,.05)+9.)-.5)*vec2(11.,16.);
  float ridge=smoothstep(.13,.15,w.x)*smoothstep(.235,.215,w.x);
  // Hairs of the brush, runs of too much paint, boards that have moved.
  h+=((vn(vec2(a.x*.85,a.y*.014))-.5)*.5+(vn(vec2(a.x*.33+4.,a.y*.009))-.5)*.75+(fbm(a*vec2(.045,.012))-.5)*2.6)*s*mix(.35,1.,w.z);
  h+=(vn(a*vec2(.5,.42))-.5)*.16*s*w.z;
  // Old paint cracks along the grain first and then across; not everywhere the same.
  float tired=smoothstep(.44,.72,fbm(bent*vec2(.016,.0075)+vec2(3.,run*2.7))+.12*ridge);
  vec3 big=islands(bent+vec2(0,run*37.),vec2(9.5,31.));
  vec3 small=islands(bent*1.04+51.,vec2(3.9,9.5));
  float cb=smoothstep(.8,.1,big.x)*mix(.05,1.,tired),cs=smoothstep(.6,.1,small.x)*smoothstep(.4,.95,tired)*.8;
  float cup=(.55*exp(-big.x*.6)*tired+.26*exp(-small.x*.9)*smoothstep(.4,.95,tired));
  // Flakes: whole islands go, most where it is most tired and on the edges of mouldings.
  float worn=fbm(bent*vec2(.03,.013)+vec2(17.,run*5.1));
  float gone=0.;
  for(int k=0;k<4;k++){
    // Four looks at a pixel: the edge of a flake is a line and not a stair.
    vec2 at=bent+(vec2(k&1,k>>1)*.5-.25+vec2(k>>1,-(k&1))*.12)/(uDpr*s);
    gone+=.25*max(step(1.,smoothstep(.6,.86,worn+.1*ridge)*.92+ownOf(at+vec2(0,run*37.),vec2(9.5,31.),.5)*.6-.08),step(1.02,smoothstep(.54,.84,worn+.13*ridge)*.78+ownOf(at*1.04+51.,vec2(3.9,9.5),.5)*.55-.02));
  }
  gone*=step(.02,w.z);
  float grain=vn(vec2(a.x*1.25,a.y*.045))*.7+vn(vec2(a.x*.5,a.y*.02)+5.)*.5;
  float paint=(cup-1.15*cb-.7*cs)*s;
  h+=w.z*mix(paint,-2.1*s+(grain-.6)*.8*s,gone);
  // A few knocks it got before us.
  vec3 dent=islands(a+vec2(130.,70.),vec2(120.,150.));
  if(dent.y>.72)h-=1.6*s*smoothstep(4.5,0.,abs(dent.x-14.*dent.z))*w.z*step(18.,dent.x)*.6;
  // What the photograph shows as dark is deep.
  vec2 uv=vec2(w.x,w.y);
  vec3 l=vec3(.3,.59,.11);
  float fine=dot(textureLod(uPhoto,uv,.0).rgb,l),flat_=dot(textureLod(uPhoto,uv,3.2).rgb,l);
  h+=clamp(fine-flat_,-.3,.3)*mix(8.,4.5,w.z)*K;
  float x=clamp(h/${HEIGHT_RANGE.toFixed(1)}+.5,0.,.9999)*255.;
  o=vec4(floor(x)/255.,fract(x),w.z*gone,w.z*max(cb,cs)*(1.-gone));
}`;

/** Slopes (xy), height again in one byte, and how much of the room a spot sees. */
export const SLOPE_FRAG = `${HEAD}
uniform sampler2D uTall;
float at(ivec2 i){vec2 v=texelFetch(uTall,clamp(i,ivec2(0),textureSize(uTall,0)-1),0).rg;return ((v.x*255.+v.y)/255.-.5)*${HEIGHT_RANGE.toFixed(1)};}
void main(){
  ivec2 i=ivec2(gl_FragCoord.xy);
  float c=at(i);
  vec2 d=vec2(at(i+ivec2(1,0))-at(i-ivec2(1,0)),at(i-ivec2(0,1))-at(i+ivec2(0,1)))*.5*uDpr;
  float shut=0.;
  for(int k=0;k<12;k++){
    float a=float(k)*2.399,r=(1.6+float(k)*.95)*uDpr;
    shut+=max(0.,(at(i+ivec2(vec2(cos(a),sin(a))*r))-c)/r*uDpr-.02);
  }
  o=vec4(clamp(-d*.36+.5,0.,1.),clamp(c/${HEIGHT_RANGE.toFixed(1)}+.5,0.,1.),1./(1.+shut*.42));
}`;

/** Colour as it would be in even light, and its gloss. */
export const PAINT_FRAG = `${HEAD}${OPENING}${WOOD}
uniform sampler2D uPhoto;
uniform sampler2D uTall;
uniform sampler2D uRelief;
void main(){
  vec2 p=here();
  vec4 w=woodAt(p),tall=texelFetch(uTall,ivec2(gl_FragCoord.xy),0);
  vec2 q=(p-uPic.xy)/uPic.zw;
  float s=max(uPic.z/960.,.62),run=runOf(p);
  float away=smoothstep(-.02,-.085,q.x);
  // Every run is a stretch of the same wood at another height, so nobody sees the mirror.
  float L=max(0.,log2(float(textureSize(uPhoto,0).x)/(uPic.z*uDpr)));
  vec3 c=textureLod(uPhoto,w.xy,L).rgb;
  if(w.w<.5&&(away>0.||(q.y>uCloses&&q.x>0.))){
    float other=q.x>0.?smoothstep(.29,.32,q.x):away;
    c=mix(c,textureLod(uPhoto,vec2(w.x,fract(w.y*.93+.37+run*.23)*.98+.01),L).rgb,other);
  }
  // Our own lamp makes the shadows in the mouldings: take half of the day's out.
  float sun=dot(textureLod(uPhoto,w.xy,L+3.).rgb,vec3(.3,.59,.11));
  c=min(vec3(1.),c*mix(1.,pow(.74/max(sun,.16),.7),w.z*step(w.w,.5)));
  float gone=tall.b,crack=tall.a,room=texelFetch(uRelief,ivec2(gl_FragCoord.xy),0).a;
  vec2 a=p/s;
  float stain=vn(a*vec2(.021,.006)+run*3.)*.6+vn(a*vec2(.07,.017)+8.)*.4;
  vec3 old=c*mix(vec3(1.),mix(vec3(1.05,1.03,.99),vec3(.84,.79,.70),smoothstep(.45,.85,stain)),w.z*.75);
  float fibre=vn(vec2(a.x*1.3,a.y*.04))*.6+vn(vec2(a.x*3.1,a.y*.09))*.4;
  vec3 wood=mix(vec3(.25,.225,.195),vec3(.52,.485,.43),fibre);
  // A coat of older, yellower paint shows at the edge of a flake.
  float rim=clamp(fwidth(gone)*1.2,0.,1.);
  old=mix(old,wood,gone*.94);
  old=mix(old,vec3(.74,.67,.5),rim*.5*(1.-gone));
  old*=1.-.34*crack;
  float dust=smoothstep(.93,.62,room)*w.z;
  old=mix(old,vec3(.36,.32,.27),dust*.62);
  float gloss=(1.-gone)*(1.-dust)*(1.-.5*crack)*(.55+.45*vn(a*vec2(.03,.02)+21.));
  o=vec4(old,gloss);
}`;
