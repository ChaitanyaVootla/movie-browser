import { litFragment } from "../kit";
import { SETS, TUBE_GLSL, type Tube } from "./sets";

/**
 * The four cabinets. Each is drawn once into a bitmap and its shader thrown away; the glass is
 * painted live on top (screen.glsl.ts). `uBeam` = 1 draws only what the tube lights.
 */
const f = (v: number) => v.toFixed(4);
const COMMON = (t: Tube) => `
uniform float uBeam;
${TUBE_GLSL}
const vec3 T=vec3(${f(t.x)},${f(t.y)},${f(t.z)}); const vec2 TH=vec2(${f(t.w)},${f(t.h)});
float tube(vec2 q){return tubeSd(q-T.xy,TH,${f(t.bow)},${f(t.r)});}
// Cuts the funnel the glass sits in: as wide as the glass at its bottom, wider at the front.
float sink(float d,vec3 p,float front,float flare){float ts=tube(p.xy);float w=flare*clamp((p.z-T.z)/(front-T.z),0.,1.4);return max(d,-max((ts-w)*.8,T.z-p.z));}
vec3 veneer(vec3 p,vec3 light,vec3 dark,float seed){
  // Long figure along y, cathedral arches, fine pores.
  vec3 q=vec3(p.x*5.5+p.z*5.5,p.y*.62,seed);float warp=fbm(q*vec3(.8,1.5,1.));
  float ring=.5+.5*sin((q.x*1.5+warp*6.5)*3.1);float pores=vnoise(vec3((p.x+p.z)*92.,p.y*7.,seed));
  vec3 c=mix(light,dark,.16+.55*ring*ring*smoothstep(.2,.8,warp)+.30*vnoise(q*vec3(9.,1.2,1.)));
  return c*(1.-.34*smoothstep(.62,.9,pores));}
// Light from the glass on what stands round it.
vec3 beam(vec3 p,vec3 n,vec3 c){vec3 l=vec3(T.xy+clamp(p.xy-T.xy,-TH*.75,TH*.75),T.z)-p;l.z-=.015;float d=length(l);float e=max(dot(n,l/d),0.);
  float up=max(p.z-T.z,0.)/(d+.05);return c*uBeam*(e*(.25+up)*.075/(d*d+.012)+.05*exp(-d*7.)*max(n.z,0.));}
// What a surface becomes: black where the glass sits, only what the tube lights in the second drawing. Called once: Windows copies it to every call.
Mat give(vec3 p,vec3 n,Mat m){
  bool pit=p.z>T.z-.03&&p.z<T.z+.012&&tube(p.xy)<.004;
  if(pit) m=Mat(vec3(.004),.08,0.,vec3(0));
  else if(uBeam>.5) m=Mat(vec3(0),1.,0.,beam(p,n,mix(m.albedo,vec3(.5),m.metal*.4)+.02));
  return m;}
float dust(vec3 p,vec3 n){return smoothstep(.75,1.,n.y)*(.35+.65*vnoise(p*9.));}
`;

