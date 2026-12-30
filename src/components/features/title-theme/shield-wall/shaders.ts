/** Bronze: hammered, dented, dusty; the red title painted on the first one; arrows; and the sun behind the wall. */
import { FRAG, VERT } from "../ring-mail/gl";

/** As many as there are at most; where there are fewer, the first ones are nothing at all. */
export const MOST_SHIELDS = 8;

/** Hammer marks and pits, one tile: slope x, y, how deep, how bare. */
export const HAMMER_FRAG = `${FRAG}
float pits(vec2 p,out float bare){
  float h=0.;bare=1.;
  for(int o=ZERO;o<2;o++){
    float n=o==0?9.:21.;vec2 q=p*n,i=floor(q);
    for(int k=ZERO;k<9;k++){
      vec2 c=i+vec2(float(k%3)-1.,float(k/3)-1.),m=mod(c,n);
      float a=hash(m+float(o)*31.),b=hash(m+57.),e=hash(m+91.);
      vec2 d=q-c-.5-(vec2(a,b)-.5)*.8;
      float r=mix(.2,.62,e*e),t=length(d*vec2(1.,mix(.8,1.25,b)))/r;
      float dent=exp(-t*t*2.2)*step(.3,a);
      h-=dent*r*(o==0?1.:.5);
      h+=exp(-(t-1.25)*(t-1.25)*9.)*r*.16*step(.3,a);
      bare*=1.-dent*.8;
    }
  }
  return h;
}
void main(){vec2 p=gl_FragCoord.xy/512.;p.y=1.-p.y;float b,x;float h=pits(p,b);
  float e=1./512.;vec2 s=vec2(pits(p+vec2(e,0.),x)-pits(p-vec2(e,0.),x),pits(p+vec2(0.,e),x)-pits(p-vec2(0.,e),x))/(2.*e*26.);
  outColor=vec4(clamp(s*.5+.5,0.,1.),clamp(1.+h*1.1,0.,1.),b);}`;

/** How a shield is formed from its middle (0) to its edge (1): the slope of its face. */
export const PROFILE = `
float slopeOf(float r){
  float dome=-.62*pow(clamp(r/.85,0.,1.),1.5);
  float s=mix(dome,.75,smoothstep(.845,.862,r)*(1.-smoothstep(.872,.888,r)));
  s=mix(s,-.1,smoothstep(.876,.892,r));
  s=mix(s,.5,smoothstep(.945,.955,r)*(1.-smoothstep(.96,.968,r)));
  return mix(s,-1.5,smoothstep(.976,1.,r));
}`;

export const SHIELD_VERT = `${VERT}
layout(location=0) in vec3 aDisc; // x, y in radii, height in radii
uniform vec4 uAt;   // middle x, y, radius, lift towards us
uniform mat3 uTurn;
out vec2 vQ; out vec2 vP; out float vZ;
void main(){vec3 p=uTurn*aDisc*uAt.z;vQ=aDisc.xy;vZ=p.z;vP=uAt.xy+p.xy;gl_Position=screen(vec3(uAt.xy+p.xy,p.z+uAt.w),1./600.);}`.replace("uniform mat3 uTurn;", "uniform vec3 uTurnA,uTurnB,uTurnC;").replace("uTurn*aDisc", "mat3(uTurnA,uTurnB,uTurnC)*aDisc");

