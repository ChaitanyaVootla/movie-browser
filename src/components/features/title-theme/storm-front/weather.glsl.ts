/** The two weathers, the line between them and the letters in both. Linear light, css px. */
import { COLUMNS, LEVEL, PAST, UPRIGHT } from "./front";

export const UNIFORMS = {
  uLevel: `float[${LEVEL}]`,
  uUpright: `float[${UPRIGHT}]`,
  uHeat: `vec4[${COLUMNS}]`,
  uAir: "vec4", // clock of the clouds, clock of the rain, how the rain leans, 0..1 how taut the line is
  uRing: "vec4", // the ring that blows all away: x, y, radius, how clear it is behind it 0..1
  uBolt: "vec4[3]", // discharges: from, to
  uFire: "vec4", // how bright each is, and their shape
  uSunAt: "vec4", // the sun, where the picture's people fade out: from, to (y)
} as const;

const line = (name: string, count: number, long: string) => `
vec2 ${name}At(float v){
  float t=clamp((v+${PAST}.)/(${long}+${2 * PAST}.),0.,.9999)*${count - 1}.;
  int i=int(t); float f=t-float(i),k=1.-f;
  float a=u${name}[max(i-1,0)],b=u${name}[i],c=u${name}[i+1],d=u${name}[min(i+2,${count - 1})];
  return vec2((a*k*k*k+b*(4.-6.*f*f+3.*f*f*f)+c*(4.-6.*k*k+3.*k*k*k)+d*f*f*f)/6.,
    (-a*k*k+b*(3.*f*f-4.*f)+c*(4.*k-3.*k*k)+d*f*f)*.5*${count - 1}./(${long}+${2 * PAST}.));
}`;