const FIFTIES = `
float box(vec3 p){
  float d=sdRoundBox(p-vec3(0,.18,0),vec3(.70,.66,.36),.03);
  d=sink(d,p,.36,.085);
  return max(d,-sdBox(p-vec3(0,-.275,.40),vec3(.585,.165,.075)));}
float trim(vec3 p){                                                      // brass round the glass, a brass bead round the cloth
  float a=max(abs(tube(p.xy)-.098)-.013,abs(p.z-.362)-.014);
  vec2 q=abs(p.xy-vec2(0,-.275))-vec2(.592,.172);float b=length(vec2(max(q.x,q.y),p.z-.362))-.009;return min(a,b);}
float slabs(vec3 p){vec3 q=p;q.y=abs(p.y-.18)-.685;return sdRoundBox(q,vec3(.745,.03,.405),.018);}
float knobs(vec3 p){vec3 q=vec3(abs(p.x)-.60,p.y+.045,p.z-.385);float d=sdCyl(q.xzy,.052-.006*smoothstep(.0,.04,q.z),.034)-.006;return min(d,sdCyl(vec3(p.x,p.z-.366,p.y+.045),.026,.006));}
float legs(vec3 p){vec3 q=vec3(abs(p.x)-.54,p.y,abs(p.z)-.25);return sdCone2(q,vec3(0,-.50,0),vec3(.065,-.93,.05),.052,.026)*.9;}
float ears(vec3 p){vec3 q=vec3(p.x,p.y-.93,p.z+.08);float d=sdEllipsoid(q,vec3(.15,.052,.10));
  float r=sdCapsule(p,vec3(.03,.95,-.08),vec3(.47,1.36,-.16),.0085);r=min(r,sdCapsule(p,vec3(-.03,.95,-.08),vec3(-.36,1.40,-.13),.0085));
  r=min(r,min(sdSphere(p-vec3(.47,1.36,-.16),.021),sdSphere(p-vec3(-.36,1.40,-.13),.021)));return min(d,r);}
float map(vec3 p){return min(min(min(box(p),trim(p)),min(slabs(p),knobs(p))),min(legs(p),ears(p)));}
Mat stuff(vec3 p,vec3 n){
  float a=box(p),b=trim(p),c=slabs(p),d=knobs(p),e=legs(p),g=ears(p),m=min(min(min(a,b),min(c,d)),min(e,g));
  float fine=fbm(p*23.);
  if(m==b||(m==d&&abs(p.x)<.1)) return Mat(mix(vec3(.80,.56,.24),vec3(.33,.20,.07),smoothstep(.45,.75,fine)),.30,1.,vec3(0));
  if(m==d){float cap=smoothstep(.030,.026,length(vec2(abs(p.x)-.60,p.y+.045)));return Mat(mix(vec3(.075,.036,.018),vec3(.85,.62,.28),cap),mix(.28,.3,cap),cap,vec3(0));}
  if(m==g){bool rod=length(p.xz-vec2(0,-.08))>.12&&p.y>.965;return Mat(rod?vec3(.62,.60,.55):vec3(.045,.022,.014),rod?.28:.3,rod?1.:0.,vec3(0));}
  if(m==e&&p.y<-.83) return Mat(vec3(.76,.52,.22),.34,1.,vec3(0));
  if(m==a&&p.z>.30&&p.z<.335&&abs(p.x)<.59&&abs(p.y+.275)<.17){                 // speaker cloth: gold thread in brown
    vec2 w=p.xy*vec2(170.,170.);float weave=(.5+.5*sin(w.x))*(.5+.5*sin(w.y+3.14*step(0.,sin(w.x*.5))));
    float fleck=step(.84,hash21(floor(p.xy*vec2(96.,52.))));
    vec3 col=mix(vec3(.20,.125,.052),vec3(.50,.35,.15),weave)+fleck*vec3(.17,.12,.045);
    col*=.62+.5*vnoise(vec3(p.xy*4.,2.));return Mat(col*.8,.85,0.,vec3(0));}
  if(m==a&&p.z>T.z-.02&&p.z<.358&&tube(p.xy)<.09) return Mat(vec3(.52,.44,.29)*(.85+.3*fine),.45,0.,vec3(0));   // cream mask round the glass
  vec3 q=(m==c||abs(n.y)>.7)?p.yxz:p;
  vec3 col=veneer(q,vec3(.40,.165,.058),vec3(.115,.036,.012),m==c?4.:1.);
  float worn=smoothstep(.62,.80,fbm(p*vec3(6.,6.,6.)+3.))*smoothstep(.33,.36,abs(p.z)+.03*abs(p.x));
  col=mix(col,vec3(.46,.25,.11),worn*.35);
  col=mix(col,vec3(.30,.27,.20),dust(p,n)*.30);
  return Mat(col,.26+.25*fine,0.,vec3(0));}`;

