/** White card, its checked lining, thin pleated papers, satin, a little ball, the bench, threads and crumbs. */
import { HEAD, NOISE, PARK, SHADE, SHOW } from "./glsl";

/** `aStuff` of the box and its lid. */
export const CARD = { wall: 0, lining: 1, floor: 2, lid: 3, under: 4, band: 5, bow: 6, ball: 7 } as const;

const IN = `in vec3 vAt;in vec3 vOut;in vec2 vOwn;in vec3 vLocal;in vec3 vTx;in vec3 vTy;flat in float vStuff;out vec4 o;`;
/** The narrow woven check of the lining, as a tint. */
const SATIN = `vec3(.075,.23,.52)`;

export const PAPER_FRAGMENT = `${HEAD}
${IN}uniform float uWhat;
${NOISE}${SHOW}${PARK}${SHADE}
void main(){
  vec3 V=normalize(EYE-vAt),n=normalize(vOut);
  float face=dot(n,V);if(face<0.)n=-n;
  vec3 plain=n;mat3 M=mat3(vTx,vTy,cross(vTx,vTy));vec3 L=vLocal;
  vec3 tint=vec3(.76,.74,.695);float rough=.55,spec=.04,thin=0.,ao=1.;vec3 col;
  int k=int(vStuff+.01);
  vec3 key=SUN*2.7;
  if(uWhat>1.5){
    // Glassine: light comes through it, the folds shade each other.
    float fold=vOwn.x,v=vOwn.y;
    float valley=.5+.5*cos(fold*6.2832);
    tint=mix(vec3(.94,.83,.64),vec3(.84,.68,.46),.45*noise(vec2(fold*3.,v*9.)));
    thin=1.15;rough=.42;
    ao=mix(.42,1.,v)*mix(.62,1.,face<0.?1.-valley*.75:.35+valley*.65);
    n=normalize(n+M*(vec3(noise(L.xz*40.),noise(L.xz*40.+9.),noise(L.zx*40.+3.))-.5)*.22);
    tint*=1.+.12*S(.93,1.,v);
    // Chocolate leaves its colour in there.
    tint=mix(tint,vec3(.46,.23,.11),.45*S(.6,.0,v));
  }else if(k<=4){
    // Card pressed like linen.
    vec2 q=abs(plain.y)>.7?L.xz:abs(dot(plain,vTx))>.7?L.zy:L.xy;
    vec2 w=q*vec2(34.,34.);float px=length(fwidth(w));
    vec2 weave=vec2(cos(w.x*6.2832)*(.6+.4*sin(floor(w.y)*3.1416)),cos(w.y*6.2832)*(.6+.4*cos(floor(w.x)*3.1416)))*S(.75,.2,px);
    vec3 side=abs(plain.y)>.7?vec3(1,0,0):abs(dot(plain,vTx))>.7?vec3(0,0,1):vec3(1,0,0),up=abs(plain.y)>.7?vec3(0,0,1):vec3(0,1,0);
    n=normalize(n+M*(side*weave.x+up*weave.y)*.075);
    tint*=.97+.05*noise(q*6.);
    if(k==1||k==2){
      // The lining: a fine woven check, pale blue on white.
      vec2 c=q*7.;vec2 d=abs(fract(c)-.5);vec2 aa=fwidth(c)+.02;
      vec2 on=S(vec2(.25)+aa,vec2(.25)-aa,d);
      tint=mix(tint,vec3(.44,.60,.80),(on.x+on.y)*.42);
    }
    if(k==0){float line=S(.012,.006,abs(L.y-.12))+S(.012,.006,abs(L.y-.16)*2.);tint=mix(tint,${SATIN},min(1.,line)*.85);}
    if(k==4)tint*=.92;
  }else if(k==7){
    tint=vec3(.90,.89,.85);rough=.38;thin=.15;
    float seam=S(.012,.004,abs(L.y));tint*=1.-.12*seam;
  }else{
    // Satin: the weave runs along, so light lies across it.
    float u=vOwn.x-.5;
    tint=${SATIN}*(.92+.16*noise(vec2(vOwn.x*60.,vOwn.y*3.)));
    float edge=S(.43,.465,abs(u));
    tint*=1.-.28*edge*(1.-S(.465,.48,abs(u)));
    spec=.09;rough=.34;thin=.75;
  }
  float s=lit(vAt,plain,k>4&&uWhat<1.5?3.5:5.5),near=covered(vAt,plain,-1);
  float down=deep(vAt);
  if(uWhat<1.5&&(k==0||k==3))down=1.;
  if(uWhat<1.5&&k==3)near=mix(near,1.,.5);
  ao*=near*down;
  float nl=dot(n,LAMP);
  vec3 R=reflect(-V,n),H=normalize(V+LAMP);
  float fr=pow(1.-max(0.,dot(n,V)),5.);
  col=tint*(around(n)*(.15+.85*ao)+key*s*max(0.,nl)*.86);
  col+=tint*thin*(key*(.25+.75*s)*max(0.,-nl)*.55+vec3(.16,.15,.13))*(.35+.65*ao);
  float F=spec+(1.-spec)*fr*(1.-rough)*.7;
  if(uWhat<1.5&&(k==5||k==6)){
    // The threads run along the band, so the light lies across it.
    vec3 T=normalize(dFdx(vAt)*dFdy(vOwn.x)-dFdy(vAt)*dFdx(vOwn.x)+1e-6);
    float th=dot(T,H),sh=sqrt(max(0.,1.-th*th));
    col+=(tint*1.6+.10)*(pow(sh,26.)*key*s*max(0.,nl+.25)*.34);
    col+=(tint*1.3+.05)*park(R,.42)*.30*(.3+.7*ao);
  }else{
    col+=F*park(R,rough)*ao+key*s*ggx(max(0.,dot(n,H)),rough*rough)*spec*.5*max(0.,nl);
  }
  o=vec4(show(col),1.);
}`;