export const WEATHER = `
${line("Level", LEVEL, "uSize.x")}
${line("Upright", UPRIGHT, "uSize.y")}
/** The relief, smoother by \`soft\` steps. */
vec4 soften(vec2 p,float size,float soft){vec4 t=textureLod(uRelief,p/size,max(0.,log2(512./(size*uView.z)))+soft);return vec4((t.r*2.-1.)/1.3,(t.gb*2.-1.)*81.92/size,t.a);}

/** One depth of rain: how much light its streaks throw. \`size\` cell, \`wide\` half width, \`share\` of the cells that have one. */
float rain(vec2 p,vec2 size,float wide,float speed,float share,float seed){
  p.x+=p.y*uAir.z; float c=floor(p.x/size.x),h=hash(vec2(c,seed));
  p.y-=uAir.y*speed*(.85+.3*h)-h*911.;
  vec2 id=vec2(c,floor(p.y/size.y)),f=vec2(fract(p.x/size.x),fract(p.y/size.y));
  float a=hash(id+seed),b=hash(id+seed+37.7);
  if(a>share)return 0.;
  a/=share;
  float long_=.28+.62*b,y=(f.y-.5+(a-.5)*(1.-long_))/long_+.5;
  float x=abs(f.x-.2-.6*fract(a*7.3))*size.x,w=wide*(.55+.75*b);
  return smoothstep(w,w*.35,x)*smoothstep(0.,.22,y)*smoothstep(1.,.62,y)*(.35+.65*fract(a*13.1));
}
/** A discharge from a to b: a thin crooked line and its light. */
float bolt(vec2 p,vec4 b,float seed){
  vec2 way=b.zw-b.xy; float l=length(way); if(l<1.)return 0.;
  vec2 u=way/l,q=vec2(dot(p-b.xy,u),dot(p-b.xy,vec2(-u.y,u.x)));
  float t=clamp(q.x/l,0.,1.),bow=sqrt(max(0.,sin(t*3.1416)));
  float bend=(noise(vec2(t*l/38.,seed*9.))-.5)*l*.2+(noise(vec2(t*l/11.,seed*5.))-.5)*l*.07+(noise(vec2(t*l/4.,seed))-.5)*3.;
  float d=length(vec2(q.x-t*l,q.y-bend*bow));
  float fork=t>.35?abs(q.y-bend*bow-(t-.35)*l*.55*(noise(vec2(t*l/14.,seed*3.))-.15)):1e3;
  return 1.8*smoothstep(1.9,.4,d)+.8*smoothstep(1.2,.2,fork)*smoothstep(.85,.4,t)+.5*exp(-d/6.)+.2*exp(-d/44.);
}

vec4 material(Surface s){
  float k=clamp(uInk.z/499.,.5,1.25),T=uAir.x,taut=uAir.w;
  // Rain, clouds and line give way a little where the hand is, also when it only passes.
  vec2 p=s.p,off=p-uHand.xy;
  vec2 bend=off/(length(off)+1.)*exp(-dot(off,off)/(4200.*k*k))*34.*k*step(1.,uHand.x+uHand.y);
  vec2 h=s.stroke*clamp(-s.press,0.,34.)+bend*.6;
  float away=length(p-uRing.xy)+(noise(p/130.)-.5)*30.;
  // The clouds come back in patches.
  float clear=smoothstep(uRing.z+6.,uRing.z-40.,away)*smoothstep(0.,.45,uRing.w*1.7-.25-.45*noise(p/170.)-.45*noise(p/61.+9.));

  // Where the line is, how far, and which way the hot side lies.
  vec2 a=LevelAt(p.x-h.x),b=UprightAt(p.y-h.y);
  float d1=(p.y-h.y-a.x)/sqrt(1.+a.y*a.y),d2=(p.x-h.x-b.x)/sqrt(1.+b.y*b.y),r=max(70.-abs(d1-d2),0.)/70.;
  float D=max(d1,d2)+r*r*17.5;
  vec2 hot=normalize(mix(vec2(-a.y,1.),vec2(1.,-b.y),smoothstep(-35.,35.,d2-d1)));
  vec2 along=vec2(hot.y,-hot.x);

  // The line boils: two layers that move against each other. Then each side has clouds and a drift of its own.
  vec2 q=p-h*1.6;
  vec2 warp=vec2(soften(q+vec2(T*6.,-T*4.),900.*k,3.).x,soften(q+vec2(311.-T*5.,97.),900.*k,3.).x)*46.*k;
  float rag=soften(q+warp*1.6+vec2(-T*9.,T*15.),150.*k,.2).x;
  float swell=soften(q+warp+vec2(T*13.,T*5.),560.*k,1.2).x*.75+soften(q+warp-vec2(T*16.,T*9.)+131.,310.*k,.8).x*.55+.25*rag;
  float title=smoothstep(60.*k,-10.*k,abs(p.x-uInk.x-uInk.z*.5)-uInk.z*.5);
  float amp=mix(66.-24.*title,7.,taut)*k,E=D-swell*amp;
  // Where the cloud frays the edge is steep: this makes it a true distance there, or it has stairs.
  float steep=max(1.,length(vec2(dFdx(E),dFdy(E)))*uView.z);
  vec2 drift=E<0.?vec2(-T*17.,T*2.):vec2(T*15.,-T*7.)+431.;
  vec2 u1=(q+warp+drift*.6)*vec2(.72,1.12),u2=(q+warp*1.6+drift*1.3+77.)*vec2(.86,1.06);
  float d0=soften(u1,860.*k,.9).x+.42*soften(u2,270.*k,.4).x;
  // The cloud piles up against the line.
  d0+=.55*exp(-abs(E)/(26.*k))*smoothstep(-.4,.6,swell+rag*.5);
  float lump=smoothstep(-.62,.72,d0);
  float cold=inside(E/(1.6*steep)),deepC=max(0.,-E),deepH=max(0.,E);
  // Where the light comes from: the other side for the night, the sun for the day. Soft steps towards it = depth.
  vec2 toLight=mix(hot,normalize(uSunAt.xy-p+.01),step(0.,E)),st1=toLight*17.*k,st2=toLight*46.*k;
  float d1_=soften(u1+st1,860.*k,1.2).x+.42*soften(u2+st1,270.*k,.9).x,d2_=soften(u1+st2,860.*k,2.).x+.42*soften(u2+st2,270.*k,1.8).x;
  float lee=clamp(.5+(d0-d1_)*1.7+(d0-d2_)*.75,0.,1.5);
  float topd=soften(u1-vec2(6.,26.)*k,860.*k,1.6).x+.42*soften(u2-vec2(6.,26.)*k,270.*k,1.4).x;
  float moon=clamp(.35+(d0-topd)*1.5,0.,1.4);

  // Night: blue black cloud, a cold light on its heads, lit gold from below where the other side is near.
  vec3 night=mix(vec3(.0025,.0055,.016),vec3(.010,.022,.060),lump*lump)+vec3(.020,.046,.120)*moon*moon*lump*(.4+.6*exp(-deepC/(170.*k)));
  night+=vec3(1.,.31,.065)*lee*lee*exp(-deepC/(24.*k))*.85*(1.-taut*.6)+vec3(.20,.045,.030)*lee*exp(-deepC/(48.*k))*.5;

  // Day: red gold haze, darker bands of cloud in it, and the sun.
  float toSun=length((p-uSunAt.xy)*vec2(1.,1.12)),big=uStillAt.w;
  float band=smoothstep(.15,.95,lump),near=exp(-deepH/(62.*k));
  vec3 day=vec3(.045,.0045,.0040)+vec3(.46,.052,.010)*near*(.3+1.*lee)+vec3(.75,.21,.03)*exp(-deepH/(15.*k))*lee;
  vec3 air=vec3(1.3,.50,.09)*exp(-toSun/(big*.15))*1.6+vec3(.80,.085,.012)*exp(-toSun/(big*.42));
  day+=air*mix(1.1,.10+.62*lee*lee,band);
  float disc=smoothstep(big*.088,big*.082,toSun);
  float veil=smoothstep(.55,.95,lump+.25*rag);
  float bar=smoothstep(.08,.5,soften(vec2(p.x*.22+T*3.,p.y*1.5)+warp*.5+57.,330.*k,.5).x+.12*rag)*exp(-toSun/(big*.34));
  day=mix(day,vec3(4.6,3.1,1.5),disc*(1.-.55*veil));
  day+=vec3(1.7,.78,.24)*exp(-max(0.,toSun-big*.08)/(big*.10))*1.1*(1.-disc)*(1.-.5*veil);
  day=mix(day,vec3(.62,.085,.018)*(.7+.6*lee)+vec3(.9,.36,.06)*disc*.5,bar*.72);

  vec3 c=mix(day,night,cold);

  // Dry and still: the first light, no cloud, no drop.
  float far=toSun/big;
  vec3 dusk=mix(vec3(.62,.23,.045),vec3(.27,.13,.075),smoothstep(.12,.5,far));
  dusk=mix(dusk,vec3(.055,.085,.115),smoothstep(.38,.95,far));
  dusk=mix(dusk,vec3(.010,.026,.072),smoothstep(.75,1.45,far));
  dusk=mix(dusk,vec3(.0022,.0058,.0195),smoothstep(1.2,2.5,far-.25*(p.y/uSize.y-.5)));
  dusk+=vec3(1.7,.78,.24)*exp(-max(0.,toSun-big*.08)/(big*.07))*1.2;
  dusk=mix(dusk,vec3(4.6,3.3,1.8),smoothstep(big*.085,big*.081,toSun));
  vec2 star=floor(p/21.);float st=hash(star+5.);
  dusk+=vec3(.75,.85,1.)*step(.72,st)*pow(hash(star+17.),3.)*2.2*smoothstep(1.15,.25,length(fract(p/21.)*21.-3.-15.*vec2(hash(star),hash(star+9.))))*smoothstep(1.,1.7,far);
  c=mix(c,dusk,clear);
  float stormy=1.-clear;

  // Steam where they meet, and the line itself: bright only in places, or it is a drawn outline.
  float wisp=soften(p*vec2(1.,.75)+warp+vec2(T*5.,T*22.),330.*k,.9).x+.45*rag;
  float vapour=smoothstep(-.05,.75,wisp)*exp(-abs(E+9.*k)/(27.*k))*(1.-taut*.7);
  c=mix(c,mix(vec3(.21,.27,.38),vec3(1.,.50,.19),smoothstep(-26.*k,12.*k,E)),vapour*.5*stormy);
  float alive=smoothstep(.45,1.05,lee+.3*rag);
  float edge=abs(mix(E/steep,D,taut));
  c+=(vec3(1.9,1.02,.42)*exp(-edge/(1.7*k))*mix(alive,1.6,taut)+vec3(1.,.36,.07)*exp(-edge/(11.*k))*(.16+.5*alive+taut))*stormy;

  // Rain falls until the heat takes it; sparks of dust rise until the wet takes them.
  float wet=smoothstep(4.,-46.*k,E+(hash(floor(vec2(p.x/9.,3.)))-.5)*50.*k)*stormy;
  float falls=0.;
  if(wet>.001){
    falls=rain(p-bend,vec2(15.,62.),.8,900.,.5,3.)*.5+rain(p-bend,vec2(33.,88.),1.5,1180.,.42,11.)*.8
      +rain(p-bend,vec2(64.,112.),3.4,1500.,.36,23.)*.42+rain(p-bend,vec2(8.,26.),.6,620.,.4,41.)*.22;
  }
  c+=mix(vec3(.42,.60,1.),vec3(1.2,.62,.28),exp(-deepC/(36.*k)))*falls*wet*.8;
  vec2 g=vec2(p.x+9.*sin(p.y/31.+T*1.3),p.y+uAir.y*46.)/31.,gi=floor(g);
  float gh=hash(gi+71.),gs=length((fract(g)-.25-.5*vec2(hash(gi),hash(gi+3.)))*31.);
  c+=vec3(1.8,.72,.17)*step(gh,.2)*smoothstep(1.25,.35,gs)*(.3+gh*4.)*smoothstep(6.,40.,E)*stormy;

  // The ring: pressed air, with all the drops it carries.
  float rim=away-uRing.z;
  float turn=atan(p.y-uRing.y,p.x-uRing.x)*max(60.,uRing.z)*.45,grit=hash(vec2(floor(turn),floor(rim/22.+hash(vec2(floor(turn),3.))*7.)));
  float spray=step(.8,grit)*smoothstep(.5,.2,abs(fract(turn)-.5))*exp(-abs(rim-6.)/26.);
  c+=mix(vec3(.55,.68,1.),vec3(1.,.72,.42),smoothstep(-26.*k,26.*k,D))*(exp(-rim*rim/18.)*.75+exp(-abs(rim-8.)/30.)*.16+spray*.85)*uRing.w*smoothstep(uSize.x*1.1,uSize.x*.2,uRing.z)*step(1.,uRing.z);

  // Texts below the title: one large calm dark.
  float calm=smoothstep(150.*k,8.,s.text)*smoothstep(uInk.y+uInk.w*.7,uInk.y+uInk.w*1.12,p.y);
  c*=1.-.88*calm;
  float v=(p.y-uInk.y)/uInk.w; bool middle=v>.27&&v<.5;
  c*=1.-mix(middle?.93:.8,.3,clear)*exp(-max(0.,s.ink)/((middle?9.:15.)*k));

  vec3 flash=vec3(0);
  for(int i=ZERO;i<3;i++)if(uFire[i]>.003)flash+=vec3(.62,.72,1.25)*bolt(p,uBolt[i],uFire.w+float(i))*uFire[i];
  c+=flash*(.55+.9*lump);

  // The people of the picture stay as they are; only the light of the sky bends a little round their edge.
  float shown=smoothstep(uSunAt.w,uSunAt.z,p.y);
  float cover=mix(1.,smoothstep(-5.,2.5,s.people),shown);
  c=vec3(1)-exp(-c*1.4);

  // The letters: wet steel in the cold, glowing in the heat.
  float ink=logoAt(p).a;
  float cx=clamp((p.x-uInk.x)/uInk.z,0.,.9999)*${COLUMNS - 1}.; int ci=int(cx);
  vec4 heat=mix(uHeat[ci],uHeat[ci+1],cx-float(ci));
  float t=v<.27?heat.x:v<.5?heat.y:v<.8?heat.z:heat.w;
  // The v stands on the line: half of it is wet, half of it glows.
  if(middle)t=smoothstep(-.1,.1,(p.x-uInk.x)/uInk.z*17.-8.517+(heat.y-.5)*1.7);
  vec2 box=v<.27?vec2(0.,.2):v<.5?vec2(.31,.44):v<.8?vec2(.55,.75):vec2(.88,1.);
  float y=clamp((v-box.x)/(box.y-box.x),0.,1.);
  vec2 bevel=vec2(inkAt(p+vec2(1,0))-inkAt(p-vec2(1,0)),inkAt(p+vec2(0,1))-inkAt(p-vec2(0,1)))*.5*smoothstep(-3.6*k,-.4,s.ink);
  float grain=soften(p*vec2(.22,3.),160.,0.).x;
  vec3 steel=mix(vec3(1.15,1.3,1.5),vec3(.42,.54,.78),smoothstep(.1,.95,y+grain*.12))+vec3(.5,.55,.6)*max(0.,-bevel.y)*1.1;
  steel+=vec3(1.,.42,.12)*max(0.,dot(bevel,hot))*exp(-abs(D)/(90.*k))*1.5;
  steel*=.93+.25*grain;
  float t2=t*t; vec3 glow=vec3(1.8*sqrt(t)*smoothstep(0.,.12,t),mix(1.15,.52,y)*t2*(1.35-.35*t),mix(.46,.10,y)*t2*t2)*(.92+.2*grain)*mix(vec3(1),vec3(.95,.60,.34),smoothstep(-4.6*k,-.2,s.ink));
  vec3 metal=steel*(1.-.95*smoothstep(0.,.13,t))+glow+vec3(.1,.5,.03)*t*(1.-t);
  metal=mix(metal,mix(vec3(1.5,1.55,1.65),vec3(.62,.66,.78),y)+vec3(.9,.5,.2)*max(0.,bevel.x)*.6,clear);
  c+=vec3(1.,.30,.05)*t*t*exp(-max(0.,s.ink)/(9.*k))*.2*stormy*(1.-ink);
  c=mix(c,vec3(1)-exp(-(metal+flash*.6)*1.55),ink);
  cover=max(cover,ink);
  cover=max(cover,smoothstep(12.*k,0.,s.ink)*.35);
  return vec4(c,cover*smoothstep(uSize.y,uSize.y-70.,p.y));
}`;
