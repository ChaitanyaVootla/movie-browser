/** Fronds with every leaflet, needles, spores, and the light of the fast thing. */
import { COMMON } from "./trees.glsl";

/** Leaflets on each side of a frond. */
const PAIRS = 27;
const JOINTS = 6;
const CURVE = 14;
export const FROND = { parts: PAIRS * 2 + 1, points: (JOINTS + 1) * 2 };

export const FROND_VERT = `${COMMON}
layout(location=0) in vec4 aRoot; // x, y, how long, yaw
layout(location=1) in vec4 aCurve; // lean, curl, coil, bend
layout(location=2) in vec4 aLook; // how far back, seed, kind, -
out vec2 vU; out vec2 vP; out vec3 vN; flat out vec4 vLook; flat out vec3 vLeaf;
vec3 turned(vec3 v,float a){float c=cos(a),s=sin(a);return vec3(v.x*c+v.y*s,-v.x*s+v.y*c,v.z);}
void main(){
  int part=gl_InstanceID%${FROND.parts}; float seed=aLook.y,kind=aLook.z,L=aRoot.z,i=float(gl_VertexID>>1)/${JOINTS}.,side=float(gl_VertexID&1)*2.-1.;
  bool stem=part==0; float pair=float((part-1)>>1),way=float((part-1)&1)*2.-1.,h=hash(vec2(float(part),seed*371.)),h2=hash(vec2(float(part)+.5,seed*173.));
  float s=stem?i:.075+.925*pow((pair+.5+.28*way+.3*(h-.5))/${PAIRS}.,.94); vec3 flat_=vec3(cos(aRoot.w),0.,sin(aRoot.w)),pos=vec3(0.),T=vec3(0.,1.,0.),B=vec3(-flat_.z,0.,flat_.x);
  float turn=(seed-.5)*.5; B=normalize(B+vec3(0.,turn,0.));
  for(int q=ZERO;q<${CURVE};q++){
    float a=float(q)/${CURVE}.,b=min(s,(float(q)+1.)/${CURVE}.); if(a>=s) break; float u=(a+b)*.5;
    float ang=aCurve.x+aCurve.y*u*(.55+.75*u)+aCurve.z*u*u*u*u; T=turned(flat_*sin(ang)+vec3(0.,cos(ang),0.),aCurve.w*(.22+.95*u)); pos+=T*L*(b-a);
  }
  B=turned(B,aCurve.w*(.22+.95*s)); vec3 N=normalize(cross(T,B)),at=pos,n; float w;
  if(stem){ w=(L*.0085*(1.-.75*s)+.35*uLand.w)*(kind>1.5?1.25:1.); at+=normalize(vec3(-T.y,T.x,0.)+1e-4)*side*w; n=normalize(vec3(-T.y,T.x,0.)*side*.7+vec3(0.,0.,.8)); vLeaf=vec3(0.,1.,h); }
  else {
    float grow=1.-.75*smoothstep(1.5,8.,aCurve.z)*smoothstep(.2,.8,s),young=.70+.30*h,len,thin;
    if(kind<.5){ len=.185*L*smoothstep(.0,.20,s)*pow(1.-s,.52)*1.12; thin=.0150*L*(.55+.45*pow(1.-s,.4)); }
    else if(kind<1.5){ len=.330*L*smoothstep(-.02,.30,s)*pow(1.-s,.86)*1.10; thin=.0265*L*(.35+.65*pow(1.-s,.6)); }
    else { len=.200*L*smoothstep(-.1,.2,s)*pow(1.02-s,.55); thin=.026*L; }
    len*=grow*young; float fwd=(kind>1.5?.75:.28)+.55*s+.16*(h2-.5); vec3 D=normalize(way*B*cos(fwd)+T*sin(fwd)+N*(.22-.35*h)); 
    float drop=(.16+.30*h2)*(kind>1.5?1.6:1.); at+=D*len*i; at.y-=len*drop*i*i; D=normalize(D-vec3(0.,2.*drop*i,0.));
    vec3 W=normalize(T-D*dot(T,D)); float tw=way*(.25+.55*(h-.3)); W=normalize(W*cos(tw)+N*sin(tw)); w=thin; at+=W*side*w; n=normalize(cross(D,W)); vLeaf=vec3(1.,len,h);
  }
  if(n.z<0.) n=-n; vec2 px=aRoot.xy+vec2(at.x,-at.y)*(1.+at.z/950.)+vec2(0.,at.z*.30);
  vU=vec2(side,stem?s:i); vP=px; vN=n; vLook=vec4(aLook.x,seed,kind,s); vec2 c=(px-uArea.xy)/uArea.zw*2.-1.; gl_Position=vec4(c.x,-c.y,0.,1.);
}`;
export const FROND_FRAG = `${COMMON}
uniform sampler2D uAir; uniform vec4 uHead; in vec2 vU; in vec2 vP; in vec3 vN; flat in vec4 vLook; flat in vec3 vLeaf; out vec4 outColor;
void main(){
  float v=vU.y,a=abs(vU.x),kind=vLook.z,back=vLook.x,h=vLeaf.z,al=1.,vein=0.,edge=0.,K=uLand.w; vec3 n=normalize(vN);
  if(vLeaf.x>.5){
    float cut;
    if(kind<.5){ cut=pow(max(1.-v,0.),.42)*smoothstep(-.03,.07,v)*(.90+.10*sin(v*60.+a*3.)); vein=.5+.5*sin((v*1.-a*.10)*95.); edge=smoothstep(.12,.0,a); }
    else if(kind<1.5){ float x=(v-a*.055)*10.5,l=pow(abs(sin(3.14159*x)),.55); cut=pow(max(1.-v,0.),.62)*(.26+.80*l*smoothstep(.0,.06,v)); vein=smoothstep(.30,.0,abs(fract(x)-.5)); edge=smoothstep(.13,.0,a); n=normalize(n+vec3(.0,.55*(fract(x)-.5),0.)); }
    else { float x=v*15.-a*2.6; cut=(1.-.55*v)*smoothstep(.0,.05,v); float line=abs(fract(x)-.5); al=max(smoothstep(.40,.20,line)*step(a,cut),smoothstep(.22,.10,a)); n=normalize(n+vec3(0.,line-.25,0.)); }
    float w=fwidth(a)+.01; al*=1.-smoothstep(cut-w,cut+w*.4,a);
  }
  if(al<.02) discard;
  vec2 air=textureLod(uAir,vec2(vP.x-uArea.x,uArea.w-vP.y+uArea.y)/uArea.zw,0.).rg;
  // The light comes from behind: leaves glow where it goes through, shine where it slides along.
  vec3 L=normalize(vec3(.46,.62,-.56)); float t=dot(n,L),thru=max(0.,-t),on=max(0.,t); float s=vLook.w,own=fract(vLook.y*7.3+h*.4);
  vec3 leaf=mix(vec3(.030,.070,.018),vec3(.060,.090,.020),own),glow=mix(vec3(.12,.36,.060),vec3(.32,.46,.075),own*.8+.2*h);
  if(kind>1.5){ leaf=vec3(.020,.042,.018); glow=vec3(.060,.105,.030); }
  float dry=step(.965,fract(vLook.y*31.)); leaf=mix(leaf,vec3(.085,.060,.024),dry); glow=mix(glow,vec3(.34,.24,.08),dry);
  float deep=mix(.22,1.,smoothstep(.0,.55,s))*mix(1.,.72+.5*air.y,.8),lit=.62+1.9*air.x*(1.+uSun.z)+.35*uSun.z;
  vec3 c=leaf*vec3(.40,.52,.42)*(.55+.45*n.y)*deep+glow*SUNNY*thru*2.1*lit*deep*(1.-.30*vein)*(1.-.55*edge)+leaf*SUNNY*on*1.7*lit*deep;
  c+=SUNNY*vec3(.75,1.,.8)*pow(max(0.,dot(reflect(-normalize(vec3(.35,.72,.60)),n),vec3(0.,0.,1.))),12.)*.085*deep*(1.-dry)*lit;
  if(vLeaf.x<.5) c=mix(vec3(.060,.045,.020),vec3(.060,.115,.030),s)*(SUNNY*(.35+.9*max(0.,vU.x))*lit*deep+.10);
  c*=mix(mix(.50,.95,smoothstep(.0,.35,back)),1.12,smoothstep(.35,.8,back));
  c=mix(c,mistAt(vP)*(1.+.5*air.x),back*.46*(kind>1.5?1.15:1.));
  if(uHead.w>.001){ vec2 q=(uHead.xy-vP)/K; c+=glow*SUNNY*uHead.w*3.4*exp(-dot(q,q)/16000.)*smoothstep(5.,1.8,uHead.z); }
  float still=smoothstep(uLand.y+4.,uLand.y-40.*K,vP.x),room=smoothstep(2.,22.,textureLod(uRoom,vP/uSize,0.).g); al*=mix(still,1.,uPhone)*room;
  outColor=vec4(screen(c*hush(vP)*foot(vP))*al,al);
}`;