/**
 * The bench: thick slats, varnished long ago and rained on since. \`uFade\`: px between which it comes out of the dark on
 * the left, px in which its foot goes, the canvas's height.
 */
export const WOOD_FRAGMENT = `${HEAD}
${IN}uniform vec4 uFade;uniform float uPx;
${NOISE}${SHOW}${PARK}${SHADE}
void main(){
  vec3 V=normalize(EYE-vAt),n=normalize(vOut),plain=n;
  float seed=floor(vStuff+.01)*7.3+1.;
  vec2 p=vec2(vLocal.x*.55+seed*5.,vOwn.y);
  // Rings cut lengthwise: long bows, tight together, round a knot here and there.
  float cell=floor(p.x/2.4);vec2 kn=vec2(cell*2.4+1.2+(hash(vec2(cell,seed))-.5)*1.3,(hash(vec2(seed,cell))-.5)*1.1);
  vec2 d=(p-kn)*vec2(1.,2.6);float knot=exp(-dot(d,d)*11.);
  float ring=p.y*8.+fbm(vec2(p.x*.7,p.y*2.1)+seed)*4.2+knot*4.5;
  float line=pow(.5+.5*sin(ring*6.2832),1.8);
  float pore=noise(vec2(p.x*9.,p.y*150.)),fibre=noise(vec2(p.x*3.,p.y*330.)),cloud=fbm(vec2(p.x*1.3,p.y*2.)+4.);
  float crack=S(.74,.82,noise(vec2(p.x*5.,p.y*70.+ring*.3)))*S(.45,.7,noise(vec2(p.x*1.4,p.y*9.)));
  vec3 c=mix(vec3(.250,.092,.038),vec3(.135,.046,.019),clamp(line*.62+.22*pore,0.,1.));
  c*=.66+.55*cloud+.16*(fibre-.5);
  // Where people sat the varnish is gone and the wood is grey.
  float worn=S(.52,.72,fbm(vec2(p.x*1.9,p.y*1.3)+seed*3.)+.12*fibre);
  c=mix(c,vec3(.265,.185,.135)*(.75+.4*fibre)*(1.-.35*line),worn*.55);
  c*=1.-.45*crack;c=mix(c,vec3(.045,.018,.010),knot*knot*.7);
  n=normalize(n+vTy*0.+vec3((pore-.5)*.05,0.,(line-.5)*.10+(pore-.5)*.13+(fibre-.5)*.10));
  float edge=S(.60,.70,abs(vOwn.y));c=mix(c,vec3(.33,.19,.11),edge*.35*fibre);
  float s=lit(vAt,plain,6.);
  // Round the foot of the box and of the lid the sky is half away.
  vec2 b=vec2(vAt.x*uYaw.x-vAt.z*uYaw.y,vAt.x*uYaw.y+vAt.z*uYaw.x);
  vec2 q=max(abs(b)-uYaw.zw,0.);float foot=length(q);
  float ao=mix(.30,1.,S(0.,.75,foot));
  if(plain.y<.6)ao*=.55;
  vec3 key=SUN*2.7,R=reflect(-V,n);float nl=max(0.,dot(n,LAMP)),fr=pow(1.-max(0.,dot(n,V)),5.);
  float rough=mix(.30,.62,worn)+.1*pore;
  vec3 col=c*(around(n)*(.18+.82*ao)+key*s*nl*.86);
  col+=(.035+.6*fr*(1.-rough))*park(R,rough)*(.25+.75*ao)*(1.-.6*crack);
  float a=S(uFade.x,uFade.y,gl_FragCoord.x/uPx+30.*(cloud-.5));
  o=vec4(show(col)*a,a);
}`;

