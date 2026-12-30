/** The wall of earth with the title in it. Heights in css px towards us; the light comes low from the still, so every clod throws a shadow. */
import { GROUND_GLSL } from "./ground/bake-ground";
import { LOOSE_GLSL } from "./ground/loose";

export const HIGH = 46;
export const MOST_BLOWS = 6;

/** What the bodies look like, for the bake. */
export const BODIES = `
float base(vec2 p){return 11.+9.*(noise(p/170.)-.5)*2.+7.*(noise(p/64.+7.)-.5)*2.+3.2*(noise(p/22.+3.)-.5)*2.+1.2*(noise(p/3.1)-.5);}
float body(vec2 q,float seed,float kind){
  float r=length(q),h=.9;
  for(int i=ZERO;i<8;i++){
    float f=float(i),a=(f+.8*hash(vec2(seed*91.,f)))*.7854,far=.6+.36*hash(vec2(seed*57.,f+9.)),steep=.75+1.7*hash(vec2(f,seed*33.));
    h=min(h,(far-dot(q,vec2(cos(a),sin(a))))*steep);
  }
  float dome=sqrt(max(0.,.96-r*r)),lump=noise(q*2.7+seed*40.)-.5,fine=noise(q*8.+seed*71.)-.5;
  float clod=(h*.62+dome*.34+lump*.34+fine*.16)*smoothstep(0.,.22,h);
  float stone=pow(dome,.75)*(.92+.2*lump)*step(r,.97);
  float root=dome+fine*.18*dome;
  return kind<.5?clod:kind<1.5?stone:root;
}`;

