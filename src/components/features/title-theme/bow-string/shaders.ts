/** Arrow: the bow's lacquer, leather and wet, the vanes, the twisted string, drops that hold the still's light, and its night carried on (GLSL). */
import { FRAG } from "../ring-mail/gl";

const HEAD = `#version 300 es
precision highp float; precision highp int;
uniform vec4 uArea; uniform vec3 uEye;
`;
/** Seen by one eye close by. */
const PLACE = `
vec4 place(vec3 p){
  float k=(uEye.z-p.z)/uEye.z; vec2 q=uEye.xy*k+(p.xy-uEye.xy),c=(q-uArea.xy*k)/uArea.zw*2.-k;
  return vec4(c.x,-c.y,k-.24,k);}
`;
const FRAME = "uniform vec3 uNock,uD,uU,uS; uniform float uMm;\n";

/** Hard parts; uArrow: along, up (mm), turn, away. The bow's own does not move with it. */
export const BODY_VERT = `${HEAD}${FRAME}
uniform vec4 uArrow; uniform float uBend;
layout(location=0) in vec3 aAt; layout(location=1) in vec3 aNormal; layout(location=2) in vec3 aTex;
out vec3 vP,vN,vL; out vec2 vT; flat out float vK;
${PLACE}
void main(){
  vec3 q=aAt; if(aTex.z<.5) q.x-=uBend*q.y*q.y/9000.;
  q.x+=uArrow.x; q.y+=uArrow.y+q.x*uArrow.z;
  vP=uNock+(uD*q.x+uU*q.y+uS*q.z)*uMm; vN=uD*aNormal.x+uU*aNormal.y+uS*aNormal.z; vL=aAt; vT=aTex.xy; vK=aTex.z;
  gl_Position=place(vP);
}`;

const LIGHT = `
uniform vec3 uEye,uD,uU,uS; uniform vec4 uSpark; uniform float uPxl,uSize1,uFlow,uGone;
const vec3 BACK=vec3(.60,-.20,-.77),FRONT=vec3(-.43,-.72,.54),GREEN=vec3(.16,1.,.50);
vec3 lit(vec2 p,vec3 n,vec3 v,vec3 base,float gloss,float shade){
  // The glow round the archer stands behind them on the right, a cold street light in front, the still's own blur all round.
  vec3 r=reflect(-v,n); float nv=max(dot(n,v),0.),f=.045+.955*pow(1.-nv,4.);
  vec3 all_=stillAt(p+n.xy*vec2(330.,200.)*uSize1,90.*uSize1),there=stillAt(p+r.xy*vec2(420.,260.)*uSize1,mix(34.,9.,gloss)*uSize1);
  float key=max(dot(n,FRONT),0.),wrap=max(dot(n,BACK)*.72+.28,0.);
  vec3 h=normalize(v+FRONT),g=normalize(v+BACK);
  vec3 c=base*(all_*2.2+vec3(.40,.62,.68)*key*key*2.6*shade+GREEN*wrap*wrap*1.5);
  c+=there*f*mix(.9,3.2,gloss)*shade+GREEN*pow(max(dot(n,g),0.),mix(14.,70.,gloss))*(.25+f*2.2);
  c+=vec3(.62,.86,.92)*pow(max(dot(n,h),0.),mix(10.,90.,gloss))*mix(.10,.80,gloss)*shade;
  // Its own dark edge and the thin line of light on it.
  c+=(all_*1.6+GREEN*.10)*pow(1.-nv,3.)*smoothstep(-.35,.6,n.x)*shade;
  return c;}
/** Beads of water on a surface: their slope (xy) and how much there is (z), light through them (w). */
vec4 beads(vec2 q,float much){
  vec4 o=vec4(0.);
  for(int i=uZero;i<2;i++){
    float cell=i==0?10.:4.6; vec2 g=q/cell+float(i)*17.3,id=floor(g); float h=hash(id+3.),k=hash(id+71.);
    vec2 c=vec2(.3+.4*h,.3+.4*k),d=(fract(g)-c)*cell; float r=cell*(.09+.27*k*k)*step(h,much*1.35); d.x*=1.-.18*step(d.x,0.);
    float e=length(d)/max(r,.001),in_=1.-smoothstep(.80,1.05,e);
    if(r>.05&&in_>o.z) o=vec4(d/max(r,.001)*in_,in_,smoothstep(.2,1.,-d.x/max(r,.001)));
  }
  return o;}
vec2 css(){return vec2(gl_FragCoord.x/uPxl+uArea.x,uArea.y+uArea.w-gl_FragCoord.y/uPxl);}
float open_(vec2 p){vec2 near=roomAt(p);return smoothstep(-1.5,5.,near.y);}
float quiet(vec2 p,float least){return mix(least,1.,smoothstep(-14.,120.*uSize1,roomAt(p).x));}
`;