const SIXTIES = `
float box(vec3 p){
  float d=sdRoundBox(p-vec3(0,.10,0),vec3(1.0,.42,.33),.03);
  d=max(d,-sdRoundBox(p-vec3(0,.10,.37),vec3(.95,.37,.055),.02));         // a frame of teak round a set-back front
  return sink(d,p,.315,.05);}
float ring(vec3 p){return max(abs(tube(p.xy)-.058)-.010,abs(p.z-.318)-.012);}
float plate(vec3 p){return sdRoundBox(p-vec3(.62,.10,.318),vec3(.285,.325,.012),.006);}
float dial(vec3 p){vec3 q=p-vec3(.62,.245,.345);float d=sdCyl(q.xzy,.125,.018)-.006;vec3 k=q-vec3(0,0,.035);
  float r=.052+.004*cos(atan(k.y,k.x)*14.);d=min(d,sdCyl(k.xzy,r,.03)-.005);
  vec3 s=vec3(abs(p.x-.62)-.14,p.y-.045,p.z-.345);return min(d,sdCyl(s.xzy,.036,.022)-.005);}
float legs(vec3 p){vec3 q=vec3(abs(p.x),p.y,abs(p.z));float d=sdCone2(q,vec3(.70,-.30,.19),vec3(.88,-.94,.27),.045,.018);
  return min(d*.9,sdRoundBox(vec3(q.x,p.y+.345,q.z-.19),vec3(.74,.026,.022),.008));}
float ears(vec3 p){float d=sdCyl(p-vec3(.30,.545,-.05),.10,.022)-.008;vec3 o=vec3(.30,.56,-.05);
  float r=min(sdCapsule(p,o,vec3(.88,1.16,-.12),.008),sdCapsule(p,o,vec3(-.26,1.20,-.10),.008));
  r=min(r,min(sdSphere(p-vec3(.88,1.16,-.12),.019),sdSphere(p-vec3(-.26,1.20,-.10),.019)));return min(d,r);}
float map(vec3 p){return min(min(min(box(p),ring(p)),min(plate(p),dial(p))),min(legs(p),ears(p)));}
Mat stuff(vec3 p,vec3 n){
  float a=box(p),b=ring(p),c=plate(p),d=dial(p),e=legs(p),g=ears(p),m=min(min(min(a,b),min(c,d)),min(e,g));
  float fine=fbm(p*23.);
  if(m==b) return Mat(vec3(.74,.73,.70),.22,1.,vec3(0));
  if(m==c){                                                              // brushed aluminium; the loudspeaker is a field of slots
    vec2 q=p.xy-vec2(.62,-.105);float slot=smoothstep(.30,.42,abs(fract(q.y*34.)-.5))*step(abs(q.x),.235)*step(abs(q.y),.092);
    float brush=vnoise(vec3(p.x*3.,p.y*210.,1.));
    return Mat(mix(vec3(.60,.60,.57)*(.72+.42*brush),vec3(.012),slot),mix(.36,.9,slot),1.-slot,vec3(0));}
  if(m==d){vec2 q=p.xy-vec2(.62,.245);float r=length(q),an=atan(q.y,q.x);bool big=r<.15;
    float tick=big?smoothstep(.55,.8,cos(an*13.))*step(.082,r)*step(r,.112):0.;float knob=big?step(r,.066):1.;
    float mark=big?step(abs(q.x),.007)*step(0.,q.y)*step(.37,p.z):0.;
    vec3 col=mix(vec3(.016),vec3(.75,.73,.68),max(tick,mark));if(knob>.5&&mark<.5) col=vec3(.64,.62,.58);
    return Mat(col,knob>.5?.25:.4,knob*(1.-mark),vec3(0));}
  if(m==g){bool rod=p.y>.59;return Mat(rod?vec3(.66,.65,.62):vec3(.02),rod?.25:.35,rod?1.:0.,vec3(0));}
  if(m==e&&p.y<-.85) return Mat(vec3(.76,.52,.22),.34,1.,vec3(0));
  if(m==a&&p.z>T.z-.02&&p.z<.325&&abs(p.x)<.955&&abs(p.y-.10)<.375){
    if(tube(p.xy)<.05) return Mat(vec3(.018),.42,0.,vec3(0));
    return Mat(vec3(.60,.55,.43)*(.86+.2*fine),.42,0.,vec3(0));}      // ivory lacquer
  vec3 q=(m==e)?p:(abs(n.x)>.7?p:p.yxz);
  vec3 col=veneer(q,vec3(.52,.26,.095),vec3(.21,.082,.026),2.);
  col=mix(col,vec3(.36,.33,.25),dust(p,n)*.28);
  return Mat(col,.36+.22*fine,0.,vec3(0));}`;