export const SHIELD_FRAG = `${FRAG}
${PROFILE}
uniform sampler2D uHammer;
uniform vec3 uTurnA,uTurnB,uTurnC;
uniform vec4 uAll[${MOST_SHIELDS}]; // x, y, radius, how far behind the wall
uniform vec4 uOne;   // number, seed, 1 = carries the title, dust
uniform vec4 uHome;  // where its middle stands at rest, radius, how large the hammer marks are
uniform vec4 uSky;   // dark of the arrows, sun behind, sun in front, right edge of the wall
in vec2 vQ; in vec2 vP; in float vZ;
void main(){
  float r=length(vQ);vec2 dir=vQ/max(r,1e-3);
  float R=uHome.z,seed=uOne.y;
  vec2 q=vQ*R; // on its face, css px
  float cs=cos(seed),sn=sin(seed);vec2 turned=vec2(cs*q.x-sn*q.y,sn*q.x+cs*q.y);
  vec4 big=relief(turned+seed*37.,520.),mid=relief(turned*1.0+seed*91.,190.),fine=relief(q+seed*13.,64.);
  vec4 pit=texture(uHammer,(turned+seed*53.)/(236.*uHome.w)),small=texture(uHammer,(turned.yx-seed*29.)/(131.*uHome.w));
  // Beaten hard towards the rim and in some places, worn smooth where hands and blows were.
  float field_=1.-smoothstep(.85,.868,r);
  float beaten=clamp(smoothstep(.42,.84,r)*.85+smoothstep(.1,.6,big.x)*.7+.05,.03,1.)*field_+smoothstep(.88,.9,r)*.3;
  vec2 dents=((pit.xy-.5)*1.25+(small.xy-.5)*.9)*beaten*2.;
  // Two old blows.
  for(int i=ZERO;i<3;i++){float a=hash(vec2(seed,float(i)))*6.283,l=.3+.42*hash(vec2(float(i)+4.,seed));vec2 d=vQ-vec2(cos(a),sin(a))*l;
    float w=.045+.07*hash(vec2(seed+2.,float(i)));float g=exp(-dot(d,d)/(w*w));dents+=d/w*g*.62*(uOne.z>.5?.5:1.);}
  float slope=slopeOf(r);
  // A plain raised ring on every second one: our own mark.
  float ring=(1.-uOne.z)*step(.5,fract(seed*.31));
  slope+=ring*(smoothstep(.4,.42,r)*(1.-smoothstep(.43,.45,r))-smoothstep(.5,.52,r)*(1.-smoothstep(.53,.55,r)))*.9;
  vec3 local=normalize(vec3(-dir*slope+dents+big.yz*9.+mid.yz*1.6+fine.yz*.35,1.));
  vec3 n=normalize(mat3(uTurnA,uTurnB,uTurnC)*local);
  float cave=mix(1.,min(smoothstep(.35,.95,pit.z),smoothstep(.3,.95,small.z)),beaten)*mix(.3,1.,smoothstep(.0,.02,abs(r-.868)));
  float worn=clamp(.78+big.x*.3+mid.x*.12-(1.-cave)*.55-smoothstep(.62,.86,r)*.3-smoothstep(.86,.9,r)*(1.-smoothstep(.95,.97,r))*.16,0.,1.);
  // Bronze: bare gold where it is worn, brown and nearly black in the pits.
  vec3 base=mix(vec3(.085,.05,.024),vec3(.74,.55,.31),worn*worn);
  base=mix(base,vec3(.2,.21,.16),smoothstep(.2,.7,big.x*.9-mid.x*.3)*.3);
  float scratch=smoothstep(.93,.985,noise(vec2(dot(turned,vec2(.31,.95))*.55,dot(turned,vec2(-.95,.31))*.011)+seed))*smoothstep(.1,.5,big.x+.3);
  base=mix(base,vec3(.85,.66,.4),scratch*.5);
  // Light: the white sky above and before us, as on the shields in the picture.
  vec3 sun=normalize(vec3(.3,-.72,.62)),h=normalize(sun+vec3(0.,0.,1.));
  vec3 refl=vec3(2.*n.z*n.xy,2.*n.z*n.z-1.);
  float up=smoothstep(.55,-.75,refl.y);
  vec3 sky=mix(vec3(.022,.016,.011),vec3(1.05,.98,.86),up*up)*mix(.4,1.15,noise(refl.xy*2.2+seed));
  vec3 room=roomOf(refl,4.5)*.8+sky*.72;
  float d=max(0.,dot(n,sun));
  float gloss=mix(10.,34.,worn);
  vec3 c=base*(vec3(1.,.95,.86)*(.05+.62*d*d)+room*1.25)+vec3(1.,.9,.74)*pow(max(0.,dot(n,h)),gloss)*worn*.55;
  // Dust of the road on what looks up.
  float dust=smoothstep(.1,.9,-n.y*.8+mid.x*.3+big.x*.5-.05)*uOne.w;
  c=mix(c,vec3(.46,.39,.3)*(.1+.75*d),dust*.2);
  c*=mix(.3,1.,cave);
  // The title: blood-red paint by hand on the first one, thin on the crowns of the hammer marks.
  if(uOne.z>.5){
    vec2 at=uHome.xy+q;
    vec4 logo=logoAt(at);
    float chips=smoothstep(.62,.2,small.w)*0.+smoothstep(.36,.62,fine.x*.6+mid.x*.5-.05)*.5*smoothstep(-.5,-5.,inkAt(at));
    float a=logo.a*(1.-chips*.55);
    vec3 red=mix(vec3(.62,.012,.008),vec3(.4,.004,.004),smoothstep(-.4,.5,mid.x));
    float halo=smoothstep(46.,-2.,inkAt(at));
    c*=mix(1.,.42,halo);
    vec3 wet=red*(.62+1.05*d)+vec3(1.,.85,.75)*pow(max(0.,dot(normalize(n+vec3(0.,0.,.6)),h)),60.)*.12;
    c=mix(c,wet*mix(.75,1.05,cave),a);
  }
  // The lower half looks to the ground.
  float low=smoothstep(-.35,1.05,vQ.y+n.y*.35);
  c*=mix(1.12,.2,low);
  // Shade of those that stand before it.
  float shade=1.;
  for(int i=ZERO;i<${MOST_SHIELDS};i++){if(float(i)<=uOne.x)continue;vec4 o=uAll[i];float e=length(vP-o.xy-vec2(-3.,15.)*(o.z/215.))-o.z*1.005;shade*=mix(.13,1.,smoothstep(-6.,54.*(o.z/215.),e));}
  c*=mix(1.,.34,uAll[int(uOne.x)].w);
  c*=shade*mix(.5,1.,smoothstep(1.,.985,r)*.5+.5);
  // The cloud of arrows, the sun after it.
  float streak=noise(vec2(vP.x*.03+uTime*9.,vP.y*.008-uTime*5.));
  float title=uOne.z*logoAt(uHome.xy+q).a;
  c*=mix(1.,mix(.1,.3,streak)+title*.5,uSky.x);
  float edge=smoothstep(.93,1.,r);
  c+=vec3(1.,.72,.38)*uSky.y*edge*1.5*(.4+.6*max(0.,-vQ.y+.4));
  c*=1.+uSky.z*.55;
  vec2 rm=roomAt(vP);
  float calm=smoothstep(mix(0.,6.,uPhone),mix(150.,92.,uPhone),rm.x);
  c*=mix(mix(.15,.07,uPhone),1.,calm*calm*(3.-2.*calm));
  outColor=show(c,1.);
}`;