/** x, y, size, turn; kind, seed, life, speed. */
export const BIT_VERT = `${COMMON}
layout(location=0) in vec4 aAt; layout(location=1) in vec4 aHow; out vec2 vQ; out vec2 vP; flat out vec4 vH;
void main(){vec2 q=vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.-1.;vQ=q; vec2 o=q*aAt.z; if(aHow.x<.5) o*=vec2(1.,.13); else if(aHow.x>1.5) o*=vec2(.9,.55*abs(cos(aAt.w*1.7))+.1); else o*=2.6;
  float c=cos(aAt.w),s=sin(aAt.w); vP=aAt.xy+vec2(o.x*c-o.y*s,o.x*s+o.y*c); vH=aHow; vec2 at=(vP-uArea.xy)/uArea.zw*2.-1.; gl_Position=vec4(at.x,-at.y,0.,1.);}`;
export const BIT_FRAG = `${COMMON}
uniform sampler2D uAir; in vec2 vQ; in vec2 vP; flat in vec4 vH; out vec4 outColor;
void main(){
  vec2 air=textureLod(uAir,vec2(vP.x-uArea.x,uArea.w-vP.y+uArea.y)/uArea.zw,0.).rg; float r=length(vQ),al; vec3 c;
  if(vH.x<.5){ al=smoothstep(1.,.7,abs(vQ.x))*smoothstep(1.,.3,abs(vQ.y)); c=mix(vec3(.15,.11,.035),vec3(.10,.16,.04),vH.y)*(1.+2.2*air.x); }
  else if(vH.x>1.5){ al=smoothstep(1.,.8,r); c=vec3(.24,.15,.045)*(1.+2.*air.x); }
  else { al=exp(-r*r*4.5)*(.16+1.15*air.x*(1.+uSun.z))*(.5+.5*vH.y); c=SUNNY*1.15; }
  al*=min(1.,vH.z*2.)*mix(smoothstep(uLand.y,uLand.y-50.,vP.x),1.,uPhone)*smoothstep(0.,16.,textureLod(uRoom,vP/uSize,0.).g); outColor=vec4(screen(c*mix(.5,1.,hush(vP)))*al,vH.x>.5&&vH.x<1.5?al*.35:al);
}`;