const SEVENTIES = `
float shell(vec3 p){
  vec3 q=p-vec3(0,.23,0);float d=sdRoundBox(q,vec3(.82,.61,.46),.27);
  float mouth=length(max(abs(q.xy)-vec2(.70,.49)+.21,0.))-.21;           // open in front, a thick rolled edge
  d=smax(d,-max(mouth,.385-p.z),.05);
  return sink(d,p,.385,.028);}
float bezel(vec3 p){return max(abs(tube(p.xy)-.045)-.020,abs(p.z-.385)-.017)-.006;}
float knobs(vec3 p){vec3 q=p-vec3(.515,.47,.41);q.y=abs(q.y+.085)-.085;float d=sdCyl(q.xzy,.058,.030)-.008;
  vec3 s=p-vec3(.515,.125,.40);s.y-=.062*clamp(floor(s.y/.062+.5),-2.,2.);return min(d,sdRoundBox(s,vec3(.062,.018,.020),.008));}
float foot(vec3 p){float y=clamp((-.40-p.y)/.55,0.,1.);float r=.085+.42*pow(y,3.4)-.03*sin(y*3.14);
  float d=max(length(p.xz)-r,abs(p.y+.665)-.275)*.62;return min(d,sdCyl(p-vec3(0,-.41,0),.12,.022)-.008);}
float loop(vec3 p){vec3 q=p-vec3(.22,1.10,-.10);float d=sdTorus(q.xzy,.215,.0095);return min(d,sdCyl(p-vec3(.22,.865,-.10),.045,.035)-.008);}
float map(vec3 p){return min(min(min(shell(p),bezel(p)),knobs(p)),min(foot(p),loop(p)));}
Mat stuff(vec3 p,vec3 n){
  float a=shell(p),b=bezel(p),c=knobs(p),d=foot(p),e=loop(p),m=min(min(min(a,b),c),min(d,e));
  float fine=fbm(p*19.),scuff=smoothstep(.62,.78,fbm(p*vec3(5.,9.,5.)));
  if(m==b) return Mat(vec3(.012),.35,0.,vec3(0));
  if(m==c) return Mat(vec3(.70,.69,.67),p.y>.28?.16:.24,1.,vec3(0));
  if(m==e||(m==d&&p.y>-.445)) return Mat(vec3(.72,.71,.69),.14,1.,vec3(0));
  if(m==d) return Mat(vec3(.66,.60,.47)*(.88+.18*fine)*(1.-.35*smoothstep(-.88,-.95,p.y)),.24,0.,vec3(0));
  if(tube(p.xy)<.035&&p.z<.40) return Mat(vec3(.010),.5,0.,vec3(0));
  vec2 q=abs(p.xy-vec2(0,.23))-vec2(.70,.49)+.21;
  if(p.z<.40&&n.z>.6&&length(max(q,0.))-.21<.0){                          // cream face, brown stripes under the controls
    float st=step(.30,p.x)*step(p.y,-.045)*step(.5,fract(p.y*23.));
    return Mat(mix(vec3(.66,.58,.42)*(.88+.18*fine),vec3(.20,.085,.03),st),.38,0.,vec3(0));}
  vec3 col=vec3(.80,.155,.012)*(.88+.18*fine);
  col=mix(col,vec3(.85,.36,.14),scuff*.18);col=mix(col,vec3(.55,.34,.20),dust(p,n)*.22);
  return Mat(col,.20+.16*fine,0.,vec3(0));}`;

