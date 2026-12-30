/** Dark ground by starlight: fine soil, moss, needles; where a stick goes through it the pale sand below shows. */
import { GROUND_GLSL } from "../grave-earth/ground/bake-ground";
import { LOOSE_GLSL } from "../grave-earth/ground/loose";

export const HIGH = 26;
/** Kinds of bodies. */
export const [CRUMB, MOSS, NEEDLE, STICK, GRASS] = [0, 1, 2, 3, 4] as const;
/** Where the tones of each kind begin; the bare ground itself is .35 to .45. */
export const TONES = [0.02, 0.5, 0.68, 0.86, 0.5] as const;
/** How far a line reaches to each side, in half widths. */
export const REACH = 2.6;

export const BODIES = `
float base(vec2 p){
  float wide=noise(p*.011)*4.+noise(p*.034+7.)*2.2;
  return 3.+wide+noise(p*.31)*1.1+hash(floor(p*.85))*.9;
}
float body(vec2 q,float seed,float kind){
  float r=length(q),a=atan(q.y,q.x);
  if(kind<.5){float e=.78+.16*sin(a*3.+seed*20.)+.08*sin(a*7.+seed*50.);return sqrt(max(0.,1.-r*r/(e*e)))*(.8+.3*noise(q*3.+seed*30.));}
  if(kind<1.5){float w=.62+.30*sin(a*6.+seed*30.)*sin(a*11.+seed*9.);return max(0.,1.-r/w)*1.1+max(0.,.35-r)*.9;}
  // A blade of grass: bent, thin at its end.
  if(kind>3.5){float w=.62*(1.-.92*smoothstep(-.2,1.,q.x)),b=(q.y-(seed-.5)*1.5*(q.x*q.x-.45))/w;return step(abs(q.x),1.)*max(0.,1.-b*b)*(.45+.55*(q.x*.5+.5));}
  float thin=1.-.35*q.x*sign(seed-.5)+.12*sin(q.x*9.+seed*40.)*step(2.5,kind);
  float y=q.y/thin+.30*sin(q.x*2.4+seed*20.);
  return step(abs(q.x),1.)*sqrt(max(0.,1.-y*y*1.3))*(kind>2.5?.84+.22*noise(vec2(q.x*5.,y*2.6+seed*9.)):1.);
}`;

