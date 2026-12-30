/**
 * The picture itself, drawn anew: the haze of the still with its people, the place where space is torn open, what is to
 * be seen through it (bent round the cube as light is bent round a heavy star), the title in front of it, and the light
 * the cube throws on all of them, sliding as it turns.
 */
import { HEAD } from "./scene.glsl";
import { CELL } from "./rift";

/** Two skies painted once: below the cold one that shows at rest, above it the warm heart of a galaxy that lies behind. */
export const SKY = [2048, 2048] as const;
export const SKY_SPAN = 860;
export const SKY_FRAG = `${HEAD}
float gas(vec2 q, float z){
  float s=0., a=.5, k=2.6; vec2 at=q;
  for (int i=ZERO;i<7;i++){ s+=a*n3s(vec3(at*k/32.,z+float(i)*.137)).x; a*=.52; k*=1.97; at+=vec2(.37,.19); }
  return s;
}
void main(){
  // The cube hangs before the middle; a bright river of gas runs over the title and down to it, dark dust before it.
  vec2 at=gl_FragCoord.xy/${(SKY[1] / 2).toFixed(1)}; bool warm=at.y>1.; float z=warm?.43:0.;
  vec2 q=vec2(at.x,fract(at.y))-vec2(1.,.5);
  vec2 w=vec2(gas(q,.1+z),gas(q+3.7,.3+z))-.52;
  float v=gas(q+w*1.2,.5+z), f=gas(q*1.6+w*2.1+1.3,.7+z), dust=gas(q*1.7-w*1.6+7.1,.9+z), other=gas(q*1.1+w*.8+4.9,.2+z), fil=gas(q*4.3+w*3.1+2.2,.4+z);
  float off=q.y-.32*q.x+w.y*.9, near=exp(-pow(off/.075,2.)), wide=exp(-pow(off/.20,2.));
  float body=soft(.47,.76,v+.07*wide), thread=pow(1.-min(abs(f*2.-1.04)*2.6,1.),4.);
  vec3 c=vec3(.0006,.0016,.0075)+vec3(.003,.013,.075)*soft(.44,.74,v)*(.25+wide);
  c+=vec3(.008,.085,.42)*body*body*(.05+wide)*.95+vec3(.05,.36,.70)*thread*body*(.08+.9*wide);
  c+=vec3(.46,.78,.98)*pow(body,4.)*near*.62;
  c+=vec3(.52,.09,.32)*soft(.54,.74,other)*wide*(1.-.5*near)*.85;
  vec2 e=q-vec2(-.60,-.205)+w*.35;
  c+=vec3(1.,.60,.36)*(exp(-dot(e,e)/.0016)*.55+exp(-dot(e,e)/.012)*.16)*(.15+body);
  c*=(1.-.95*soft(.49,.62,dust)*(.25+.75*wide))*(1.-.80*soft(.50,.62,fil)*wide)*(1.+.9*soft(.46,.34,fil)*wide);
  if (warm){
    // The core stands right behind the cube; out from it gold turns to ember, rose and violet, and lanes of dust cross it.
    float a=q.y-.30*q.x+w.y*.55, along=q.x+w.x*.5, core=exp(-(a*a/.0085+along*along/.085)), disc=exp(-(a*a/.036+along*along/.75));
    float lane=soft(.47,.60,dust)*exp(-pow((a-.02)/.11,2.)), veil=soft(.42,.72,v+.16*disc);
    float ridge=pow(1.-min(abs(fil*2.-1.03)*3.2,1.),3.);
    c=vec3(.0040,.0008,.0110)+vec3(.045,.004,.110)*soft(.42,.68,other)*(.2+.8*disc);
    c+=vec3(.52,.012,.095)*veil*veil*(.06+disc)*.85+vec3(1.,.17,.022)*(thread*1.1+ridge*.45)*veil*disc;
    c+=vec3(1.,.30,.040)*pow(veil,3.)*disc*disc*.50+vec3(1.,.60,.22)*core*(.25+1.1*veil*veil)*1.15;
    c*=(1.-.95*lane)*(1.-.78*soft(.49,.60,fil)*(1.-.5*core))*(1.+1.1*soft(.46,.33,fil));
  }
  o=vec4(sqrt(max(c,0.)),1.);
}`;

