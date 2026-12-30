/** The picture: everything is placed by one perspective (`uV` = the point straight below the eye) and shares one air. One output per shader. */
import { AVENUE, BAY, BOULEVARD, CROSS, FIRST_CROSS, FLOOR, TURN } from "./city";
import { BAYS, FLOORS } from "./facades";
import { FADE } from "./layout";
import { SUN } from "./noise";
import { REACH } from "./shade";

const f = (v: number) => v.toFixed(5);

const HEAD = `#version 300 es
precision highp float;
precision highp sampler2DArray;
uniform vec2 uRes, uV, uO;
uniform float uScale, uU, uEye, uDeep, uTime;
`;

/** Metres on the grid of streets. */
const GRID = `
vec2 grid(vec2 w){ vec2 d=(w-uO)/uU; return vec2(d.x*${f(Math.cos(TURN))}+d.y*${f(Math.sin(TURN))},-d.x*${f(Math.sin(TURN))}+d.y*${f(Math.cos(TURN))}); }
vec2 ungrid(vec2 g){ return uO+uU*vec2(g.x*${f(Math.cos(TURN))}-g.y*${f(Math.sin(TURN))},g.x*${f(Math.sin(TURN))}+g.y*${f(Math.cos(TURN))}); }
`;

export const TOWERS = 24;

/** uKind 0: letters' fronts (aA = p q, aB = bay bay tower style). 1: buildings (aA = middle half, aB = top style chance home). 2: what stands on the roofs (aA = middle half in px, aB = height in px, 0 steel or 1 a lamp, brightness). */
export const SOLID_VERT = `${HEAD}${GRID}
uniform int uKind;
uniform float uPast;
uniform vec4 uTower[${TOWERS}];
layout(location=0) in vec4 aA;
layout(location=1) in vec4 aB;
out vec3 vUv;            // bays, storeys from the roof, px below the letters
out vec2 vEnd;           // px to both ends of this front
flat out vec4 vKind;     // style, bay offset, storey offset, how many at home
flat out vec4 vTower;    // dark from the roof down to, dark from the street up to, back, more
flat out vec2 vN;        // the way it faces
flat out float vRoof;
flat out float vWho;
void main(){
  int i=gl_VertexID%6;
  vec2 c=vec2(i==1||i==2||i==4?1.:0., i==2||i==4||i==5?1.:0.);
  vec2 w; float z; vRoof=0.; vTower=vec4(-2.,99.,1.,0.); vWho=-1.;
  if(uKind==0){
    vec2 d=aA.zw-aA.xy; float l=length(d);
    w=mix(aA.xy,aA.zw,c.x); z=c.y*uDeep;
    vN=vec2(d.y,-d.x)/max(l,1e-4);
    bool own=aB.w>9.5;
    float t=aB.z;
    vKind=vec4(own?aB.w-10.:aB.w,floor(fract(t*.317)*${BAYS}.),floor(fract(t*.711)*${FLOORS}.),1.25);
    vUv=vec3(mix(aB.x,aB.y,c.x),z/(uU*${f(FLOOR)}),z);
    vEnd=own?vec2(c.x,1.-c.x)*l:vec2(99.);
    vTower=uTower[int(t+.5)]; vWho=t;
  } else if(uKind==2){
    int s=gl_VertexID/6; vec2 h=aA.zw;
    vKind=vec4(aB.yz,0.,0.); vEnd=vec2(99.);
    if(s==4||aB.y>.5){ w=aA.xy+h*(c*2.-1.); z=-aB.x; vRoof=aB.y>.5?3.:2.; if(s!=4) w=aA.xy; vUv=vec3(c,0.); vN=vec2(0.); }
    else {
      vec2 n=s==0?vec2(0,-1):s==1?vec2(1,0):s==2?vec2(0,1):vec2(-1,0);
      w=aA.xy+n*h+vec2(-n.y,n.x)*(c.x*2.-1.)*h.yx; z=mix(-aB.x,0.,c.y); vN=n; vRoof=2.; vUv=vec3(c,0.);
    }
  } else {
    int s=gl_VertexID/6; vec2 h=aA.zw;
    vKind=vec4(aB.y,floor(aB.z*${BAYS}.),floor(fract(aB.z*7.3)*${FLOORS}.),aB.w);
    float top=aB.x*uU;
    if(s==4){ w=ungrid(aA.xy+h*(c*2.-1.)); z=top; vRoof=1.; vUv=vec3(c,z); vN=vec2(0.); vEnd=vec2(99.); vKind.x=floor(aB.z*5.999); }
    else {
      vec2 n=s==0?vec2(0,-1):s==1?vec2(1,0):s==2?vec2(0,1):vec2(-1,0);
      vec2 a=vec2(-n.y,n.x); float len=2.*dot(abs(a),h);
      w=ungrid(aA.xy+n*h+a*(c.x-.5)*len); z=mix(top,uDeep,c.y);
      vN=normalize(ungrid(n)-ungrid(vec2(0)));
      float bays=max(1.,floor(len/${f(BAY)}));
      vUv=vec3(c.x*bays+float(s)*9.,(z-top)/(uU*${f(FLOOR)}),z);
      vEnd=vec2(c.x,1.-c.x)*len*uU;
    }
  }
  float k=1.+z/uEye;
  // Past the edge of the city the photograph has its own.
  if(uKind==1&&uV.x+(ungrid(aA.xy).x-uV.x)/(1.+aB.x*uU/uEye)>uPast){ gl_Position=vec4(2.,2.,2.,1.); return; }
  vec2 p=(uV+(w-uV)/k)*uScale/uRes*2.-1.;
  float far=1.+uDeep*1.02/uEye;
  // Depth runs from the eye's side of the roofs to just under the street, exact in 1/k.
  float zz=(far+.6)/(far-.6)-2.*far*.6/((far-.6)*k);
  gl_Position=vec4(p.x*k,-p.y*k,zz*k,k);
}`;