export const STICK_GROUND = `${GROUND_GLSL(HIGH)}${LOOSE_GLSL}
uniform sampler2D uLines;
/** Dry earth: the title, and what the stick throws up beside a line; and the moist earth below. */
const vec3 PALE=vec3(.72,.585,.41),DRY=vec3(.47,.355,.235),DEEP=vec3(.066,.046,.030);
/** x how far from the middle of the nearest line, in half widths; y its half width, css px. */
vec2 lineAt(vec2 p){vec2 t=textureLod(uLines,(p-uGroundAt.xy)/uGroundAt.zw,0.).rg;return vec2((1.-t.x)*${REACH.toFixed(1)},t.y*16.);}
/** A line goes under the letters, under the small row of the title as a whole, and under the texts: it breaks a little before them. */
vec2 lineBy(vec2 p,float ink,float text){
  vec2 l=lineAt(p),o=max(uSmall.xy-p,p-uSmall.xy-uSmall.zw); float box=length(max(o,0.))+min(max(o.x,o.y),0.);
  l.x+=3.*(1.-smoothstep(0.,3.,min(ink-uGap,min(box-uGap,text-uGap*.6)))); return l;
}
/** Scratched in: steep, deep, and what was in it lies in crumbs along both sides. */
float grooveOf(vec2 l){float rim=(l.x-1.40)/.34;return l.y*(-1.05*(1.-smoothstep(.10,1.05,l.x))+.46*exp(-rim*rim)*step(l.x,2.55));}
/** much 1 for the large letters, less for the fine line over them. */
float letterOf(float ink,float much){float rim=(ink-3.)/1.5;return much*(-6.6*smoothstep(1.4,-2.6,ink)+2.2*exp(-rim*rim));}
vec4 material(Surface s){
  vec2 p=s.p;
  vec4 grit=relief(p,58.),small=relief(p+vec2(31.,7.),150.),wide=relief(p+vec2(3.,71.),420.);
  vec4 g=ground(p);
  // Dry edges crumble: the line is asked a little beside.
  vec2 beside=vec2(grit.x+small.x*.8,small.x*.9-grit.x)*1.7+(vec2(hash(floor(p*.8)),hash(floor(p*.8)+31.))-.5)*1.1;
  vec2 l=lineBy(p+beside,s.ink,s.text);
  float much=mix(.22,1.,smoothstep(uInk.y+uInk.w*.20,uInk.y+uInk.w*.30,p.y));
  float ink=s.ink+((grit.x+small.x)*.55+(hash(floor(p*.9))-.5)*.5)*mix(.3,1.,much);
  float full=grooveOf(l),groove=full,dent=letterOf(ink,much);
  float in_=smoothstep(.75,-.55,ink);
  // The rim is lumps, not a wall.
  float lumps=.35+1.1*smoothstep(.25,.8,noise(p*.33)*.6+hash(floor(p*.62))*.4); groove=min(groove,0.)+max(groove,0.)*lumps;
  float line=1.-smoothstep(.62,1.02,l.x),bare=max(line,in_);
  float down=min(groove,0.)+min(dent,0.),up=max(groove,0.)+max(dent,0.);
  float h=mix(g.x,5.5,bare)+down+up*(.75+.5*small.x);

  // The light of the stars comes from where the two are.
  vec2 to=normalize(vec2(.72,-.70)); float rise=.60,free=1.,jit=.6+.7*hash(gl_FragCoord.xy);
  for(int i=ZERO;i<9;i++){
    float f=float(i)+jit,t=1.*f+.30*f*f; vec2 a=p+to*t; float ia=inkAt(a); vec2 la=lineBy(a+beside*.6,ia,s.text);
    float b=max(1.-smoothstep(.62,1.02,la.x),smoothstep(.55,-.75,ia));
    float there=mix(groundHeight(a,0.),5.5,b)+grooveOf(la)+letterOf(ia,much);
    free=min(free,1.-(there-h-t*rise)/(1.1+t*.16));
  }
  free=clamp(free,0.,1.)*(1.-looseShade(p,to));

  vec2 dl=vec2(grooveOf(lineBy(p+beside+vec2(1.2,0.),s.ink,s.text))-full,grooveOf(lineBy(p+beside+vec2(0.,1.2),s.ink,s.text))-full)/1.2;
  vec2 di=vec2(letterOf(ink+inkAt(p+vec2(1.2,0.))-s.ink,much)-dent,letterOf(ink+inkAt(p+vec2(0.,1.2))-s.ink,much)-dent)/1.2;
  // The letters were scraped out stroke by stroke.
  vec2 across=normalize(vec2(.34,1.)); float rake=noise(vec2(dot(p,vec2(across.y,-across.x))*.035,dot(p,across)*.62));
  vec2 slope=g.yz*(1.-bare)*1.05+dl+di+grit.yz*mix(1.5,.8,bare)+across*(rake-.5)*.34*smoothstep(0.,-2.,ink)+(vec2(hash(floor(p*1.2)+3.),hash(floor(p*1.2)+19.))-.5)*.34*bare;
  vec3 n=normalOf(slope);

  float kind=g.w,tone=kind<.47?.28+.5*noise(p*.23)+.9*max(0.,.3-kind):clamp((kind-(kind<.665?.5:kind<.84?.68:.86))/.13,0.,1.);
  vec3 soil=vec3(.150,.108,.070)*(.42+1.15*tone)*(1.+.5*wide.x+.25*small.x);
  vec3 moss=mix(vec3(.030,.070,.022),vec3(.135,.255,.070),tone);
  vec3 needle=mix(vec3(.13,.080,.045),vec3(.36,.25,.14),tone);
  vec3 stick=mix(vec3(.13,.095,.065),vec3(.42,.32,.22),tone*.4+.6*relief(vec2(p.x+p.y,p.y-p.x)*vec2(.2,1.2),60.).x);
  vec3 color=kind<.47?soil:kind<.665?moss:kind<.84?needle:stick;
  // Beside a line and a letter lies what was thrown up: it is dry, so it is light. In the line it is moist and dark.
  float crumb=hash(floor(p*.85)),dry=clamp(smoothstep(.35,1.5,up)*(.55+.65*crumb),0.,1.);
  color=mix(color,DRY*(.62+.75*crumb),dry*(1.-in_));
  color=mix(color,DEEP*(.6+1.*crumb)*(1.+2.6*smoothstep(.30,.95,l.x)),line*(1.-in_));
  vec3 pale=PALE*(.74+.44*hash(floor(p*1.3))+.12*small.x)*(.93+.10*rake);
  color=mix(color,pale,in_*(.88+.12*small.x));

  vec3 star=mix(vec3(.86,.93,1.06),still(p,90.)*vec3(1.2,1.25,1.3)+.12,.22);
  vec3 lamp=normalize(vec3(to*.80,.62));
  float face=max(0.,dot(n,lamp))/.62;
  // A soft pool of light on the title and to the right, where the picture shines.
  vec2 o=(p-uPool.xy)/uPool.zw; float pool=exp(-dot(o,o));
  vec3 light=star*(face*free*(.50+.90*pool)+.17+.13*pool)+vec3(.02,.04,.10)*(1.-n.y);
  vec3 c=color*light*(1.06+.30*in_);
  c+=star*step(.994,hash(floor(p*1.1)+7.))*face*free*pool*in_*.35;

  float under=smoothstep(uInk.y+uInk.w-6.,uInk.y+uInk.w+46.,p.y);
  float side=mix(smoothstep(uShade.y,uShade.x,p.x),1.,uPhone);
  c*=1.-.85*under*side*(1.-.60*dry*smoothstep(4.,14.,s.text));
  vec4 bits=looseAt(p);
  c=c*(1.-bits.a)+bits.rgb*(1.-.5*under*side);

  // Where the ground ends: in tufts, softly, before the two.
  float man=mix(s.people,max(s.people,(p.y-uInk.y+26.)*7.),uPhone);
  float edge=min(dot(p-uEdge.xy,uEdge.zw),man-16.);
  float cover=smoothstep(-10.,170.,edge+(g.x-6.)*4.+wide.x*46.+small.x*16.);
  float letter=inside(ink-.4);
  // Where no ground is, the title still has its own dark rim.
  float halo=smoothstep(7.,0.,s.ink)*.55*(1.-cover);
  float a=max(cover,letter);
  c=mix(c,pale*star*1.75,letter*(1.-cover));
  c=mix(c*a/max(a,halo),c,step(halo,a));
  return vec4(c,max(max(a,halo),bits.a));
}`;