/** What lies behind the wall: night of the shade, or the sun when it opens; the wall's shadow on the still. */
export const BEHIND_VERT = `${VERT}
out vec2 vP;
void main(){vec2 u=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));vP=uArea.xy+u*uArea.zw;gl_Position=vec4(u.x*2.-1.,1.-u.y*2.,0.,1.);}`;
export const BEHIND_FRAG = `${FRAG}
uniform vec4 uAll[${MOST_SHIELDS}];
uniform vec4 uSky;
uniform float uLow; // from here down, when the wall keeps below the faces; else 0
in vec2 vP;
void main(){
  vec2 rm=roomAt(vP);
  float shade=0.,inner=0.;
  for(int i=ZERO;i<${MOST_SHIELDS};i++){vec4 o=uAll[i];float e=length(vP-o.xy-vec2(9.,16.)*(o.z/215.))-o.z;shade=max(shade,smoothstep(58.*(o.z/215.),-8.,e));}
  float side=1.-smoothstep(uSky.w-170.,uSky.w-10.,vP.x);
  float a=max(shade*.8,side*.96*step(uLow,.5))*smoothstep(-2.,26.,rm.y);
  vec4 first=uAll[${MOST_SHIELDS - 1}];
  vec2 d=vP-first.xy+vec2(0.,first.z*.25);float l=length(d),w=atan(d.y,d.x);
  float rays=.35+.75*smoothstep(.25,.8,noise(vec2(w*4.,uTime*.3)))+.5*smoothstep(.4,.9,noise(vec2(w*11.+4.,-uTime*.4)));
  float glow=exp(-max(0.,l-first.z*.9)/(first.z*.55))*rays;
  vec3 sun=mix(vec3(.9,.3,.05),vec3(1.,.72,.38),clamp(glow*1.1,0.,1.))*glow*uSky.y*1.05;
  float calm=smoothstep(-10.,190.,rm.x);
  sun*=mix(.05,1.,calm)*(1.-smoothstep(uSky.w-60.,uSky.w+130.,vP.x)*.9);
  vec3 c=vec3(.006,.004,.003)+sun;
  float lit_=clamp(max(sun.r,max(sun.g,sun.b))*1.4,0.,1.)*step(.001,uSky.y);
  float streak=smoothstep(.35,.75,noise(vec2(vP.x*.02+vP.y*.012-uTime*7.,vP.y*.006-vP.x*.004)));
  
  float under=uPhone>.5?smoothstep(uStillAt.y+uStillAt.w*.5,uStillAt.y+uStillAt.w*.85,vP.y):uLow>.5?smoothstep(uLow-30.,uLow+60.,vP.y):1.;
  a*=under;lit_*=under;
  // The shade of the arrows runs over the whole picture.
  a=max(a,uSky.x*mix(.74,.5,streak)*(1.-uPhone));
  outColor=show(c,max(a,lit_*smoothstep(-2.,26.,rm.y)));
}`;