const EIGHTIES = `
float box(vec3 p){
  float d=sdRoundBox(p-vec3(0,.33,0),vec3(.88,.62,.40),.028);
  d=max(d,-sdBox(p-vec3(.665,.33,.42),vec3(.165,.55,.035)));
  d=max(d,-max(abs(tube(p.xy)-.075)-.006,.385-p.z));                       // a groove round the front
  return sink(d,p,.40,.042);}
float bits(vec3 p){                                                      // two columns of channel buttons, two knobs
  vec3 q=p-vec3(.665,.56,.392);q.x=abs(q.x)-.066;q.y-=.082*clamp(floor(q.y/.082+.5),-2.,2.);
  float d=sdRoundBox(q,vec3(.046,.025,.018),.008);
  vec3 k=p-vec3(.665,.255,.40);k.x=abs(k.x)-.07;return min(d,sdCyl(k.xzy,.042,.024)-.005);}
float deck(vec3 p){float d=sdRoundBox(p-vec3(-.02,-.44,.02),vec3(.70,.085,.36),.014);
  return max(d,-sdBox(p-vec3(-.24,-.41,.39),vec3(.33,.034,.018)));}
float shelf(vec3 p){return min(sdRoundBox(p-vec3(0,-.312,0),vec3(.90,.018,.40),.008),sdRoundBox(p-vec3(0,-.548,0),vec3(.84,.016,.38),.008));}
float frame(vec3 p){vec3 q=vec3(abs(p.x)-.82,p.y,abs(p.z)-.33);float d=sdCapsule(q,vec3(0,-.32,0),vec3(0,-.86,0),.021);
  d=min(d,sdCapsule(vec3(p.x,p.y+.80,q.z),vec3(-.82,0,0),vec3(.82,0,0),.013));vec3 w=q-vec3(0,-.905,0);return min(d,sdCyl(w.yxz,.042,.018)-.004);}
float ears(vec3 p){vec3 o=vec3(.10,.95,-.25);float r=min(sdCapsule(p,o,vec3(.62,1.40,-.32),.0075),sdCapsule(p,o,vec3(-.30,1.42,-.30),.0075));
  r=min(r,min(sdSphere(p-vec3(.62,1.40,-.32),.014),sdSphere(p-vec3(-.30,1.42,-.30),.014)));return min(r,sdRoundBox(p-vec3(.10,.96,-.25),vec3(.07,.025,.04),.01));}
float map(vec3 p){return min(min(min(box(p),bits(p)),min(deck(p),shelf(p))),min(frame(p),ears(p)));}
float dash(vec2 q,vec2 c,vec2 h){vec2 d=abs(q-c)-h;return step(max(d.x,d.y),0.);}
// 12:00, never set.
float clock(vec2 q){float s=dash(q,vec2(-.075,0),vec2(.004,.022));
  s+=dash(q,vec2(-.038,.022),vec2(.013,.003))+dash(q,vec2(-.038,0),vec2(.013,.003))+dash(q,vec2(-.038,-.022),vec2(.013,.003))+dash(q,vec2(-.025,.011),vec2(.003,.011))+dash(q,vec2(-.051,-.011),vec2(.003,.011));
  s+=dash(q,vec2(-.004,.009),vec2(.003))+dash(q,vec2(-.004,-.009),vec2(.003));
  vec2 z=vec2(abs(q.x-.05)-.021,q.y);s+=dash(z,vec2(0),vec2(.0135,.025))-dash(z,vec2(0),vec2(.0075,.019));return clamp(s,0.,1.);}
Mat stuff(vec3 p,vec3 n){
  float a=box(p),b=bits(p),c=deck(p),d=shelf(p),e=frame(p),g=ears(p),m=min(min(min(a,b),min(c,d)),min(e,g));
  float fine=fbm(p*21.),grit=vnoise(p*150.);
  if(m==e||m==g){bool wheel=m==e&&p.y<-.865;return Mat(wheel?vec3(.02):vec3(.66,.67,.69),wheel?.6:.17,wheel?0.:1.,vec3(0));}
  if(m==b){bool lit=p.y>.52&&p.y<.60&&p.x<.665;return Mat(p.y<.32?vec3(.055):vec3(.30,.30,.31),.35,p.y<.32?.0:.5,lit?vec3(.55,.012,.004):vec3(0));}
  if(m==d) return Mat(vec3(.035,.045,.045),.07,.2,vec3(0));
  if(m==c){float w=p.z>.365?clock(p.xy-vec2(.38,-.41)):0.;float win=p.z>.365?dash(p.xy,vec2(.38,-.41),vec2(.125,.036)):0.;
    float keys=p.z>.365?dash(vec2(fract(p.x*13.)-.5,p.y),vec2(0,-.487),vec2(.34,.012))*step(-.55,p.x)*step(p.x,.55):0.;
    return Mat(mix(mix(vec3(.013)*(.7+.6*grit),vec3(.004),win),vec3(.22),keys),mix(.42,.1,win),0.,vec3(.08,1.0,.72)*w*1.6);}
  if(m==a&&p.z>.375&&p.z<.392&&p.x>.49){                                  // silver control panel, louvres at the foot
    float slat=step(p.y,.16)*step(-.17,p.y)*step(.5,fract(p.y*27.));
    return Mat(mix(vec3(.34,.34,.35)*(.8+.3*vnoise(vec3(p.x*200.,p.y*3.,1.))),vec3(.008),slat),mix(.34,.9,slat),.8*(1.-slat),vec3(0));}
  if(m==a&&(abs(n.x)>.6||n.y>.6)&&p.z<.36){                               // printed wood on the sides
    vec3 col=veneer(abs(n.y)>.6?p.yxz:p.xzy,vec3(.27,.125,.050),vec3(.085,.034,.013),3.);
    return Mat(mix(col,vec3(.28,.26,.22),dust(p,n)*.3),.42,0.,vec3(0));}
  return Mat(vec3(.012,.012,.0135)*(.7+.6*grit)+.006*smoothstep(.6,.8,fine),.50,0.,vec3(0));}`;

/** The tube's light is laid over the set, so it carries its own cover. */
const beamAlpha = (src: string) => src.replace("outColor=c/float(n*n);", "c/=float(n*n);if(uBeam>.5)c.a=max(c.r,max(c.g,c.b));outColor=c;");
const MATERIAL = "\nMat material(vec3 p,vec3 n){return give(p,n,stuff(p,n));}";
export const CABINETS: readonly string[] = [FIFTIES, SIXTIES, SEVENTIES, EIGHTIES].map((body, i) => beamAlpha(litFragment(COMMON(SETS[i].tube) + body + MATERIAL)));
