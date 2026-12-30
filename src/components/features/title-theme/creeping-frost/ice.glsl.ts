/** Shaders. Every one writes a single output; places are px on the stage with y down. */
import { TILE } from "./blades";

const HEAD = `#version 300 es
precision highp float;
precision highp sampler2D;
`;
/** The still's light: cold teal from the right and a little above, its yellow lamp low on the same side. */
const LIGHT = `
const vec3 KEY=vec3(.695,-.437,.571);
const vec3 HALF=vec3(.392,-.247,.886);
const vec3 WARM=vec3(.868,.289,.404);
/** Bright ice keeps its colour instead of running into white. */
vec3 shoulder(vec3 c){float m=max(c.r,max(c.g,c.b));return m<.8?c:c*(.8+(1.-exp((.8-m)*1.2))*.24)/m;}
const vec3 COLD=vec3(.66,.93,.95);
`;

export const FULL_VS = `${HEAD}
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}`;

export const COPY_FS = `${HEAD}
uniform sampler2D sLit;out vec4 o;
void main(){o=texelFetch(sLit,ivec2(gl_FragCoord.xy),0);}`;

/** One tapered ridge. uKind 0 = relief (slope x, slope y, birth, height), 1 = plain ink in uInk, 2 = a thin plane inside the ice, sharp on one side. */
export const RIDGE_VS = `${HEAD}
layout(location=0) in vec4 aLine;
layout(location=1) in vec4 aMore;
uniform vec2 uSize;uniform float uFat;
out vec2 vAt;out float vBorn;out float vHalf;flat out vec2 vDir;
void main(){
  vec2 c=vec2(gl_VertexID&1,(gl_VertexID>>1)*2-1);
  vec2 d=aLine.zw-aLine.xy;d/=max(length(d),1e-3);
  float w=max(mix(aMore.x,aMore.y,c.x),uFat);
  vec2 p=mix(aLine.xy,aLine.zw,c.x)+d*(c.x*2.-1.)*w*.35+vec2(-d.y,d.x)*c.y*w;
  vAt=c;vBorn=mix(aMore.z,aMore.w,c.x);vHalf=w;vDir=d;
  vec2 q=p/uSize;gl_Position=vec4(q.x*2.-1.,1.-q.y*2.,0,1);
}`;
export const RIDGE_FS = `${HEAD}
in vec2 vAt;in float vBorn;in float vHalf;flat in vec2 vDir;
uniform vec4 uInk;uniform float uKind;uniform float uDeep;
out vec4 o;
void main(){
  float h=1.-abs(vAt.y);
  if(uKind>1.5){
    float v=vAt.y*.5+.5;
    gl_FragDepth=0.;o=uInk*vBorn*smoothstep(0.,.1,v)*(.34*pow(1.-v,2.)+.85*smoothstep(.36,.08,v))*smoothstep(0.,.2,vAt.x)*smoothstep(1.,.6,vAt.x);return;
  }
  if(uKind>.5){gl_FragDepth=0.;o=uInk*smoothstep(0.,.7,h);return;}
  vec2 n=vec2(-vDir.y,vDir.x)*sign(vAt.y)*mix(.35,1.,smoothstep(.12,.0,h-.72));
  float a=smoothstep(0.,.3,h)*(.5+.5*h);
  if(a<.03)discard;
  o=vec4(n*.46+.5,vBorn,a);
  gl_FragDepth=1.-clamp(h*vHalf/uDeep,0.,1.);
}`;