export const BODY_FRAG = `${FRAG}
in vec3 vP,vN,vL; in vec2 vT; flat in float vK;
${LIGHT}
void main(){
  vec2 p=css(); vec3 v=normalize(uEye-vP),n=normalize(vN); n*=dot(n,v)<0.?-1.:1.;
  float d=vL.x,u=vL.y,s=vL.z,sideways=abs(dot(n,uS)),flat_=mix(s,d,step(.62,sideways)),a=open_(p); if(a<.004) discard;
  vec3 base,bump=vec3(0.); float gloss=.8,shade=1.,much=.45,glow=0.; vec2 q=vec2(u,flat_);
  if(vK<.5){
    // Limbs and window: black-green lacquer over laminated wood; under the window a wet leather strap goes round.
    vec4 fine=relief(vec2(u*9.,flat_*2.4),120.),rough=relief(vec2(u*3.,flat_*3.)+40.,70.);
    float leaf=(d+.0011*max(0.,abs(u)-90.)*max(0.,abs(u)-90.))/4.6,line=smoothstep(.16,.05,abs(fract(leaf)-.5))*smoothstep(.45,.8,sideways);
    base=mix(vec3(.012,.034,.024),vec3(.030,.078,.052),.5+.5*fine.x);
    base=mix(base,vec3(.150,.082,.034)*(.7+.5*fine.x),line*.85);
    float worn=smoothstep(.35,.62,rough.x+.35*fine.x); base=mix(base,vec3(.060,.045,.028),worn*.5); gloss=mix(.90,.42,worn);
    float grip=smoothstep(-10.5,-13.,u)*smoothstep(-112.,-109.5,u);
    float turn=(u+(s*.23+d*.11))/10.5,f=fract(turn),id=floor(turn);
    vec4 skin=relief(vec2(u*5.,flat_*5.)+id*31.,46.); float seam=smoothstep(.10,.0,f)+smoothstep(.90,1.,f);
    vec3 hide=mix(vec3(.045,.030,.020),vec3(.120,.078,.048),.5+.5*skin.x)*(1.-.75*seam)*(.8+.4*hash(vec2(id,4.)));
    float stitch=smoothstep(.055,.03,abs(f-.80))*step(.38,fract(flat_/2.4)); hide=mix(hide,vec3(.17,.20,.13),stitch*.7);
    base=mix(base,hide,grip); gloss=mix(gloss,.36+.2*skin.x,grip);
    bump=uU*(fine.y*.02*(1.-grip)+grip*(skin.y*.16+.42*smoothstep(.22,.0,f)-.55*smoothstep(.80,1.,f)))+uD*grip*skin.z*.12;
    // The arrow lies before it.
    shade=mix(.38,1.,smoothstep(3.,17.,abs(u+1.-uGone*60.)))*mix(.55,1.,smoothstep(-15.,-26.,u)+smoothstep(-13.,-7.,u));
    much=mix(.42,.20,grip);
  } else if(vK<1.5){
    // Shaft: matt black, wet; before the vanes green crests between thin silver rings.
    vec4 fine=relief(vec2(d*4.,atan(u,s)*20.),90.);
    base=vec3(.012,.015,.014)*(1.+.6*fine.x); gloss=.72;
    float crest=smoothstep(135.,135.6,d)*smoothstep(171.,170.4,d),ring=max(smoothstep(1.,.6,abs(d-137.)),max(smoothstep(.8,.5,abs(d-169.)),smoothstep(.6,.35,abs(d-154.))));
    base=mix(base,vec3(.010,.170,.062),crest); base=mix(base,vec3(.50,.55,.52),ring);
    // Thread that holds the vanes.
    float bind_=smoothstep(14.,14.4,d)*smoothstep(26.,25.6,d)+smoothstep(131.,131.4,d)*smoothstep(135.,134.6,d);
    base=mix(base,vec3(.020,.090,.044),bind_); bump=uD*bind_*sin(d*7.8)*.5; gloss=mix(gloss,.35,bind_);
    if(d>690.){base=vec3(.055,.066,.068);gloss=.85;}
    shade=mix(.45,1.,smoothstep(26.,20.,d)+smoothstep(125.,140.,d)); much=.5; q=vec2(d,atan(u,s)*3.7);
  } else if(vK<2.5){
    // Nock: clear green, the light stands in it.
    float slot=smoothstep(2.4,1.6,abs(s))*step(d,3.); base=vec3(.004,.085,.030); gloss=.95; glow=.30*(1.-slot*.8)*(.55+.45*smoothstep(3.,-6.,d))+.25*smoothstep(1.2,.2,abs(d-9.5)); shade=1.-.7*slot; much=.3; q=vec2(d,atan(u,s)*4.);
  } else {base=vec3(.30,.24,.13);gloss=.85;}
  vec4 w=beads(q,much); n=normalize(n+bump);
  vec3 c=lit(p,n,v,base,gloss,shade);
  c+=glow*vec3(.02,.62,.22)*(.35+1.3*pow(1.-max(dot(n,v),0.),1.5))*(.25+.95*smoothstep(-4.,4.5,-u))*(1.+.35*relief(vec2(d*5.,u*5.),60.).x);
  // A bead: the ground through it, the still upside down in its lower half, a spark above.
  vec3 along=vK<.5?uU:uD; vec3 nb=normalize(n+(along*w.x+cross(along,n)*w.y)*.85);
  vec3 bead=base*.6+stillAt(p-vec2(nb.x,nb.y)*90.*uSize1,14.*uSize1)*(.25+1.5*w.w)*shade+vec3(.8,1.,.94)*pow(max(dot(nb,normalize(v+FRONT)),0.),130.)*1.3+GREEN*pow(max(dot(nb,normalize(v+BACK)),0.),8.)*.35;
  c=mix(c,bead,w.z*.9);
  c+=vec3(.75,1.,.86)*uSpark.w*exp(-length(p-uSpark.xy)/(130.*uSize1))*base*3.;
  // Far along the arrow the wet air takes it.
  float deep=smoothstep(1250.,3600.,(uEye.z-vP.z)/uSize1); c=mix(c,stillAt(p,40.*uSize1)*1.1+vec3(.004,.010,.011),deep*.75);
  c*=quiet(p,vK<.5?.34:.6);
  outColor=show(c,a*(1.-smoothstep(5200.,8200.,(uEye.z-vP.z)/uSize1)));
}`;