/** A strip along its way; points come from the page: x, y, how far, how bright. */
export const STREAK_VERT = `${COMMON}
layout(location=0) in vec4 aAt; layout(location=1) in vec2 aSide; out vec2 vP; out float vS; flat out float vB; out vec2 vW;
void main(){ vP=aAt.xy+aSide; vS=float(gl_VertexID&1)*2.-1.; vW=aAt.zw; vB=0.; vec2 at=(vP-uArea.xy)/uArea.zw*2.-1.; gl_Position=vec4(at.x,-at.y,0.,1.); }`;
export const STREAK_FRAG = `${COMMON}
uniform sampler2D uLit; in vec2 vP; in float vS; in vec2 vW; out vec4 outColor;
void main(){
  float d=textureLod(uLit,vec2(vP.x-uArea.x,uArea.w-vP.y+uArea.y)/uArea.zw,0.).a,free=step(vW.x,d+.25),a=abs(vS); if(vP.x>uLand.x+30.*uLand.w&&uPhone<.5) free=1.;
  free*=1.-logoAt(vP,0.).a; float core=exp(-a*a*70.),glow=exp(-a*a*8.)*.30+.09*(1.-a)*(1.-a); vec3 c=mix(vec3(1.,.72,.34),vec3(1.,.98,.88),core)*(core*1.5+glow)*vW.y*mix(1.,.55,smoothstep(3.,10.,vW.x));
  c*=hush(vP)*free*mix(smoothstep(uLand.y,uLand.y-60.,vP.x),1.,uPhone)*smoothstep(0.,20.,textureLod(uRoom,vP/uSize,0.).g); c=screen(c); outColor=vec4(c,max(c.r,max(c.g,c.b))*.6);
}`;