/** Crystals (kind 0 or less: how far melted) and icicles (kind 1 and up: with a drop). */
export const FROND_VS = `${HEAD}
layout(location=0) in vec4 aRoot;
layout(location=1) in vec4 aForm;
layout(location=2) in vec4 aState;
uniform vec2 uSize;
out vec2 vUv;out vec2 vAt;flat out vec3 vAcross;flat out vec3 vAlong;flat out vec3 vOut;flat out vec4 vState;flat out vec2 vPx;
void main(){
  float u=float(gl_VertexID&1)*2.-1.,s=float(gl_VertexID>>1);
  vec2 up=vec2(sin(aRoot.z),-cos(aRoot.z)),right=vec2(cos(aRoot.z),sin(aRoot.z));
  float cl=cos(aForm.y),sl=sin(aForm.y),ct=cos(aForm.z),st=sin(aForm.z);
  vec3 face=vec3(-up*sl,cl);
  vAlong=vec3(up*cl,sl);
  vAcross=vec3(right,0)*ct+face*st;
  vOut=face*ct-vec3(right,0)*st;
  if(vOut.z<0.)vOut=-vOut;
  vState=aState;
  vec3 p;
  if(aState.w>.5){
    float half_=aForm.x*2.4;
    s=s*1.02+(s>.5?3.*aForm.x/aRoot.w:-.0);
    p=vec3(right*u*half_+up*s*aRoot.w,0);
    vAt=vec2(u*half_,s*aRoot.w);vUv=vec2(0);vPx=vec2(aForm.x,aRoot.w);
  }else{
    // Its barbs are at most half as wide as the picture; the quad ends where it has grown to.
    float top=min(1.02,aState.x+.05);
    s=mix(-${(8 / 240).toFixed(4)},top,s);
    float w=aRoot.w*${(TILE.w / 2 / 240).toFixed(4)}*aForm.x;
    p=vAcross*u*w+vAlong*s*aRoot.w;
    float tile=aForm.w,col=mod(tile,${TILE.across}.),row=floor(tile/${TILE.across}.);
    vUv=vec2((col+.5+u*.49)/${TILE.across}.,1.-(row+1.-(8.+s*240.)/${TILE.h}.)/${TILE.down}.);
    vAt=vec2(u,s);vPx=vec2(w,aRoot.w);
  }
  vec2 q=(aRoot.xy+p.xy*(1.+p.z/380.))/uSize;
  gl_Position=vec4(q.x*2.-1.,1.-q.y*2.,0,1);
}`;
export const FROND_FS = `${HEAD}${LIGHT}
in vec2 vUv;in vec2 vAt;flat in vec3 vAcross;flat in vec3 vAlong;flat in vec3 vOut;flat in vec4 vState;flat in vec2 vPx;
uniform sampler2D sAtlas;uniform sampler2D sNoise;uniform float uPx;
out vec4 o;
vec4 icicle(){
  float w=vPx.x,l=vPx.y,s=vAt.y/l,y=vAt.y;
  float knot=texture(sNoise,vec2(vState.z,y/(5.*128.))).r-.5;
  float r=w*(pow(max(1.-s,0.),.7)*.88+.12)*(1.+.42*knot)+w*.75*exp(-y/(w*.8));
  float bead=(vState.w-1.)*w*.95;
  float round_=y-(l-.6*w);
  if(round_>.74*w&&bead<.2)discard;
  if(round_>0.)r*=sqrt(max(0.,1.-pow(round_/(.75*w),2.)));
  float bd=length(vec2(vAt.x,(y-l)*.82));
  bool inBead=bead>.2&&bd<bead;
  if(inBead)r=sqrt(max(bead*bead-(y-l)*(y-l)*.67,.01));
  float v=vAt.x/max(r,.01);
  float a=smoothstep(r+.5/uPx,r-.5/uPx,abs(vAt.x));
  if(a<=0.)discard;
  v=clamp(v,-1.,1.);
  float z=sqrt(1.-v*v),side=v*sign(vAcross.x);
  float rim=pow(1.-z,1.6);
  float hot=exp(-pow((side-.52)/.17,2.)),far=exp(-pow((side+.66)/.13,2.));
  float streak=texture(sNoise,vec2(vState.z+v*.02,y/(9.*128.)+.3)).g;
  vec3 c=vec3(.12,.29,.33)+vec3(.3,.5,.53)*rim;
  c+=COLD*(hot*(.75+.5*knot)+far*.32)+vec3(.8,.98,1.)*exp(-v*v*7.)*(1.-s)*.34*streak;
  c+=vec3(1.,.8,.48)*exp(-pow((side-.8)/.1,2.))*.28;
  float low=smoothstep(.72,1.,s);
  c+=COLD*low*.3*(1.-abs(side));
  if(inBead){vec2 q=vec2(side,(y-l)/bead);c=vec3(.03,.08,.09)+COLD*(.9*exp(-dot(q-vec2(.4,-.42),q-vec2(.4,-.42))*22.)+.55*smoothstep(.1,.95,length(q))*smoothstep(-.7,.8,q.y-q.x*.5));}
  float al=a*clamp(.62+.36*rim+.5*hot+.3*far+.3*low,0.,.98);
  return vec4(c*vState.y*al,al);
}
void main(){
  if(vState.w>.5){o=icicle();return;}
  vec4 t=texture(sAtlas,vUv);
  float g=vState.x,melt=-vState.w;
  float up=smoothstep(g+.012,g-.03,t.z);
  float a=smoothstep(.1,.42,t.a)*up;
  vec2 f=(t.xy-.5)*2.15;
  vec3 n=normalize(vAcross*f.x-vAlong*f.y+vOut*.6);
  float d=dot(n,KEY)*.5+.5;
  // Fine frost is white: light goes in and comes out again everywhere.
  vec3 c=vec3(.24,.36,.39)+vec3(.74,.92,.95)*(.2+1.15*pow(d,1.7));
  c+=vec3(.9,1.,1.)*pow(max(dot(n,HALF),0.),20.)*.55;
  c=shoulder(c);
  c+=vec3(1.,.7,.34)*pow(max(dot(n,WARM),0.),9.)*mix(.04,.5,smoothstep(.8,1.08,vState.y));
  c*=mix(.62,1.1,smoothstep(.25,.95,t.a));
  // Dense at the foot, where many overlap: less light gets there.
  c=mix(c,vec3(dot(c,vec3(.33))),.25)*mix(.5,1.5,smoothstep(0.,.75,vAt.y));
  vec3 wet=vec3(.03,.075,.085)+COLD*pow(max(dot(n,HALF),0.),30.)*1.5+COLD*.35*pow(d,3.);
  c=mix(c,wet,melt*.8);
  c*=vState.y;
  // What stands in front keeps the light off what is behind it.
  float near=textureLod(sAtlas,vUv,3.2).a*smoothstep(g+.1,g-.1,vAt.y);
  float dark=near*.3*(1.-a);
  o=vec4(c*a,a+dark*(1.-melt));
}`;