export const VANE_FRAG = `${FRAG}
in vec3 vP,vN,vL; in vec2 vT; flat in float vK;
${LIGHT}
void main(){
  vec2 p=css(); float t=vT.x,h=vT.y,a=open_(p); if(a<.004) discard;
  float barb=t*104.-h*9.,fw=fwidth(barb),seed=floor(vK*7.);
  // Where rain has parted the barbs.
  float cut=0.; for(int i=uZero;i<5;i++){float k=hash(vec2(float(i),seed)),at=8.+92.*(float(i)+.2+.6*k)/5.,deep=.25+.6*hash(vec2(float(i)+9.,seed)); cut=max(cut,smoothstep(0.,.22,(h-deep)*(1.9)-abs(barb-at)));}
  float rag=.965+.035*noise(vec2(barb*1.3,seed)); a*=(1.-cut)*(1.-smoothstep(rag-.02,rag,h)); if(a<.004) discard;
  vec3 v=normalize(uEye-vP),n=normalize(vN); n*=dot(n,v)<0.?-1.:1.;
  float fine=sin(barb*6.2832/.92),see=1.-smoothstep(.25,.75,fw/.92),clump=noise(vec2(barb*.42,seed+h*.8)),lock=noise(vec2(barb*.9,seed*3.+h*1.5));
  float bar=smoothstep(.45,.62,noise(vec2(t*9.+h*1.2,seed*5.)))*.7;
  vec3 base=mix(vec3(.004,.070,.026),vec3(.014,.185,.058),clump*clump)*mix(1.,.30,bar)*(.55+.75*lock);
  base*=1.+.55*fine*see; base=mix(base,vec3(.13,.17,.10),smoothstep(.075,.03,h));
  n=normalize(n+uD*(fine*see*.45+(lock-.5)*1.5)+cross(uD,n)*(clump-.5)*.9);
  vec3 c=lit(p,n,v,base,.42+.3*lock,1.);
  // Light through it, more towards the thin edge.
  c+=base*vec3(.75,1.25,.8)*(.18+1.5*h*h)*(.35+1.1*clump)*(.75+.5*sin(barb*.19+seed))*mix(.7,1.6,smoothstep(.0,1.,stillAt(p+vec2(120.,-10.)*uSize1,80.*uSize1).g*3.));
  c*=mix(.42,1.,smoothstep(0.,.22,h));
  vec4 w=beads(vec2(barb,h*19.),.30); vec3 nb=normalize(n+(uD*w.x+uU*w.y)*.8);
  c=mix(c,base*.8+stillAt(p-nb.xy*90.*uSize1,12.*uSize1)*(.3+1.5*w.w)+vec3(.8,1.,.94)*pow(max(dot(nb,normalize(v+FRONT)),0.),110.)*1.4,w.z*.85);
  c=mix(c,stillAt(p,40.*uSize1),smoothstep(1500.,4200.,(uEye.z-vP.z)/uSize1)*.8);
  c*=quiet(p,.6);
  outColor=show(c,a*(1.-smoothstep(5200.,8200.,(uEye.z-vP.z)/uSize1)));
}`;