/** What the stick throws up. */
export const FLYING = `
vec3 looseColor(float tone,float seed){return mix(vec3(.10,.072,.048),vec3(.60,.46,.31),clamp(tone,0.,1.));}`;

const HEAD = `#version 300 es
precision highp float;
`;
export const LINE_VERTEX = `${HEAD}
layout(location=0) in vec4 aAt; layout(location=1) in vec2 aIs; uniform vec4 uAt;
out vec2 vP; flat out vec4 vAt; flat out vec2 vIs;
void main(){
  vec2 q=vec2(float(gl_VertexID&1),float(gl_VertexID>>1)),w=aAt.zw-aAt.xy;
  float far=length(w); vec2 u=far>.01?w/far:vec2(1.,0.),n=vec2(-u.y,u.x); float r=aIs.x*${REACH.toFixed(1)};
  vP=aAt.xy+u*mix(-r,far+r,q.x)+n*(q.y*2.-1.)*r; vAt=aAt; vIs=aIs;
  gl_Position=vec4((vP-uAt.xy)/uAt.zw*2.-1.,0.,1.);
}`;
export const LINE_FRAGMENT = `${HEAD}
in vec2 vP; flat in vec4 vAt; flat in vec2 vIs; out vec4 outColor;
void main(){
  vec2 w=vAt.zw-vAt.xy,o=vP-vAt.xy;
  float d=length(o-w*clamp(dot(o,w)/max(dot(w,w),.01),0.,1.))/vIs.x;
  // The wind fills it from the edges.
  float q=1.-d/${REACH.toFixed(1)}-(1.-vIs.y);
  if(q<=0.) discard;
  outColor=vec4(q,vIs.x*mix(.5,1.,vIs.y)/16.,0.,1.);
}`;