/** Everything that lies still: the clear ice on the letters, hoarfrost on it, cracks, and the pane's frost at the third blow. */
export const LAY_FS = `${HEAD}${LIGHT}
uniform vec4 uStage;uniform vec4 uInk;uniform vec4 uMap;uniform vec4 uCrust;uniform vec2 uGrid;uniform float uSpan;uniform float uPlain;uniform vec4 uRing;uniform vec4 uHand;uniform float uCell;
uniform sampler2D sLogo,sEdge,sCold,sSheet,sFrost,sMask,sNoise,sCrust,sCraze;
out vec4 o;
float edge(vec2 p){vec2 q=(p-uMap.xy)/uMap.zw;vec2 c=clamp(q,0.,1.);return texture(sEdge,c).r+length((q-c)*uMap.zw);}
float high(vec2 p){return texture(sCrust,(p-uCrust.xy)/uCrust.zw).r;}
vec4 grain(vec2 p,float size){return texture(sNoise,p/(size*128.));}
vec4 over(vec4 a,vec4 b){return a+b*(1.-a.a);}
/** What the ice mirrors: a dark hall, one cold light, long and slanting, high on the right, a yellow lamp below, a pale strip far left. */
vec3 hall(vec3 r){
  vec2 q=vec2(dot(r.xy,vec2(.846,-.533)),dot(r.xy,vec2(.533,.846)));
  vec2 w=vec2(q.x+q.y*.35-.62,q.y+.2);
  float win=smoothstep(1.,.8,length(w/vec2(.17,.33)));
  float strip=smoothstep(.12,.04,abs(q.x+.8))*smoothstep(.5,.3,abs(q.y));
  float lamp=smoothstep(.955,.995,dot(r,WARM));
  return vec3(.93,1.,1.)*win*1.25+COLD*strip*.42+vec3(1.,.8,.5)*lamp*.6+vec3(.02,.05,.06);
}
void main(){
  float px=uStage.z,k=uStage.w;
  vec2 p=vec2(gl_FragCoord.x,uStage.y*px-gl_FragCoord.y)/px;
  vec2 uv=vec2(p.x/uStage.x,1.-p.y/uStage.y);
  vec4 cold=texture(sCold,p/(uGrid*uCell));
  vec4 mask=texture(sMask,uv);
  float left_=1.-smoothstep(.35,.65,mask.r);
  float thick=cold.r*left_,wet=cold.g;
  float lit=mix(.66,1.08,smoothstep(0.,uInk.x+uInk.z*1.25,p.x));
  vec4 res=vec4(0);

  // Frost on the pane between us and the dark: flat, thin, seen by the light that rakes over it.
  float age=cold.b*left_;
  if(age>0.){
    vec4 sh=texture(sSheet,uv),broad=textureLod(sSheet,uv,3.4);
    float cloud=grain(p,34.*k).r*.6+grain(p,13.*k).g*.4;
    float up=smoothstep(sh.z*uSpan-1.,sh.z*uSpan+9.,age);
    float a=smoothstep(.05,.7,sh.a)*up;
    // A hair shines when the light crosses it, and is gone when they run the same way: whole plumes flash or go dark.
    vec2 f=(sh.xy-.5)*2.;
    float across=abs(dot(f/max(length(f),.05),vec2(.93,-.37)));
    float sheen=.12+.95*across*across*across;
    float from=mix(.4,1.5,smoothstep(.0,.85,p.x/uStage.x))*cold.a;
    float gap=smoothstep(.3,.52,cloud);
    float filmUp=smoothstep(broad.z*uSpan/max(broad.a*1.6,.3)-2.,broad.z*uSpan/max(broad.a*1.6,.3)+60.,age);
    // Between them lies a skin of fine grains, itself brighter where the hairs over it turn to the light.
    vec2 bf=broad.xy-.5;
    float grains=grain(p,1.1*k).r*grain(p+9.,2.3*k).g*2.6;
    float al=a*(.12+.5*sheen)*from*mix(.3,1.,gap)+smoothstep(.03,.3,broad.a)*filmUp*(.08+.34*cloud*grains+.5*length(bf))*from*mix(.15,1.,gap);
    al=min(al,.8);
    res=vec4(mix(vec3(.52,.78,.83),vec3(.93,1.,1.),clamp(sheen*from,0.,1.))*al,al);
  }
  float d0=edge(p);

  // The clear ice.
  float H=high(p),T=min(thick/.8,1.25);
  float ice=H*T-(1.-min(T,1.))*3.*k;
  if(thick>.02&&ice>-1.){
    vec4 nz=grain(p,11.*k)*.65+grain(p+37.,5.*k)*.35,nf=grain(p,1.7*k);
    vec2 g=vec2(high(p+vec2(.7,0))-high(p-vec2(.7,0)),high(p+vec2(0,.7))-high(p-vec2(0,.7)))/1.4*T;
    // At the rim of a hole it is rounded off too.
    vec2 cell=uGrid*uCell;
    g+=clamp((vec2(texture(sCold,(p+vec2(3,0))/cell).r,texture(sCold,(p+vec2(0,3))/cell).r)-cold.r)/3.*H*1.2,-1.4,1.4);
    vec2 q=vec2(.9,0);
    g*=mix(.22,1.,smoothstep(1.2*k,7.*k,ice));
    vec2 hills=vec2(grain(p-q.xy,7.*k).b-grain(p+q.xy,7.*k).b,grain(p-q.yx,7.*k).b-grain(p+q.yx,7.*k).b)*(.13+.6*exp(-ice/(2.6*k)));
    vec3 n=normalize(vec3(-g+hills,1.));
    float a=smoothstep(-.4,.7,ice*px)*smoothstep(.02,.3,thick);
    float deep=smoothstep(1.5*k,15.*k,ice);
    // Through it the letters look nearer and moved.
    vec2 at=p-n.xy*(ice*.5+.5*k);
    vec4 logo=texture(sLogo,(at-uInk.xy)/uInk.zw)*step(uInk.x,at.x)*step(at.x,uInk.x+uInk.z)*(1.-uPlain);
    vec3 metal=logo.rgb*mix(vec3(1.,1.04,1.05),vec3(.46,.74,.8),deep*(1.-wet*.6))*(1.+.35*dot(n.xy,vec2(.7,-.5)));
    // The ice itself is next to nothing: dark where nothing is behind it.
    vec3 c=mix(mix(vec3(.008,.026,.032),vec3(.05,.13,.15),nz.r*nz.r*1.3)*lit,vec3(.085,.215,.245)*lit*(.6+nz.r),uPlain);
    c=mix(c,metal,logo.a);
    float bodyA=mix(mix(.62,.9,deep),1.,logo.a);
    // Light that went in at the right gathers at the far side, just inside the rim.
    float slope=1.-n.z,far=dot(n.xy,vec2(-.846,.533));
    vec3 shine=COLD*smoothstep(.5,.8,far)*smoothstep(1.,.8,far)*(.12+.62*deep)*lit;
    shine+=COLD*pow(slope,3.2)*mix(.3,1.5,smoothstep(-.2,.7,-far))*lit;
    // No surface is so smooth that it mirrors straight lines.
    shine+=hall(normalize(vec3(2.*n.z*n.xy+(nz.rg-.5)*vec2(.4,.5)+(nf.rg-.5)*.1,2.*n.z*n.z-1.)))*mix(.12,1.,smoothstep(1.*k,5.*k,ice))*mix(.75,1.1,lit);
    // Where it is thickest it froze too fast to stay clear: a snow-white heart, deep inside.
    vec2 in_=p-n.xy*ice*.3;
    float heart=smoothstep(11.5*k,16.*k,high(in_)*T+(grain(in_,15.*k).g-.64)*22.*k+(nf.g-.5)*5.*k+(nz.b-.5)*7.*k)*smoothstep(-9.*k,-1.*k,edge(in_));
    float snow=.52+.62*max(dot(n,KEY),0.)+.3*(nf.r-.5);
    c=mix(c,vec3(.8,.93,.96)*snow*lit,heart*.86*(1.-wet*.7));
    bodyA=mix(bodyA,1.,heart);
    // Old breaks in it, thin white planes, and between them the air that was caught.
    float craze=texture(sCraze,vec2((at.x-uCrust.x)/uCrust.z,1.-(at.y-uCrust.y)/uCrust.w)).r*smoothstep(.4,.75,thick);
    shine+=vec3(.86,1.,1.)*craze*(1.-.7*wet)*lit;
    vec4 v0=grain(p*vec2(1.,.72)+hills*9.,13.*k);
    shine+=COLD*(smoothstep(.02,.0,abs(v0.g-.52))*smoothstep(.5,.62,nz.a))*.3*thick*(1.-.6*wet)*logo.a;
    vec2 b=in_/vec2(3.6*k,5.*k),bi=floor(b);
    vec4 br=texture(sNoise,(bi+.5)/128.);
    float bs=length(fract(b)-.5-(br.rg-.5)*.6),bz=mix(.09,.24,br.b*br.b);
    if(br.a>.55)shine+=COLD*(smoothstep(bz+.1,bz,bs)*.42-smoothstep(bz*.7+.05,bz*.4,bs)*.4)*smoothstep(3.*k,6.*k,ice);
    c+=shine;
    float al=a*clamp(bodyA+dot(shine,vec3(.4)),0.,1.);
    res=over(vec4(min(c,vec3(1.))*al,al),res);
  }else{
    // Its shadow on the ground, away from the light.
    float sh_=smoothstep(0.,7.*k,high(p+vec2(5.,-4.)*k))*min(T,1.);
    if(sh_>0.)res=over(vec4(0,0,0,sh_*.6),res);
  }
  // Water standing on the metal where the ice is gone: beads, each with the light in it.
  if(wet>.04&&d0<-.4){
    vec2 b=p/(5.4*k),bi=floor(b);
    vec4 br=texture(sNoise,(bi+vec2(.5,21.5))/128.);
    vec2 bq=fract(b)-.5-(br.rg-.5)*.44;
    float bz=mix(.13,.31,br.b)*smoothstep(.0,.35,wet-br.a*.5);
    float bead=smoothstep(bz,bz-.09,length(bq))*(1.-smoothstep(.25,.6,thick));
    vec2 bn=bq/max(bz,.01);
    vec3 bc=vec3(.3,.5,.55)+COLD*(.6*smoothstep(-.3,1.,bn.y-bn.x*.4)+1.1*exp(-dot(bn-vec2(.35,-.4),bn-vec2(.35,-.4))*14.));
    res=over(vec4(bc,1.)*bead*.72,res);
  }
  // What the crystals keep the light off.
  float s=0.;
  for(int i=0;i<4;i++){float f=1.6+float(i)*1.7;s+=texture(sFrost,vec2((p.x+f*k)/uStage.x,1.-(p.y-f*.72*k)/uStage.y)).a;}
  res=over(vec4(0,0,0,s*.25*.55*smoothstep(-14.*k,3.*k,-d0+4.*k)),res);
  vec4 frost=texture(sFrost,uv)*left_;
  res=over(frost,res);

  // Cracks: white where the light catches the break, dark beside it.
  float crack=mask.g*max(smoothstep(.05,.3,thick)*step(.2,H),smoothstep(.2,.6,frost.a));
  float beside=texture(sMask,uv+vec2(-1.2,-1.)*k/uStage.xy).g*step(.05,thick);
  res=over(vec4(0,0,0,beside*.34*(1.-crack)),res);
  res=over(vec4(vec3(.86,1.,1.)*lit,1.)*crack,res);
  // A broken edge has a face of its own.
  float wall=smoothstep(.08,.3,mask.r)*smoothstep(.62,.36,mask.r)*smoothstep(.15,.5,max(texture(sCold,(p+vec2(5,0))/(uGrid*uCell)).r,cold.r));
  res=over(vec4(COLD*lit,1.)*wall*.75,res);
  // Struck metal: a ring of light runs out over the bare letters.
  if(uRing.w>0.){
    float r=length(p-uRing.xy);
    float run=exp(-pow((r-uRing.z)/(7.*k),2.))*uRing.w*smoothstep(12.*k,34.*k,uRing.z)*(smoothstep(.5,-.5,d0)+.5*exp(-max(d0,0.)/(3.4*k)))*(1.-smoothstep(.2,.7,cold.r*left_));
    res=over(vec4(vec3(.52,.9,.98),1.)*min(run,1.)*.85,res);
  }
  // The hand's own warmth, on wet ice only.
  if(uHand.w>0.){float r=length(p-uHand.xy)/uHand.z;res.rgb+=vec3(1.,.6,.28)*exp(-r*r*2.6)*uHand.w*wet*res.a*.24;}
  o=res;
}`;