/** A thread between two points through a sagging middle: round, drawn as strips from the vertex number alone. */
export const THREAD_SEGMENTS = 18;
export const THREAD_SIDES = 7;
export const THREAD_VERTEX = `${HEAD}
layout(location=0) in vec4 aA;layout(location=1) in vec4 aM;layout(location=2) in vec4 aB;layout(location=3) in vec4 aTint;
uniform vec4 uView[4];
out vec3 vAt;out vec3 vOut;out vec3 vTint;out float vThin;
void main(){
  int quad=gl_VertexID/6,c=gl_VertexID%6;
  int seg=quad/${THREAD_SIDES},side=quad%${THREAD_SIDES};
  if(c==1||c==2||c==4)seg++;
  if(c==2||c==4||c==5)side++;
  float t=float(seg)/${THREAD_SEGMENTS}.,a=6.2832*float(side)/${THREAD_SIDES}.;
  vec3 m=aM.xyz*2.-(aA.xyz+aB.xyz)*.5;
  vec3 at=mix(mix(aA.xyz,m,t),mix(m,aB.xyz,t),t),way=normalize(mix(m-aA.xyz,aB.xyz-m,t)+1e-4);
  vec3 x=normalize(cross(way,vec3(.2,.1,1.))),y=cross(way,x);
  float w=2.*t-1.;
  float r=t<.5?mix(aA.w,aM.w,1.-pow(1.-2.*t,2.6)):mix(aM.w,aB.w,pow(w,2.6));
  vec3 out1=x*cos(a)+y*sin(a);
  vAt=at+out1*r;vOut=out1;vTint=aTint.rgb;vThin=r;
  gl_Position=mat4(uView[0],uView[1],uView[2],uView[3])*vec4(vAt,1.);
}`;
export const THREAD_FRAGMENT = `${HEAD}
in vec3 vAt;in vec3 vOut;in vec3 vTint;in float vThin;out vec4 o;
${NOISE}${SHOW}${PARK}
void main(){
  vec3 V=normalize(EYE-vAt),n=normalize(vOut),H=normalize(V+LAMP),R=reflect(-V,n);
  float fr=pow(1.-max(0.,dot(n,V)),5.),thin=S(.05,.006,vThin);
  vec3 key=SUN*2.7;
  vec3 col=vTint*(around(n)*.8+key*(.30+.45*max(0.,dot(n,LAMP)))+thin*vec3(.55,.45,.35));
  // Clear: the light from behind gathers at its far edge.
  col+=vTint*key*.5*pow(max(0.,dot(-n,LAMP)),2.);
  col+=(.05+.5*fr)*park(R,.12)*.8+key*min(12.,ggx(max(0.,dot(n,H)),.03))*.03;
  o=vec4(show(col),1.);
}`;

/** Crumbs of the coat: sharp little pieces, a crooked box each. \`aAt\`: place and size, \`aTurn\`, \`aTint\` with a number of its own. */
export const CRUMB_VERTEX = `${HEAD}
layout(location=0) in vec4 aAt;layout(location=1) in vec4 aTurn;layout(location=2) in vec4 aTint;
uniform vec4 uView[4];
out vec3 vAt;out vec3 vTint;
vec3 spin(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
float h1(float n){return fract(sin(n*127.1+aTint.w*311.7)*43758.5453);}
void main(){
  int face=gl_VertexID/6,c=gl_VertexID%6;
  vec2 q=vec2(c==1||c==2||c==4?1.:-1.,c==2||c==4||c==5?1.:-1.);
  float s=face%2==0?1.:-1.;
  vec3 v=face<2?vec3(q.x*s,q.y,s):face<4?vec3(s,q.y,-q.x*s):vec3(q.x,s,-q.y*s);
  float id=dot(step(0.,v),vec3(1.,2.,4.));
  v*=vec3(.45+.75*h1(id),.35+.4*h1(id+9.),.45+.75*h1(id+17.));
  vAt=aAt.xyz+spin(normalize(aTurn),v)*aAt.w;vTint=aTint.rgb;
  gl_Position=mat4(uView[0],uView[1],uView[2],uView[3])*vec4(vAt,1.);
}`;
export const CRUMB_FRAGMENT = `${HEAD}
in vec3 vAt;in vec3 vTint;out vec4 o;
${NOISE}${SHOW}${PARK}
void main(){
  vec3 V=normalize(EYE-vAt),n=normalize(cross(dFdx(vAt),dFdy(vAt)));if(dot(n,V)<0.)n=-n;
  vec3 key=SUN*2.7;float fr=pow(1.-max(0.,dot(n,V)),5.);
  vec3 col=vTint*(around(n)*.85+key*max(0.,dot(n,LAMP))*.85)+(.05+.5*fr)*park(reflect(-V,n),.3)*.7;
  o=vec4(show(col),1.);
}`;