/** uString: how far it is pulled back (mm), hum (mm, along the arrow), half its length, what is drawn of it. */
export const STRING_VERT = `${HEAD}${FRAME}
uniform vec4 uString; uniform float uGhost;
layout(location=0) in vec3 aAt; out vec3 vP,vN; out vec2 vT;
${PLACE}
void main(){
  float a=aAt.x*uString.w,k=abs(a)/uString.z,w=aAt.y*6.28318;
  vec3 c=vec3(-uString.x*(1.-k)+uString.y*cos(min(k*5.,1.)*1.57)*(1.-k),a,0.);
  float serve=smoothstep(25.,23.8,abs(a)),bead=smoothstep(2.6,1.6,abs(abs(a+.3)-7.4)),r=1.75+.30*serve+1.1*bead;
  vec3 T=normalize(vec3(uString.x*sign(a)/uString.z,1.,0.)),B=vec3(0.,0.,1.),N=normalize(cross(B,T)),n=N*cos(w)*(1.+uGhost)+B*sin(w);
  vec3 q=c+n*r; vP=uNock+(uD*q.x+uU*q.y+uS*q.z)*uMm; vN=uD*n.x+uU*n.y+uS*n.z; vT=vec2(a,w); gl_Position=place(vP);
}`;
export const STRING_FRAG = `${FRAG}
in vec3 vP,vN; in vec2 vT; uniform float uGhost;
${LIGHT}
void main(){
  vec2 p=css(); float a=open_(p); if(a<.004) discard;
  vec3 v=normalize(uEye-vP),n=normalize(vN); n*=dot(n,v)<0.?-1.:1.;
  float x=vT.x,serve=smoothstep(25.,24.2,abs(x)),bead=smoothstep(2.5,1.9,abs(abs(x+.3)-7.4));
  float ply=vT.y*3.+x*1.75,ridge=cos(ply),strand=floor(ply/6.28318),hair=noise(vec2(ply*3.,x*.9+ply*2.)),wind=sin(x*6.2832/.86);
  vec3 base=mix(vec3(.022,.034,.028),vec3(.13,.21,.14),step(.62,fract(strand/3.)+.01))*(.55+.75*hair)*mix(.18,1.,smoothstep(-1.,.2,ridge));
  base=mix(base,vec3(.012,.060,.030)*(.7+.5*wind),serve); base=mix(base,vec3(.28,.20,.08)*(.7+.4*sin(x*9.)),bead);
  n=normalize(n+uU*mix(sin(ply)*.75,cos(x*6.2832/.86)*.55,max(serve,bead)));
  vec4 w=beads(vec2(x,vT.y*1.9),.62);
  vec3 c=lit(p,n,v,base,mix(.45,.6,serve),1.);
  vec3 nb=normalize(n+(uU*w.x+cross(uU,n)*w.y)*.8);
  c=mix(c,base*.5+stillAt(p-nb.xy*90.*uSize1,12.*uSize1)*(.3+1.6*w.w)+vec3(.8,1.,.94)*pow(max(dot(nb,normalize(v+FRONT)),0.),110.)*1.5,w.z*.85);
  c*=quiet(p,.6);
  outColor=show(c,a/(1.+uGhost*1.4));
}`;