/** Plates of broken ice: corner in space, where on the stage it was cut from, its normal, and 0 = face, 1 = broken side. uCut = only mark what is gone. */
export const PLATE_VS = `${HEAD}
layout(location=0) in vec3 aAt;
layout(location=1) in vec2 aFrom;
layout(location=2) in vec4 aFacing;
uniform vec2 uSize;uniform vec3 uShift;
out vec2 vUv;flat out vec4 vFacing;
void main(){
  vUv=vec2(aFrom.x/uSize.x,1.-aFrom.y/uSize.y);vFacing=aFacing;
  vec2 q=(aAt.xy+uShift.xy*(uShift.z+aAt.z))/uSize;
  gl_Position=vec4(q.x*2.-1.,1.-q.y*2.,0,1);
}`;
export const PLATE_FS = `${HEAD}${LIGHT}
in vec2 vUv;flat in vec4 vFacing;
uniform sampler2D sSnap;uniform float uKind;out vec4 o;
void main(){
  if(uKind>1.5){o=vec4(1,0,0,1);return;}
  vec4 c=texture(sSnap,vUv);
  if(uKind>.5){o=vec4(0,0,0,c.a*.3);return;}
  vec3 n=vFacing.xyz;
  if(n.z<0.)n=-n;
  float d=max(dot(n,KEY),0.),g=pow(max(dot(n,HALF),0.),30.);
  if(vFacing.w>.5){float a=smoothstep(.15,.6,c.a);o=vec4((vec3(.1,.22,.24)+COLD*(.25+.85*d)),1.)*a*.94;return;}
  o=vec4(c.rgb*(.45+.95*d)+(COLD*g*.5+vec3(.03,.07,.08))*c.a,min(1.,c.a*1.08));
}`;