export const SPACE_FRAG = `${HEAD}
uniform sampler2D uStill, uLogo, uRift, uSky;
uniform vec4 uInk;        // the title's box; width 0 = no title to read
uniform float uPad;       // clear rim of its picture, px
uniform vec2 uGrid;       // cells of the rift
uniform vec4 uRing[2];    // x, y, radius, power
uniform vec4 uState;      // charge, open, bend, how far the light falls
uniform vec3 uSlide;      // how far space has slid by turning the cube; the breath of the rift
uniform vec4 uOpen;       // middle and size of the open figure, its share
uniform vec2 uFour;       // how far it is turned through the fourth dimension
const vec3 BASE = vec3(.0,.0030,.0050);

float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec4 logo(vec2 p, float lod){ vec2 u=(p-uInk.xy+uPad)/(uInk.zw+2.*uPad); return textureLod(uLogo,u,lod); }
// The rift's cells without their grid: px to the torn edge (positive in the opening), px to what the hand tore, how new, people (+) or words (-).
vec4 rift(vec2 p){
  vec2 g=p/${CELL.toFixed(1)}-.5, i=floor(g), f=g-i, k=1.-f;
  vec2 w0=k*k*k/6., w3=f*f*f/6., w1=(4.-6.*f*f+3.*f*f*f)/6., g0=w0+w1, g1=1.-g0;
  vec2 a=(i-.5+w1/g0)/uGrid, b=(i+1.5+w3/g1)/uGrid;
  return mix(mix(textureLod(uRift,b,0.),textureLod(uRift,vec2(a.x,b.y),0.),g0.x),mix(textureLod(uRift,vec2(b.x,a.y),0.),textureLod(uRift,a,0.),g0.x),g0.y);
}
// The still, its haze led on to the left; linear.
vec3 haze(vec2 p, float lod){
  vec2 u=(p-uPhoto.xy)/uPhoto.zw; float off=max(-u.x,0.);
  u.x=u.x<0.?-u.x*.55:u.x;
  vec3 c=lin(textureLod(uStill,u,lod+min(off*14.,4.)).rgb);
  vec2 q=p-uShown.xy;
  if (uPage.y>.5){
    float down=soft(uShown.w*.74,uShown.w*1.12,q.y);
    return mix(c,vec3(.004,.030,.040)*mix(1.,.45,soft(uShown.w,uView.w,q.y)),down);
  }
  c*=mix(.13,1.,soft(-.02,.50,p.x/uView.z));
  return mix(c,BASE,soft(uPage.x,0.,uShown.w-q.y)*.94);
}
vec3 stars(vec2 q, float cell, float seed, float size){
  vec2 g=q/cell, i=floor(g); float w=hash(i+seed), m=pow(hash(i*1.31+seed+7.7),7.), tone=hash(i+seed*3.1+2.2);
  if (w>.62) return vec3(0.);
  float l=length(g-i-.22-.56*vec2(hash(i+seed+1.3),hash(i+seed+4.9)))*cell, s=max(size*(.62+.75*m),.62/uDpr);
  return mix(vec3(.58,.78,1.),vec3(1.,.82,.62),step(.88,tone))*(exp(-l*l/(s*s))*(.16+3.2*m)+m*.16*exp(-l/(s*3.2)));
}
vec3 sky(vec2 q, float warm){
  vec2 u=q/vec2(${(SKY_SPAN * 2).toFixed(1)},${SKY_SPAN.toFixed(1)})+.5;
  return lin(texture(uSky,vec2(u.x,(clamp(1.-abs(mod(u.y,2.)-1.),.001,.999)+warm)*.5)).rgb);
}
// Behind far space lies another: the warm heart of a galaxy. It shows where the hand tears.
vec3 heart(vec2 p, float deep, float quiet){
  vec2 q=(p-uBlock.xy)*.95+uSlide.xy*22.; vec4 fine=n3s(vec3(q*.0026,.9));
  vec3 c=sky(q,1.)*(.45+1.1*fine.y)*(1.25+.35*deep);
  return c+quiet*(stars(q,9.,21.7,.62)*1.1+stars(q,27.,25.1,.9)*2.+stars(q,77.,29.4,1.3)*2.8)*vec3(1.,.88,.74);
}
// Far space, bent round the cube.
vec3 cosmos(vec2 p){
  vec2 d=p-uBlock.xy; float r=length(d)+.01, E=uBlock.w*1.13;
  vec2 q=p-d*min(E*E/(r*r),2.4)*(1.-.75*uState.y);
  vec2 far=q-uBlock.xy+uSlide.xy*16.;
  vec3 c=sky(far,0.);
  vec4 fine=n3s(vec3(far*.0021,.3)), fi2=n3s(vec3(far*.0031+fine.xy*.08,.6));
  c*=(.40+.85*fine.y+.75*fi2.y)*(1.+.15*uState.y);
  c+=stars(q+uSlide.xy*24.,17.,1.7,.66)*.9+stars(q+uSlide.xy*38.,43.,5.1,.90)*1.5+stars(q+uSlide.xy*64.,118.,9.4,1.30)*2.4;
  return c;
}

void main(){
  vec2 p=here(), c0=uBlock.xy, d=p-c0;
  float r=length(d), R=uBlock.w, k=r/R; vec2 dir=d/max(r,1.);

  // The pull of the cube, and the shock that runs out from it: both bend all there is.
  vec2 bend=dir*R*uState.z*(1./max(k,.7))*soft(3.1,1.,k); float chill=0.;
  for (int i=ZERO;i<2;i++){
    vec4 g=uRing[i]; if (g.w<=0.) continue;
    vec2 e=p-g.xy; float l=length(e), t=(l-g.z)/(12.+g.z*.07), band=exp(-t*t);
    bend-=e/max(l,1.)*band*t*g.w*24.; chill+=g.w*band*soft(-1.7,.5,t);
  }
  vec4 here0=rift(p); float folk=1.-max(here0.w,0.);
  bend*=mix(.12,1.,folk);
  vec2 s=p+bend;

  // Where it is torn. The edge is frayed at three sizes, and hair cracks run on from it into the haze.
  vec4 cell=rift(s); float who=max(cell.w,0.), words=max(-cell.w,0.); vec2 slope=vec2(rift(s+vec2(6.,0.)).x,rift(s+vec2(0.,6.)).x)-cell.x; slope/=max(length(slope),.6);
  vec4 n1=n3s(vec3(s*.00062,.21)), n2=n3s(vec3(s*.00190+n1.xy*.05,.47)), n4=n3s(vec3(s*.0066,.83));
  float ragged=(n1.x-.5)*54.+(n2.y-.5)*26.+(n4.z-.5)*5., tame=1.-words;
  float edge=cell.x+uSlide.z*tame+ragged*soft(-90.,-30.,cell.x)*mix(.40,1.,tame);
  float crackle=exp(-pow((n2.x-.5)/.012,2.))*soft(.46,.60,n1.w)+.55*exp(-pow((n4.x-.5)/.022,2.))*soft(.56,.66,n2.w);
  edge+=crackle*22.*soft(-46.,-4.,edge)*tame;
  float in_=sat(edge*uDpr*.8+.5), one=1./uDpr;

  // The light: every face throws its own field, the bevels throw bright bars between them, the clouds inside throw veins.
  vec3 v=normalize(vec3(d.x,-d.y,-R*.62)), b=v*uTurn;
  if (uOpen.w>0.){
    vec2 cs=cos(uFour), sn=sin(uFour); float w=.75;
    vec4 f4=vec4(cs.x*b.x-sn.x*w,b.y,b.z,sn.x*b.x+cs.x*w); f4=vec4(f4.x,cs.y*f4.y-sn.y*f4.w,f4.z,sn.y*f4.y+cs.y*f4.w);
    b=mix(b,f4.xyz/(1.7-f4.w),uOpen.w)+1e-4;
  }
  vec3 ab=abs(b); float hi=max(ab.x,max(ab.y,ab.z)), lo=min(ab.x,min(ab.y,ab.z)), mid=ab.x+ab.y+ab.z-hi-lo, ed=mid/hi;
  vec3 f=b/hi;
  float face=.60+.40*sin(dot(step(vec3(hi-.001),ab)*sign(b),vec3(2.1,4.4,1.3)));
  float bar=exp(-pow((ed-.93)/.05,2.))*1.05-.40*exp(-pow((ed-.78)/.06,2.));
  vec4 n=n3s(f*.17+vec3(0.,uClock*.006,.3));
  float vein=exp(-pow((n.x-.5)/.030,2.))*soft(.35,.6,n.y)+.8*exp(-pow((n.z-.52)/.02,2.))*soft(.4,.65,n.w);
  float field=max(face*(.70+.55*n.y)+bar,.04), far=uState.w*R;
  float fall=1./(1.+pow(r/far,2.)*1.3), beam=uGlow*fall*(1.+.9*uState.y);

  // The haze. Near the tear it is drawn towards it; the light stands in it in shafts and lies on whoever is there.
  vec3 air=haze(s+slope*26.*exp(min(edge,0.)/30.)*(1.-who),0.);
  float lum=dot(air,vec3(.3,.5,.2)), fog=1.-who;
  vec3 cold=mix(vec3(.05,.42,1.),vec3(.55,.88,1.),sat(beam*field*.45));
  float calm=1.-.72*words; air*=1.-.45*words;
  air*=1.+cold*beam*(field*1.5+vein*.9)*mix(.75,1.35,fog)*calm;
  air+=cold*beam*fog*(field*.075+vein*.075)*calm;
  air*=1.-.42*exp(min(edge,0.)/11.)*fog;                                   // it is thin and turns up at the tear
  air+=vec3(.45,.82,1.)*chill*(.03+lum*.9)*fog;

  // Space, and the torn edge: a lip with a little thickness, a hair of light on it, and its glow on the haze.
  vec3 deep=cosmos(s);
  float ink=0.; vec2 kq=(s-uInk.xy-uInk.zw*.5)/max(uInk.zw*.5,1.);
  float still=uInk.z>0.?1.-.60*soft(1.5,.55,max(abs(kq.x)*.9,abs(kq.y)*.75)):1.; deep*=still;     // the title stands on calm sky
  float gleam=(.25+1.35*soft(.34,.66,n1.z)*(.5+n2.w))*mix(.50,1.,soft(5.5,1.4,k))*uGlow*mix(1.,.16,soft(.35,.9,words))*(1.-.8*who);
  gleam*=1.+1.9*cell.z+.8*uState.y+1.2*chill;
  deep*=mix(.17,1.,soft(1.04,1.95,k+uState.y))*(1.-.55*exp(-max(edge,0.)/16.));
  // Right round the cube the light of what stands behind it is drawn into arcs.
  float turned=uSlide.x*.35+.6, ct=cos(turned), st=sin(turned);
  vec4 arc=n3s(vec3(vec2(ct*dir.x-st*dir.y,st*dir.x+ct*dir.y)*.055,.37)), ar2=n3s(vec3(vec2(ct*dir.x+st*dir.y,ct*dir.y-st*dir.x)*.085,.71));
  float k1=(k-1.085-.05*arc.y)*R, k2=(k-1.17-.09*ar2.y)*R;
  deep+=(vec3(.42,.82,1.)*(exp(-pow(k1/max(1.,one),2.))*pow(soft(.40,.74,arc.x),2.)*1.5+exp(-pow(k2/max(.8,one),2.))*pow(soft(.46,.76,ar2.z),2.)*.8)
    +vec3(.03,.22,.75)*(exp(-pow(k1/9.,2.))*soft(.36,.74,arc.x)*.5+exp(-pow(k2/14.,2.))*soft(.4,.76,ar2.z)*.22))*uGlow*(1.-uState.y);
  // What the hand tore goes through far space too.
  if (cell.y>-30.){
    float e2=cell.y-9.+(ragged*.85+(n4.w-.5)*16.)*mix(.5,1.,tame)+crackle*16., in2=sat(e2*uDpr*.8+.5);
    deep=mix(deep*(1.-.5*exp(min(e2,0.)/7.)),heart(s,sat(e2/40.),1.-.8*words)*mix(1.,.55,words)*still*(1.-.6*exp(-max(e2,0.)/7.)),in2);
    deep+=(vec3(1.,.86,.66)*exp(-pow(e2/max(1.1,one),2.))+vec3(1.,.30,.05)*exp(-abs(e2)/7.)*.46+vec3(.06,.25,.80)*exp(-abs(e2)/24.)*.22)*(.35+1.1*cell.z)*(.5+n1.z)*uGlow;
  }
  deep+=vec3(.010,.085,.42)*exp(-max(edge,0.)/20.)*gleam*.70;
  float lip=(1.5+7.*sat(slope.y*-.75-slope.x*.45+.2))*(.6+.8*n2.z);
  deep=mix(deep,vec3(.03,.26,.50)*(.10+.75*gleam)*(.5+n4.y),soft(lip+one,lip-one,edge)*.85);
  vec3 c=mix(air,deep,in_);
  float hair=exp(-pow(edge/max(1.05,one),2.));
  c+=vec3(.50,.90,1.)*hair*gleam*1.15+vec3(.03,.30,.95)*(exp(-abs(edge)/5.)*.34+exp(min(edge,0.)/26.)*(1.-in_)*.13)*gleam;
  c+=vec3(.25,.65,1.)*chill*in_*.05;

  // Its own shine in the dust round it.
  float smoke=n3(vec3(p*.0024+vec2(uClock*.012,-uClock*.008),.7)).w*.6+n3(vec3(p*.0061,.2+uClock*.01)).w*.4;
  c+=vec3(.012,.13,.62)*uGlow*exp(-max(r-R*.62,0.)/(R*.24))*(.10+.55*soft(.3,.75,smoke))*(1.-uState.y)*mix(1.,.34,in_);
  if (uOpen.w>0.){ float e=length(p-uOpen.xy)/uOpen.z; c+=(vec3(.01,.11,.6)*exp(-e*e*2.6)*.5+vec3(.5,.85,1.)*exp(-e*e*46.))*uOpen.w*uGlow; }

  // The title: worn steel before it all. The side that looks at the cube takes its light.
  if (uInk.z>0. && s.x>uInk.x-60. && s.x<uInk.x+uInk.z+60. && s.y>uInk.y-60. && s.y<uInk.y+uInk.w+60.){
    vec2 away=normalize(s-c0+.01);
    vec2 in1=step(uInk.xy-uPad,s)*step(s,uInk.xy+uInk.zw+uPad);
    c*=1.-.62*logo(clamp(s-away*5.,uInk.xy-uPad,uInk.xy+uInk.zw+uPad),3.2).a;
    vec4 t=logo(s,0.)*in1.x*in1.y;
    if (t.a>.004){
      vec2 g=vec2(logo(s+vec2(1.6,0.),2.2).a-logo(s-vec2(1.6,0.),2.2).a,logo(s+vec2(0.,1.6),2.2).a-logo(s-vec2(0.,1.6),2.2).a);
      vec3 N=normalize(vec3(-g*2.6,.75)), T=normalize(vec3(c0-s,R*.7));
      float nl=max(dot(N,T),0.), near=uGlow/(1.+pow(max(r-R,0.)/(far*1.15),2.)), gl=pow(max(dot(N,normalize(T+vec3(0.,0.,1.))),0.),26.);
      vec3 steel=lin(t.rgb/max(t.a,.01));
      vec3 on=steel*mix(vec3(.80,.86,.92),vec3(.50,.68,.90),sat(near*.75));
      on+=vec3(.10,.45,1.)*steel*near*(nl*field*.95+vein*nl*.9)+vec3(.65,.92,1.)*gl*near*.55*(.4+field);
      c=c*(1.-t.a)+on*t.a;
    }
  }
  c=max(c,0.); c=mix(c,1.-exp(-c*1.25),.55);
  o=vec4(sqrt(c)+(hash(gl_FragCoord.xy+.5)-.5)/255.,1.);
}`;