/** Water in the air and hanging: at, how big; which way it is drawn long, how much, how clear. */
export const DROP_VERT = `${HEAD}
layout(location=0) in vec4 aAt; layout(location=1) in vec4 aGo; out vec2 vQ; flat out vec4 vGo; flat out float vR;
${PLACE}
void main(){
  vec2 u=vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.-1.,d=aGo.xy,s=vec2(-d.y,d.x); vQ=u; vGo=aGo; vR=aAt.w;
  gl_Position=place(aAt.xyz+vec3((d*u.x*(1.+aGo.z)+s*u.y)*aAt.w,0.));
}`;
export const DROP_FRAG = `${FRAG}
in vec2 vQ; flat in vec4 vGo; flat in float vR;
${LIGHT}
void main(){
  vec2 p=css(),d=vGo.xy; float r2=dot(vQ,vQ),fw=fwidth(vQ.y),round_=smoothstep(1.,1.-max(.12,2.*fw),sqrt(r2));
  vec2 o=(d*vQ.x+vec2(-d.y,d.x)*vQ.y); vec3 n=vec3(o,sqrt(max(0.,1.-r2)));
  // Whole: a lens, the still upside down in it. Drawn long: a streak of its light.
  float long_=smoothstep(1.2,4.,vGo.z); vec3 all_=stillAt(p+vec2(150.,-20.)*uSize1,70.*uSize1);
  vec3 c=stillAt(p-o*150.*uSize1,10.*uSize1)*(.35+1.5*smoothstep(-.3,.9,o.y))+GREEN*pow(max(0.,dot(o,normalize(vec2(.6,.55)))),3.)*.45;
  c*=mix(1.,.35,smoothstep(.55,1.,r2)); c+=vec3(.70,.95,.88)*smoothstep(.26,.06,length(o-vec2(-.34,-.44)))*.9;
  vec3 line=all_*2.2+vec3(.16,.24,.23);
  float a=mix(round_,(1.-abs(vQ.x))*(1.-vQ.y*vQ.y),long_)*vGo.w*open_(p)*mix(.45,1.,smoothstep(-10.,40.,roomAt(p).x));
  if(a<.003) discard;
  outColor=show(mix(c,line,long_),a);
}`;

/** The still, and to its left the same night going on: its blur, its rain, lamps far off. uHit: x, y, light, ring. */
export const NIGHT_FRAG = `${FRAG}
uniform vec4 uLand,uHit;
${LIGHT}
float fold(float t,float w){return w-abs(mod(t,2.*w)-w);}
float disc(vec2 p,vec2 c,float r){vec2 o=p-c; float d=length(o)/r+.16*sin(atan(o.y,o.x)*2.+c.x)+.08*sin(o.y/r*3.+c.y);return smoothstep(1.35,.25,d);}
void main(){
  vec2 p=css(),q=(p-uStillAt.xy)/uStillAt.zw; float out_=max(0.,-q.x),m=uSize1;
  vec2 at=uStillAt.xy+uStillAt.zw*vec2(q.x>0.?q.x:.02+fold(out_*.9,.30),clamp(q.y,0.,.985));
  float away=smoothstep(0.,.10,out_);
  vec3 c=stillAt(at,mix(.4,46.*m,away))*mix(1.,1.45,away);
  // Lamps down the street, as far out of focus as the still's own.
  float w=smoothstep(uLand.y,uLand.x,p.x);
  vec2 f=uHit.xy;
  vec3 lamps=vec3(.008,.150,.130)*disc(p,f+vec2(26.,-8.)*m,48.*m)+vec3(.010,.052,.030)*disc(p,f+vec2(196.,30.)*m,74.*m)+vec3(.004,.030,.046)*disc(p,f+vec2(300.,-80.)*m,60.*m)+vec3(.038,.020,.008)*disc(p,f+vec2(96.,-66.)*m,30.*m);
  c+=lamps*w*(.85+.15*relief(p,240.*m).x);
  // It strikes: the lamp behind it flares, a ring of water goes out.
  float d=length((p-f)*vec2(1.,1.25))/m; c+=vec3(.16,.62,.44)*uHit.z*(exp(-d/26.)+.35*disc(p,f+vec2(26.,-8.)*m,54.*m));
  c+=vec3(.05,.13,.105)*exp(-pow((d-uHit.w)/(9.+uHit.w*.22),2.))*uHit.z*(.6+.8*relief(p,90.*m).x);
  c*=quiet(p,.42);
  float a=1.-smoothstep(uLand.x,uLand.y,p.x);
  if(uPhone>.5){
    float u=(p.y-uStillAt.y)/uStillAt.w; vec3 under=stillAt(uStillAt.xy+uStillAt.zw*vec2(.10+fold(p.x/uSize.x*.5,.5),.70+fold(max(0.,u-.8)*.2,.2)),40.*m)*.45;
    c=mix(stillAt(p,.5)+lamps*.6+vec3(.16,.62,.44)*uHit.z*exp(-d/26.),under*quiet(p,.42),smoothstep(.80,1.03,u)); a=max(smoothstep(uLand.z,uLand.w,p.y),1.-smoothstep(uLand.x,uLand.y,p.x)*step(p.y,uLand.z));
  }
  outColor=show(c,a);
}`;