/** Small loose things. aAt: x, y, size, turn. aWhat: kind, seed, strength, stretch. */
export const BIT_VS = `${HEAD}
layout(location=0) in vec4 aAt;
layout(location=1) in vec4 aWhat;
uniform vec2 uSize;
out vec2 vAt;flat out vec4 vWhat;flat out float vTurn;flat out float vSize;
void main(){
  vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;
  float s=sin(aAt.w),k=cos(aAt.w);
  vec2 e=c*vec2(aAt.z,aAt.z*max(aWhat.w,.05));
  vec2 q=(aAt.xy+vec2(e.x*k-e.y*s,e.x*s+e.y*k))/uSize;
  vAt=c;vWhat=aWhat;vTurn=aAt.w;vSize=aAt.z;
  gl_Position=vec4(q.x*2.-1.,1.-q.y*2.,0,1);
}`;
export const BIT_FS = `${HEAD}${LIGHT}
in vec2 vAt;flat in vec4 vWhat;flat in float vTurn;flat in float vSize;
uniform sampler2D sNoise;uniform float uPx;uniform float uTime;
out vec4 o;
void main(){
  float kind=vWhat.x,seed=vWhat.y,on=vWhat.z,r=length(vAt),soft=1./(vSize*uPx);
  if(kind<.5){
    // A chip: four broken sides, two faces with a ridge between them.
    float d=-1.;
    for(int i=0;i<4;i++){float a=float(i)*1.571+seed*6.+sin(seed*40.+float(i)*2.1)*.55;d=max(d,dot(vAt,vec2(cos(a),sin(a)))-.5-.32*fract(seed*7.3+float(i)*.37));}
    float a=smoothstep(soft,-soft,d);
    if(a<=0.)discard;
    float side=vAt.x*sin(seed*9.)+vAt.y*cos(seed*9.);
    float face=vTurn*1.7+seed*20.+(side>0.?1.3:0.);
    vec3 n=normalize(vec3(sin(face)*.8,cos(face*1.3)*.7,.62));
    float l=max(dot(n,KEY),0.),g=pow(max(dot(n,HALF),0.),16.);
    vec3 c=vec3(.04,.1,.12)+COLD*(.05+.62*l+g*.9)+COLD*smoothstep(-.22,0.,d)*.3;
    float al=a*on*(.62+.36*max(l,g));
    o=vec4(c*al,al);
  }else if(kind<1.5){
    float a=pow(max(1.-r,0.),1.7)*on;o=vec4(vec3(.72,.94,.96)*a,a*.9);
  }else if(kind<2.5){
    float a=smoothstep(1.+soft,1.-soft,r)*on;
    vec2 q=vAt;float c=exp(-dot(q-vec2(.32,-.42),q-vec2(.32,-.42))*16.)*1.2+.6*smoothstep(.35,1.,r)*smoothstep(-.4,.8,q.y-q.x*.3);
    o=vec4((vec3(.03,.075,.085)+COLD*c)*a,a*clamp(.45+c,0.,1.));
  }else if(kind<3.5){
    // A curl shaved off: an open ring, lit on its outside, rolled up at one end.
    float a=atan(vAt.y,vAt.x)/6.283+.5,rr=.82-.34*a;
    float d=abs(r-rr)-.17*sin(a*3.1416);
    float m=smoothstep(soft*1.5,-soft,d)*smoothstep(.02,.1,a)*smoothstep(1.,.93,a)*on;
    float l=.35+.65*max(0.,dot(vec2(cos(a*6.283+3.1416+vTurn),sin(a*6.283+3.1416+vTurn)),KEY.xy));
    o=vec4((vec3(.06,.14,.16)+COLD*l)*m,m*.92);
  }else if(kind<4.5){
    // Diamond dust: a plate that flashes when it turns through the light.
    float f=pow(max(0.,sin(uTime*(2.+seed*3.)+seed*60.)),14.);
    float a=(exp(-r*r*22.)*(.25+1.3*f)+exp(-r*r*4.)*.34*f)*on;
    o=vec4(mix(vec3(.72,.96,1.),vec3(1.,.9,.7),step(.8,seed))*a,a*.6);
  }else{
    // Cold breath: ragged, slow, never a round puff.
    vec2 q=vAt*.028+vec2(seed*3.1,seed*7.7);
    float n=texture(sNoise,q+vec2(uTime*.004,-uTime*.006)).r*.6+texture(sNoise,q*2.3-vec2(uTime*.005,uTime*.004)).g*.4;
    n=n*.75+.25*texture(sNoise,q*5.1+vec2(0,-uTime*.012)).b;
    float a=smoothstep(1.,.1,r+(n-.5)*.9)*smoothstep(.28,.8,n)*on;
    o=vec4(vec3(.42,.6,.62)*a,a*.85);
  }
}`;