/** The air between: mist that glows over the lit streets, a wisp, a sea of cloud, the sun; and what the page needs dark or open. */
const AIR = `
uniform vec4 uSide;      // city -> photograph: x from, to; photograph -> city: y from, to
uniform vec4 uWords;     // the words under the title
uniform vec4 uPic;       // the still on the canvas: x y, 1/w 1/h
uniform vec4 uTitle;     // the letters: x y, x y
uniform vec4 uWisp;      // how much, how deep, drift
uniform vec3 uSea;       // depth of its surface (px), how much, 0
uniform vec2 uSun;       // up 0..1, length of the shadows (px)
uniform vec4 uShade;     // the sheet of the letters' shadows: x y, 1/w 1/h
uniform sampler2D uNoise, uMan, uShadow;
vec2 here(){ return vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)/uScale; }
float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
/** How much street light stands in the air over this spot of the ground. */
float streets(vec2 g){
  float main=exp(-g.y*g.y/5200.);
  float a=abs(mod(g.x+${f(AVENUE.every / 2)},${f(AVENUE.every)})-${f(AVENUE.every / 2)});
  float at=exp(-a*a/700.);
  float cross=exp(-g.x*g.x/9000.);
  return main*(.55+.6*cross)+at*.34;
}
vec2 bank(vec2 w){ return w/(610.*uU)+vec2(uTime*.0021,-uTime*.0008); }
vec2 curl(vec2 w){ return w/(250.*uU)+vec2(uTime*.0034,uTime*.0010); }
/** Soft here, or the steps down to it would tear. */
float seaTop(vec2 w){ return uSea.x+(.5-textureLod(uNoise,bank(w),3.5).r)*.22*uDeep; }
vec4 finish(vec3 col,float z){
  vec2 p=here();
  vec2 from=p-uV;
  float d=z/uDeep;
  vec2 g=grid(uV+from*(1.+uDeep/uEye));
  float glow=streets(g);
  float thick=1.-exp(-d*d*(.4+2.3*d));
  vec3 mist=vec3(.0060,.0270,.0360)*(.8+.3*sin(p.x*.004+1.))+vec3(.050,.128,.142)*glow;
  col=mix(col,mist,thick*.78);
  if(uWisp.x>.001){
    float zc=uWisp.y*uDeep;
    vec2 w=(uV+from*(1.+zc/uEye))/uU;
    float n=texture(uNoise,w/vec2(620.,300.)+uWisp.zw).r*.72+texture(uNoise,w/150.+uWisp.zw*2.1).g*.28;
    float a=smoothstep(.52,.86,n)*uWisp.x*smoothstep(0.,.3,d-uWisp.y+.06);
    col=mix(col,vec3(.040,.085,.105)*(.6+.8*n)+vec3(.05,.08,.08)*glow,a*.7);
  }
  float city=1.-smoothstep(uSide.x,uSide.y,p.x)*(1.-smoothstep(uSide.z,uSide.w,p.y));
  float sea=0.;
  if(uSea.y>.001){
    float zs=max(uSea.x,0.); vec2 w;
    for(int i=0;i<3;i++){ w=uV+from*(1.+zs/uEye); zs=max(.02*uDeep,mix(zs,seaTop(w),.8)); }
    sea=(1.-exp(-max(z-zs,0.)/(.055*uDeep)))*uSea.y;
    vec4 n=texture(uNoise,bank(w),.8);
    vec4 m=texture(uNoise,curl(w),.7);
    float slope=(n.b-.5)*1.05+(m.a-.5)*.42;
    float body=clamp(.8*n.r+.2*m.g,0.,1.);
    vec3 night=vec3(.018,.046,.064)*(.35+1.3*body)*(1.+.8*slope)+vec3(.05,.085,.085)*glow*(1.-body)*.8;
    // In the shadow of a letter only the sky's blue is left.
    float reach=texture(uShadow,(w-uShade.xy)*uShade.zw).r*${f(REACH)}*uU;
    float free=smoothstep(uSun.y*.62,uSun.y*1.02+4.*uU,reach);
    float lit=smoothstep(-.45,.62,slope+.6*(body-.5))*mix(.05,1.,free);
    vec3 day=mix(vec3(.105,.165,.250)*(.45+1.*body),mix(vec3(.60,.47,.44),vec3(.88,.74,.64),lit)*(.46+.56*body),lit);
    // Where the bank is thin the deep blue of the streets comes through.
    float thin=1.-smoothstep(-.06,.36,n.r);
    day=mix(day,vec3(.045,.085,.14),thin*.6);
    vec2 h=max(max(uTitle.xy-p,p-uTitle.zw),0.)/(uU*vec2(130.,80.));
    day*=mix(.36,1.,smoothstep(0.,1.,length(h)));
    vec3 cloud=mix(night,day,uSun.x);
    // Over the photograph it lies thinner towards the horizon and lets him hang clear.
    sea*=mix(smoothstep(.16,.72,(p.y-uPic.y)*uPic.w)*(.55+.45*smoothstep(.35,.62,body)),1.,city);
    col=mix(col*city,cloud,sea);
  } else col*=city;
  vec2 q=(max(uWords.xy-p,p-uWords.zw))/(uU*vec2(${f(FADE)},34.));
  float calm=1.-smoothstep(0.,1.,length(max(q,0.)));
  col*=1.-.965*calm;
  float man=texture(uMan,(p-uPic.xy)*uPic.zw).r;
  // Words that reach over the photograph lie on the same quiet dark.
  float a=max(mix(city*city,1.,sea),calm*.8)*(1.-man);
  col*=1.-man;
  col=pow(max(col,0.),vec3(.4545));
  // The still's own print: deep blacks, hard lights.
  col=mix(col,smoothstep(0.,1.,col*1.12+.02),.62*(1.-min(sea,1.)*.7));
  col+=(hash(gl_FragCoord.xy)-.5)*.022*a;
  // The page's own black with a breath of blue, so that no edge shows where the city ends.
  return vec4(clamp(col+vec3(0.,.012,.024)*a,0.,1.),a);
}
`;