export const EARTH = `${GROUND_GLSL(HIGH)}${LOOSE_GLSL}
// uLine: the edge of the still's band of light, a point on it and its normal (phones: straight across). uKeep: the ground goes at least that far.
// uBlows: x, y, radius, height. uRise: how far the title has come out, uOpen: how open the ground is round it, uBury: how deep it lies, uFront: what runs down again.

vec2 letterAt(vec2 p){vec2 c=uInk.xy+uInk.zw*.5;return (p-c-uShake)/(1.+.085*uRise)+c+vec2(0.,uRise*5.);}
float letterTop(float ink,float rise){return ink<0.?uTop+rise*30.-1.6*exp(ink*.55):-99.;}
/** What lies on and against the letters: more at their feet. */
float heapAt(vec2 p,float ink){
  float n=textureLod(uRelief,p/330.+.13,1.).r*2.-1.,m=textureLod(uRelief,p/96.+.4,1.).r*2.-1.;
  float low=smoothstep(.35,1.,(p.y-uInk.y)/(uInk.w*.78))*smoothstep(1.12,.98,(p.y-uInk.y)/(uInk.w*.78));
  float come=smoothstep(-40.,40.,uFront*uSize.y-p.y+n*30.);
  return (n*5.+m*4.+low*6.-5.-9.*smoothstep(.70,.80,(p.y-uInk.y)/uInk.w)*step(ink,30.)-2.*uPhone)*smoothstep(46.,-4.,ink)*mix(1.,uBury,come);
}
/** The hole round the title while it comes out, with a lip. */
float holeAt(vec2 p,float ink){
  float n=(textureLod(uRelief,p/140.,1.).r-.5)*30.+(textureLod(uRelief,p/46.+.3,1.).r-.5)*16.;
  float d=ink+n-24.*uOpen;
  return uOpen*(-34.*smoothstep(16.,-22.,d)+15.*exp(-d*d/520.)*smoothstep(-24.,0.,d));
}
/** Broken plates in cells of u: x how far to the next crack (cells), y a number of its own, zw from its middle. The second axis goes round after wrap. */
vec4 shards(vec2 u,float wrap){
  vec2 c=floor(u),id=vec2(0.),mid=vec2(0.),d=vec2(9.);
  for(int i=ZERO;i<9;i++){
    vec2 k=c+vec2(float(i%3),float(i/3))-1.,w=vec2(k.x,mod(k.y,wrap)),o=k+.12+.76*vec2(hash(w+17.3),hash(w+61.9));
    float l=length(u-o);
    if(l<d.x){d=vec2(l,d.x);id=w;mid=o;}else if(l<d.y)d.y=l;
  }
  return vec4(d.y-d.x,hash(id+3.7),u-mid);
}
vec4 material(Surface s){
  vec2 p=s.p;
  vec4 plates=relief(p,250.),small=relief(p+77.,104.),grit=relief(p,61.);
  // The hits from inside: the ground heaves, spreads and breaks into plates.
  float dome=0.,crack=0.; vec2 from=p; vec2 domeSlope=vec2(0.),push=vec2(0.);
  for(int i=ZERO;i<${MOST_BLOWS};i++){
    vec4 b=uBlows[i]; vec2 v=p-b.xy; float d=length(v)/b.z,k=exp(-d*d*1.7);
    dome+=b.w*k; domeSlope-=b.w*k*3.4*v/(b.z*b.z); push+=v*k*clamp(b.w,-10.,40.)*.0035;
    float c=clamp(b.w*mix(.085,.17,uPhone),0.,1.)*smoothstep(1.5,.1,d+small.x*.3); if(c>crack){crack=c;from=b.xy;}
  }
  float edge=mix(dot(p-uLine.xy,uLine.zw),(uKeep-p.x)*.8,step(.5,1.-uPhone)*smoothstep(-60.,60.,(uKeep-p.x)-dot(p-uLine.xy,uLine.zw)));
  edge=min(edge,s.people-14.);
  crack=max(crack,uOpen*smoothstep(170.,20.,s.ink));
  vec2 bent=vec2(small.x,plates.x)*13.+vec2(grit.x,-grit.y*30.)*3.,v0=p-from+bent; float far=length(v0),cell=mix((far+16.)*.37,64.,step(.01,uOpen));
  vec4 plate=shards(uOpen>.01?(p+bent)/64.:vec2(log2(far/16.+1.)*1.9,(atan(v0.y,v0.x)/6.28319+.5)*9.),uOpen>.01?997.:9.);
  float wide=crack*(1.2+5.5*clamp(plates.x+.55,0.,1.))*(.6+plate.y);
  vec2 outward=normalize(p-uInk.xy-uInk.zw*.5+.01)*uOpen*crack;
  float gap=(1.-smoothstep(wide*.35,wide+.8,plate.x*cell))*smoothstep(.05,.2,crack);
  push+=outward*(5.+13.*plate.y);
  vec2 g0=p-push; dome+=crack*(plate.y-.35)*8.; domeSlope+=(vec2(plate.y,fract(plate.y*7.3))-.5)*crack*.55-outward*.22;
  vec4 g=ground(g0);
  // A crumbling edge, not the smooth one of the field.
  float press=uFieldAt.y>.5?fieldAt(p+vec2(grit.x+small.x,small.x-grit.x)*6.).x:0.;
  float dug=smoothstep(-1.5,-7.,press+grit.x*2.);
  // What is dug out is finer, moist and dark.
  vec4 below=ground(p*1.55+vec2(31.,57.));
  g=mix(g,vec4(8.+below.x*.42,below.yz*.7,below.w*.55),dug*.85);
  vec2 q=letterAt(p);
  float ink=inkAt(q);
  float heap=heapAt(p,ink),hole=holeAt(p,ink);
  float soil=g.x+heap*(1.-dug)+press+dome-gap*15.+hole;
  vec4 logo=logoAt(q);
  float bright=max(logo.r,max(logo.g,logo.b))/max(.02,logo.a);
  float top=letterTop(ink,uRise)+dome*(1.-uRise);
  float letter=clamp((top-soil)*1.6+.5,0.,1.)*inside(ink);
  // Flat for the shadows: a letter does not shade its own rim.
  float h=mix(soil,uTop+uRise*30.+dome*(1.-uRise),letter);

  // One low sun. Everything higher on the way to it takes the light away.
  vec2 to=normalize(uSun.xy); float rise=.62,lit_=1.,jit=.7+.6*hash(gl_FragCoord.xy);
  for(int i=ZERO;i<11;i++){
    float f=float(i)+jit,t=1.2*f+.38*f*f; vec2 a=p+to*t; float k=inkAt(letterAt(a));
    float there=groundHeight(a-push,0.)+heapAt(a,k)*(1.-dug)+textureLod(uField,a/uFieldAt.x/vec2(textureSize(uField,0)),0.).r*uFieldAt.y+dome+holeAt(a,k);
    there=max(there,letterTop(k,uRise)+dome*(1.-uRise));
    lit_=min(lit_,1.-(there-h-t*rise)/(1.2+t*.16));
  }
  lit_=clamp(lit_,0.,1.)*(1.-looseShade(p,to));

  // The ground.
  vec2 slope=g.yz*.85+(grit.yz*2.2)*(1.-dug*.4)+s.slope*.9+domeSlope;
  vec3 n=normalOf(slope);
  float around=groundHeight(g0,4.)+dome;
  float open=clamp(.62+(soil-around-heap)*.05,.16,1.12)*(1.-.85*gap);
  float tone=g.w;
  vec3 dry=mix(vec3(.15,.068,.028),vec3(.42,.225,.105),clamp(tone*2.,0.,1.));
  dry*=.82+.5*(plates.x*.5+.5)*(.8+.4*grit.x);
  vec3 root=mix(vec3(.20,.11,.055),vec3(.46,.30,.17),clamp((tone-.5)*5.,0.,1.)),stone=mix(vec3(.20,.135,.09),vec3(.44,.33,.235),clamp((tone-.72)*4.,0.,1.));
  vec3 color=tone<.5?dry:tone<.70?root:stone;
  color=mix(color,vec3(.17,.078,.034)*(.7+tone),dug*.8);
  color=mix(color,vec3(.12,.052,.022)*(.6+tone*1.4),smoothstep(-2.,-20.,hole)*.8);

  // The title: a thick, painted slab, dusty where the earth lay on it.
  vec4 rub=relief(p+31.,190.);
  vec2 bevel=vec2(inkAt(q+vec2(1.,0.))-inkAt(q-vec2(1.,0.)),inkAt(q+vec2(0.,1.))-inkAt(q-vec2(0.,1.)))*.5;
  vec3 ln=normalOf(bevel*(.95-.4*step(.75,(p.y-uInk.y)/uInk.w))*smoothstep(-2.6,-.2,ink)+rub.yz*.5+grit.yz*.6);
  float dust=clamp(.30+.55*rub.x+.4*grit.x+.5*smoothstep(7.,0.,top-soil),0.,1.)*(1.-dug*.85)*(1.-.55*uRise)*(1.-.45*step(.75,(p.y-uInk.y)/uInk.w));
  vec3 paint=mix(logo.rgb/max(.02,logo.a),dry*1.35,dust*.8*step(.18,bright));
  paint*=.93+.12*rub.x;

  vec3 sun=mix(vec3(1.),uLight,.75);
  float near=exp(-max(edge,0.)/260.),close=exp(-max(edge,0.)/80.);
  float key=.30+1.05*near+1.3*close+.42*letter;
  key=mix(key,min(key,1.22),letter)*mix(1.,.8,uPhone);
  vec3 normal=normalize(mix(n,ln,letter));
  vec3 flat_=normalize(vec3(to*.86,.62));
  float face=max(0.,dot(normal,flat_))/.62;
  vec3 light=sun*key*face*lit_*1.02+vec3(.26,.145,.075)*(.4+near)*mix(open,1.,letter*.85)+vec3(.05,.05,.055)*max(0.,.6-normal.y*.6)*mix(open,1.,letter);
  vec3 c=mix(color,paint,letter)*light;
  c+=sun*pow(max(0.,dot(normal,normalize(flat_+vec3(0.,0.,1.)))),40.)*.16*letter*lit_*(1.-dust);

  // One large soft shade for the texts, and the ground gets darker away from the light.
  float under=smoothstep(uInk.y+uInk.w-24.,uInk.y+uInk.w+70.,p.y);
  float side=mix(smoothstep(uSize.x*.62,uSize.x*.34,p.x),1.,uPhone);
  c*=1.-under*side*.85*(1.-letter);
  c*=mix(1.,smoothstep(-160.,60.,p.y)*.75+.25,1.-letter);
  vec4 bits=looseAt(p);
  c=c*(1.-bits.a)+bits.rgb*(1.-.45*under*side);
  // Clod by clod it ends in the still's own wall.
  float cover=smoothstep(-6.,150.,edge+(soil-16.)*3.2+plates.x*34.);
  return vec4(c,max(max(cover,letter),bits.a));
}`;

/** The colour of what flies, the same earth. */
export const FLYING = `
vec3 looseColor(float tone,float seed){return tone<.5?mix(vec3(.15,.068,.028),vec3(.42,.225,.105),clamp(tone*2.,0.,1.)):mix(vec3(.20,.135,.09),vec3(.44,.33,.235),clamp((tone-.72)*4.,0.,1.));}`;