export const ARROW_VERT = `${VERT}
layout(location=0) in vec4 aFrom; // x, y at the metal, x, y at its end (on the screen)
layout(location=1) in vec4 aMore; // half width at both ends, 0 arrow 1 its shadow 2 in flight, how much
out vec2 vU; flat out vec2 vKind; flat out float vLong;
void main(){float u=float(gl_VertexID>>1),v=float(gl_VertexID&1)*2.-1.;
  vec2 d=aFrom.zw-aFrom.xy;float l=max(1.,length(d));vec2 n=vec2(-d.y,d.x)/l;
  float w=mix(aMore.x,aMore.y,u)*7.;vU=vec2(u,v*7.);vKind=aMore.zw;vLong=l;
  vec2 p=aFrom.xy+d*u+n*v*w;vec2 c=(p-uArea.xy)/uArea.zw*2.-1.;gl_Position=vec4(c.x,-c.y,0.,1.);}`;
export const ARROW_FRAG = `${FRAG}
in vec2 vU; flat in vec2 vKind; flat in float vLong;
void main(){
  float u=vU.x,v=vU.y,aa=fwidth(v)+1e-3;
  float shaft=smoothstep(1.+aa,1.-aa*.2,abs(v));
  // Three dark vanes near the end, torn a little.
  float t=(u-.74)/.2;float vane=step(0.,t)*step(t,1.)*smoothstep(0.,.32,t)*5.4*(1.-.18*smoothstep(.7,1.,t));
  float tear=noise(vec2(u*90.,sign(v)*3.))*1.3;
  float feather=smoothstep(vane-tear*step(.1,t)+aa,vane-tear*step(.1,t)-aa,abs(v))*step(0.,t)*step(t,1.);
  if(vKind.x>1.5){float s=smoothstep(3.,0.,abs(v))*smoothstep(0.,.25,u)*smoothstep(1.,.5,u);outColor=show(vec3(.02,.013,.008),s*.75*vKind.y);return;}
  if(vKind.x>.5){float s=smoothstep(2.6,.2,abs(v))*.75+smoothstep(vane+1.5,vane-1.,abs(v))*step(0.,t)*step(t,1.)*.5;outColor=show(vec3(.004,.003,.002),clamp(s,0.,.8)*smoothstep(1.02,.55,u)*vKind.y);return;}
  float round_=sqrt(max(0.,1.-v*v));
  float grain=noise(vec2(u*vLong*.05,v*3.));
  vec3 wood=mix(vec3(.2,.115,.055),vec3(.4,.25,.13),grain)*(.22+1.25*max(0.,round_*.5-v*.6))+vec3(1.,.9,.75)*pow(max(0.,1.-abs(v+.45)),6.)*.12;
  vec3 plume=vec3(.17,.135,.105)*(.4+1.3*noise(vec2(u*vLong*.9-abs(v)*1.6,3.)))*(v<0.?1.6:.8);
  vec3 c=mix(plume,wood,shaft);
  // Cord behind the vanes; a dark hole with a bright burr where it went in.
  c*=mix(.45,1.,smoothstep(.0,.012,abs(u-.725)));
  c*=mix(.12,1.,smoothstep(0.,.07,u));
  outColor=show(c,max(shaft,feather)*vKind.y);
}`;

/** The title as it stands on the page, where no shield carries it. */
export const LOGO_FRAG = `${FRAG}
in vec2 vP;
void main(){vec4 logo=logoAt(vP);float dark=smoothstep(22.,-2.,inkAt(vP-vec2(2.,4.)))*.55;outColor=show(logo.rgb*.9,max(logo.a,dark));}`;