export const SOLID_FRAG = `${HEAD}${GRID}
uniform sampler2DArray uLight, uSkin, uRoofs;
uniform vec4 uBlink[2];  // tower, bay, storey, how much
in vec3 vUv; in vec2 vEnd;
flat in vec4 vKind, vTower; flat in vec2 vN; flat in float vRoof, vWho;
out vec4 o;
${AIR}
void main(){
  if(vRoof>1.5){
    if(vRoof>2.5){ float r=length(vUv.xy*2.-1.); o=vec4(vec3(1.,.12,.06)*(exp(-r*r*26.)*1.1+exp(-r*r*5.)*.34*(1.-r))*step(r,1.)*vKind.y,0.); return; }
    float l=vN==vec2(0.)?.52:.20+.36*max(dot(vN,normalize(uV-here()+1e-3)),0.);
    o=vec4(vec3(.80,.94,1.)*l,1.); return;
  }
  float d=vUv.z/uDeep;
  vec3 col;
  if(vRoof>.5){
    vec4 r=texture(uRoofs,vec3(vUv.xy,vKind.x));
    vec3 sky=vec3(.040,.088,.108);
    col=sky*r.r*(.55+.5*vKind.w)+vec3(.05,.10,.12)*r.g*(.35+.65*fract(vKind.y*.37));
    col+=mix(vec3(.55,.72,.80),mix(vec3(1.,.62,.30),vec3(1.,.10,.05),step(.93,r.a)),r.a)*r.b*r.b*.55;
  } else {
    vec2 bay=vUv.xy+vKind.yz;
    vec3 at=vec3(bay/vec2(${f(BAYS)},${f(FLOORS)}),vKind.x);
    vec4 l=texture(uLight,at); vec2 s=texture(uSkin,at).rg;
    float fl=vUv.y, soft=clamp(fwidth(fl)*.7,.06,1.);
    float gone=max(smoothstep(fl-.7,fl+.7,vTower.x),smoothstep(vTower.y-.7,vTower.y+.7,fl));
    float back=clamp((vTower.z*(1.+soft)-l.a)/soft,0.,1.);
    float more=clamp((vTower.w*(1.+soft)-l.a)/soft,0.,1.);
    float on=l.r*l.r*mix(1.,back,gone)+max(l.g*l.g-l.r*l.r,0.)*more*(1.-gone);
    for(int i=0;i<2;i++){ vec4 b=uBlink[i]; if(abs(vWho-b.x)<.5&&floor(vUv.x)==b.y&&floor(fl)==b.z) on=mix(on,max(l.g*l.g*.9-on,0.),b.w); }
    vec3 lamp=mix(vec3(.62,.86,1.),vec3(1.,.60,.27),l.b);
    // Cold light from the open side where the photograph's city shines, a little from the sky, much from the street.
    float open=max(dot(vN,vec2(.93,-.37)),0.);
    vec3 fill=vec3(.012,.022,.028)+vec3(.020,.046,.056)*open+vec3(.010,.020,.026)*max(-vN.y,0.);
    float tone=vWho<-.5?1.:.35+1.5*fract(vWho*.618+.2);
    float up=vWho<-.5?exp(-(1.-d)*6.2):exp(-(1.-d)*3.4)*.8;
    vec2 foot=grid(uV+(here()-uV)*(1.+uDeep/uEye));
    fill+=vec3(.20,.235,.225)*up*(.35+streets(foot));
    col=fill*(s.r*s.r*1.5+.10)*(vWho<-.5?1.:tone*2.)+s.g*s.g*(vec3(.030,.056,.066)+fill*.9);
    col*=1.-.62*gone*(1.-vTower.z);
    col+=lamp*on*(vWho<-.5?1.1*vKind.w:1.9)*(1.-.72*uSun.x);
    // Shops and lobbies.
    col+=vec3(.62,.56,.46)*smoothstep(.968,.985,d)*.6;
    // Piers at the corners: thin lines that all run to one point.
    float c=min(vEnd.x,vEnd.y), px=max(fwidth(c),1e-3);
    float pier=1.-smoothstep(1.1*uU,1.1*uU+px,c), line=(1.-smoothstep(.3*uU,.3*uU+px*1.2,c))*(vWho<-.5?.22:.6);
    col=mix(col,fill*.55,pier*.85)+line*(vec3(.030,.062,.074)+fill*.8);
    if(vWho>-.5){
      // The parapet under the roof's edge, then the first storey in its shade.
      float edge=1.-smoothstep(.55,.95,fl);
      col=mix(col,vec3(.006,.012,.016),edge);
      col*=mix(1.,smoothstep(0.,2.2,fl),.6);
    } else col*=.92;
    // By day the windows pale and the sky lights every front.
    col+=(vec3(.030,.048,.075)+vec3(.8,.46,.24)*max(dot(vN,vec2(${f(SUN[0])},${f(SUN[1])})),0.)*exp(-d*7.))*(s.r*.6+.08)*uSun.x;
  }
  o=finish(col,vUv.z);
}`;

const FULL = `#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,.9999,1);}`;
export const GROUND_VERT = FULL;

export const GROUND_FRAG = `${HEAD}${GRID}
uniform float uTraffic;
out vec4 o;
${AIR}
float h1(float n){ return fract(sin(n*127.1)*43758.5453); }
/** Lamps of the cars in one lane: x along it, y across. Two eyes at the front, two at the back, light on the road ahead. */
vec3 cars(vec2 p,float lane,float way,float speed,float tight,float px){
  float x=p.x*way-uTime*speed, cell=floor(x/tight);
  float r=h1(cell+lane*17.3);
  if(r>.66*uTraffic) return vec3(0.);
  float q=x-(cell+.3+.4*h1(cell*3.7+lane))*tight;
  float sx=max(1.5,px*.75), sy=max(1.0,px*.55);
  float y=p.y;
  float spot=exp(-q*q/(sx*sx)-y*y/(sy*sy));
  float ahead=q>0.?exp(-q/9.)*exp(-p.y*p.y/(4.+q*1.2))*smoothstep(0.,3.,q):0.;
  return way>0.?vec3(1.,.95,.82)*spot*2.+vec3(.42,.46,.42)*ahead*.8:vec3(1.,.075,.035)*(spot*2.4+exp(-q*q/(sx*sx*6.)-y*y/(sy*sy*5.))*.35);
}
void main(){
  vec2 p=here();
  vec2 w=uV+(p-uV)*(1.+uDeep/uEye);
  vec2 g=grid(w);
  float px=(1.+uDeep/uEye)/(uU*uScale);
  float row=abs(g.y);
  float s=row>${f(FIRST_CROSS - CROSS.every / 2)}?abs(mod(row-${f(FIRST_CROSS)}+${f(CROSS.every / 2)},${f(CROSS.every)})-${f(CROSS.every / 2)}):99.;
  float n=floor((g.x+${f(AVENUE.every / 2)})/${f(AVENUE.every)});
  float a=g.x-n*${f(AVENUE.every)};
  float main=1.-smoothstep(${f(BOULEVARD)}-px,${f(BOULEVARD)}+px,row);
  float ave=1.-smoothstep(${f(AVENUE.half)}-px,${f(AVENUE.half)}+px,abs(a));
  float cross=1.-smoothstep(${f(CROSS.half)}-px,${f(CROSS.half)}+px,s);
  float road=max(main,max(ave,cross));
  // Wet asphalt under the lamps, pale pavements, dark yards.
  float pool=.55+.45*cos(g.x*.2094)*cos((row-${f(BOULEVARD)})*.10);
  vec3 col=vec3(.012,.020,.024);
  col=mix(col,mix(vec3(.135,.20,.205),vec3(.15,.095,.085),smoothstep(-6.,6.,g.y))*pool,main);
  col=mix(col,vec3(.095,.15,.155)*(.6+.4*cos(g.y*.24)),ave*(1.-main));
  col=mix(col,vec3(.075,.12,.125),cross*(1.-main)*(1.-ave));
  float kerb=max(1.-smoothstep(0.,3.4,abs(row-${f(BOULEVARD + 2)})),(1.-smoothstep(0.,2.6,abs(abs(a)-${f(AVENUE.half + 2)})))*(1.-main));
  col+=vec3(.16,.19,.18)*kerb;
  // Street lamps along both kerbs.
  float lx=abs(mod(g.x,42.)-21.), ly=abs(row-${f(BOULEVARD - 1)});
  col+=vec3(1.,.86,.62)*exp(-(lx*lx+ly*ly)/(5.+px*px*2.))*.26*(1.-ave)+vec3(.20,.20,.17)*exp(-(lx*lx+ly*ly)/120.)*(1.-ave);
  float mx=abs(mod(g.y,34.)-17.), my=abs(abs(a)-${f(AVENUE.half - 1)});
  col+=vec3(1.,.84,.58)*exp(-(mx*mx+my*my)/(4.+px*px*2.))*.55*(1.-main);
  // Zebra and centre line at the crossings.
  float zebra=(1.-smoothstep(2.2,3.2,abs(abs(a)-${f(AVENUE.half + 5)})))*main*step(.5,fract(g.y*.16));
  col+=vec3(.20,.24,.24)*zebra+vec3(.10,.115,.10)*main*(1.-smoothstep(.5,.5+px,row))*(1.-ave);
  float queue=1.+.5*sin(g.x*.013);
  if(main>.01){
    float ln=floor((row-3.)/10.);
    if(row>3.&&ln<2.){ float way=g.y<0.?1.:-1.; col+=cars(vec2(g.x,row-3.-(ln+.5)*10.),ln+(way>0.?0.:9.),way,8.+3.4*ln,(21.+7.*ln)*queue,px)*main; }
  }
  if(ave>.01&&main<.99){
    float ln=floor(abs(a)/6.); 
    if(ln<2.){ float way=a<0.?1.:-1.; col+=cars(vec2(g.y,abs(a)-(ln+.5)*6.),ln+n*5.+(way>0.?20.:40.),way,7.+2.*ln,24.,px)*ave*(1.-main); }
  }
  o=finish(col*2.1,uDeep);
}`;

/** The title itself: plain bright roofs, a thin rim where the front begins. */
export const TITLE_VERT = `#version 300 es
uniform vec2 uRes; uniform float uScale; uniform vec4 uInk;
out vec2 vAt;
void main(){ vec2 c=vec2(gl_VertexID==1||gl_VertexID==2||gl_VertexID==4?1.:0.,gl_VertexID==2||gl_VertexID==4||gl_VertexID==5?1.:0.); vAt=c;
 vec2 p=(uInk.xy+c*uInk.zw)*uScale/uRes*2.-1.; gl_Position=vec4(p.x,-p.y,0.,1.); }`;
export const TITLE_FRAG = `#version 300 es
precision highp float;
uniform sampler2D uLogo; uniform vec4 uInk; uniform vec2 uV, uSun; uniform float uU;
in vec2 vAt; out vec4 o;
void main(){
  float a=texture(uLogo,vAt).a;
  vec2 p=uInk.xy+vAt*uInk.zw, to=normalize(uV-p+1e-3);
  // Clear of the trademark sign: no tower stands there.
  a*=1.-step(.985,vAt.x)*step(.9,vAt.y);
  float rim=a-texture(uLogo,vAt+to*1.5*uU/uInk.zw).a, lee=a-texture(uLogo,vAt-to*1.7*uU/uInk.zw).a;
  vec3 col=mix(vec3(.895,.93,.95),vec3(.93,.955,.97),vAt.y);
  col=mix(col,vec3(1.),clamp(rim,0.,1.)); col*=1.-.16*clamp(lee,0.,1.);
  vec3 dawn=mix(vec3(1.,.90,.80),vec3(1.,.955,.89),clamp(vAt.x+.25,0.,1.));
  col=mix(col,dawn,uSun.x*.85);
  o=vec4(col*a,a);
}`;
